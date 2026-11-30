import { NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/auth";
import { ingestAll } from "@/lib/ingest";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    return NextResponse.json(await ingestAll());
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
