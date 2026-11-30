import { getPublishedArticles, getWireSitemapItems } from "@/lib/data";
import { SITE_PAGES } from "@/lib/site-pages";
import { SITE_CATEGORIES, absoluteUrl, articlePath, categoryPath, wirePath } from "@/lib/site";

export const revalidate = 300;

export default async function sitemap() {
  const sections = SITE_CATEGORIES.map((category) => ({
    url: absoluteUrl(categoryPath(category)),
    changeFrequency: "hourly",
    priority: 0.6
  }));

  // Standing pages (about, editorial code, policies) are what establish
  // authority, so they belong in the sitemap alongside the sections.
  const pages = Object.values(SITE_PAGES).map((page) => {
    const updated = page.updated ? new Date(page.updated) : null;
    return {
      url: absoluteUrl(page.path),
      lastModified: updated && !Number.isNaN(updated.getTime()) ? updated : undefined,
      changeFrequency: "monthly",
      priority: 0.5
    };
  });

  const { data: articles } = await getPublishedArticles();

  const stories = (articles || []).map((article) => ({
    url: absoluteUrl(articlePath(article.id, article.title)),
    lastModified: article.created_at ? new Date(article.created_at) : undefined,
    changeFrequency: "daily",
    priority: 0.8
  }));

  // Wire pages are indexable too: every stored headline gets a URL here so the
  // whole archive stays crawlable, not just the last few days of it.
  const { data: wireItems } = await getWireSitemapItems();
  const wire = (wireItems || []).map((item) => ({
    url: absoluteUrl(wirePath(item.id, item.title)),
    lastModified: item.published_at ? new Date(item.published_at) : undefined,
    changeFrequency: "daily",
    priority: 0.6
  }));

  return [
    { url: absoluteUrl("/"), changeFrequency: "hourly", priority: 1.0 },
    ...sections,
    ...pages,
    ...stories,
    ...wire
  ];
}
