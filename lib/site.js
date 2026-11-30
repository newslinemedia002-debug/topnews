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

// Override in production if the canonical host differs.
export const SITE_URL = String(process.env.SITE_URL || "https://topnewskenya.co.ke").replace(/\/+$/, "");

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
