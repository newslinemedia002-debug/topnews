import { NextResponse } from "next/server";
import { getWireSources } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data, error } = await getWireSources();
  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json(data);
}
