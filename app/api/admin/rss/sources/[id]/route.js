import { NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { normalizeCategory, validateSourcePayload } from "@/lib/wire";

export const dynamic = "force-dynamic";

function readId(raw) {
  const id = Number.parseInt(raw, 10);
  return Number.isInteger(id) ? id : null;
}

export async function PUT(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const id = readId((await params).id);
  if (id === null) return NextResponse.json({ error: "Invalid source id" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const body = await request.json().catch(() => ({}));
  const { errors, data } = validateSourcePayload(body, { partial: true });
  if (errors.length) return NextResponse.json({ error: errors.join("; ") }, { status: 400 });
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  let query = supabase
    .from("top_nk_rss_sources")
    .update(data)
    .eq("id", id)
    .select("id, name, feed_url, site_url, category, active");

  // Editing a URL can collide with another feed; report the loser rather than both.
  if (data.feed_url) query = query.ne("feed_url", data.feed_url);
  const { data: source, error } = await query.maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!source) {
    return NextResponse.json(
      { error: "Feed not found (or that URL is already registered)" },
      { status: 404 }
    );
  }
  return NextResponse.json({ ...source, category: normalizeCategory(source.category) });
}

// Removing a feed only stops it being polled. The headlines it already brought
// in stay in the database and keep their URLs working: crawlers and readers may
// still arrive on a wire page long after the publisher dropped the story from
// its feed, and a 404 there costs the site search visibility.
export async function DELETE(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const id = readId((await params).id);
  if (id === null) return NextResponse.json({ error: "Invalid source id" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const { data, error } = await supabase
    .from("top_nk_rss_sources")
    .update({ active: false })
    .eq("id", id)
    .select("id");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: "Feed not found" }, { status: 404 });

  const { count } = await supabase
    .from("top_nk_rss_articles")
    .select("id", { count: "exact", head: true })
    .eq("source_id", id);

  return NextResponse.json({ ok: true, id, active: false, retained: count ?? 0 });
}
