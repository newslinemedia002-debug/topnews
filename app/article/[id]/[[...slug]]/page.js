import { notFound, permanentRedirect } from "next/navigation";
import ArticleTools from "@/components/ArticleTools";
import ReaderFooter from "@/components/ReaderFooter";
import ReaderTopBar from "@/components/ReaderTopBar";
import { getArticleById, getRelatedArticles } from "@/lib/data";
import {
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
  articlePath,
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

function ArticleBody({ article }) {
  const html = String(article.content || "").trim();
  if (!html) {
    return article.summary ? <p>{stripTags(article.summary)}</p> : null;
  }
  if (/<[a-z][\s\S]*>/i.test(html)) {
    return <div dangerouslySetInnerHTML={{ __html: html }} />;
  }
  return html
    .split(/\n{2,}/)
    .map((part, index) => (
      <p
        key={index}
        dangerouslySetInnerHTML={{ __html: escapeHtml(part).replace(/\n/g, "<br>") }}
      />
    ));
}

function RelatedList({ articles }) {
  if (!articles.length) return null;

  return (
    <section aria-labelledby="related-heading" className="mt-8">
      <h2
        id="related-heading"
        className="text-lg font-bold text-slate-900 border-b-2 border-slate-900 pb-2 mb-4"
      >
        More stories
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {articles.map((item) => (
          <a
            key={item.id}
            href={articlePath(item.id, item.title)}
            className="flex gap-3 bg-white border border-gray-200 rounded-xl p-3 hover:border-red-200 hover:shadow-sm transition group"
          >
            <img
              src={item.image_url || DEFAULT_IMAGE}
              alt=""
              loading="lazy"
              className="w-24 h-20 object-cover rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-600">
                {item.category || "News"}
              </span>
              <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-red-600 transition">
                {item.title}
              </h3>
              <span className="text-[10px] text-gray-400">{formatDate(item.created_at)}</span>
            </div>
          </a>
        ))}
      </div>
    </section>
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

  const { data: related } = await getRelatedArticles(article);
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

      <main className="max-w-5xl mx-auto px-4 py-6 md:py-8 w-full flex-1">
        <nav
          aria-label="Breadcrumb"
          className="text-xs text-gray-500 mb-4 flex items-center gap-1.5 flex-wrap"
        >
          <a href="/" className="hover:text-red-600 transition">
            Home
          </a>
          <span className="text-gray-300">/</span>
          <a
            href={categoryPath(category)}
            className="hover:text-red-600 transition"
          >
            {category}
          </a>
          <span className="text-gray-300">/</span>
          <span className="text-gray-400 truncate max-w-[60vw]">{stripTags(article.title)}</span>
        </nav>

        <article className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-5 md:p-9">
            <span className="bg-red-600 text-white text-[11px] font-extrabold px-2.5 py-1 uppercase rounded tracking-wider">
              {category}
            </span>
            <h1 className="text-2xl md:text-4xl font-extrabold text-slate-900 leading-tight mt-3">
              {stripTags(article.title)}
            </h1>
            {article.summary ? (
              <p className="text-slate-600 text-sm md:text-lg mt-3 leading-relaxed">
                {stripTags(article.summary)}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4 pb-4 border-b border-gray-100 text-xs text-gray-500">
              <span className="font-semibold text-slate-700">
                <i className="far fa-user mr-1"></i> {author}
              </span>
              <span className="text-gray-300">•</span>
              <time dateTime={published || ""}>{formatDate(article.created_at)}</time>
              <span className="text-gray-300">•</span>
              <span>
                <i className="far fa-clock mr-1"></i> {readMinutes(article.content)}
              </span>
              <ArticleTools articleId={article.id} />
            </div>

            <figure className="mt-5">
              <img
                src={article.image_url || DEFAULT_IMAGE}
                alt={stripTags(article.title)}
                className="w-full h-56 md:h-96 object-cover rounded-xl bg-slate-100"
              />
            </figure>

            <div className="article-body mt-6">
              <ArticleBody article={article} />
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <a href="/" className="text-xs font-bold text-slate-700 hover:text-red-600 transition">
                <i className="fas fa-arrow-left mr-1"></i> Back to headlines
              </a>
              <a
                href={categoryPath(category)}
                className="text-xs font-bold text-red-600 hover:text-red-700 transition"
              >
                More in {category} <i className="fas fa-arrow-right ml-1"></i>
              </a>
            </div>
          </div>
        </article>

        <RelatedList articles={related || []} />
      </main>

      <ReaderFooter />
    </>
  );
}
