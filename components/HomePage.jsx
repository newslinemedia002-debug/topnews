"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FALLBACK_IMAGE,
  SITE_CATEGORIES,
  WIRE_PAGE_SIZE,
  articlePath,
  categoryPath,
  formatDate,
  normalizeArticle,
  wirePath,
  wireTimeAgo
} from "@/lib/shared";

function onImageError(event) {
  event.currentTarget.onerror = null;
  event.currentTarget.src = FALLBACK_IMAGE;
}

function fullDate() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

// Shapes a wire (RSS) row like a homepage story so the lead, feed and
// "Most Read" column keep working before the newsroom publishes anything.
function wireStory(item) {
  return {
    id: `wire-${item.id}`,
    wireId: item.id,
    href: wirePath(item.id, item.title),
    title: item.title,
    summary: item.summary || "",
    category: item.category,
    image: item.image_url || FALLBACK_IMAGE,
    author: item.source_name,
    date: formatDate(item.published_at),
    readTime: "Wire",
    isWire: true
  };
}

export default function HomePage({
  mode = "home",
  initialArticles = [],
  initialWire = { items: [], total: 0 },
  initialSections = [],
  initialFeed = null,
  initialCategory = null
}) {
  const isCategoryPage = mode === "category" && Boolean(initialCategory);
  const [articles, setArticles] = useState(() => initialArticles.map(normalizeArticle));
  const [articlesState, setArticlesState] = useState(initialArticles.length ? "ready" : "loading");
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState([]);
  const [account, setAccount] = useState(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [dateLabel, setDateLabel] = useState("");
  const [notice, setNotice] = useState("");
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [authModal, setAuthModal] = useState({ open: false, tab: "login" });
  const [mobileSearchHidden, setMobileSearchHidden] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pollVoted, setPollVoted] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterMsg, setNewsletterMsg] = useState("");
  const [heroIndex, setHeroIndex] = useState(0);

  // The scrolling feed behind a section page and behind search results.
  const [feed, setFeed] = useState(() => ({
    items: initialFeed?.items || [],
    total: initialFeed?.total || 0,
    page: 1,
    state: initialFeed ? "ready" : "loading",
    loadingMore: false
  }));

  const hasArticles = useRef(initialArticles.length > 0);
  const feedToken = useRef(0);
  const firstQueryRun = useRef(true);
  const sentinelRef = useRef(null);
  const loadingMoreRef = useRef(false);
  const lastLoadAt = useRef(0);
  const userScrolled = useRef(false);

  // --- DATA ---

  const loadArticles = useCallback(async (showLoading) => {
    if (showLoading) setArticlesState("loading");
    try {
      const res = await fetch("/api/articles");
      if (!res.ok) throw new Error(`API responded with status ${res.status}`);
      const rows = await res.json();
      const next = Array.isArray(rows) ? rows.map(normalizeArticle) : [];
      setArticles(next);
      hasArticles.current = next.length > 0;
      setArticlesState("ready");
    } catch (err) {
      console.error("Failed to load articles:", err);
      if (!hasArticles.current) setArticlesState("error");
    }
  }, []);

  const loadFeed = useCallback(
    async (page, append = false) => {
      const token = ++feedToken.current;
      if (append) loadingMoreRef.current = true;
      setFeed((f) => ({ ...f, state: append ? f.state : "loading", page, loadingMore: append }));

      const params = new URLSearchParams({ limit: WIRE_PAGE_SIZE, page });
      if (isCategoryPage) params.set("category", initialCategory);
      else if (query.trim()) params.set("q", query.trim());

      try {
        const res = await fetch(`/api/rss?${params.toString()}`);
        if (!res.ok) throw new Error(`Wire API responded with status ${res.status}`);
        const data = await res.json();
        if (token !== feedToken.current) return;
        loadingMoreRef.current = false;
        setFeed((f) => ({
          ...f,
          items: page === 1 ? data.articles : f.items.concat(data.articles),
          total: data.total,
          state: "ready",
          page,
          loadingMore: false
        }));
      } catch (err) {
        if (token !== feedToken.current) return;
        console.error("Failed to load wire articles:", err);
        loadingMoreRef.current = false;
        setFeed((f) => ({ ...f, state: "error", page, loadingMore: false }));
      }
    },
    [initialCategory, isCategoryPage, query]
  );

  useEffect(() => {
    setMounted(true);
    setDateLabel(fullDate());

    try {
      const stored = JSON.parse(localStorage.getItem("mln_saved_articles") || "[]");
      if (Array.isArray(stored)) setSaved(stored);
    } catch {
      setSaved([]);
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("access") === "staff-only") {
      setNotice("You are signed in with a reader account");
      params.delete("access");
      const q = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${q ? `?${q}` : ""}`);
    }

    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) return;
        const data = await res.json();
        if (data?.role !== "user") setAccount({ ...data.account, role: data.role });
      } catch {
        setAccount(null);
      }
    })();

    loadArticles(false);
  }, [loadArticles]);

  useEffect(() => {
    if (firstQueryRun.current) {
      firstQueryRun.current = false;
      return undefined;
    }
    if (isCategoryPage || !query.trim()) return undefined;
    const timer = setTimeout(() => loadFeed(1), 350);
    return () => clearTimeout(timer);
  }, [query, loadFeed, isCategoryPage]);

  useEffect(() => {
    document.body.style.overflow = authModal.open || showSavedModal ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [authModal.open, showSavedModal]);

  // --- DERIVED ---

  const needle = query.trim().toLowerCase();
  const searching = needle !== "";
  // A section page or a search replaces the front page with one scrolling feed.
  // The homepage itself never auto-loads: each section ends in a "View all" link.
  const feedActive = isCategoryPage || searching;

  const siteStories = useMemo(
    () =>
      articles.map((article) => ({
        ...article,
        href: articlePath(article.id, article.title),
        isWire: false
      })),
    [articles]
  );

  const latestWire = useMemo(() => (initialWire.items || []).map(wireStory), [initialWire.items]);

  const feedStories = useMemo(() => {
    const wireStories = feed.items.map(wireStory);
    if (isCategoryPage) {
      return siteStories.filter((story) => story.category === initialCategory).concat(wireStories);
    }
    if (!searching) return [];
    const matches = siteStories.filter((story) =>
      `${story.title} ${story.summary} ${story.category}`.toLowerCase().includes(needle)
    );
    return matches.concat(wireStories);
  }, [feed.items, initialCategory, isCategoryPage, needle, searching, siteStories]);

  // Until the newsroom publishes its own stories the live wire carries the
  // front page, so the lead and the ticker are never empty.
  const frontPool = siteStories.length
    ? siteStories
    : isCategoryPage
      ? feed.items.map(wireStory)
      : latestWire;

  const storyPool = frontPool.slice(0, 5);
  const lead = storyPool.length ? storyPool[heroIndex % storyPool.length] : null;
  const subs = lead ? storyPool.filter((story) => story.id !== lead.id).slice(0, 3) : [];
  const mostRead = frontPool.slice(0, 4);
  const savedArticles = articles.filter((article) => saved.includes(article.id));

  const tickerStories = frontPool.slice(0, 6);

  const categoryHref = (value) => categoryPath(value);

  // Rotate the lead story and the breaking ticker so the front page keeps
  // changing with the news cycle instead of freezing on the first headline.
  useEffect(() => {
    if (storyPool.length < 2) return undefined;
    const timer = setInterval(() => setHeroIndex((index) => index + 1), 12000);
    return () => clearInterval(timer);
  }, [storyPool.length]);

  // Infinite scroll belongs to the section pages: the feed loads the next page
  // when the tail of the list comes into view, no "load more" button needed.
  useEffect(() => {
    if (!feedActive) return undefined;
    const node = sentinelRef.current;
    if (!node) return undefined;
    // Only a real gesture arms the loader. Browsers keep a page pinned to the
    // bottom while content grows, so auto-loading on intersection alone can
    // fetch the whole wire in one go.
    const arm = () => {
      userScrolled.current = true;
    };

    const maybeLoad = () => {
      if (!userScrolled.current) return;
      if (loadingMoreRef.current) return;
      if (feed.items.length >= feed.total) return;
      if (Date.now() - lastLoadAt.current < 500) return;
      const rect = node.getBoundingClientRect();
      if (rect.top > window.innerHeight + 600) return;
      userScrolled.current = false;
      lastLoadAt.current = Date.now();
      loadFeed(feed.page + 1, true);
    };

    window.addEventListener("wheel", arm, { passive: true });
    window.addEventListener("touchmove", arm, { passive: true });
    window.addEventListener("keydown", arm);
    window.addEventListener("scroll", maybeLoad, { passive: true });
    return () => {
      window.removeEventListener("wheel", arm);
      window.removeEventListener("touchmove", arm);
      window.removeEventListener("keydown", arm);
      window.removeEventListener("scroll", maybeLoad);
    };
  }, [feedActive, loadFeed, feed.page, feed.items.length, feed.total]);

  // --- HANDLERS ---

  const toggleSave = (event, id) => {
    event.preventDefault();
    event.stopPropagation();
    const next = saved.includes(id) ? saved.filter((item) => item !== id) : [...saved, id];
    setSaved(next);
    localStorage.setItem("mln_saved_articles", JSON.stringify(next));
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // The cookie clears server-side; the UI resets either way.
    }
    setAccount(null);
    setNotice("");
    setAccountMenuOpen(false);
  };

  const applySession = (data) => {
    const next = data?.account ? { ...data.account, role: data.role } : null;
    setAccount(next);
    return next;
  };

  const roleLabel = account
    ? account.role === "administrator"
      ? "Administrator"
      : account.role === "editor"
        ? "Editor"
        : "Reader"
    : "";

  const isStaff = account?.role === "editor" || account?.role === "administrator";

  return (
    <>
      {/* TOP UTILITY BAR */}
      <div className="bg-brand-navy text-slate-300 text-xs py-2 px-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <div className="hidden sm:flex items-center space-x-4 text-slate-400">
            <span className="hidden md:inline">
              <i className="far fa-calendar-alt mr-1"></i> {dateLabel || "Today"}
            </span>
            <span>
              <i className="fas fa-map-marker-alt text-red-500 mr-1"></i> Nairobi, Kenya
            </span>
          </div>

          <div className="flex items-center space-x-4 shrink-0 text-slate-400 ml-auto">
            <button
              type="button"
              onClick={() => setShowSavedModal(true)}
              className="hover:text-white transition flex items-center space-x-1"
            >
              <i className="fas fa-bookmark text-red-500"></i>
              <span>Saved ({saved.length})</span>
            </button>

            {account ? (
              <div className="flex relative items-center border-l border-slate-700 pl-4">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((open) => !open)}
                  className="flex items-center space-x-1.5 hover:text-white transition font-semibold py-1"
                >
                  <i className="fas fa-user-circle text-red-500"></i>
                  <span className="text-slate-200 max-w-[110px] truncate">
                    {account.name || account.email}
                  </span>
                  <span
                    className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                      account.role === "administrator"
                        ? "bg-red-600 text-white"
                        : account.role === "editor"
                          ? "bg-emerald-500 text-white"
                          : "bg-slate-700 text-slate-200"
                    }`}
                  >
                    {roleLabel}
                  </span>
                  <i className="fas fa-chevron-down text-[9px] text-slate-400"></i>
                </button>

                {accountMenuOpen ? (
                  <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-lg shadow-xl border border-gray-200 text-slate-800 z-50 overflow-hidden">
                    <div className="px-3 py-2.5 border-b border-gray-100">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {account.name || "Reader account"}
                      </p>
                      <p className="text-[10px] text-gray-500 truncate mt-0.5">{account.email}</p>
                    </div>
                    {isStaff ? (
                      <a
                        href="/editor"
                        className="flex items-center space-x-2 px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition"
                      >
                        <i className="fas fa-pen-nib text-emerald-600 w-4"></i>
                        <span>Newsroom</span>
                      </a>
                    ) : null}
                    {account.role === "administrator" ? (
                      <a
                        href="/administrator"
                        className="flex items-center space-x-2 px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition"
                      >
                        <i className="fas fa-user-shield text-red-600 w-4"></i>
                        <span>Administrator Console</span>
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setShowSavedModal(true);
                      }}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition text-left"
                    >
                      <i className="fas fa-bookmark text-red-500 w-4"></i>
                      <span>Saved articles</span>
                    </button>
                    <button
                      type="button"
                      onClick={logout}
                      className="w-full flex items-center space-x-2 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition text-left border-t border-gray-100"
                    >
                      <i className="fas fa-sign-out-alt w-4"></i>
                      <span>Sign out</span>
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="flex items-center space-x-2 border-l border-slate-700 pl-4">
                <button
                  type="button"
                  onClick={() => setAuthModal({ open: true, tab: "login" })}
                  className="hover:text-white transition font-semibold"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModal({ open: true, tab: "signup" })}
                  className="bg-red-600 hover:bg-red-700 text-white font-semibold px-3 py-1 rounded transition"
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MAIN HEADER */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-5 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center justify-between w-full md:w-auto">
            <a href="/" className="flex items-center space-x-2 group text-left">
              <img
                src="/brand/logo-mark.png"
                alt=""
                width={512}
                height={353}
                className="h-16 w-auto object-contain shrink-0"
              />
              <div>
                <span className="text-2xl font-black tracking-tight text-slate-900">
                  Top News<span className="text-red-600"> Kenya</span>
                </span>
                <span className="block text-[10px] font-semibold text-gray-500 tracking-wider uppercase">
                  Truth • Depth • Clarity
                </span>
              </div>
            </a>
            <button
              type="button"
              onClick={() => setMobileSearchHidden((hidden) => !hidden)}
              className="md:hidden text-gray-600 hover:text-red-600 text-xl p-2"
              aria-label="Toggle search"
            >
              <i className="fas fa-search"></i>
            </button>
          </div>

          <div
            className={`w-full md:w-1/3 relative ${mobileSearchHidden ? "hidden md:block" : ""}`}
          >
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search Kenyan news, politics, business..."
              className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent shadow-sm"
            />
            <i className="fas fa-search absolute left-3 top-3 text-gray-400 text-sm"></i>
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 text-sm"
                aria-label="Clear search"
              >
                <i className="fas fa-times-circle"></i>
              </button>
            ) : null}
          </div>

          <div className="hidden lg:flex items-center space-x-4 bg-slate-50 border border-slate-200 p-2.5 rounded-lg text-xs">
            <div className="flex items-center space-x-2 border-r border-gray-200 pr-3">
              <i className="fas fa-sun text-amber-500 text-xl"></i>
              <div>
                <div className="font-bold text-slate-800">26°C Nairobi</div>
                <div className="text-gray-500">Mostly Sunny</div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-600"></span>
              </span>
              <span className="font-bold text-slate-800 uppercase tracking-wide text-[11px]">
                Live Newsdesk
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* NAVIGATION BAR */}
      <nav className="bg-brand-navy text-white sticky top-0 z-40 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
          <div className="flex items-center space-x-1 md:space-x-2 overflow-x-auto py-2.5 scrollbar-none font-medium text-xs md:text-sm whitespace-nowrap">
            <Link
              href="/"
              prefetch={false}
              aria-current={!isCategoryPage ? "page" : undefined}
              className={`px-3 py-1.5 rounded-md transition ${
                !isCategoryPage
                  ? "bg-red-600 text-white font-bold"
                  : "text-slate-300 hover:text-white hover:bg-slate-800"
              }`}
            >
              Home
            </Link>
            {SITE_CATEGORIES.map((item) => (
              <Link
                key={item}
                href={categoryHref(item)}
                prefetch={false}
                aria-current={item === initialCategory ? "page" : undefined}
                className={`px-3 py-1.5 rounded-md transition ${
                  item === initialCategory
                    ? "bg-red-600 text-white font-bold"
                    : "text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                {item}
              </Link>
            ))}
          </div>
          <div className="hidden md:flex items-center space-x-2 border-l border-slate-700 pl-4 py-2 text-xs text-amber-400 font-semibold shrink-0">
            <i className="fas fa-fire"></i>
            <span>2026 Trends</span>
          </div>
        </div>
      </nav>

      {/* BREAKING TICKER — TV-style crawl under the section nav */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-stretch">
          <span className="bg-red-600 text-white font-extrabold text-[11px] tracking-wider uppercase px-4 flex items-center shrink-0">
            <i className="fas fa-bolt mr-1.5"></i> Breaking
          </span>
          <div className="ticker-fade flex-1 overflow-hidden">
            {tickerStories.length ? (
              <div className="ticker-track">
                {[0, 1].map((copy) => (
                  <div
                    key={copy}
                    className="flex items-center shrink-0"
                    aria-hidden={copy === 1 ? "true" : undefined}
                  >
                    {tickerStories.map((story) => (
                      <a
                        key={`${copy}-${story.id}`}
                        href={story.href}
                        className="flex items-center space-x-2 px-5 py-2.5 text-xs whitespace-nowrap hover:text-red-600 transition"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0"></span>
                        <span className="font-semibold text-slate-800">{story.title}</span>
                        <span className="text-gray-400">
                          — {story.author || (story.isWire ? "Wire" : "TNK Desk")}
                        </span>
                      </a>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-4 py-2.5 text-xs text-gray-500">
                {articlesState === "error" ? "Headlines unavailable right now" : "Loading headlines..."}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 py-6 flex-1 w-full" style={{ overflowAnchor: "none" }}>
        {notice ? (
          <div className="bg-amber-50 border-l-4 border-amber-500 p-4 mb-6 rounded-r-lg flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-slate-800">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="text-xs text-amber-700 hover:text-amber-900 font-bold shrink-0"
            >
              <i className="fas fa-times mr-1"></i> Dismiss
            </button>
          </div>
        ) : null}

        {searching ? (
          <div className="bg-red-50 border-l-4 border-red-600 p-4 mb-6 rounded-r-lg flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <i className="fas fa-magnifying-glass text-red-600"></i>
              <span className="text-sm font-semibold text-slate-800">
                Search results for{" "}
                <span className="text-red-600 font-bold">&ldquo;{query.trim()}&rdquo;</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-xs bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700 transition"
            >
              Clear Search
            </button>
          </div>
        ) : null}

        {/* HERO */}
        {!feedActive && lead ? (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
            <a
              href={lead.href}
              className="lg:col-span-2 relative group overflow-hidden rounded-xl shadow-lg bg-black cursor-pointer min-h-[360px] md:min-h-[420px] flex flex-col justify-end"
            >
              <img
                src={lead.image}
                alt={lead.title}
                onError={onImageError}
                className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-105 transition duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/60 to-transparent"></div>
              <div className="relative p-6 md:p-8 z-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="bg-red-600 text-white text-xs font-extrabold px-3 py-1 uppercase rounded tracking-wider">
                    Top Story
                  </span>
                  <span className="bg-white/15 backdrop-blur text-white text-[11px] font-bold px-2.5 py-1 rounded uppercase tracking-wider">
                    {lead.category}
                  </span>
                  {lead.isWire ? (
                    <span className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider">
                      <i className="fas fa-circle text-[6px] mr-1"></i> Live wire
                    </span>
                  ) : null}
                </div>
                <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold text-white mt-3 leading-tight hover:text-red-400 transition">
                  {lead.title}
                </h1>
                <p className="text-slate-300 text-sm md:text-base mt-2 line-clamp-2 max-w-2xl">
                  {lead.summary}
                </p>
                <div className="flex items-center space-x-4 mt-4 text-xs text-slate-400">
                  <span>
                    <i className="far fa-clock mr-1"></i> {lead.date}
                  </span>
                  <span>
                    <i className="far fa-user mr-1"></i> {lead.author || "TNK Desk"}
                  </span>
                </div>
              </div>
            </a>

            <div className="flex flex-col gap-4">
              {subs.map((article) => (
                <a
                  key={article.id}
                  href={article.href}
                  className="flex bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition group h-[120px]"
                >
                  <img
                    src={article.image}
                    onError={onImageError}
                    className="w-28 sm:w-32 h-full object-cover group-hover:scale-105 transition duration-300"
                    alt=""
                  />
                  <div className="p-3 flex flex-col justify-between flex-1">
                    <div>
                      <span className="text-[10px] font-extrabold text-red-600 uppercase tracking-wider">
                        {article.category}
                      </span>
                      <h2 className="text-xs font-bold text-slate-900 group-hover:text-red-600 transition line-clamp-2 mt-0.5 leading-snug">
                        {article.title}
                      </h2>
                    </div>
                    <div className="text-[10px] text-gray-400 flex justify-between items-center">
                      <span>{article.date}</span>
                      <span className="text-red-600 font-semibold group-hover:underline">Read →</span>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </section>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* FEED */}
          <section className="lg:col-span-2 space-y-6">
            {!feedActive ? (
              <>
                {initialSections.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-200">
                    <i className="fas fa-satellite-dish text-5xl text-gray-300 mb-3"></i>
                    <h2 className="text-lg font-bold text-gray-700">Gathering today&apos;s sections</h2>
                    <p className="text-sm text-gray-500 mt-1">
                      Partner feeds are still syncing. Fresh headlines appear here as they land.
                    </p>
                  </div>
                ) : null}

                {initialSections.map((section) => (
                  <div key={section.category}>
                    <div className="flex items-end justify-between border-b-2 border-slate-900 pb-2.5 mb-4">
                      <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                        <span className="w-3 h-6 bg-red-600 rounded-sm"></span>
                        <span>{section.category}</span>
                      </h2>
                      <Link
                        href={categoryHref(section.category)}
                        prefetch={false}
                        className="text-[11px] font-bold text-red-600 hover:text-red-800 uppercase tracking-wider flex items-center space-x-1 group"
                      >
                        <span>View all</span>
                        <i className="fas fa-arrow-right text-[9px] transition-transform group-hover:translate-x-0.5"></i>
                      </Link>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {section.items.map((item) => (
                        <a
                          key={item.id}
                          href={wirePath(item.id, item.title)}
                          className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition group flex flex-col"
                        >
                          <div className="h-36 overflow-hidden bg-slate-100">
                            <img
                              src={item.image_url || FALLBACK_IMAGE}
                              alt=""
                              loading="lazy"
                              onError={onImageError}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                          </div>
                          <div className="p-3.5 flex flex-col flex-1">
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                              <span className="text-red-600">{section.category}</span>
                              <span className="text-gray-400 font-semibold normal-case tracking-normal">
                                {mounted ? wireTimeAgo(item.published_at) : ""}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2 mt-1 group-hover:text-red-600 transition">
                              {item.title}
                            </h3>
                            <p className="text-[11px] text-gray-500 mt-1 line-clamp-2 leading-relaxed">
                              {item.summary || ""}
                            </p>
                            <div className="mt-auto pt-2 text-[10px] font-semibold text-slate-500 truncate">
                              <i className="fas fa-broadcast-tower mr-1 text-gray-400"></i>
                              {item.source_name}
                            </div>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            ) : null}

            {feedActive ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-900 pb-3">
                  <h1 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
                    <span className="w-3 h-6 bg-red-600 rounded-sm"></span>
                    <span>{isCategoryPage ? `${initialCategory} News` : "Search Results"}</span>
                  </h1>
                  <div className="text-xs text-gray-500 font-medium">
                    {feed.state === "ready" && feed.total > 0
                      ? `${feed.total} ${feed.total === 1 ? "story" : "stories"}`
                      : ""}
                  </div>
                </div>

                <p className="text-xs text-gray-500 -mt-2">
                  {isCategoryPage
                    ? `Every ${initialCategory.toLowerCase()} story from the newsroom and partner wires, newest first.`
                    : "Latest headlines matching your search."}
                </p>

                <div className="space-y-4">
                  {feed.state === "loading" ? (
                    <div className="bg-white p-10 rounded-xl shadow-sm border border-gray-200 text-center">
                      <i className="fas fa-circle-notch fa-spin text-4xl text-red-600 mb-3"></i>
                      <h3 className="text-base font-bold text-gray-700">Loading stories...</h3>
                      <p className="text-xs text-gray-500 mt-1">Fetching the latest headlines.</p>
                    </div>
                  ) : null}

                  {feed.state === "error" ? (
                    <div className="bg-white p-10 rounded-xl shadow-sm border border-gray-200 text-center">
                      <i className="fas fa-triangle-exclamation text-4xl text-red-600 mb-3"></i>
                      <h3 className="text-base font-bold text-gray-700">Could not load stories</h3>
                      <p className="text-xs text-gray-500 mt-1">
                        The news server is unreachable right now.
                      </p>
                      <button
                        type="button"
                        onClick={() => loadFeed(1)}
                        className="mt-4 bg-red-600 text-white text-xs px-4 py-2 rounded-lg hover:bg-red-700 transition"
                      >
                        Retry
                      </button>
                    </div>
                  ) : null}

                  {feed.state === "ready" && feedStories.length === 0 ? (
                    <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-200">
                      <i className="fas fa-newspaper text-5xl text-gray-300 mb-3"></i>
                      <h3 className="text-lg font-bold text-gray-700">
                        {isCategoryPage
                          ? `No ${initialCategory.toLowerCase()} stories yet`
                          : "No stories match your search"}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        {isCategoryPage
                          ? "Partner wires fill this section as new stories arrive."
                          : "Try a different word or a shorter phrase."}
                      </p>
                      <a
                        href="/"
                        className="inline-block mt-4 bg-red-600 text-white text-xs px-4 py-2 rounded-lg hover:bg-red-700 transition"
                      >
                        Back to the front page
                      </a>
                    </div>
                  ) : null}

              {feed.state === "ready"
                ? feedStories.map((story) => {
                    const isSaved = !story.isWire && saved.includes(story.id);
                    const href = story.href;
                    return (
                      <article
                        key={story.id}
                        className="bg-white p-4 md:p-5 rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition flex flex-col sm:flex-row gap-4 group"
                      >
                        <a
                          href={href}
                          className="w-full sm:w-48 h-36 shrink-0 block rounded-lg overflow-hidden"
                        >
                          <img
                            src={story.image}
                            alt={story.title}
                            loading="lazy"
                            onError={onImageError}
                            className="w-full h-full object-cover group-hover:brightness-95 transition"
                          />
                        </a>
                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-center mb-1.5">
                              <a
                                href={href}
                                className="text-[11px] font-extrabold text-red-600 uppercase tracking-wider bg-red-50 px-2 py-0.5 rounded hover:bg-red-100 transition"
                              >
                                {story.category}
                              </a>
                              {story.isWire ? (
                                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                                  Wire
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(event) => toggleSave(event, story.id)}
                                  className="text-gray-400 hover:text-red-600 text-sm transition"
                                  title={isSaved ? "Remove Bookmark" : "Save Article"}
                                >
                                  <i
                                    className={`${isSaved ? "fas text-red-600" : "far"} fa-bookmark`}
                                  ></i>
                                </button>
                              )}
                            </div>
                            <h3 className="text-base md:text-lg font-bold text-slate-900 leading-snug line-clamp-2">
                              <a href={href} className="hover:text-red-600 transition">
                                {story.title}
                              </a>
                            </h3>
                            <p className="text-gray-600 text-xs md:text-sm mt-1.5 line-clamp-2 leading-relaxed">
                              {story.summary}
                            </p>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-gray-400 mt-3 pt-2 border-t border-gray-100">
                            <span className="font-medium text-slate-600">
                              <i className="far fa-user mr-1"></i> {story.author || "TNK Desk"}
                            </span>
                            <div className="space-x-3">
                              <span>
                                <i className="far fa-clock mr-1"></i> {story.readTime}
                              </span>
                              <span>{story.date}</span>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })
                : null}
            </div>

              <div ref={sentinelRef} className="h-2" aria-hidden="true"></div>
              <div className="mt-2 text-center" aria-live="polite">
                {feed.loadingMore ? (
                  <p className="text-[11px] text-gray-400">
                    <i className="fas fa-circle-notch fa-spin mr-1"></i> Loading more stories...
                  </p>
                ) : feedStories.length > 0 && feed.items.length >= feed.total ? (
                  <p className="text-[11px] text-gray-400">
                    All {feed.total} story(ies) in {isCategoryPage ? initialCategory : "this search"} shown.
                  </p>
                ) : null}
              </div>
              </>
            ) : null}
          </section>

          {/* SIDEBAR */}
          <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
            <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
              <h3 className="text-base font-bold text-slate-900 border-b-2 border-red-600 pb-2 mb-4 flex items-center justify-between">
                <span>
                  <i className="fas fa-fire text-red-600 mr-2"></i> Most Read
                </span>
                <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
                  Today
                </span>
              </h3>
              <div className="space-y-4">
                {mostRead.map((story, index) => (
                  <a
                    key={story.id}
                    href={story.href}
                    className="flex items-start space-x-3 group"
                  >
                    <span className="text-2xl font-black text-slate-300 group-hover:text-red-600 transition w-6 shrink-0">
                      0{index + 1}
                    </span>
                    <div>
                      <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider">
                        {story.category}
                      </span>
                      <h4 className="text-xs font-bold text-slate-800 group-hover:text-red-600 transition line-clamp-2 leading-snug">
                        {story.title}
                      </h4>
                    </div>
                  </a>
                ))}
                {mostRead.length === 0 ? (
                  <p className="text-xs text-gray-400">Headlines will appear here.</p>
                ) : null}
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
              <span className="text-[10px] font-bold text-red-600 tracking-wider uppercase bg-red-50 px-2 py-0.5 rounded">
                Daily Public Opinion
              </span>
              <h4 className="font-bold text-slate-900 text-sm mt-2 mb-3">
                Do you support the proposed East Africa Single Currency framework rollout for 2027?
              </h4>

              {!pollVoted ? (
                <div className="space-y-2">
                  {[
                    "Yes, fully support",
                    "No, maintain National Currency",
                    "Undecided / Needs review"
                  ].map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setPollVoted(true)}
                      className="w-full text-left p-2.5 text-xs border border-gray-200 rounded-lg hover:border-red-500 hover:bg-red-50 transition flex justify-between items-center"
                    >
                      <span>{option}</span>
                      <i className="far fa-circle text-gray-400"></i>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-3 mt-3">
                  {[
                    { label: "Yes", value: 64, color: "bg-emerald-500" },
                    { label: "No", value: 28, color: "bg-red-500" },
                    { label: "Undecided", value: 8, color: "bg-amber-500" }
                  ].map((result) => (
                    <div key={result.label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span>{result.label}</span>
                        <span className="font-bold">{result.value}%</span>
                      </div>
                      <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                        <div
                          className={`${result.color} h-2 rounded-full`}
                          style={{ width: `${result.value}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                  <p className="text-[11px] text-gray-400 text-center mt-2">
                    Thank you for voting! Total responses: 3,412
                  </p>
                </div>
              )}
            </div>

            <div className="bg-gradient-to-br from-red-600 to-red-800 text-white p-6 rounded-xl shadow-md">
              <div className="flex items-center space-x-3 mb-2">
                <div className="bg-white/20 p-2 rounded-lg text-lg">
                  <i className="far fa-envelope"></i>
                </div>
                <h3 className="font-bold text-base">Morning Briefing</h3>
              </div>
              <p className="text-xs text-red-100 mb-4 leading-relaxed">
                Get the top Kenyan political, financial, and breaking headlines delivered straight to
                your inbox daily at 7:00 AM.
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  setNewsletterMsg(
                    `Thank you! ${newsletterEmail} has been subscribed to the Morning Briefing.`
                  );
                  setNewsletterEmail("");
                }}
                className="space-y-2"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(event) => setNewsletterEmail(event.target.value)}
                  placeholder="Enter your email address"
                  className="w-full px-3 py-2 text-xs text-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="submit"
                  className="w-full bg-slate-900 hover:bg-slate-950 text-white text-xs font-bold py-2.5 rounded-lg transition uppercase tracking-wider"
                >
                  Subscribe Free
                </button>
              </form>
              {newsletterMsg ? (
                <p className="text-xs text-amber-200 mt-2 text-center font-medium">{newsletterMsg}</p>
              ) : null}
            </div>
          </aside>
        </div>
      </main>

      {/* SAVED MODAL */}
      {showSavedModal ? (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowSavedModal(false);
          }}
        >
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[80vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex justify-between items-center border-b border-gray-200 pb-3 mb-4">
              <h3 className="font-bold text-lg text-slate-900 flex items-center">
                <i className="fas fa-bookmark text-red-600 mr-2"></i> Saved Reading List
              </h3>
              <button
                type="button"
                onClick={() => setShowSavedModal(false)}
                className="text-gray-400 hover:text-slate-900 text-xl"
                aria-label="Close"
              >
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="space-y-3">
              {savedArticles.length === 0 ? (
                <div className="text-center py-8 text-gray-500 text-xs">
                  <i className="far fa-bookmark text-3xl text-gray-300 mb-2 block"></i>
                  No saved articles yet. Click the bookmark icon on any news story to save it for later.
                </div>
              ) : (
                savedArticles.map((article) => (
                  <div
                    key={article.id}
                    className="flex justify-between items-center p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition"
                  >
                    <a href={articlePath(article.id, article.title)} className="block min-w-0">
                      <span className="text-[10px] font-bold text-red-600 uppercase">
                        {article.category}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 leading-snug line-clamp-1">
                        {article.title}
                      </h4>
                    </a>
                    <button
                      type="button"
                      onClick={(event) => {
                        toggleSave(event, article.id);
                        setShowSavedModal(false);
                      }}
                      className="text-red-600 hover:text-red-800 text-xs font-semibold shrink-0 ml-2"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* AUTH MODAL */}
      {authModal.open ? (
        <AuthModal
          tab={authModal.tab}
          onTabChange={(tab) => setAuthModal({ open: true, tab })}
          onClose={() => setAuthModal({ open: false, tab: "login" })}
          onLogin={async (email, password) => {
            const res = await fetch("/api/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email, password })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Sign in failed. Please try again.");
            const next = applySession(data);
            setAuthModal({ open: false, tab: "login" });
            // Staff land straight in their console instead of back on the homepage.
            if (next && next.role === "administrator") {
              window.location.href = "/administrator";
              return next;
            }
            if (next && next.role === "editor") {
              window.location.href = "/editor";
              return next;
            }
            return next;
          }}
          onSignup={async ({ name, email, password }) => {
            const res = await fetch("/api/auth/signup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name, email, password })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || "Could not create your account.");
            applySession(data);
            setAuthModal({ open: false, tab: "login" });
            return data;
          }}
        />
      ) : null}

      {/* FOOTER */}
      <footer className="bg-brand-navy text-slate-400 text-xs mt-16 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <img
                src="/brand/logo-mark-light.png"
                alt=""
                width={512}
                height={353}
                className="h-11 w-auto object-contain shrink-0"
              />
              <span className="text-xl font-black text-white tracking-tight">
                Top News<span className="text-red-600"> Kenya</span>
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Kenya&apos;s premier digital news hub delivering objective coverage, in-depth politics,
              business intelligence, and real-time national updates.
            </p>
            <p className="text-slate-500">Nairobi, Kenya • topnewskenya.co.ke</p>
          </div>

          <div>
            <h4 className="text-white font-bold text-sm mb-3 uppercase tracking-wider">
              News Sections
            </h4>
            <ul className="space-y-2">
              {[
                ["Politics", "Politics & Governance"],
                ["World", "World & Global"],
                ["Business", "Business & Markets"],
                ["Entertainment", "Culture & Entertainment"],
                ["Sports", "Sports & Athletics"]
              ].map(([value, label]) => (
                <li key={value}>
                  <Link
                    href={categoryHref(value)}
                    prefetch={false}
                    className="hover:text-white transition"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold text-sm mb-3 uppercase tracking-wider">Editorial</h4>
            <ul className="space-y-2">
              <li>
                <Link href="/about" prefetch={false} className="hover:text-white transition">
                  About Top News Kenya
                </Link>
              </li>
              <li>
                <Link
                  href="/editorial-code"
                  prefetch={false}
                  className="hover:text-white transition"
                >
                  Editorial Code of Conduct
                </Link>
              </li>
              <li>
                <Link
                  href="/fact-checking"
                  prefetch={false}
                  className="hover:text-white transition"
                >
                  Fact-Checking Policy
                </Link>
              </li>
              <li>
                <Link href="/careers" prefetch={false} className="hover:text-white transition">
                  Careers &amp; Fellowships
                </Link>
              </li>
              <li>
                <Link href="/advertise" prefetch={false} className="hover:text-white transition">
                  Advertise With Us
                </Link>
              </li>
            </ul>
          </div>

        </div>

        <div className="border-t border-slate-800 py-6 text-center text-slate-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
            <span>
              &copy; {new Date().getFullYear()} Top News Kenya (topnewskenya.co.ke). All rights
              reserved.
            </span>
            <div className="flex space-x-4">
              <Link href="/privacy" prefetch={false} className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" prefetch={false} className="hover:underline">
                Terms of Service
              </Link>
              <a href="/sitemap.xml" className="hover:underline">
                Sitemap
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}

function AuthModal({ tab, onTabChange, onClose, onLogin, onSignup }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isLogin = tab !== "signup";

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (!isLogin && password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      if (isLogin) {
        await onLogin(email.trim(), password);
      } else {
        await onSignup({ name: name.trim(), email: email.trim(), password });
      }
      setName("");
      setEmail("");
      setPassword("");
      setConfirm("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-gray-100 p-6 sm:p-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <img
              src="/brand/logo-mark.png"
              alt=""
              width={512}
              height={353}
              className="h-16 w-auto object-contain inline-block mb-2"
            />
            <h3 className="text-xl font-extrabold text-slate-900">
              {isLogin ? "Welcome back" : "Create your account"}
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              {isLogin
                ? "Sign in to your Top News Kenya account."
                : "Join Top News Kenya in less than a minute."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-slate-900 text-xl p-1 transition"
            aria-label="Close"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        <div className="flex border-b border-gray-200 mb-6">
          {[
            ["login", "Sign In"],
            ["signup", "Create Account"]
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setError("");
                onTabChange(value);
              }}
              className={`flex-1 pb-2.5 text-sm font-bold border-b-2 transition ${
                (value === "login") === isLogin
                  ? "border-red-600 text-red-600"
                  : "border-transparent text-gray-500 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-4">
          {!isLogin ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Full name
              </label>
              <input
                type="text"
                required
                minLength={2}
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
              />
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Email address
            </label>
            <input
              type="email"
              required
              autoComplete="username"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={isLogin ? undefined : 8}
              autoComplete={isLogin ? "current-password" : "new-password"}
              placeholder={isLogin ? "Your password" : "At least 8 characters"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
            />
          </div>

          {!isLogin ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Confirm password
              </label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
              />
            </div>
          ) : null}

          {error ? <p className="text-xs text-red-600 font-semibold">{error}</p> : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold py-2.5 rounded-lg transition"
          >
            {busy ? (
              <>
                <i className="fas fa-circle-notch fa-spin mr-1"></i> Please wait...
              </>
            ) : isLogin ? (
              "Sign In"
            ) : (
              "Create Account"
            )}
          </button>

          {!isLogin ? (
            <p className="text-[11px] text-gray-400 text-center leading-relaxed">
              By creating an account you agree to our Terms of Service and Privacy Policy.
            </p>
          ) : null}
        </form>
      </div>
    </div>
  );
}
