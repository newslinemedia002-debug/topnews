// Server-only SEO constants and helpers (canonical host, absolute URLs, XML).

import {
  SITE_DESCRIPTION,
  SITE_LANGUAGE,
  SITE_LOCALE,
  SITE_NAME,
  SITE_SHORT,
  SITE_TAGLINE,
  stripTags,
  truncate
} from "./shared.js";

export {
  SITE_CATEGORIES,
  SITE_DESCRIPTION,
  SITE_LANGUAGE,
  SITE_LOCALE,
  SITE_NAME,
  SITE_SHORT,
  SITE_TAGLINE,
  articlePath,
  categoryPath,
  escapeHtml,
  formatDate,
  isoDate,
  readMinutes,
  slugify,
  stripTags,
  truncate,
  wirePath
} from "./shared.js";

// The apex host answers a 308 redirect to www, so www is the only URL that
// actually returns a page. Canonicals, sitemaps and the feed must point at it,
// otherwise every URL they advertise is a redirect.
const CANONICAL_HOST = "https://www.topnewskenya.co.ke";

const configuredSiteUrl = String(process.env.SITE_URL || CANONICAL_HOST)
  .trim()
  .replace(/\/+$/, "");

// SITE_URL may still be set to the apex; treat both hosts as the same site.
export const SITE_URL = /^https?:\/\/(www\.)?topnewskenya\.co\.ke$/i.test(configuredSiteUrl)
  ? CANONICAL_HOST
  : configuredSiteUrl;

export const DEFAULT_IMAGE = `${SITE_URL}/og-default.png`;

export function absoluteUrl(pathname) {
  const path = String(pathname || "/");
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function absoluteImage(url) {
  const value = String(url || "").trim();
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/")) return absoluteUrl(value);
  return DEFAULT_IMAGE;
}

// A meta description always exists: excerpt first, then the opening of the body.
export function describe(story, max = 158) {
  const source =
    stripTags(story?.summary) ||
    stripTags(story?.content) ||
    stripTags(story?.description) ||
    SITE_DESCRIPTION;
  return truncate(source, max);
}

export function xmlEscape(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function rfc822(value) {
  const date = new Date(value || 0);
  return Number.isNaN(date.getTime()) ? new Date().toUTCString() : date.toUTCString();
}

export function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
