// Read helpers used by server components, sitemaps and route handlers.

import { PUBLIC_ARTICLE_COLUMNS, STAFF_ARTICLE_COLUMNS } from "./articles.js";
import { getSupabaseAdmin } from "./supabase.js";
import { isWireIndexable, normalizeCategory, presentWireItem, toLikePattern } from "./wire.js";

const NO_DATABASE = "Database is not configured";

export async function getPublishedArticles(category) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { data: [], error: NO_DATABASE };

  let query = supabase
    .from("top_nk_articles")
    .select(PUBLIC_ARTICLE_COLUMNS)
    .eq("published", true)
    .order("created_at", { ascending: false });

  if (category && category !== "Home") query = query.eq("category", category);

  const { data, error } = await query;
  return { data: data || [], error: error?.message || null };
}

export async function getArticleById(id) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { data: null, error: NO_DATABASE };

  const { data, error } = await supabase
    .from("top_nk_articles")
    .select(PUBLIC_ARTICLE_COLUMNS)
    .eq("id", id)
    .eq("published", true)
    .maybeSingle();

  return { data: data || null, error: error?.message || null };
}

export async function getRelatedArticles(article, limit = 3) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { data: [], error: NO_DATABASE };

  const { data, error } = await supabase
    .from("top_nk_articles")
    .select("id, title, category, image_url, created_at")
    .eq("published", true)
    .eq("category", article.category)
    .neq("id", article.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  return { data: data || [], error: error?.message || null };
}

export async function getStaffArticles(editorId) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { data: [], error: NO_DATABASE };

  let query = supabase
    .from("top_nk_articles")
    .select(STAFF_ARTICLE_COLUMNS)
    .order("created_at", { ascending: false });

  if (editorId) query = query.eq("created_by", editorId);

  const { data, error } = await query;
  return { data: data || [], error: error?.message || null };
}

export async function getWirePage({ page = 1, limit = 8, category, source, q } = {}) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { page, limit, total: 0, articles: [], error: NO_DATABASE };

  const current = Math.max(Number.parseInt(page, 10) || 1, 1);
  const size = Math.min(Math.max(Number.parseInt(limit, 10) || 8, 1), 50);
  const from = (current - 1) * size;

  let query = supabase
    .from("top_nk_rss_articles")
    .select(
      "id, title, summary, url, image_url, author, published_at, source_id, top_nk_rss_sources!inner(id, name, site_url, category)",
      { count: "exact" }
    )
    .order("published_at", { ascending: false })
    .range(from, from + size - 1);

  const sourceId = Number.parseInt(source, 10);
  if (Number.isInteger(sourceId)) query = query.eq("source_id", sourceId);

  if (category) {
    query = query.ilike("top_nk_rss_sources.category", normalizeCategory(category));
  }

  if (q) {
    const pattern = toLikePattern(q);
    if (!pattern) return { page: current, limit: size, total: 0, articles: [], error: null };
    query = query.or(`title.ilike.${pattern},summary.ilike.${pattern}`);
  }

  const { data, error, count } = await query;
  if (error) {
    return { page: current, limit: size, total: 0, articles: [], error: error.message };
  }

  return {
    page: current,
    limit: size,
    total: count ?? 0,
    articles: (data || []).map(presentWireItem),
    error: null
  };
}

// One query for the whole front page: the newest wire entries across every
// source, which the homepage then splits into sections.
export async function getWireSections(limit = 120) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { data: [], error: NO_DATABASE };

  const size = Math.min(Math.max(Number.parseInt(limit, 10) || 120, 1), 200);
  const { data, error } = await supabase
    .from("top_nk_rss_articles")
    .select(
      "id, title, summary, url, image_url, author, published_at, source_id, top_nk_rss_sources!inner(id, name, site_url, category)"
    )
    .order("published_at", { ascending: false })
    .limit(size);

  return { data: (data || []).map(presentWireItem), error: error?.message || null };
}

// Every stored wire headline, newest first, for sitemap.xml. Nothing is ever
// dropped from this list, so a URL that slipped out of one crawl is still
// advertised in the next.
export async function getWireSitemapItems(limit = 5000) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { data: [], error: NO_DATABASE };

  const size = Math.min(Math.max(Number.parseInt(limit, 10) || 5000, 1), 5000);
  const { data, error } = await supabase
    .from("top_nk_rss_articles")
    .select("id, title, summary, url, published_at, top_nk_rss_sources(site_url)")
    .order("published_at", { ascending: false })
    .limit(size);

  // Only what the page itself marks indexable belongs in the sitemap.
  const items = (data || [])
    .map((row) => {
      const embedded = row.top_nk_rss_sources;
      const source = Array.isArray(embedded) ? embedded[0] : embedded;
      return { ...row, site_url: source?.site_url || null };
    })
    .filter((row) => isWireIndexable(row));

  return { data: items, error: error?.message || null };
}

export async function getWireSources() {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { data: [], error: NO_DATABASE };

  const { data, error } = await supabase
    .from("top_nk_rss_sources")
    .select("id, name, site_url, category")
    .eq("active", true)
    .order("name");

  return {
    data: (data || []).map((s) => ({
      id: s.id,
      name: s.name,
      site_url: s.site_url,
      category: normalizeCategory(s.category)
    })),
    error: error?.message || null
  };
}

export async function getWireItem(id) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { data: null, error: NO_DATABASE };

  const { data, error } = await supabase
    .from("top_nk_rss_articles")
    .select(
      "id, title, summary, url, image_url, author, published_at, top_nk_rss_sources(name, site_url, category)"
    )
    .eq("id", id)
    .maybeSingle();

  return { data: data || null, error: error?.message || null };
}

export { normalizeCategory };
