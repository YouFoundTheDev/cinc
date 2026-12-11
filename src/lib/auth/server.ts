import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken, type Role, type Session } from "./session";

export async function getSession(): Promise<Session | null> {
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Pentru rutele API: sesiune validă și, opțional, rol. Întoarce sesiunea sau un răspuns 401/403. */
export async function requireSession(role?: Role): Promise<{ session: Session } | { error: Response }> {
  const session = await getSession();
  if (!session) return { error: Response.json({ error: "Autentificare necesară" }, { status: 401 }) };
  if (role && session.r !== role) return { error: Response.json({ error: `Acțiune permisă doar rolului „${role}”` }, { status: 403 }) };
  return { session };
}
