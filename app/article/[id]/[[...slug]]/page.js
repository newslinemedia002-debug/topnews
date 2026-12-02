import { notFound, permanentRedirect } from "next/navigation";
import ArticleTools from "@/components/ArticleTools";
import ReaderFooter from "@/components/ReaderFooter";
import ReaderTopBar from "@/components/ReaderTopBar";
import { getArticleById, getPublishedArticles, getRelatedArticles } from "@/lib/data";
import {
  articlePath,
  categoryPath,
  escapeHtml,
  formatDate,
  readMinutes,
  slugify,
  stripTags,
  truncate
} from "@/lib/shared";
import {
  DEFAULT_IMAGE,
  SITE_LANGUAGE,
  SITE_NAME,
  absoluteImage,
  absoluteUrl,
  describe,
  isoDate,
  jsonLd
} from "@/lib/site";

export const dynamic = "force-dynamic";

function readId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) ? id : null;
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const articleId = readId(id);
  if (articleId === null) return { title: "Page not found", robots: { index: false, follow: true } };

  const { data: article } = await getArticleById(articleId);
  if (!article) return { title: "Page not found", robots: { index: false, follow: true } };

  const canonical = articlePath(article.id, article.title);
  const description = describe(article);
  const image = absoluteImage(article.image_url);
  const author = stripTags(article.author) || "TNK Desk";
  const published = isoDate(article.created_at);

  return {
    title: stripTags(article.title),
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title: stripTags(article.title),
      description,
      url: absoluteUrl(canonical),
      siteName: SITE_NAME,
      locale: "en_KE",
      images: [{ url: image, alt: stripTags(article.title) }],
      publishedTime: published || undefined,
      modifiedTime: published || undefined,
      section: article.category || "News",
      authors: [author]
    },
    twitter: {
      card: "summary_large_image",
      title: stripTags(article.title),
      description,
      images: [image]
    }
  };
}

// "Read also" blocks break up a long column the way the reference story page
// does: a ruled one-line pointer to another story, dropped after the second
// paragraph and again deeper in the copy.
function readAlsoHtml(item) {
  return `<div class="read-also"><span class="read-also-label">Read also</span> <a href="${escapeHtml(
    articlePath(item.id, item.title)
  )}">${escapeHtml(stripTags(item.title))}</a></div>`;
}

function withInlineReadAlso(html, picks) {
  if (!picks.length) return html;
  let seen = 0;
  return html.replace(/<\/p>/gi, (tag) => {
    seen += 1;
    if (seen === 2 && picks[0]) return `${tag}${readAlsoHtml(picks[0])}`;
    if (seen === 6 && picks[1]) return `${tag}${readAlsoHtml(picks[1])}`;
    return tag;
  });
}

function ReadAlso({ item }) {
  return (
    <div className="read-also">
      <span className="read-also-label">Read also</span>{" "}
      <a href={articlePath(item.id, item.title)}>{stripTags(item.title)}</a>
    </div>
  );
}

function ArticleBody({ article, related = [] }) {
  const html = String(article.content || "").trim();
  const picks = related.slice(0, 2);
  if (!html) {
    return article.summary ? <p>{stripTags(article.summary)}</p> : null;
  }
  if (/<[a-z][\s\S]*>/i.test(html)) {
    return <div dangerouslySetInnerHTML={{ __html: withInlineReadAlso(html, picks) }} />;
  }
  const nodes = [];
  html.split(/\n{2,}/).forEach((part, index) => {
    nodes.push(
      <p
        key={`p-${index}`}
        dangerouslySetInnerHTML={{ __html: escapeHtml(part).replace(/\n/g, "<br>") }}
      />
    );
    if (index === 1 && picks[0]) nodes.push(<ReadAlso key="read-also-0" item={picks[0]} />);
    if (index === 5 && picks[1]) nodes.push(<ReadAlso key="read-also-1" item={picks[1]} />);
  });
  return nodes;
}

