"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import StaffShell from "@/components/StaffShell";
import { CATEGORIES as ALL_CATEGORIES, formatDate } from "@/lib/shared";

const NEWSROOM_CATEGORIES = ALL_CATEGORIES.filter((category) => category !== "Home");

const EMPTY_FORM = {
  title: "",
  category: "News",
  summary: "",
  image: "",
  content: "",
  lead: false,
  featured: false,
  published: true
};

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  if (res.status === 401) {
    throw Object.assign(new Error("Your session expired. Please sign in again."), {
      expired: true
    });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export default function Newsroom() {
  const [session, setSession] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  const [articles, setArticles] = useState([]);
  const [listState, setListState] = useState("loading");
  const [listError, setListError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formMsg, setFormMsg] = useState(null);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [imageBroken, setImageBroken] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const previewTimer = useRef(null);

  const loadArticlesList = useCallback(async () => {
    setListState("loading");
    setListError("");
    try {
      const rows = await api("/api/staff/articles");
      setArticles(Array.isArray(rows) ? rows : []);
      setListState("ready");
      return rows;
    } catch (err) {
      if (err.expired) {
        setSession(null);
        setLoginError(err.message);
      }
      setListError(err.message);
      setListState("error");
      return null;
    }
  }, []);

  const startSession = useCallback(
    (data) => {
      setSession({ ...data.account, role: data.role });
      loadArticlesList();
    },
    [loadArticlesList]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("access") === "administrators-only") {
      setNotice(
        "User management and partner feeds are restricted to administrators. You can keep writing and editing your own stories here."
      );
      params.delete("access");
      const query = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${query ? `?${query}` : ""}`
      );
    }

    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          setCheckingSession(false);
          return;
        }
        const data = await res.json();
        if (data.role === "user") {
          window.location.href = "/?access=staff-only";
          return;
        }
        startSession(data);
      } catch {
        // Show the sign-in gate.
      } finally {
        setCheckingSession(false);
      }
    })();
  }, [startSession]);

  // Deep link from an article row: /editor?edit=12
  useEffect(() => {
    if (listState !== "ready" || articles.length === 0) return;
    const id = Number(new URLSearchParams(window.location.search).get("edit"));
    if (!Number.isInteger(id) || id <= 0) return;

    const params = new URLSearchParams(window.location.search);
    params.delete("edit");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    editArticle(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listState, articles]);

  const handleImageChange = (value) => {
    setForm((current) => ({ ...current, image: value }));
    setImageBroken(false);
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => setImageBroken(false), 0);
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadBusy(true);
    setFormMsg(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/staff/upload", { method: "POST", body });
      if (res.status === 401) {
        throw Object.assign(new Error("Your session expired. Please sign in again."), {
          expired: true
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
      handleImageChange(data.url);
    } catch (err) {
      if (err.expired) {
        setSession(null);
        setLoginError(err.message);
      }
      setFormMsg({ text: err.message, isError: true });
    } finally {
      setUploadBusy(false);
    }
  };

  const login = async (event) => {
    event.preventDefault();
    setLoginError("");
    setLoginBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Sign in failed. Please try again.");
      if (data.role === "user") {
        window.location.href = "/?access=staff-only";
        return;
      }
      setLoginPassword("");
      startSession(data);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginBusy(false);
    }
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // The cookie expires on its own if the server is unreachable.
    }
    setSession(null);
    window.location.href = "/editor";
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormMsg(null);
    setImageBroken(false);
  };

  const editArticle = (id) => {
    const article = articles.find((item) => item.id === id);
    if (!article) return;

    setEditingId(id);
    setForm({
      title: article.title || "",
      category: article.category || "News",
      summary: article.summary || "",
      image: article.image_url || "",
      content: article.content || "",
      lead: !!article.lead,
      featured: !!article.featured,
      published: article.published !== false
    });
    setImageBroken(false);
    setFormMsg(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submitArticle = async (event) => {
    event.preventDefault();
    if (!session) return;
    setSubmitBusy(true);
    setFormMsg(null);

    const payload = {
      title: form.title.trim(),
      category: form.category,
      author: session.name || session.email,
      summary: form.summary.trim(),
      image_url: form.image.trim() || null,
      content: form.content,
      lead: form.lead,
      featured: form.featured,
      published: form.published
    };

    try {
      if (editingId) {
        await api(`/api/articles/${editingId}`, { method: "PUT", body: payload });
        setFormMsg({ text: `Article #${editingId} updated successfully.`, isError: false });
      } else {
        const created = await api("/api/articles", { method: "POST", body: payload });
        setFormMsg({
          text: form.published
            ? `"${created.title}" is live on the homepage.`
            : `"${created.title}" saved as unpublished. Publish it from the list when it is ready.`,
          isError: false
        });
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadArticlesList();
    } catch (err) {
      if (err.expired) {
        setSession(null);
        setLoginError(err.message);
      }
      setFormMsg({ text: err.message, isError: true });
    } finally {
      setSubmitBusy(false);
    }
  };

  const togglePublish = async (id, published) => {
    const article = articles.find((item) => item.id === id);
    if (!published && article) {
      const confirmed = window.confirm(
        `Unpublish "${article.title}"?\n\nIt disappears from the site but stays in this list, so you can publish it again later.`
      );
      if (!confirmed) return;
    }

    try {
      await api(`/api/articles/${id}`, { method: "PUT", body: { published } });
      setForm((current) => (editingId === id ? { ...current, published } : current));
      await loadArticlesList();
    } catch (err) {
      if (err.expired) {
        setSession(null);
        setLoginError(err.message);
      }
      setFormMsg({ text: err.message, isError: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const deleteArticle = async (id) => {
    const article = articles.find((item) => item.id === id);
    const confirmed = window.confirm(
      `Delete "${article ? article.title : `Article #${id}`}"?\n\nThis permanently removes it. Unpublish instead if the story may come back.`
    );
    if (!confirmed) return;

    try {
      await api(`/api/articles/${id}`, { method: "DELETE" });
      if (editingId === id) resetForm();
      await loadArticlesList();
    } catch (err) {
      if (err.expired) {
        setSession(null);
        setLoginError(err.message);
      }
      setFormMsg({ text: err.message, isError: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (checkingSession) {
    return (
      <main className="flex-1 flex items-center justify-center px-4 py-16 text-sm text-gray-400">
        <i className="fas fa-circle-notch fa-spin text-2xl mr-2"></i> Loading the newsroom...
      </main>
    );
  }

  const staffItems = [
    { key: "stories", label: "Stories", icon: "fa-newspaper", href: "/editor" },
    ...(session?.role === "administrator"
      ? [
          { key: "accounts", label: "Accounts", icon: "fa-users", href: "/administrator" },
          {
            key: "wire",
            label: "Wire sources",
            icon: "fa-satellite-dish",
            href: "/administrator?tab=wire"
          }
        ]
      : [])
  ];

  return (
    <StaffShell session={session} active="stories" items={staffItems} onLogout={logout}>
      {!session ? (
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-lg border border-gray-200 p-8 sm:p-10">
            <div className="text-center mb-8">
              <div className="inline-flex bg-red-50 text-red-600 w-14 h-14 rounded-full items-center justify-center text-2xl mb-3">
                <i className="fas fa-lock"></i>
              </div>
              <h1 className="text-xl font-extrabold text-slate-900">Newsroom Sign In</h1>
              <p className="text-xs text-gray-500 mt-1">
                Editor and administrator accounts sign in here. Readers use the site&apos;s Sign In
                button.
              </p>
            </div>

            <form onSubmit={login} className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-slate-900 mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="yours@gmail.com"
                  value={loginEmail}
                  onChange={(event) => setLoginEmail(event.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-900 mb-1.5">
                  Enter your password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="current-password"
                    placeholder="Min 8 characters"
                    value={loginPassword}
                    onChange={(event) => setLoginPassword(event.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    title="Show password"
                    onClick={() => setShowPassword((shown) => !shown)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition"
                  >
                    <i className={`far ${showPassword ? "fa-eye-slash" : "fa-eye"}`}></i>
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loginBusy}
                className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold py-2.5 rounded-lg transition"
              >
                {loginBusy ? (
                  <>
                    <i className="fas fa-circle-notch fa-spin mr-1"></i> Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </button>
            </form>

            {loginError ? (
              <p className="mt-4 text-xs text-red-600 text-center font-semibold">{loginError}</p>
            ) : null}
          </div>
        </main>
      ) : (
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-8">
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

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            <section className="lg:col-span-2">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 lg:sticky lg:top-6">
                <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2 border-b-2 border-red-600 pb-3 mb-5">
                  <span className="w-3 h-6 bg-red-600 rounded-sm"></span>
                  <span>{editingId ? `Edit Article #${editingId}` : "Create New Article"}</span>
                </h2>

                <form onSubmit={submitArticle} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Headline *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Article headline"
                      value={form.title}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, title: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Category *
                      </label>
                      <select
                        required
                        value={form.category}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, category: event.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
                      >
                        {NEWSROOM_CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Summary *
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Short preview shown on cards (1-2 sentences)"
                      value={form.summary}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, summary: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    ></textarea>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Cover image
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        className={`inline-flex items-center gap-2 text-xs font-bold px-3 py-2 rounded-lg cursor-pointer transition ${
                          uploadBusy
                            ? "bg-gray-200 text-gray-500 cursor-wait"
                            : "bg-slate-900 text-white hover:bg-slate-700"
                        }`}
                      >
                        <i
                          className={`fas ${uploadBusy ? "fa-circle-notch fa-spin" : "fa-upload"}`}
                        ></i>
                        {uploadBusy ? "Uploading..." : "Upload image"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                          className="hidden"
                          onChange={uploadImage}
                          disabled={uploadBusy}
                        />
                      </label>
                      {form.image ? (
                        <button
                          type="button"
                          onClick={() => handleImageChange("")}
                          className="text-xs font-semibold text-red-600 hover:text-red-700 px-2 py-2"
                        >
                          Remove
                        </button>
                      ) : null}
                      <span className="text-[11px] text-gray-400">
                        JPG, PNG, WebP, GIF or AVIF up to 8 MB.
                      </span>
                    </div>
                    <input
                      type="url"
                      placeholder="...or paste a direct image link (https://...)"
                      value={form.image}
                      onChange={(event) => handleImageChange(event.target.value)}
                      className="mt-2 w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                    <p className="text-[11px] text-gray-400 mt-1">
                      Upload a file from your computer, or paste a direct link (e.g.{" "}
                      <span className="font-mono">https://images.unsplash.com/.../photo.jpg</span>).
                      Google Images result pages won&apos;t display.
                    </p>
                    {form.image && !imageBroken ? (
                      <img
                        src={form.image}
                        alt=""
                        onError={() => setImageBroken(true)}
                        className="mt-2 w-full h-32 object-cover rounded-lg border border-gray-200"
                      />
                    ) : null}
                    {imageBroken ? (
                      <p className="mt-2 text-[11px] font-semibold text-red-600">
                        This link doesn&apos;t point to an image file, so it can&apos;t be displayed.
                        Copy the image&apos;s direct address (usually ends in .jpg, .png or .webp)
                        instead of the page link.
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Story content *{" "}
                      <span className="normal-case font-normal text-gray-400">
                        (HTML allowed, e.g. &lt;p&gt;paragraph&lt;/p&gt;)
                      </span>
                    </label>
                    <textarea
                      required
                      rows={10}
                      placeholder="<p>Full article body...</p>"
                      value={form.content}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, content: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    ></textarea>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
                    <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.lead}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, lead: event.target.checked }))
                        }
                        className="w-4 h-4 accent-red-600"
                      />
                      <span>
                        <i className="fas fa-star text-amber-500 mr-1"></i> Lead story (hero)
                      </span>
                    </label>
                    <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.featured}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, featured: event.target.checked }))
                        }
                        className="w-4 h-4 accent-red-600"
                      />
                      <span>
                        <i className="fas fa-thumbtack text-red-500 mr-1"></i> Featured
                      </span>
                    </label>
                    <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.published}
                        onChange={(event) =>
                          setForm((current) => ({ ...current, published: event.target.checked }))
                        }
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span>
                        <i className="fas fa-globe text-emerald-600 mr-1"></i> Published
                      </span>
                    </label>
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    Unpublished stories stay in this list but are hidden from the site. Unpublish
                    instead of deleting when a story needs to come down temporarily.
                  </p>

                  {formMsg ? (
                    <div
                      className={`text-xs font-semibold rounded-lg px-3 py-2 ${
                        formMsg.isError
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {formMsg.text}
                    </div>
                  ) : null}

                  <div className="flex gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={submitBusy}
                      className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold py-2.5 rounded-lg transition uppercase tracking-wider"
                    >
                      {submitBusy ? (
                        <>
                          <i className="fas fa-circle-notch fa-spin mr-1"></i> Saving...
                        </>
                      ) : (
                        <>
                          <i className="fas fa-paper-plane mr-1"></i> Save Article
                        </>
                      )}
                    </button>
                    {editingId ? (
                      <button
                        type="button"
                        onClick={resetForm}
                        className="bg-gray-200 hover:bg-gray-300 text-slate-700 text-xs font-bold py-2.5 px-4 rounded-lg transition"
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </form>
              </div>
            </section>

            <section className="lg:col-span-3">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-4">
                  <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                    <span className="w-3 h-6 bg-slate-900 rounded-sm"></span>
                    <span>{session.role === "administrator" ? "All Articles" : "My Articles"}</span>
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500 font-medium">
                      {listState === "ready"
                        ? `${articles.length} article(s)${
                            articles.filter((article) => article.published === false).length
                              ? ` · ${articles.filter((article) => article.published === false).length} unpublished`
                              : ""
                          }`
                        : ""}
                    </span>
                    <button
                      type="button"
                      onClick={loadArticlesList}
                      className="text-xs text-red-600 hover:text-red-800 font-semibold transition"
                    >
                      <i className="fas fa-rotate mr-1"></i> Refresh
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {listState === "loading" ? (
                    <div className="text-center py-10 text-gray-400 text-sm">
                      <i className="fas fa-circle-notch fa-spin text-2xl mb-2 block"></i>
                      Loading articles...
                    </div>
                  ) : null}

                  {listState === "error" ? (
                    <div className="text-center py-10">
                      <i className="fas fa-triangle-exclamation text-2xl text-red-500 mb-2 block"></i>
                      <p className="text-sm text-gray-600 font-semibold">{listError}</p>
                      <button
                        type="button"
                        onClick={loadArticlesList}
                        className="mt-3 bg-red-600 text-white text-xs px-4 py-2 rounded-lg hover:bg-red-700 transition"
                      >
                        Retry
                      </button>
                    </div>
                  ) : null}

                  {listState === "ready" && articles.length === 0 ? (
                    <div className="text-center py-10 text-gray-400 text-sm">
                      <i className="far fa-newspaper text-3xl mb-2 block"></i>
                      No articles yet. Create your first story using the form.
                    </div>
                  ) : null}

                  {listState === "ready"
                    ? articles.map((article) => (
                        <div
                          key={article.id}
                          className={`flex flex-col sm:flex-row gap-3 p-3 border border-gray-200 rounded-lg hover:border-gray-300 hover:shadow-sm transition ${
                            article.published === false ? "bg-gray-50" : ""
                          }`}
                        >
                          {article.image_url ? (
                            <img
                              src={article.image_url}
                              alt=""
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                              }}
                              className="w-full sm:w-28 h-24 sm:h-auto object-cover rounded-md shrink-0 bg-gray-100"
                            />
                          ) : null}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="text-[10px] font-extrabold text-red-600 uppercase tracking-wider bg-red-50 px-2 py-0.5 rounded">
                                {article.category}
                              </span>
                              {article.published === false ? (
                                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider bg-amber-100 px-2 py-0.5 rounded">
                                  <i className="fas fa-eye-slash mr-0.5"></i> Unpublished
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded">
                                  <i className="fas fa-globe mr-0.5"></i> Live
                                </span>
                              )}
                              {article.lead ? (
                                <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider bg-amber-50 px-2 py-0.5 rounded">
                                  <i className="fas fa-star mr-0.5"></i> Lead
                                </span>
                              ) : null}
                              {article.featured ? (
                                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded">
                                  Featured
                                </span>
                              ) : null}
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                              {article.title}
                            </h3>
                            <p className="text-[11px] text-gray-500 mt-1">
                              <i className="far fa-user mr-1"></i>
                              {article.author || "TNK Desk"}
                              <span className="mx-1">&bull;</span>
                              <i className="far fa-clock mr-1"></i>
                              {formatDate(article.created_at)}
                              <span className="mx-1">&bull;</span>
                              ID #{article.id}
                            </p>
                          </div>
                          <div className="flex sm:flex-col gap-2 shrink-0 sm:w-28">
                            <button
                              type="button"
                              onClick={() => editArticle(article.id)}
                              className="flex-1 bg-slate-900 hover:bg-slate-700 text-white text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                            >
                              <i className="fas fa-pen mr-1"></i> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                togglePublish(article.id, article.published === false)
                              }
                              className={`flex-1 bg-white border ${
                                article.published === false
                                  ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                                  : "border-amber-300 text-amber-700 hover:bg-amber-50"
                              } text-[11px] font-bold py-1.5 px-3 rounded-lg transition`}
                            >
                              <i
                                className={`fas ${
                                  article.published === false ? "fa-globe" : "fa-eye-slash"
                                } mr-1`}
                              ></i>{" "}
                              {article.published === false ? "Publish" : "Unpublish"}
                            </button>
                            {session.role === "administrator" ||
                            article.created_by === session.id ? (
                              <button
                                type="button"
                                onClick={() => deleteArticle(article.id)}
                                className="flex-1 bg-white border border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                              >
                                <i className="fas fa-trash mr-1"></i> Delete
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))
                    : null}
                </div>
              </div>
            </section>
          </div>
        </main>
      )}

    </StaffShell>
  );
}
