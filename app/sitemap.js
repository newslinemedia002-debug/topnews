import { getPublishedArticles } from "@/lib/data";
import { SITE_CATEGORIES, absoluteUrl, articlePath, categoryPath } from "@/lib/site";

export const revalidate = 300;

export default async function sitemap() {
  const sections = SITE_CATEGORIES.map((category) => ({
    url: absoluteUrl(categoryPath(category)),
    changeFrequency: "hourly",
    priority: 0.6
  }));

  const { data: articles } = await getPublishedArticles();

  const stories = (articles || []).map((article) => ({
    url: absoluteUrl(articlePath(article.id, article.title)),
    lastModified: article.created_at ? new Date(article.created_at) : undefined,
    changeFrequency: "daily",
    priority: 0.8
  }));

  return [
    { url: absoluteUrl("/"), changeFrequency: "hourly", priority: 1.0 },
    ...sections,
    ...stories
  ];
}
