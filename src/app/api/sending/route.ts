import { NextResponse } from "next/server";
import {
  haltAllSending,
  resumeAllFollowups,
  setLiveWhatsApp,
} from "@/lib/followup";
import { withStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = await withStore((store) => ({
    liveWhatsApp: store.settings.liveWhatsApp,
    following: store.leads.filter((lead) => lead.autoFollowup).length,
    paused: store.leads.filter((lead) => lead.status === "paused").length,
    total: store.leads.length,
  }));
  return NextResponse.json(snapshot);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    liveWhatsApp?: boolean;
    halt?: boolean;
    resumeAll?: boolean;
  };

  if (body.halt) {
    const result = await haltAllSending();
    return NextResponse.json(result);
  }

  if (body.resumeAll) {
    const result = await resumeAllFollowups();
    return NextResponse.json(result);
  }

  if (typeof body.liveWhatsApp === "boolean") {
    const settings = await setLiveWhatsApp(body.liveWhatsApp);
    return NextResponse.json({ liveWhatsApp: settings.liveWhatsApp });
  }

  return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
}
