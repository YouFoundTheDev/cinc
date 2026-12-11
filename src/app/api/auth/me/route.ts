import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSession();
  return s ? NextResponse.json({ name: s.n, role: s.r }) : NextResponse.json({ error: "Neautentificat" }, { status: 401 });
}
