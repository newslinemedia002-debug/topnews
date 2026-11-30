import { NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/auth";
import { fetchSource } from "@/lib/ingest";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isHttpUrl } from "@/lib/wire";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const id = Number.parseInt((await params).id, 10);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Invalid source id" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const { data: source, error } = await supabase
    .from("top_nk_rss_sources")
    .select("id, name, feed_url")
    .eq("id", id)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!source) return NextResponse.json({ error: "Feed not found" }, { status: 404 });
  if (!isHttpUrl(source.feed_url)) {
    return NextResponse.json({ error: "Feed URL is not http(s)" }, { status: 400 });
  }

  return NextResponse.json(await fetchSource(source));
}
