// RSS/Atom ingest from partner news sites.
// Tables: rss_sources (feeds to poll) and rss_articles (deduped items linking out
// to the original publisher).
//
// Stored headlines are permanent: every item ever ingested keeps its row and its
// URL on the site. Items are not deleted when they age out of a feed or out of
// the retention window, because a page that has been crawled or linked must keep
// answering 200 — a 404 on a previously indexed URL damages the site's SEO.

import Parser from "rss-parser";
import { getSupabaseAdmin } from "./supabase.js";
import { isHttpUrl, normalizeCategory } from "./wire.js";

const SUMMARY_MAX_CHARS = 300; // keep excerpts short (copyright-friendly)

// A feed poll must not dump its whole archive onto the site at once. Bursts of
// hundreds of thin pages are what makes a young news site look like a content
// farm, so only the newest items within the last few days are stored per poll.
const MAX_ITEMS_PER_SOURCE = Number(process.env.RSS_MAX_ITEMS_PER_SOURCE) || 25;
const MAX_ITEM_AGE_DAYS = Number(process.env.RSS_MAX_ITEM_AGE_DAYS) || 14;

const parser = new Parser({
  timeout: 15000,
  headers: {
    "User-Agent": "TopNewsKenya-FeedReader/1.0 (+https://topnewskenya.co.ke)"
  },
  customFields: {
    item: [
      ["media:content", "mediaContent"],
      ["media:thumbnail", "mediaThumb"]
    ]
  }
});

function stripHtml(html = "") {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text, max) {
  if (!text || text.length <= max) return text || null;
  return text.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

function extractImage(item) {
  if (item.enclosure?.url && (item.enclosure.type || "").startsWith("image")) {
    return item.enclosure.url;
  }
  if (item.mediaContent?.$?.url) return item.mediaContent.$.url;
  if (item.mediaThumb?.$?.url) return item.mediaThumb.$.url;

  const html = item["content:encoded"] || item.content || "";
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? match[1] : null;
}

function toIsoDate(item) {
  const raw = item.isoDate || item.pubDate;
  const d = raw ? new Date(raw) : new Date();
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

// Some Kenyan publishers have retired their own RSS and are only reachable
// through a news-search feed, which wraps every headline in its own redirect.
// Store the publisher URL the wrapper carries so the wire page links readers to
// the original story instead of an aggregator interstitial.
function resolveArticleUrl(link) {
  if (!link) return link;
  try {
    const url = new URL(link);
    if (/(^|\.)bing\.com$/i.test(url.hostname) && /\/apiclick\.aspx$/i.test(url.pathname)) {
      const target = url.searchParams.get("url");
      if (target && isHttpUrl(target)) return target;
    }
  } catch {
    // A malformed link is kept as-is; the row's URL is still the feed's own.
  }
  return link;
}

async function readFeed(source) {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Database is not configured");

  const feed = await parser.parseURL(source.feed_url);

  const oldest = Date.now() - MAX_ITEM_AGE_DAYS * 86400000;

  const rows = (feed.items || [])
    .filter((item) => item.title && item.link)
    .map((item) => ({
      source_id: source.id,
      guid: item.guid || item.id || item.link,
      title: truncate(stripHtml(item.title), 500),
      summary: truncate(
        stripHtml(item.contentSnippet || item.summary || item.content || ""),
        SUMMARY_MAX_CHARS
      ),
      url: resolveArticleUrl(item.link),
      image_url: extractImage(item),
      author: item.creator || item.author || null,
      published_at: toIsoDate(item)
    }))
    .filter((row) => new Date(row.published_at).getTime() >= oldest)
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    .slice(0, MAX_ITEMS_PER_SOURCE);

  if (rows.length) {
    const { error } = await supabase
      .from("top_nk_rss_articles")
      .upsert(rows, { onConflict: "source_id,guid", ignoreDuplicates: true });
    if (error) throw error;
  }

  return rows.length;
}

export async function fetchSource(source) {
  const supabase = getSupabaseAdmin();
  const result = { id: source.id, name: source.name, items: 0, error: null };

  if (!supabase) {
    result.error = "Database is not configured";
    return result;
  }

  try {
    result.items = await readFeed(source);
  } catch (err) {
    result.error = err.message;
    console.error(`[rss] ${source.name} failed:`, err.message);
  }

  const { error: statusError } = await supabase
    .from("top_nk_rss_sources")
    .update({ last_fetched_at: new Date().toISOString(), last_error: result.error })
    .eq("id", source.id);
  if (statusError) console.error(`[rss] status update failed for ${source.name}:`, statusError.message);

  if (!result.error) console.log(`[rss] ${source.name}: ${result.items} items processed`);
  return result;
}

let activeRun = null;

// Shared by the scheduler and the console's "Fetch now", so the two never overlap.
export function ingestAll() {
  if (activeRun) return activeRun;
  activeRun = runIngestAll().finally(() => {
    activeRun = null;
  });
  return activeRun;
}

async function runIngestAll() {
  const supabase = getSupabaseAdmin();
  if (!supabase) throw new Error("Database is not configured");

  const { data: sources, error } = await supabase
    .from("top_nk_rss_sources")
    .select("id, name, feed_url")
    .eq("active", true);
  if (error) throw error;

  const results = [];
  for (const source of sources || []) {
    if (!isHttpUrl(source.feed_url)) {
      results.push({ id: source.id, name: source.name, items: 0, error: "Invalid feed URL" });
      continue;
    }
    results.push(await fetchSource(source));
  }

  return {
    sources: results.length,
    items: results.reduce((sum, r) => sum + r.items, 0),
    failed: results.filter((r) => r.error).length,
    results
  };
}

// There is deliberately no cleanup step. This function used to delete rows older
// than RSS_RETENTION_DAYS, which turned every older wire URL into a 404 after a
// crawl. Kept as an explicit no-op so any existing caller stays harmless.
export async function purgeOldWireItems() {
  return { deleted: 0, reason: "wire items are retained permanently" };
}

export { normalizeCategory };
