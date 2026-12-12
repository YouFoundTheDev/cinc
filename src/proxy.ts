import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

/**
 * Poartă de autentificare pentru tot ce nu e public. Rutele apelate de sisteme externe
 * (server tools ElevenLabs, webhook, conector HL7, server FHIR /fhir) au propriile secrete și sunt excluse aici.
 */
const PUBLIC = [/^\/login$/, /^\/fhir(\/|$)/, /^\/api\/auth\//, /^\/api\/tools\//, /^\/api\/webhooks\//, /^\/icon\.svg$/, /^\/logo\.svg$/];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();
  // conectorul HL7 acceptă și un secret partajat (sisteme externe fără sesiune)
  if (pathname === "/api/hl7" && req.method === "POST" && process.env.TOOLS_SHARED_SECRET && req.headers.get("x-cinc-secret") === process.env.TOOLS_SHARED_SECRET) return NextResponse.next();
  const session = verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Autentificare necesară" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
