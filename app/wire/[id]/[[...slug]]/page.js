import { notFound, permanentRedirect } from "next/navigation";
import ReaderFooter from "@/components/ReaderFooter";
import ReaderTopBar from "@/components/ReaderTopBar";
import { getWireItem } from "@/lib/data";
import { isWireIndexable } from "@/lib/wire";
import { escapeHtml, formatDate, slugify, stripTags, truncate } from "@/lib/shared";
import {
  SITE_NAME,
  absoluteImage,
  absoluteUrl,
  describe,
  isoDate,
  jsonLd,
  wirePath
} from "@/lib/site";

export const dynamic = "force-dynamic";

function readId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) ? id : null;
}

async function loadWire(raw) {
  const id = readId(raw);
  if (id === null) return { id: null, row: null, error: null };

  const { data: row, error } = await getWireItem(id);
  return { id, row, error };
}

function presenter(row) {
  const embedded = row.top_nk_rss_sources ?? row.rss_sources;
  const source = Array.isArray(embedded) ? embedded[0] : embedded;
  const rawCategory = String(source?.category || "News").trim();
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    url: row.url,
    image_url: row.image_url,
    author: row.author,
    published_at: row.published_at,
    source_name: source?.name || "Wire",
    site_url: source?.site_url || null,
    category: rawCategory.charAt(0).toUpperCase() + rawCategory.slice(1)
  };
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const { row } = await loadWire(id);
  if (!row) return { title: "Page not found", robots: { index: false, follow: true } };

  const item = presenter(row);
  const canonical = wirePath(item.id, item.title);
  const description = describe(item);
  const image = item.image_url ? absoluteImage(item.image_url) : undefined;

  return {
    title: `${stripTags(item.title)} | Wire`,
    description,
    alternates: { canonical },
    // The story stays readable and its URL stays permanent either way; only
    // on-beat (Kenya/East Africa) wire copy is put in front of Google. A site
    // that indexes every foreign reprint it can find gets classified as a
    // syndication farm and loses its whole index, so off-beat items stay
    // crawlable-but-unindexed.
    robots: { index: isWireIndexable(item), follow: true },
    openGraph: {
      type: "article",
      title: stripTags(item.title),
      description,
      url: absoluteUrl(canonical),
      siteName: SITE_NAME,
      publishedTime: isoDate(item.published_at) || undefined,
      images: image ? [{ url: image }] : undefined
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: stripTags(item.title),
      description,
      images: image ? [image] : undefined
    }
  };
}

export default async function WirePage({ params }) {
  const { id, slug } = await params;
  const { row, error } = await loadWire(id);
  if (error) throw new Error(error);
  if (!row) notFound();

  if (!Array.isArray(slug) || slug.length !== 1 || slug[0] !== slugify(row.title)) {
    permanentRedirect(wirePath(row.id, row.title));
  }

  const item = presenter(row);
  const canonical = absoluteUrl(wirePath(item.id, item.title));
  const description = describe(item);
  const publisher = stripTags(item.source_name) || "Partner feed";
  const published = isoDate(item.published_at);
  const image = absoluteImage(item.image_url);
  const sourceLink = /^https?:\/\//i.test(item.url || "")
    ? item.url
    : /^https?:\/\//i.test(item.site_url || "")
      ? item.site_url
      : null;

  const paragraphs = String(item.summary || "")
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: truncate(stripTags(item.title), 110),
    description,
    image: [image],
    datePublished: published,
    articleSection: item.category || "News",
    inLanguage: "en-KE",
    author: [{ "@type": "Organization", name: publisher }],
    publisher: {
      "@type": "NewsMediaOrganization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: absoluteUrl("/brand/logo-full.png") }
    },
    isBasedOn: sourceLink || undefined,
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    url: canonical
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
      />
      <ReaderTopBar />

      <main className="max-w-4xl mx-auto px-4 py-6 md:py-8 w-full flex-1">
        <nav
          aria-label="Breadcrumb"
          className="text-xs text-gray-500 mb-4 flex items-center gap-1.5 flex-wrap"
        >
          <a href="/" className="hover:text-red-600 transition">
            Home
          </a>
          <span className="text-gray-300">/</span>
          <span className="text-gray-400">From the Wire</span>
          <span className="text-gray-300">/</span>
          <span className="text-gray-400 truncate max-w-[60vw]">{stripTags(item.title)}</span>
        </nav>

        <article className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          {item.image_url ? (
            <img
              src={item.image_url}
              alt={stripTags(item.title)}
              className="w-full h-56 md:h-80 object-cover bg-slate-100"
            />
          ) : (
            <div className="h-28 md:h-40 bg-brand-navy flex items-center justify-center text-slate-500">
              <i className="fas fa-satellite-dish text-4xl"></i>
            </div>
          )}

          <div className="p-5 md:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-slate-900 text-white text-[11px] font-extrabold px-2.5 py-1 uppercase rounded tracking-wider">
                <i className="fas fa-broadcast-tower mr-1"></i> Wire
              </span>
              <span className="bg-red-600 text-white text-[11px] font-extrabold px-2.5 py-1 uppercase rounded tracking-wider">
                {item.category || "News"}
              </span>
              <span className="text-[11px] font-semibold text-slate-600">{publisher}</span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight mt-3">
              {stripTags(item.title)}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 border-b border-gray-100 pb-4 mt-3">
              <span className="font-semibold text-slate-700">
                {item.author ? `By ${stripTags(item.author)}` : "Wire desk"}
              </span>
              <span className="text-gray-300">•</span>
              <time dateTime={published || ""}>{formatDate(item.published_at)}</time>
            </div>

            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-red-600 mt-5 mb-2">
              Feed excerpt
            </p>
            <div className="wire-summary text-slate-800">
              {paragraphs.length ? (
                paragraphs.map((part, index) => (
                  <p key={index} dangerouslySetInnerHTML={{ __html: escapeHtml(part) }} />
                ))
              ) : (
                <p className="wire-summary-empty">
                  This feed did not supply an excerpt. The full story is available at the original
                  source below.
                </p>
              )}
            </div>

            <div className="border-t border-gray-200 pt-6 mt-6 text-center">
              <p className="wire-attribution">
                Read more at{" "}
                <a href={sourceLink || "#"} target="_blank" rel="noopener noreferrer">
                  {publisher}
                </a>
                .
              </p>
              <p className="text-[11px] text-gray-400 mt-2 leading-relaxed">
                Headline and excerpt supplied by {publisher} via its RSS feed. {SITE_NAME} links to
                the publisher for the full story.
              </p>
              {sourceLink ? (
                <a
                  href={sourceLink}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-block mt-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-lg transition"
                >
                  Continue at {publisher}{" "}
                  <i className="fas fa-arrow-up-right-from-square ml-1"></i>
                </a>
              ) : null}
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100">
              <a href="/" className="text-xs font-bold text-slate-700 hover:text-red-600 transition">
                <i className="fas fa-arrow-left mr-1"></i> Back to headlines
              </a>
            </div>
          </div>
        </article>
      </main>

      <ReaderFooter />
    </>
  );
}
