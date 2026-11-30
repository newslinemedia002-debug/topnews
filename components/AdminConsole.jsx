"use client";

import { useCallback, useEffect, useState } from "react";
import StaffShell from "@/components/StaffShell";
import { MESSAGE_KINDS, MESSAGE_KIND_ORDER } from "@/lib/message-kinds";
import {
  CATEGORIES as ALL_CATEGORIES,
  ROLE_LABELS,
  formatDate,
  formatDateTime
} from "@/lib/shared";

const WIRE_CATEGORIES = ALL_CATEGORIES.filter((category) => category !== "Home");
const ROLE_BADGES = {
  user: "bg-slate-100 text-slate-600",
  editor: "bg-emerald-50 text-emerald-700",
  administrator: "bg-red-50 text-red-600"
};

const INQUIRY_BADGES = {
  new: "bg-red-50 text-red-600",
  contacted: "bg-sky-50 text-sky-700",
  handled: "bg-sky-50 text-sky-700",
  closed: "bg-slate-100 text-slate-500"
};

const EMPTY_ACCOUNT = { name: "", email: "", password: "", role: "user" };
const EMPTY_FEED = { name: "", feed_url: "", site_url: "", category: "News" };

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  if (res.status === 401) {
    window.location.href = "/editor";
    throw new Error("Session expired");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function Alert({ message }) {
  if (!message) return null;
  return (
    <div
      className={`text-xs font-semibold rounded-lg px-3 py-2 ${
        message.isError
          ? "bg-red-50 text-red-700 border border-red-200"
          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
      }`}
    >
      {message.text}
    </div>
  );
}

export default function AdminConsole() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);

  const [accounts, setAccounts] = useState([]);
  const [accountsState, setAccountsState] = useState("loading");
  const [accountsError, setAccountsError] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [accountForm, setAccountForm] = useState(EMPTY_ACCOUNT);
  const [accountMsg, setAccountMsg] = useState(null);
  const [accountBusy, setAccountBusy] = useState(false);

  const [feeds, setFeeds] = useState([]);
  const [feedsState, setFeedsState] = useState("loading");
  const [feedsError, setFeedsError] = useState("");
  const [feedForm, setFeedForm] = useState(EMPTY_FEED);
  const [feedMsg, setFeedMsg] = useState(null);
  const [feedBusy, setFeedBusy] = useState(false);
  const [ingestBusy, setIngestBusy] = useState(false);

  const [inquiries, setInquiries] = useState([]);
  const [inquiriesState, setInquiriesState] = useState("loading");
  const [inquiriesError, setInquiriesError] = useState("");
  const [inquiryMsg, setInquiryMsg] = useState(null);
  const [inquiryBusy, setInquiryBusy] = useState("");

  const [messages, setMessages] = useState([]);
  const [messagesState, setMessagesState] = useState("loading");
  const [messagesError, setMessagesError] = useState("");
  const [messageMsg, setMessageMsg] = useState(null);
  const [messageBusy, setMessageBusy] = useState("");
  const [messageFilter, setMessageFilter] = useState("all");

  const [tab, setTab] = useState("accounts");

  const selectTab = (next) => {
    setTab(next);
    window.history.replaceState(
      {},
      "",
      next === "accounts" ? "/administrator" : `/administrator?tab=${next}`
    );
  };

  const loadAccounts = useCallback(async () => {
    setAccountsState("loading");
    setAccountsError("");
    try {
      const rows = await api("/api/admin/users");
      setAccounts(Array.isArray(rows) ? rows : []);
      setAccountsState("ready");
    } catch (err) {
      setAccountsError(err.message);
      setAccountsState("error");
    }
  }, []);

  const loadFeeds = useCallback(async () => {
    setFeedsState("loading");
    setFeedsError("");
    try {
      const rows = await api("/api/admin/rss/sources");
      setFeeds(Array.isArray(rows) ? rows : []);
      setFeedsState("ready");
    } catch (err) {
      setFeedsError(err.message);
      setFeedsState("error");
    }
  }, []);

  const loadInquiries = useCallback(async () => {
    setInquiriesState("loading");
    setInquiriesError("");
    try {
      const rows = await api("/api/admin/inquiries");
      setInquiries(Array.isArray(rows) ? rows : []);
      setInquiriesState("ready");
    } catch (err) {
      setInquiriesError(err.message);
      setInquiriesState("error");
    }
  }, []);

  const loadMessages = useCallback(async () => {
    setMessagesState("loading");
    setMessagesError("");
    try {
      const rows = await api("/api/admin/messages");
      setMessages(Array.isArray(rows) ? rows : []);
      setMessagesState("ready");
    } catch (err) {
      setMessagesError(err.message);
      setMessagesState("error");
    }
  }, []);

  // A direct link to /administrator?tab=wire (or =inquiries, =messages) opens it.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (["wire", "inquiries", "messages"].includes(requested)) setTab(requested);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) {
          window.location.href = "/editor";
          return;
        }
        const data = await res.json();
        if (data.role !== "administrator") {
          window.location.href =
            data.role === "user" ? "/?access=staff-only" : "/editor?access=administrators-only";
          return;
        }
        setSession({ ...data.account, role: data.role });
        loadAccounts();
        loadFeeds();
        loadInquiries();
        loadMessages();
      } catch {
        window.location.href = "/editor";
      } finally {
        setChecking(false);
      }
    })();
  }, [loadAccounts, loadFeeds, loadInquiries, loadMessages]);

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // The cookie expires on its own if the server is unreachable.
    }
    window.location.href = "/editor";
  };

  const isSelf = (account) =>
    !!session && account.role !== "user" && account.id === session.id;

  // --- ACCOUNTS ---

  const editAccount = (role, id) => {
    const account = accounts.find((item) => item.role === role && item.id === id);
    if (!account) return;

    setEditing(account);
    setAccountForm({
      name: account.name || "",
      email: account.email || "",
      password: "",
      role: account.role
    });
    setAccountMsg(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetAccountForm = () => {
    setEditing(null);
    setAccountForm(EMPTY_ACCOUNT);
    setAccountMsg(null);
  };

  const submitAccount = async (event) => {
    event.preventDefault();
    const edited = editing;

    if (edited && accountForm.role !== edited.role) {
      const note =
        accountForm.role === "user"
          ? "Their stories stay on the site, but only administrators will be able to edit them."
          : "They get newsroom access with this email and password.";
      const confirmed = window.confirm(
        `Change ${edited.name || edited.email} from ${ROLE_LABELS[edited.role]} to ${ROLE_LABELS[accountForm.role]}?\n\n${note}`
      );
      if (!confirmed) return;
    }

    setAccountBusy(true);
    const payload = {
      name: accountForm.name.trim(),
      email: accountForm.email.trim(),
      role: accountForm.role
    };
    if (accountForm.password) payload.password = accountForm.password;

    try {
      const saved = edited
        ? await api(`/api/admin/users/${edited.id}?role=${edited.role}`, {
            method: "PUT",
            body: payload
          })
        : await api("/api/admin/users", { method: "POST", body: payload });

      const wasSelf = edited && isSelf(edited);
      if (wasSelf) setSession({ ...session, ...saved });
      resetAccountForm();
      setAccountMsg({
        text: edited
          ? `${saved.name || saved.email} updated.`
          : `${saved.name || saved.email} added as ${ROLE_LABELS[accountForm.role]}.`,
        isError: false
      });
      await loadAccounts();
    } catch (err) {
      setAccountMsg({ text: err.message, isError: true });
    } finally {
      setAccountBusy(false);
    }
  };

  const deleteAccount = async (role, id) => {
    const account = accounts.find((item) => item.role === role && item.id === id);
    if (!account) return;

    const note =
      role === "user"
        ? "They will no longer be able to sign in."
        : "Their stories stay on the site and become editable by administrators only.";
    const confirmed = window.confirm(
      `Delete ${account.name || account.email} (${ROLE_LABELS[role]})?\n\n${note}`
    );
    if (!confirmed) return;

    try {
      await api(`/api/admin/users/${id}?role=${role}`, { method: "DELETE" });
      if (editing && editing.id === id && editing.role === role) resetAccountForm();
      setAccountMsg({ text: `${account.name || account.email} deleted.`, isError: false });
      await loadAccounts();
    } catch (err) {
      setAccountMsg({ text: err.message, isError: true });
    }
  };

  // --- WIRE SOURCES ---

  const submitFeed = async (event) => {
    event.preventDefault();
    setFeedBusy(true);
    setFeedMsg(null);

    try {
      const result = await api("/api/admin/rss/sources", {
        method: "POST",
        body: {
          name: feedForm.name.trim(),
          feed_url: feedForm.feed_url.trim(),
          site_url: feedForm.site_url.trim(),
          category: feedForm.category
        }
      });
      const fetched = result.fetch?.error
        ? `Feed saved, but the first fetch failed: ${result.fetch.error}`
        : `Feed saved and ${result.fetch?.items ?? 0} headline(s) pulled in.`;
      setFeedMsg({ text: fetched, isError: !!result.fetch?.error });
      setFeedForm(EMPTY_FEED);
      await loadFeeds();
    } catch (err) {
      setFeedMsg({ text: err.message, isError: true });
    } finally {
      setFeedBusy(false);
    }
  };

  const fetchFeed = async (id) => {
    try {
      const result = await api(`/api/admin/rss/sources/${id}/ingest`, { method: "POST" });
      setFeedMsg({
        text: result.error
          ? `${result.name}: fetch failed - ${result.error}`
          : `${result.name}: ${result.items} headline(s) processed.`,
        isError: !!result.error
      });
      await loadFeeds();
    } catch (err) {
      setFeedMsg({ text: err.message, isError: true });
    }
  };

  const toggleFeed = async (id, active) => {
    try {
      await api(`/api/admin/rss/sources/${id}`, { method: "PUT", body: { active } });
      await loadFeeds();
    } catch (err) {
      setFeedMsg({ text: err.message, isError: true });
    }
  };

  const deleteFeed = async (id) => {
    const feed = feeds.find((item) => item.id === id);
    const confirmed = window.confirm(
      `Stop using "${feed ? feed.name : `Feed #${id}`}"?\n\n` +
        `The feed stops being fetched and leaves the wire. Its ${feed ? feed.article_count : 0} stored headline(s) stay online so links that are already shared or indexed keep working.`
    );
    if (!confirmed) return;

    try {
      await api(`/api/admin/rss/sources/${id}`, { method: "DELETE" });
      setFeedMsg({
        text: `Feed paused. Its ${feed ? feed.article_count : 0} stored headline(s) remain online.`,
        isError: false
      });
      await loadFeeds();
    } catch (err) {
      setFeedMsg({ text: err.message, isError: true });
    }
  };

  const ingestAllFeeds = async () => {
    setIngestBusy(true);
    try {
      const summary = await api("/api/admin/rss/ingest", { method: "POST" });
      const failed = summary.failed ? `, ${summary.failed} failed` : "";
      setFeedMsg({
        text: `Fetched ${summary.items} headline(s) from ${summary.sources} feed(s)${failed}.`,
        isError: !!summary.failed
      });
      await loadFeeds();
    } catch (err) {
      setFeedMsg({ text: err.message, isError: true });
    } finally {
      setIngestBusy(false);
    }
  };

  // --- ADVERTISING ENQUIRIES ---

  const setInquiryStatus = async (id, status) => {
    setInquiryBusy(id);
    setInquiryMsg(null);
    try {
      const updated = await api(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: { status }
      });
      // Patch the row locally: a fresh read can briefly serve the previous copy.
      setInquiries((rows) =>
        rows.map((row) => (row.id === id ? { ...row, ...updated, status } : row))
      );
      setInquiryMsg({ text: `Enquiry marked ${status}.`, isError: false });
    } catch (err) {
      setInquiryMsg({ text: err.message, isError: true });
    } finally {
      setInquiryBusy("");
    }
  };

  const removeInquiry = async (id) => {
    const item = inquiries.find((row) => row.id === id);
    const confirmed = window.confirm(
      `Delete the enquiry from ${item ? item.company : "this advertiser"}?\n\n` +
        `The contact details are removed for good. Close it instead if you want the record kept.`
    );
    if (!confirmed) return;

    setInquiryBusy(id);
    setInquiryMsg(null);
    try {
      await api(`/api/admin/inquiries/${encodeURIComponent(id)}`, { method: "DELETE" });
      setInquiries((rows) => rows.filter((row) => row.id !== id));
      setInquiryMsg({ text: "Enquiry deleted.", isError: false });
    } catch (err) {
      setInquiryMsg({ text: err.message, isError: true });
    } finally {
      setInquiryBusy("");
    }
  };

  const newInquiries = inquiries.filter((item) => item.status === "new").length;

  // --- READER MESSAGES ---

  const setMessageStatus = async (id, status) => {
    setMessageBusy(id);
    setMessageMsg(null);
    try {
      const updated = await api(`/api/admin/messages/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: { status }
      });
      setMessages((rows) =>
        rows.map((row) => (row.id === id ? { ...row, ...updated, status } : row))
      );
      setMessageMsg({ text: `Message marked ${status}.`, isError: false });
    } catch (err) {
      setMessageMsg({ text: err.message, isError: true });
    } finally {
      setMessageBusy("");
    }
  };

  const removeMessage = async (id) => {
    const item = messages.find((row) => row.id === id);
    const confirmed = window.confirm(
      `Delete the message from ${item ? item.name : "this reader"}?\n\n` +
        `The contact details are removed for good. Close it instead if you want the record kept.`
    );
    if (!confirmed) return;

    setMessageBusy(id);
    setMessageMsg(null);
    try {
      await api(`/api/admin/messages/${encodeURIComponent(id)}`, { method: "DELETE" });
      setMessages((rows) => rows.filter((row) => row.id !== id));
      setMessageMsg({ text: "Message deleted.", isError: false });
    } catch (err) {
      setMessageMsg({ text: err.message, isError: true });
    } finally {
      setMessageBusy("");
    }
  };

  const newMessages = messages.filter((item) => item.status === "new").length;
  const visibleMessages =
    messageFilter === "all" ? messages : messages.filter((item) => item.kind === messageFilter);

  const tally = accounts.reduce(
    (counts, account) => {
      counts[account.role] = (counts[account.role] || 0) + 1;
      return counts;
    },
    { administrator: 0, editor: 0, user: 0 }
  );
  const visibleAccounts =
    roleFilter === "all" ? accounts : accounts.filter((account) => account.role === roleFilter);

  const adminItems = [
    { key: "stories", label: "Stories", icon: "fa-newspaper", href: "/editor" },
    { key: "accounts", label: "Accounts", icon: "fa-users", onClick: () => selectTab("accounts") },
    {
      key: "wire",
      label: "Wire sources",
      icon: "fa-satellite-dish",
      onClick: () => selectTab("wire")
    },
    {
      key: "inquiries",
      label: `Ad enquiries${newInquiries ? ` (${newInquiries})` : ""}`,
      icon: "fa-bullhorn",
      onClick: () => selectTab("inquiries")
    },
    {
      key: "messages",
      label: `Messages${newMessages ? ` (${newMessages})` : ""}`,
      icon: "fa-inbox",
      onClick: () => selectTab("messages")
    }
  ];

  if (checking) {
    return (
      <main className="flex-1 flex items-center justify-center px-4 py-16 text-sm text-gray-400">
        <i className="fas fa-circle-notch fa-spin text-2xl mr-2"></i> Loading the console...
      </main>
    );
  }

  return (
    <StaffShell session={session} active={tab} items={adminItems} onLogout={logout}>
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-7">
          {[
            {
              label: "Administrators",
              value: tally.administrator,
              icon: "fa-user-shield",
              tone: "bg-red-50 text-red-600"
            },
            {
              label: "Editors",
              value: tally.editor,
              icon: "fa-pen-nib",
              tone: "bg-emerald-50 text-emerald-600"
            },
            {
              label: "Readers",
              value: tally.user,
              icon: "fa-users",
              tone: "bg-slate-100 text-slate-600"
            },
            {
              label: "Active wire feeds",
              value:
                feedsState === "ready"
                  ? `${feeds.filter((feed) => feed.active).length}/${feeds.length}`
                  : "—",
              icon: "fa-satellite-dish",
              tone: "bg-amber-50 text-amber-600"
            },
            {
              label: "New ad enquiries",
              value: inquiriesState === "ready" ? newInquiries : "—",
              icon: "fa-bullhorn",
              tone: "bg-sky-50 text-sky-600"
            },
            {
              label: "New messages",
              value: messagesState === "ready" ? newMessages : "—",
              icon: "fa-inbox",
              tone: "bg-violet-50 text-violet-600"
            }
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex items-center gap-3"
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm shrink-0 ${stat.tone}`}
              >
                <i className={`fas ${stat.icon}`}></i>
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-black text-slate-900 leading-tight">
                  {stat.value}
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 truncate">
                  {stat.label}
                </span>
              </span>
            </div>
          ))}
        </div>

        {tab === "accounts" ? (
        <section>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-5">
              <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <span className="w-3 h-6 bg-red-600 rounded-sm"></span>
                <span>Accounts &amp; access</span>
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500 font-medium">
                  {accountsState === "ready"
                    ? `${tally.administrator} admin · ${tally.editor} editor(s) · ${tally.user} reader(s)`
                    : ""}
                </span>
                <button
                  type="button"
                  onClick={loadAccounts}
                  className="text-xs text-red-600 hover:text-red-800 font-semibold transition"
                >
                  <i className="fas fa-rotate mr-1"></i> Refresh
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-2">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  {editing ? `Edit ${editing.name || editing.email}` : "Add an Account"}
                </h3>
                <form onSubmit={submitAccount} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Full name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      placeholder="e.g. Jane Wanjiru"
                      value={accountForm.name}
                      onChange={(event) =>
                        setAccountForm((current) => ({ ...current, name: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Email address *
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="off"
                      placeholder="name@topnewskenya.co.ke"
                      value={accountForm.email}
                      onChange={(event) =>
                        setAccountForm((current) => ({ ...current, email: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Password{" "}
                      <span className="normal-case font-normal text-gray-400">
                        {editing ? "(leave blank to keep the current password)" : "(min 8 characters)"}
                      </span>
                    </label>
                    <input
                      type="password"
                      required={!editing}
                      minLength={8}
                      autoComplete="new-password"
                      placeholder={editing ? "Leave blank to keep the current password" : "Set a password"}
                      value={accountForm.password}
                      onChange={(event) =>
                        setAccountForm((current) => ({ ...current, password: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Role *</label>
                    <select
                      required
                      value={accountForm.role}
                      disabled={editing ? isSelf(editing) : false}
                      onChange={(event) =>
                        setAccountForm((current) => ({ ...current, role: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-600 disabled:opacity-60"
                    >
                      <option value="user">Reader — site access only</option>
                      <option value="editor">Editor — writes and publishes own stories</option>
                      <option value="administrator">Administrator — full control</option>
                    </select>
                  </div>

                  <Alert message={accountMsg} />

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={accountBusy}
                      className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold py-2.5 rounded-lg transition uppercase tracking-wider"
                    >
                      <i className={`fas ${editing ? "fa-save" : "fa-user-plus"} mr-1`}></i>{" "}
                      {editing ? "Save Changes" : "Create Account"}
                    </button>
                    {editing ? (
                      <button
                        type="button"
                        onClick={resetAccountForm}
                        className="bg-gray-200 hover:bg-gray-300 text-slate-700 text-xs font-bold py-2.5 px-4 rounded-lg transition"
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    Readers can also sign up themselves from the homepage. Editor and administrator
                    accounts are only created here.
                  </p>
                </form>
              </div>

              <div className="lg:col-span-3">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Accounts
                  </h3>
                  <select
                    value={roleFilter}
                    onChange={(event) => setRoleFilter(event.target.value)}
                    className="text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
                  >
                    <option value="all">All roles</option>
                    <option value="administrator">Administrators</option>
                    <option value="editor">Editors</option>
                    <option value="user">Readers</option>
                  </select>
                </div>

                <div className="space-y-3">
                  {accountsState === "loading" ? (
                    <div className="text-center py-10 text-gray-400 text-sm">
                      <i className="fas fa-circle-notch fa-spin text-2xl mb-2 block"></i>
                      Loading accounts...
                    </div>
                  ) : null}

                  {accountsState === "error" ? (
                    <div className="text-center py-10">
                      <i className="fas fa-triangle-exclamation text-2xl text-red-500 mb-2 block"></i>
                      <p className="text-sm text-gray-600 font-semibold">{accountsError}</p>
                      <button
                        type="button"
                        onClick={loadAccounts}
                        className="mt-3 bg-red-600 text-white text-xs px-4 py-2 rounded-lg hover:bg-red-700 transition"
                      >
                        Retry
                      </button>
                    </div>
                  ) : null}

                  {accountsState === "ready" && visibleAccounts.length === 0 ? (
                    <div className="text-center py-10 text-gray-400 text-sm">
                      <i className="far fa-user text-3xl mb-2 block"></i>
                      No accounts in this view.
                    </div>
                  ) : null}

                  {accountsState === "ready"
                    ? visibleAccounts.map((account) => {
                        const self = isSelf(account);
                        return (
                          <div
                            key={`${account.role}-${account.id}`}
                            className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 border border-gray-200 rounded-lg hover:border-gray-300 transition"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm font-bold text-slate-900 truncate">
                                  {account.name || account.email}
                                </h4>
                                <span
                                  className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${
                                    ROLE_BADGES[account.role] || ROLE_BADGES.user
                                  }`}
                                >
                                  {ROLE_LABELS[account.role] || account.role}
                                </span>
                                {self ? (
                                  <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white px-2 py-0.5 rounded">
                                    You
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-[11px] text-gray-500 truncate mt-0.5">
                                <i className="far fa-envelope mr-1"></i>
                                {account.email}
                                <span className="mx-1">&bull;</span>
                                <i className="far fa-clock mr-1"></i>
                                {formatDate(account.created_at)}
                              </p>
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => editAccount(account.role, account.id)}
                                className="bg-slate-900 hover:bg-slate-700 text-white text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                              >
                                <i className="fas fa-pen mr-1"></i> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteAccount(account.role, account.id)}
                                disabled={self}
                                title={
                                  self
                                    ? "You cannot delete your own account"
                                    : "Delete account"
                                }
                                className="bg-white border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                              >
                                <i className="fas fa-trash mr-1"></i> Delete
                              </button>
                            </div>
                          </div>
                        );
                      })
                    : null}
                </div>
              </div>
            </div>
          </div>
        </section>
        ) : tab === "wire" ? (
        <section>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-5">
              <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <span className="w-3 h-6 bg-slate-900 rounded-sm"></span>
                <span>Wire Sources</span>
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                  auto-ingest every 20 min
                </span>
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500 font-medium">
                  {feedsState === "ready" ? `${feeds.length} feed(s)` : ""}
                </span>
                <button
                  type="button"
                  onClick={ingestAllFeeds}
                  disabled={ingestBusy}
                  className="text-xs bg-slate-900 hover:bg-slate-700 disabled:opacity-60 text-white font-bold px-3 py-1.5 rounded-lg transition"
                >
                  {ingestBusy ? (
                    <>
                      <i className="fas fa-circle-notch fa-spin mr-1"></i> Fetching...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-rotate mr-1"></i> Fetch All Now
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-2">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Add a Partner Feed
                </h3>
                <form onSubmit={submitFeed} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Outlet name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Capital FM"
                      value={feedForm.name}
                      onChange={(event) =>
                        setFeedForm((current) => ({ ...current, name: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Feed URL (RSS/Atom) *
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="https://example.com/news/rss.xml"
                      value={feedForm.feed_url}
                      onChange={(event) =>
                        setFeedForm((current) => ({ ...current, feed_url: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Site URL
                    </label>
                    <input
                      type="url"
                      placeholder="https://example.com"
                      value={feedForm.site_url}
                      onChange={(event) =>
                        setFeedForm((current) => ({ ...current, site_url: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Section
                    </label>
                    <select
                      value={feedForm.category}
                      onChange={(event) =>
                        setFeedForm((current) => ({ ...current, category: event.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
                    >
                      {WIRE_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Alert message={feedMsg} />

                  <button
                    type="submit"
                    disabled={feedBusy}
                    className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold py-2.5 rounded-lg transition uppercase tracking-wider"
                  >
                    {feedBusy ? (
                      <>
                        <i className="fas fa-circle-notch fa-spin mr-1"></i> Adding &amp; fetching...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-plus mr-1"></i> Add &amp; Fetch Feed
                      </>
                    )}
                  </button>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    Wire headlines are shown as short excerpts that link readers to the publishing
                    site. Only add feeds whose publisher you are licensed to carry.
                  </p>
                </form>
              </div>

              <div className="lg:col-span-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Configured Feeds
                </h3>

                <div className="space-y-3">
                  {feedsState === "loading" ? (
                    <div className="text-center py-10 text-gray-400 text-sm">
                      <i className="fas fa-circle-notch fa-spin text-2xl mb-2 block"></i>
                      Loading feeds...
                    </div>
                  ) : null}

                  {feedsState === "error" ? (
                    <div className="text-center py-10">
                      <i className="fas fa-triangle-exclamation text-2xl text-red-500 mb-2 block"></i>
                      <p className="text-sm text-gray-600 font-semibold">{feedsError}</p>
                      <button
                        type="button"
                        onClick={loadFeeds}
                        className="mt-3 bg-red-600 text-white text-xs px-4 py-2 rounded-lg hover:bg-red-700 transition"
                      >
                        Retry
                      </button>
                    </div>
                  ) : null}

                  {feedsState === "ready" && feeds.length === 0 ? (
                    <div className="text-center py-10 text-gray-400 text-sm">
                      <i className="fas fa-satellite-dish text-3xl mb-2 block"></i>
                      No partner feeds yet. Add one to start pulling headlines.
                    </div>
                  ) : null}

                  {feedsState === "ready"
                    ? feeds.map((feed) => (
                        <div
                          key={feed.id}
                          className={`p-3 border border-gray-200 rounded-lg ${
                            feed.active ? "" : "bg-gray-50 opacity-70"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <h4 className="text-sm font-bold text-slate-900">{feed.name}</h4>
                                <span className="text-[10px] font-extrabold text-red-600 uppercase tracking-wider bg-red-50 px-2 py-0.5 rounded">
                                  {feed.category}
                                </span>
                                {feed.active ? (
                                  <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded">
                                    Active
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider bg-gray-200 px-2 py-0.5 rounded">
                                    Paused
                                  </span>
                                )}
                              </div>
                              <p
                                className="text-[11px] font-mono text-gray-500 truncate"
                                title={feed.feed_url}
                              >
                                {feed.feed_url}
                              </p>
                              <p className="text-[11px] text-gray-500 mt-1">
                                <i className="far fa-file-alt mr-1"></i>
                                {feed.article_count} stored
                                <span className="mx-1">&bull;</span>
                                <i className="far fa-clock mr-1"></i>
                                {formatDateTime(feed.last_fetched_at)}
                              </p>
                              {feed.last_error ? (
                                <p className="text-[11px] font-semibold text-red-600 mt-1">
                                  <i className="fas fa-exclamation-circle mr-1"></i>
                                  {feed.last_error}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex flex-col gap-1.5 shrink-0 w-28">
                              <button
                                type="button"
                                onClick={() => fetchFeed(feed.id)}
                                className="bg-slate-900 hover:bg-slate-700 text-white text-[11px] font-bold py-1.5 px-2 rounded-lg transition"
                              >
                                <i className="fas fa-rotate mr-1"></i> Fetch
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleFeed(feed.id, !feed.active)}
                                className={`bg-white border ${
                                  feed.active
                                    ? "border-amber-300 text-amber-700 hover:bg-amber-50"
                                    : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                                } text-[11px] font-bold py-1.5 px-2 rounded-lg transition`}
                              >
                                {feed.active ? "Pause" : "Resume"}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteFeed(feed.id)}
                                className="bg-white border border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-bold py-1.5 px-2 rounded-lg transition"
                              >
                                <i className="fas fa-trash mr-1"></i> Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    : null}
                </div>
              </div>
            </div>
          </div>
        </section>
        ) : tab === "inquiries" ? (
        <section>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3 mb-5">
              <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <span className="w-3 h-6 bg-sky-600 rounded-sm"></span>
                <span>Advertising enquiries</span>
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                  from /advertise
                </span>
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500 font-medium">
                  {inquiriesState === "ready"
                    ? `${inquiries.length} total · ${newInquiries} new`
                    : ""}
                </span>
                <button
                  type="button"
                  onClick={loadInquiries}
                  className="text-xs text-red-600 hover:text-red-800 font-semibold transition"
                >
                  <i className="fas fa-rotate mr-1"></i> Refresh
                </button>
              </div>
            </div>

            <div className="mb-4">
              <Alert message={inquiryMsg} />
            </div>

            <div className="space-y-3">
              {inquiriesState === "loading" ? (
                <div className="text-center py-10 text-gray-400 text-sm">
                  <i className="fas fa-circle-notch fa-spin text-2xl mb-2 block"></i>
                  Loading enquiries...
                </div>
              ) : null}

              {inquiriesState === "error" ? (
                <div className="text-center py-10">
                  <i className="fas fa-triangle-exclamation text-2xl text-red-500 mb-2 block"></i>
                  <p className="text-sm text-gray-600 font-semibold">{inquiriesError}</p>
                  <button
                    type="button"
                    onClick={loadInquiries}
                    className="mt-3 bg-red-600 text-white text-xs px-4 py-2 rounded-lg hover:bg-red-700 transition"
                  >
                    Retry
                  </button>
                </div>
              ) : null}

              {inquiriesState === "ready" && inquiries.length === 0 ? (
                <div className="text-center py-10 text-gray-400 text-sm">
                  <i className="fas fa-bullhorn text-3xl mb-2 block"></i>
                  No advertising enquiries yet. Requests sent from /advertise land here.
                </div>
              ) : null}

              {inquiriesState === "ready"
                ? inquiries.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 border border-gray-200 rounded-lg ${
                        item.status === "closed" ? "bg-gray-50 opacity-80" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-slate-900">{item.company}</h3>
                            <span
                              className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${
                                INQUIRY_BADGES[item.status] || INQUIRY_BADGES.new
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 mt-1">
                            <i className="far fa-clock mr-1"></i>
                            {formatDateTime(item.created_at)}
                            <span className="mx-1">&bull;</span>
                            <i className="far fa-user mr-1"></i>
                            {item.contact_name}
                          </p>
                          <p className="text-[11px] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <a
                              href={`mailto:${item.email}`}
                              className="text-red-600 hover:underline font-semibold"
                            >
                              <i className="far fa-envelope mr-1"></i>
                              {item.email}
                            </a>
                            {item.phone ? (
                              <a href={`tel:${item.phone}`} className="text-slate-600 hover:text-red-600">
                                <i className="fas fa-phone mr-1"></i>
                                {item.phone}
                              </a>
                            ) : null}
                            {item.website ? (
                              <a
                                href={item.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-slate-600 hover:text-red-600 truncate max-w-[220px]"
                              >
                                <i className="fas fa-globe mr-1"></i>
                                {item.website.replace(/^https?:\/\//, "")}
                              </a>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
                          {item.status !== "contacted" ? (
                            <button
                              type="button"
                              onClick={() => setInquiryStatus(item.id, "contacted")}
                              disabled={inquiryBusy === item.id}
                              className="bg-slate-900 hover:bg-slate-700 disabled:opacity-50 text-white text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                            >
                              <i className="fas fa-check mr-1"></i> Contacted
                            </button>
                          ) : null}
                          {item.status !== "closed" ? (
                            <button
                              type="button"
                              onClick={() => setInquiryStatus(item.id, "closed")}
                              disabled={inquiryBusy === item.id}
                              className="bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                            >
                              Close
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setInquiryStatus(item.id, "new")}
                              disabled={inquiryBusy === item.id}
                              className="bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                            >
                              Reopen
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeInquiry(item.id)}
                            disabled={inquiryBusy === item.id}
                            className="bg-white border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                          >
                            <i className="fas fa-trash mr-1"></i> Delete
                          </button>
                        </div>
                      </div>

                      <dl className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                        <div className="bg-slate-50 rounded-lg px-3 py-2">
                          <dt className="font-bold uppercase tracking-wider text-gray-400 text-[9px]">
                            Budget
                          </dt>
                          <dd className="text-slate-700 font-semibold mt-0.5">
                            {item.budget || "Not stated"}
                          </dd>
                        </div>
                        <div className="bg-slate-50 rounded-lg px-3 py-2">
                          <dt className="font-bold uppercase tracking-wider text-gray-400 text-[9px]">
                            Dates
                          </dt>
                          <dd className="text-slate-700 font-semibold mt-0.5">
                            {item.start_date || "Flexible"}
                            {item.end_date ? ` to ${item.end_date}` : ""}
                          </dd>
                        </div>
                        <div className="bg-slate-50 rounded-lg px-3 py-2 sm:col-span-1">
                          <dt className="font-bold uppercase tracking-wider text-gray-400 text-[9px]">
                            Formats
                          </dt>
                          <dd className="text-slate-700 font-semibold mt-0.5">
                            {item.formats && item.formats.length ? item.formats.join(" · ") : "Not chosen"}
                          </dd>
                        </div>
                      </dl>

                      <p className="text-xs text-slate-600 leading-relaxed mt-3 whitespace-pre-line">
                        {item.objective}
                      </p>
                    </div>
                  ))
                : null}
            </div>
          </div>
        </section>
        ) : (
        <section>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-slate-900 pb-3 mb-5">
              <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <span className="w-3 h-6 bg-violet-600 rounded-sm"></span>
                <span>Reader messages</span>
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                  tips, corrections, jobs &amp; privacy
                </span>
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500 font-medium">
                  {messagesState === "ready" ? `${messages.length} total · ${newMessages} new` : ""}
                </span>
                <button
                  type="button"
                  onClick={loadMessages}
                  className="text-xs text-red-600 hover:text-red-800 font-semibold transition"
                >
                  <i className="fas fa-rotate mr-1"></i> Refresh
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-4">
              {[{ key: "all", label: "All" }, ...MESSAGE_KIND_ORDER.map((key) => ({ key, label: MESSAGE_KINDS[key].label }))].map(
                (filter) => (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setMessageFilter(filter.key)}
                    className={`text-[11px] font-bold px-3 py-1.5 rounded-full border transition ${
                      messageFilter === filter.key
                        ? "bg-slate-900 border-slate-900 text-white"
                        : "bg-white border-gray-300 text-slate-600 hover:border-slate-400"
                    }`}
                  >
                    {filter.label}
                    {" "}
                    <span className="opacity-60">
                      {filter.key === "all"
                        ? messages.length
                        : messages.filter((item) => item.kind === filter.key).length}
                    </span>
                  </button>
                )
              )}
            </div>

            <div className="mb-4">
              <Alert message={messageMsg} />
            </div>

            <div className="space-y-3">
              {messagesState === "loading" ? (
                <div className="text-center py-10 text-gray-400 text-sm">
                  <i className="fas fa-circle-notch fa-spin text-2xl mb-2 block"></i>
                  Loading messages...
                </div>
              ) : null}

              {messagesState === "error" ? (
                <div className="text-center py-10">
                  <i className="fas fa-triangle-exclamation text-2xl text-red-500 mb-2 block"></i>
                  <p className="text-sm text-gray-600 font-semibold">{messagesError}</p>
                  <button
                    type="button"
                    onClick={loadMessages}
                    className="mt-3 bg-red-600 text-white text-xs px-4 py-2 rounded-lg hover:bg-red-700 transition"
                  >
                    Retry
                  </button>
                </div>
              ) : null}

              {messagesState === "ready" && visibleMessages.length === 0 ? (
                <div className="text-center py-10 text-gray-400 text-sm">
                  <i className="far fa-envelope-open text-3xl mb-2 block"></i>
                  No messages in this view. Forms on About, Careers, Fact-Checking and Privacy land
                  here.
                </div>
              ) : null}

              {messagesState === "ready"
                ? visibleMessages.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 border border-gray-200 rounded-lg ${
                        item.status === "closed" ? "bg-gray-50 opacity-80" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-violet-50 text-violet-700">
                              {MESSAGE_KINDS[item.kind] ? MESSAGE_KINDS[item.kind].label : item.kind}
                            </span>
                            <span
                              className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded ${
                                INQUIRY_BADGES[item.status] || INQUIRY_BADGES.new
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-500 mt-1">
                            <i className="far fa-clock mr-1"></i>
                            {formatDateTime(item.created_at)}
                            {item.subject ? (
                              <>
                                <span className="mx-1">&bull;</span>
                                {item.subject}
                              </>
                            ) : null}
                            {item.role ? (
                              <>
                                <span className="mx-1">&bull;</span>
                                {item.role}
                              </>
                            ) : null}
                          </p>
                          <p className="text-[11px] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <a
                              href={`mailto:${item.email}`}
                              className="text-red-600 hover:underline font-semibold"
                            >
                              <i className="far fa-envelope mr-1"></i>
                              {item.email}
                            </a>
                            {item.phone ? (
                              <a href={`tel:${item.phone}`} className="text-slate-600 hover:text-red-600">
                                <i className="fas fa-phone mr-1"></i>
                                {item.phone}
                              </a>
                            ) : null}
                            {item.article_url ? (
                              <a
                                href={item.article_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-slate-600 hover:text-red-600 truncate max-w-[240px]"
                              >
                                <i className="fas fa-link mr-1"></i>
                                Story link
                              </a>
                            ) : null}
                            {item.portfolio ? (
                              <a
                                href={item.portfolio}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-slate-600 hover:text-red-600 truncate max-w-[240px]"
                              >
                                <i className="fas fa-briefcase mr-1"></i>
                                Work links
                              </a>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
                          {item.status !== "handled" ? (
                            <button
                              type="button"
                              onClick={() => setMessageStatus(item.id, "handled")}
                              disabled={messageBusy === item.id}
                              className="bg-slate-900 hover:bg-slate-700 disabled:opacity-50 text-white text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                            >
                              <i className="fas fa-check mr-1"></i> Handled
                            </button>
                          ) : null}
                          {item.status !== "closed" ? (
                            <button
                              type="button"
                              onClick={() => setMessageStatus(item.id, "closed")}
                              disabled={messageBusy === item.id}
                              className="bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                            >
                              Close
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setMessageStatus(item.id, "new")}
                              disabled={messageBusy === item.id}
                              className="bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                            >
                              Reopen
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeMessage(item.id)}
                            disabled={messageBusy === item.id}
                            className="bg-white border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 text-[11px] font-bold py-1.5 px-3 rounded-lg transition"
                          >
                            <i className="fas fa-trash mr-1"></i> Delete
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed mt-3 whitespace-pre-line">
                        {item.message}
                      </p>
                    </div>
                  ))
                : null}
            </div>
          </div>
        </section>
        )}
      </main>
    </StaffShell>
  );
}
