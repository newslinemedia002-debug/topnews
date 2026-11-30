import HomePage from "@/components/HomePage";
import { getPublishedArticles, getWireSections } from "@/lib/data";
import { SITE_CATEGORIES } from "@/lib/shared";
import { SITE_NAME, absoluteUrl, jsonLd } from "@/lib/site";

// The front page is rebuilt from the wire once a minute rather than on every
// request: one query and a cached response instead of eight round trips.
export const revalidate = 60;

const SECTION_SIZE = 4;
const SECTION_POOL = 120;

// Splits the newest wire entries into one block per section. Sections with no
// recent stories are dropped, and every block ends in a "View all" link.
function groupSections(items) {
  const grouped = new Map();
  for (const item of items) {
    const list = grouped.get(item.category) || [];
    if (list.length < SECTION_SIZE) list.push(item);
    grouped.set(item.category, list);
  }
  return SITE_CATEGORIES.filter((category) => grouped.has(category)).map((category) => ({
    category,
    items: grouped.get(category)
  }));
}

export default async function HomeRoute() {
  const [articlesResult, wireResult] = await Promise.all([
    getPublishedArticles(),
    getWireSections(SECTION_POOL)
  ]);

  const sections = groupSections(wireResult.data || []);

  // The lead, ticker and Most Read draw one story per section so the front
  // page is not dominated by whichever feed posted last.
  const latestWire = [];
  for (let round = 0; round < 2; round += 1) {
    for (const section of sections) {
      const item = section.items[round];
      if (item) latestWire.push(item);
    }
  }

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "NewsMediaOrganization",
        "@id": `${absoluteUrl("/")}#organization`,
        name: SITE_NAME,
        alternateName: "TNK",
        url: absoluteUrl("/"),
        description:
          "Kenyan digital newsroom covering politics, business, world affairs, sport and entertainment.",
        areaServed: { "@type": "Country", name: "Kenya" },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Nairobi",
          addressCountry: "KE"
        },
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/brand/logo-full.png"),
          caption: SITE_NAME
        },
        // The policies that show the site has a real editorial process: the
        // signals E-E-A-T is judged on for a news publisher.
        publishingPrinciples: absoluteUrl("/editorial-code"),
        ethicsPolicy: absoluteUrl("/editorial-code"),
        correctionsPolicy: absoluteUrl("/fact-checking"),
        actionableFeedbackPolicy: absoluteUrl("/about"),
        inLanguage: "en-KE"
      },
      {
        "@type": "WebSite",
        "@id": `${absoluteUrl("/")}#website`,
        url: absoluteUrl("/"),
        name: SITE_NAME,
        inLanguage: "en-KE",
        publisher: { "@id": `${absoluteUrl("/")}#organization` }
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
      />
      <HomePage
        initialArticles={articlesResult.data || []}
        initialWire={{ items: latestWire, total: latestWire.length }}
        initialSections={sections}
      />
    </>
  );
}
