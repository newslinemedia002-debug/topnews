"use client";

import { useState } from "react";
import { MESSAGE_KINDS } from "@/lib/message-kinds";

const inputClass =
  "w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600";

export default function MessageForm({ kind }) {
  const config = MESSAGE_KINDS[kind];

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    role: "",
    article_url: "",
    portfolio: "",
    message: ""
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);

  if (!config) return null;

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, kind })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Your message could not be sent. Please try again.");
      setReceipt(data);
      setForm({
        name: "",
        email: "",
        phone: "",
        subject: "",
        role: "",
        article_url: "",
        portfolio: "",
        message: ""
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (receipt) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center">
        <i className="fas fa-circle-check text-2xl text-emerald-600"></i>
        <h2 className="text-base font-bold text-slate-900 mt-2">Message received</h2>
        <p className="text-sm text-slate-600 mt-1">
          Thank you. It is in the newsroom inbox and we will reply to the email address you gave us.
        </p>
        <p className="text-[11px] text-emerald-800 font-mono mt-2">Reference {receipt.reference}</p>
        <button
          type="button"
          onClick={() => setReceipt(null)}
          className="mt-3 text-xs font-bold text-red-600 hover:text-red-700"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900 mb-1">{config.title}</h2>
      <p className="text-sm text-slate-600 leading-relaxed mb-4">{config.intro}</p>

      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Your name *</label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.name}
              onChange={(event) => setField("name", event.target.value)}
              className={inputClass}
              placeholder="Full name"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Email *</label>
            <input
              type="email"
              required
              maxLength={160}
              value={form.email}
              onChange={(event) => setField("email", event.target.value)}
              className={inputClass}
              placeholder="you@example.com"
            />
          </div>
          {config.showPhone ? (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone</label>
              <input
                type="tel"
                maxLength={40}
                value={form.phone}
                onChange={(event) => setField("phone", event.target.value)}
                className={inputClass}
                placeholder="+254 7xx xxx xxx"
              />
            </div>
          ) : null}
          {config.showRole ? (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Role applied for *
              </label>
              <select
                required
                value={form.role}
                onChange={(event) => setField("role", event.target.value)}
                className={`${inputClass} bg-white`}
              >
                <option value="">Choose a role</option>
                {config.roles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {config.subjectLabel ? (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {config.subjectLabel}
              {config.needSubject ? " *" : ""}
            </label>
            <input
              type="text"
              required={!!config.needSubject}
              maxLength={160}
              value={form.subject}
              onChange={(event) => setField("subject", event.target.value)}
              className={inputClass}
            />
          </div>
        ) : null}

        {config.showLink ? (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {config.linkLabel}
              {config.needLink ? " *" : ""}
            </label>
            <input
              type="url"
              required={!!config.needLink}
              maxLength={400}
              value={form.article_url}
              onChange={(event) => setField("article_url", event.target.value)}
              className={inputClass}
              placeholder="https://topnewskenya.co.ke/article/..."
            />
          </div>
        ) : null}

        {config.showPortfolio ? (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {config.portfolioLabel}
            </label>
            <input
              type="url"
              maxLength={400}
              value={form.portfolio}
              onChange={(event) => setField("portfolio", event.target.value)}
              className={inputClass}
              placeholder="https://..."
            />
          </div>
        ) : null}

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            {config.messageLabel} *
          </label>
          <textarea
            required
            rows={5}
            maxLength={4000}
            value={form.message}
            onChange={(event) => setField("message", event.target.value)}
            className={inputClass}
            placeholder={config.messagePlaceholder}
          ></textarea>
        </div>

        {error ? (
          <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="w-full sm:w-auto bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold py-3 px-6 rounded-lg transition uppercase tracking-wider"
        >
          {busy ? (
            <>
              <i className="fas fa-circle-notch fa-spin mr-1"></i> Sending...
            </>
          ) : (
            <>
              <i className="fas fa-paper-plane mr-1"></i> {config.submit}
            </>
          )}
        </button>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          We use these details only to handle your message. See our{" "}
          <a href="/privacy" className="text-red-600 hover:underline">
            privacy policy
          </a>
          .
        </p>
      </form>
    </div>
  );
}
