import { notFound, permanentRedirect } from "next/navigation";
import ReaderFooter from "@/components/ReaderFooter";
import ReaderTopBar from "@/components/ReaderTopBar";
import { getWireItem, getWirePage } from "@/lib/data";
import { isWireIndexable } from "@/lib/wire";
import { categoryPath, escapeHtml, formatDate, slugify, stripTags, truncate } from "@/lib/shared";
import {
  DEFAULT_IMAGE,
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

function WireRail({ items }) {
  return (
    <aside className="min-w-0 space-y-6 lg:sticky lg:top-4 lg:self-start">
      {items.length ? (
        <section aria-labelledby="rail-wire-heading">
          <h2
            id="rail-wire-heading"
            className="border-t-2 border-slate-900 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-900"
          >
            Related news
          </h2>
          <ul className="divide-y divide-gray-100">
            {items.map((item) => (
              <li key={item.id}>
                <a href={wirePath(item.id, item.title)} className="group flex gap-3 py-2.5">
                  <img
                    src={item.image_url || DEFAULT_IMAGE}
                    alt=""
                    loading="lazy"
                    className="h-16 w-20 shrink-0 bg-slate-100 object-cover"
                  />
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-red-600">
                      {item.source_name}
                    </span>
                    <h3 className="line-clamp-2 text-[13px] font-bold leading-[1.25] text-slate-900 transition group-hover:text-red-600">
                      {item.title}
                    </h3>
                    <span className="text-[10px] text-gray-400">
                      {formatDate(item.published_at)}
                    </span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="border-t-2 border-slate-900 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-900">
          Sections
        </h2>
        <ul className="mt-1 divide-y divide-gray-100">
          <li>
            <a
              href="/"
              className="flex items-center justify-between py-2 text-[12px] font-semibold text-slate-800 transition hover:text-red-600"
            >
              Front page
              <i className="fas fa-arrow-right text-[10px] text-gray-400"></i>
            </a>
          </li>
          <li>
            <a
              href={categoryPath("News")}
              className="flex items-center justify-between py-2 text-[12px] font-semibold text-slate-800 transition hover:text-red-600"
            >
              All news
              <i className="fas fa-arrow-right text-[10px] text-gray-400"></i>
            </a>
          </li>
        </ul>
      </section>
    </aside>
  );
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

  const { articles: wireFeed } = await getWirePage({ limit: 8 });
  const railItems = (wireFeed || []).filter((entry) => entry.id !== item.id).slice(0, 6);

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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-10 pt-3 lg:px-5 lg:pt-4">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-gray-500"
        >
          <a href="/" className="transition hover:text-red-600">
            Home
          </a>
          <span className="text-gray-300">/</span>
          <span className="text-gray-400">From the Wire</span>
          <span className="text-gray-300">/</span>
          <span className="max-w-[70vw] truncate text-gray-400">{stripTags(item.title)}</span>
        </nav>

        <div className="mt-3 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10 xl:gap-14">
          <article className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[9.5px] font-bold uppercase tracking-[0.14em]">
              <span className="bg-slate-900 px-2 py-[3px] text-white">
                <i className="fas fa-broadcast-tower mr-1"></i> Wire
              </span>
              <a
                href={categoryPath(item.category || "News")}
                className="bg-red-600 px-2 py-[3px] text-white transition hover:bg-red-700"
              >
                {item.category || "News"}
              </a>
              <span className="h-px w-4 bg-gray-300"></span>
              <span className="text-slate-500">{publisher}</span>
            </div>

            <h1 className="mt-2.5 text-[clamp(27px,3.4vw,42px)] font-black leading-[1.05] tracking-[-0.02em] text-slate-900">
              {stripTags(item.title)}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-gray-200 py-2.5 text-[11px] text-gray-500">
              <span className="font-bold uppercase tracking-[0.06em] text-slate-800">
                {item.author ? `By ${stripTags(item.author)}` : "Wire desk"}
              </span>
              <span className="h-3 w-px bg-gray-300"></span>
              <time dateTime={published || ""}>{formatDate(item.published_at)}</time>
            </div>

            {item.image_url ? (
              <img
                src={item.image_url}
                alt={stripTags(item.title)}
                className="aspect-[16/9] w-full bg-slate-100 object-cover"
              />
            ) : (
              <div className="flex aspect-[16/9] w-full items-center justify-center bg-brand-navy text-slate-500">
                <i className="fas fa-satellite-dish text-4xl"></i>
              </div>
            )}

            <p className="mt-5 text-[9.5px] font-bold uppercase tracking-[0.18em] text-red-600">
              Feed excerpt
            </p>
            <div className="wire-summary mt-1 text-slate-800">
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

            {railItems[0] ? (
              <div className="read-also">
                <span className="read-also-label">Read also</span>{" "}
                <a href={wirePath(railItems[0].id, railItems[0].title)}>
                  {stripTags(railItems[0].title)}
                </a>
              </div>
            ) : null}

            <div className="mt-6 border-t border-gray-200 pt-4">
              <p className="wire-attribution">
                Read more at{" "}
                <a href={sourceLink || "#"} target="_blank" rel="noopener noreferrer">
                  {publisher}
                </a>
                .
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-gray-400">
                Headline and excerpt supplied by {publisher} via its RSS feed. {SITE_NAME} links to
                the publisher for the full story.
              </p>
              {sourceLink ? (
                <a
                  href={sourceLink}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="mt-4 inline-block bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  Continue at {publisher}{" "}
                  <i className="fas fa-arrow-up-right-from-square ml-1"></i>
                </a>
              ) : null}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-3">
              <a
                href="/"
                className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-700 transition hover:text-red-600"
              >
                <i className="fas fa-arrow-left mr-1"></i> Back to headlines
              </a>
              <a
                href={categoryPath(item.category || "News")}
                className="text-[11px] font-bold uppercase tracking-[0.08em] text-red-600 transition hover:text-red-800"
              >
                More in {item.category || "News"} <i className="fas fa-arrow-right ml-1"></i>
              </a>
            </div>
          </article>

          <WireRail items={railItems} />
        </div>
      </main>

      <ReaderFooter />
    </>
  );
}
