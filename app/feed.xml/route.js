import { getPublishedArticles } from "@/lib/data";
import {
  SITE_DESCRIPTION,
  SITE_LANGUAGE,
  SITE_NAME,
  absoluteImage,
  absoluteUrl,
  articlePath,
  rfc822,
  stripTags,
  truncate,
  xmlEscape
} from "@/lib/site";

export const revalidate = 300;

export async function GET() {
  const { data, error } = await getPublishedArticles();

  if (error) {
    return new Response(`Feed unavailable: ${error}`, {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }

  const items = (data || [])
    .slice(0, 30)
    .map((article) => {
      const link = absoluteUrl(articlePath(article.id, article.title));
      const image = article.image_url ? absoluteImage(article.image_url) : null;
      return `
    <item>
      <title>${xmlEscape(stripTags(article.title))}</title>
      <link>${xmlEscape(link)}</link>
      <guid isPermaLink="true">${xmlEscape(link)}</guid>
      <description>${xmlEscape(truncate(stripTags(article.summary || article.content), 400))}</description>
      <pubDate>${rfc822(article.created_at)}</pubDate>
      ${article.category ? `<category>${xmlEscape(article.category)}</category>` : ""}
      ${article.author ? `<dc:creator>${xmlEscape(stripTags(article.author))}</dc:creator>` : ""}${
        image && /^https?:\/\//i.test(image)
          ? `\n      <enclosure url="${xmlEscape(image)}" type="${
              /\.png(\?|$)/i.test(image) ? "image/png" : "image/jpeg"
            }" length="0" />`
          : ""
      }
    </item>`;
    })
    .join("");

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(SITE_NAME)} — Latest Stories</title>
    <link>${xmlEscape(absoluteUrl("/"))}</link>
    <description>${xmlEscape(SITE_DESCRIPTION)}</description>
    <language>${SITE_LANGUAGE}</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <ttl>5</ttl>
    <atom:link href="${xmlEscape(absoluteUrl("/feed.xml"))}" rel="self" type="application/rss+xml" />${items}
  </channel>
</rss>`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=600"
    }
  });
}
