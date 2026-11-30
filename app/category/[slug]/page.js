import { notFound } from "next/navigation";
import HomePage from "@/components/HomePage";
import { getPublishedArticles, getWirePage } from "@/lib/data";
import { SITE_CATEGORIES, WIRE_PAGE_SIZE, categoryPath } from "@/lib/shared";
import { DEFAULT_IMAGE, SITE_NAME, absoluteUrl, jsonLd } from "@/lib/site";

// Section feeds are cached for a minute; new wire stories arrive well within
// that window and the client appends further pages on scroll.
export const revalidate = 60;

function resolveCategory(slug) {
  const decoded = decodeURIComponent(String(slug || "")).trim().toLowerCase();
  return SITE_CATEGORIES.find((category) => category.toLowerCase() === decoded) || null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const category = resolveCategory(slug);
  if (!category) return { title: "Section not found", robots: { index: false, follow: true } };

  const title = `${category} News — Latest ${category} Headlines`;
  const description = `Breaking ${category.toLowerCase()} news, analysis and live updates from Kenya, East Africa and the world, gathered through the day by ${SITE_NAME}.`;

  return {
    title,
    description,
    alternates: { canonical: categoryPath(category) },
    openGraph: {
      type: "website",
      title: `${title} | ${SITE_NAME}`,
      description,
      url: absoluteUrl(categoryPath(category)),
      siteName: SITE_NAME,
      images: [{ url: DEFAULT_IMAGE, alt: `${category} news from ${SITE_NAME}` }]
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_IMAGE]
    }
  };
}

export default async function CategoryRoute({ params }) {
  const { slug } = await params;
  const category = resolveCategory(slug);
  if (!category) notFound();

  const [articlesResult, wireResult] = await Promise.all([
    getPublishedArticles(),
    getWirePage({ page: 1, limit: WIRE_PAGE_SIZE, category })
  ]);

  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      {
        "@type": "ListItem",
        position: 2,
        name: category,
        item: absoluteUrl(categoryPath(category))
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs) }}
      />
      <HomePage
        mode="category"
        initialCategory={category}
        initialArticles={articlesResult.data || []}
        initialFeed={{
          items: wireResult.articles || [],
          total: wireResult.total || 0
        }}
      />
    </>
  );
}
