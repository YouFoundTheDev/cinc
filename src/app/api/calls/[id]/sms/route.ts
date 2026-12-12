import { NextResponse } from "next/server";
import { getCall } from "@/lib/voice/calls";
import { sendPatientSms } from "@/lib/voice/sms";

export const dynamic = "force-dynamic";

export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const call = await getCall(id);
  if (!call) return NextResponse.json({ error: "Apel inexistent" }, { status: 404 });
  return NextResponse.json(await sendPatientSms(call.referralId, "Trimis de cabinet după apel"));
}
