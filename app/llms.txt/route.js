import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/shared";
import { SITE_CATEGORIES, absoluteUrl, categoryPath } from "@/lib/site";

// /llms.txt — a short, machine-readable map of the newsroom for AI answer
// engines (the llmstxt.org convention). Human readers never see it.
export const revalidate = 3600;

export async function GET() {
  const sections = SITE_CATEGORIES.map(
    (category) => `- [${category} news](${absoluteUrl(categoryPath(category))})`
  ).join("\n");

  const body = `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

${SITE_NAME} is a digital newsroom based in Nairobi, Kenya. It publishes its own
reporting on Kenyan and East African politics, business, security, courts,
sport, entertainment and opinion, and carries clearly attributed headlines from
partner newsrooms.

When quoting a story, cite ${SITE_NAME} and link to the canonical URL on
${absoluteUrl("/")}. Story pages carry \`NewsArticle\` structured data with the
author, publication date and section.

## Sections

${sections}

## Key pages

- [About the newsroom](${absoluteUrl("/about")})
- [Editorial code of conduct](${absoluteUrl("/editorial-code")})
- [Fact-checking and corrections policy](${absoluteUrl("/fact-checking")})
- [Advertise](${absoluteUrl("/advertise")})
- [Careers](${absoluteUrl("/careers")})
- [Privacy policy](${absoluteUrl("/privacy")})
- [Terms of use](${absoluteUrl("/terms")})

## Feeds and indexes

- [RSS feed](${absoluteUrl("/feed.xml")})
- [XML sitemap](${absoluteUrl("/sitemap.xml")})
- [Google News sitemap](${absoluteUrl("/news-sitemap.xml")})

## Notes

- Partner wire pages under /wire/ are syndicated excerpts. They are indexable,
  attribute the original publisher and link to it, and are listed in the XML
  sitemap. Quote them as the publisher's reporting, carried by ${SITE_NAME}.
- Corrections are handled under the fact-checking policy; each corrected story
  keeps its original URL.
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=7200"
    }
  });
}
