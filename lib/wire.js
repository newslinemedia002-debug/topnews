// Wire feed helpers: category normalisation, validation and the API shape the
// homepage consumes. Kept separate from the RSS poller so pages and route
// handlers do not pull in the feed parser.

import { SITE_CATEGORIES } from "./shared.js";

const DEFAULT_WIRE_CATEGORY = "News";

export function normalizeCategory(raw) {
  const match = SITE_CATEGORIES.find(
    (category) => category.toLowerCase() === String(raw || "").trim().toLowerCase()
  );
  return match || DEFAULT_WIRE_CATEGORY;
}

export function isHttpUrl(value) {
  return /^https?:\/\/.+/i.test(String(value || "").trim());
}

// The wire archive is permanent, but only stories inside this newsroom's beat
// belong in Google's index. A Kenya-news site whose index fills up with BBC and
// Al Jazeera reprints is read as a low-value syndication site, which is the
// pattern behind new sites that rank for a fortnight and then go to zero.
const KENYA_SIGNALS =
  /(kenya|kenyan|nairobi|mombasa|kisumu|nakuru|eldoret|thika|kajiado|machakos|meru|nyeri|garissa|kakamega|kericho|kitui|malindi|kilifi|east africa|east african|uganda|tanzania|rwanda|burundi|south sudan|somalia|ethiopia|igad)/i;

// A Kenyan or East African publisher's own copy is on-beat even when the
// headline is about something else.
const REGIONAL_PUBLISHER = /(\.co\.ke|\.africa)(?:[/:?#]|$)/i;

export function isWireIndexable(item) {
  const text = `${item?.title || ""} ${item?.summary || ""} ${item?.url || ""}`;
  if (KENYA_SIGNALS.test(text)) return true;
  return REGIONAL_PUBLISHER.test(String(item?.site_url || ""));
}

// PostgREST treats % and _ as wildcards, and , separates terms inside or().
export function toLikePattern(value) {
  const cleaned = String(value)
    .replace(/[%_,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? `%${cleaned}%` : null;
}

export function presentWireItem(row) {
  const embedded = row.top_nk_rss_sources ?? row.rss_sources;
  const source = Array.isArray(embedded) ? embedded[0] : embedded;
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    url: row.url,
    image_url: row.image_url,
    author: row.author,
    published_at: row.published_at,
    source_id: row.source_id,
    source_name: source?.name || "Wire",
    site_url: source?.site_url || null,
    category: normalizeCategory(source?.category)
  };
}

export function validateSourcePayload(body, { partial = false } = {}) {
  const errors = [];
  const data = {};

  if (!partial) {
    if (!body?.name || !String(body.name).trim()) errors.push("'name' is required");
    if (!body?.feed_url || !String(body.feed_url).trim()) errors.push("'feed_url' is required");
  }

  if (body?.name !== undefined) {
    const name = String(body.name).trim();
    if (!name || name.length > 120) errors.push("'name' must be 1-120 characters");
    else data.name = name;
  }
  if (body?.feed_url !== undefined) {
    const feedUrl = String(body.feed_url).trim();
    if (!isHttpUrl(feedUrl)) errors.push("'feed_url' must start with http:// or https://");
    else data.feed_url = feedUrl;
  }
  if (body?.site_url !== undefined) {
    const siteUrl = String(body.site_url).trim();
    if (siteUrl && !isHttpUrl(siteUrl)) errors.push("'site_url' must start with http:// or https://");
    else data.site_url = siteUrl || null;
  }
  if (body?.category !== undefined) {
    data.category = normalizeCategory(body.category);
  }
  if (body?.active !== undefined) {
    if (typeof body.active !== "boolean") errors.push("'active' must be a boolean");
    else data.active = body.active;
  }

  if (!partial && data.category === undefined) data.category = DEFAULT_WIRE_CATEGORY;
  return { errors, data };
}
