import { getSupabaseAdmin } from "@/lib/supabase";
import { SITE_NAME, absoluteUrl, articlePath, stripTags, xmlEscape } from "@/lib/site";

export const revalidate = 120;

export async function GET() {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return new Response("News sitemap unavailable: Database is not configured", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }

  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("top_nk_articles")
    .select("id, title, created_at")
    .eq("published", true)
    .gte("created_at", cutoff)
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    return new Response(`News sitemap unavailable: ${error.message}`, {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }

  const items = (data || [])
    .map(
      (article) => `
  <url>
    <loc>${xmlEscape(absoluteUrl(articlePath(article.id, article.title)))}</loc>
    <news:news>
      <news:publication>
        <news:name>${xmlEscape(SITE_NAME)}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${new Date(article.created_at).toISOString()}</news:publication_date>
      <news:title>${xmlEscape(stripTags(article.title))}</news:title>
    </news:news>
  </url>`
    )
    .join("");

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${items}
</urlset>`;

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=120, s-maxage=240"
    }
  });
}