// The right-hand rail: a flat ruled list, no cards, no shadows, so the wide
// desktop layout reads like a printed page rather than a stack of panels.
function StoryRail({ articles, category }) {
  return (
    <aside className="min-w-0 space-y-6 lg:sticky lg:top-4 lg:self-start">
      {articles.length ? (
        <section aria-labelledby="rail-related-heading">
          <h2
            id="rail-related-heading"
            className="border-t-2 border-slate-900 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-900"
          >
            Related news
          </h2>
          <ul className="divide-y divide-gray-100">
            {articles.map((item) => (
              <li key={item.id}>
                <a href={articlePath(item.id, item.title)} className="group flex gap-3 py-2.5">
                  <img
                    src={item.image_url || DEFAULT_IMAGE}
                    alt=""
                    loading="lazy"
                    className="h-16 w-20 shrink-0 bg-slate-100 object-cover"
                  />
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-red-600">
                      {item.category || category}
                    </span>
                    <h3 className="line-clamp-2 text-[13px] font-bold leading-[1.25] text-slate-900 transition group-hover:text-red-600">
                      {item.title}
                    </h3>
                    <span className="text-[10px] text-gray-400">
                      {formatDate(item.created_at)}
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
              href={categoryPath(category)}
              className="flex items-center justify-between py-2 text-[12px] font-semibold text-slate-800 transition hover:text-red-600"
            >
              All {category} news
              <i className="fas fa-arrow-right text-[10px] text-gray-400"></i>
            </a>
          </li>
        </ul>
      </section>
    </aside>
  );
}

export default async function ArticlePage({ params }) {
  const { id, slug } = await params;
  const articleId = readId(id);
  if (articleId === null) notFound();

  const { data: article, error } = await getArticleById(articleId);
  if (error) throw new Error(error);
  if (!article) notFound();

  // One canonical URL per story: an id with the wrong (or missing) slug is
  // permanently redirected instead of serving a duplicate.
  const expectedSlug = slugify(article.title);
  if (!Array.isArray(slug) || slug.length !== 1 || slug[0] !== expectedSlug) {
    permanentRedirect(articlePath(article.id, article.title));
  }

  // Same-section stories first; when the section is thin, top the rail up with
  // the latest newsroom copy so the sidebar is never half empty.
  const { data: related } = await getRelatedArticles(article, 6);
  let railStories = related || [];
  if (railStories.length < 4) {
    const { data: latest } = await getPublishedArticles();
    const seen = new Set(railStories.map((item) => item.id));
    railStories = railStories.concat(
      (latest || [])
        .filter((item) => item.id !== article.id && !seen.has(item.id))
        .slice(0, 6 - railStories.length)
    );
  }
  const canonical = absoluteUrl(articlePath(article.id, article.title));
  const image = absoluteImage(article.image_url);
  const published = isoDate(article.created_at);
  const category = article.category || "News";
  const author = stripTags(article.author) || "TNK Desk";
  const description = describe(article);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    headline: truncate(stripTags(article.title), 110),
    description,
    image: [image],
    datePublished: published,
    dateModified: published,
    author: [{ "@type": "Person", name: author }],
    publisher: { "@type": "NewsMediaOrganization", name: SITE_NAME, url: absoluteUrl("/") },
    articleSection: category,
    inLanguage: SITE_LANGUAGE,
    isAccessibleForFree: true,
    url: canonical
  };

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
      },
      { "@type": "ListItem", position: 3, name: stripTags(article.title), item: canonical }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbs) }}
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
          <a href={categoryPath(category)} className="transition hover:text-red-600">
            {category}
          </a>
          <span className="text-gray-300">/</span>
          <span className="max-w-[70vw] truncate text-gray-400">{stripTags(article.title)}</span>
        </nav>

        <div className="mt-3 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10 xl:gap-14">
          <article className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[9.5px] font-bold uppercase tracking-[0.14em]">
              <a
                href={categoryPath(category)}
                className="bg-red-600 px-2 py-[3px] text-white transition hover:bg-red-700"
              >
                {category}
              </a>
              <span className="h-px w-4 bg-gray-300"></span>
              <span className="text-slate-500">{formatDate(article.created_at)}</span>
            </div>

            <h1 className="mt-2.5 text-[clamp(27px,3.4vw,42px)] font-black leading-[1.05] tracking-[-0.02em] text-slate-900">
              {stripTags(article.title)}
            </h1>

            {article.summary ? (
              <p className="mt-2.5 max-w-[66ch] text-[15px] leading-[1.5] text-slate-600 md:text-[17px]">
                {stripTags(article.summary)}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-gray-200 py-2.5 text-[11px] text-gray-500">
              <span className="font-bold uppercase tracking-[0.06em] text-slate-800">
                By {author}
              </span>
              <span className="h-3 w-px bg-gray-300"></span>
              <time dateTime={published || ""}>{formatDate(article.created_at)}</time>
              <span className="h-3 w-px bg-gray-300"></span>
              <span>
                <i className="far fa-clock mr-1"></i>
                {readMinutes(article.content)}
              </span>
              <ArticleTools articleId={article.id} />
            </div>

            <figure className="m-0">
              <img
                src={article.image_url || DEFAULT_IMAGE}
                alt={stripTags(article.title)}
                className="aspect-[16/9] w-full bg-slate-100 object-cover"
              />
            </figure>

            <div className="article-body mt-5">
              <ArticleBody article={article} related={railStories} />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-3">
              <a
                href="/"
                className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-700 transition hover:text-red-600"
              >
                <i className="fas fa-arrow-left mr-1"></i> Back to headlines
              </a>
              <a
                href={categoryPath(category)}
                className="text-[11px] font-bold uppercase tracking-[0.08em] text-red-600 transition hover:text-red-800"
              >
                More in {category} <i className="fas fa-arrow-right ml-1"></i>
              </a>
            </div>
          </article>

          <StoryRail articles={railStories} category={category} />
        </div>
      </main>

      <ReaderFooter />
    </>
  );
}
