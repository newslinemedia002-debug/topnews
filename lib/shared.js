// Values and pure helpers shared by server components, route handlers and the
// browser bundle. Nothing here may read server-only environment variables.

export const SITE_NAME = "Top News Kenya";
export const SITE_SHORT = "TNK";
export const SITE_TAGLINE = "Truth • Depth • Clarity";
export const SITE_LOCALE = "en_KE";
export const SITE_LANGUAGE = "en-KE";

export const SITE_DESCRIPTION =
  "Top News Kenya brings you the latest breaking news from Kenya, East Africa and around the world — politics, business, markets, sport and entertainment.";

export const SITE_CATEGORIES = [
  "News",
  "Politics",
  "World",
  "Business",
  "Entertainment",
  "Sports",
  "Lifestyle",
  "Opinion"
];

export const HOME_CATEGORY = "Home";
export const CATEGORIES = [HOME_CATEGORY, ...SITE_CATEGORIES];

// One set of role names for the site, the newsroom and the administrator
// console, so the same account is never described two different ways.
export const ROLE_LABELS = {
  user: "Reader",
  editor: "Editor",
  administrator: "Administrator"
};

// Options offered on the advertising enquiry form. Kept here so the form and
// the server-side validation accept exactly the same values.
export const AD_FORMATS = [
  "Display ad (homepage or section pages)",
  "Sponsored article",
  "Morning Briefing newsletter",
  "Event or special report",
  "Not sure yet"
];

export const AD_BUDGETS = [
  "Under KSh 50,000",
  "KSh 50,000 - 150,000",
  "KSh 150,000 - 500,000",
  "Over KSh 500,000",
  "Not sure yet"
];

export const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80";

export const WIRE_PAGE_SIZE = 8;

export function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function stripTags(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// One slug function for URLs, canonicals and sitemaps: a slug produced on the
// server must match the one the browser builds for a card link.
export function slugify(value) {
  const slug = String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 90)
    .replace(/^-+|-+$/g, "");
  return slug || "news";
}

export function articlePath(id, title) {
  return `/article/${encodeURIComponent(id)}/${slugify(title)}`;
}

export function wirePath(id, title) {
  return `/wire/${encodeURIComponent(id)}/${slugify(title)}`;
}

export function categoryPath(category) {
  return `/category/${encodeURIComponent(slugify(category))}`;
}

export function truncate(text, max = 160) {
  const value = String(text || "").trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

export function readMinutes(html) {
  const words = stripTags(html).split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 200))} min read`;
}

export function formatDate(value) {
  const date = new Date(value || 0);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Africa/Nairobi"
  });
}

export function formatDateTime(value) {
  const date = new Date(value || 0);
  if (Number.isNaN(date.getTime())) return "never";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Nairobi"
  });
}

export function isoDate(value) {
  const date = new Date(value || 0);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function wireTimeAgo(iso) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

// Shapes an API article row for the homepage list.
export function normalizeArticle(row) {
  const date = row.created_at ? new Date(row.created_at) : null;
  return {
    ...row,
    image: row.image_url || FALLBACK_IMAGE,
    readTime: readMinutes(row.content || ""),
    date:
      date && !Number.isNaN(date.getTime())
        ? date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "Africa/Nairobi"
          })
        : ""
  };
}
