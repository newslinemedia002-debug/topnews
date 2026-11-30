import { NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/auth";
import { fetchSource } from "@/lib/ingest";
import { getSupabaseAdmin } from "@/lib/supabase";
import { normalizeCategory, validateSourcePayload } from "@/lib/wire";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const { data, error } = await supabase
    .from("top_nk_rss_sources")
    .select("id, name, feed_url, site_url, category, active, last_fetched_at, last_error, top_nk_rss_articles(count)")
    .order("name");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(
    (data || []).map((s) => ({
      id: s.id,
      name: s.name,
      feed_url: s.feed_url,
      site_url: s.site_url,
      category: normalizeCategory(s.category),
      active: s.active,
      last_fetched_at: s.last_fetched_at,
      last_error: s.last_error,
      article_count: s.rss_articles?.reduce((sum, r) => sum + Number(r.count || 0), 0) ?? 0
    }))
  );
}

export async function POST(request) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const body = await request.json().catch(() => ({}));
  const { errors, data } = validateSourcePayload(body);
  if (errors.length) return NextResponse.json({ error: errors.join("; ") }, { status: 400 });

  const { data: source, error } = await supabase
    .from("top_nk_rss_sources")
    .insert(data)
    .select("id, name, feed_url, site_url, category, active")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: `That feed URL is already added as "${data.feed_url}".` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const fetchResult = await fetchSource(source);
  return NextResponse.json({ source, fetch: fetchResult }, { status: 201 });
}
