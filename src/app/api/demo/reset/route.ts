import { NextResponse } from "next/server";
import { publish } from "@/lib/events/bus";
import { resetDemo } from "@/lib/seed";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const r = await resetDemo();
  await publish({ kind: "demo.reset" });
  return NextResponse.json(r);
}
