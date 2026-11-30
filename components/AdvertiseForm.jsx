"use client";

import { useState } from "react";
import { AD_BUDGETS, AD_FORMATS } from "@/lib/shared";

const EMPTY_FORM = {
  company: "",
  contact_name: "",
  email: "",
  phone: "",
  website: "",
  formats: [],
  budget: "",
  start_date: "",
  end_date: "",
  objective: ""
};

const inputClass =
  "w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600";

export default function AdvertiseForm() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const toggleFormat = (format) =>
    setForm((current) => ({
      ...current,
      formats: current.formats.includes(format)
        ? current.formats.filter((item) => item !== format)
        : [...current.formats, format]
    }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/advertise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Your enquiry could not be sent. Please try again.");
      setReceipt(data);
      setForm(EMPTY_FORM);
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
        <h2 className="text-base font-bold text-slate-900 mt-2">Enquiry received</h2>
        <p className="text-sm text-slate-600 mt-1">
          Thank you. The advertising desk has your details and will reply to the email address you
          gave us, usually within one working day.
        </p>
        <p className="text-[11px] text-emerald-800 font-mono mt-2">Reference {receipt.reference}</p>
        <button
          type="button"
          onClick={() => setReceipt(null)}
          className="mt-3 text-xs font-bold text-red-600 hover:text-red-700"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900 mb-1">Request a rate card</h2>
      <p className="text-sm text-slate-600 leading-relaxed mb-4">
        Tell us about the campaign and the advertising desk will come back with formats, rates and
        availability. It goes straight to our team — no email needed.
      </p>

      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Company or organisation *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.company}
              onChange={(event) => setField("company", event.target.value)}
              className={inputClass}
              placeholder="e.g. Safari Bank"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Contact person *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.contact_name}
              onChange={(event) => setField("contact_name", event.target.value)}
              className={inputClass}
              placeholder="Your name"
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
              placeholder="you@company.co.ke"
            />
          </div>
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
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Website</label>
            <input
              type="url"
              maxLength={200}
              value={form.website}
              onChange={(event) => setField("website", event.target.value)}
              className={inputClass}
              placeholder="https://company.co.ke"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Budget range</label>
            <select
              value={form.budget}
              onChange={(event) => setField("budget", event.target.value)}
              className={`${inputClass} bg-white`}
            >
              <option value="">Select a range</option>
              {AD_BUDGETS.map((budget) => (
                <option key={budget} value={budget}>
                  {budget}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Start date</label>
            <input
              type="date"
              value={form.start_date}
              onChange={(event) => setField("start_date", event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">End date</label>
            <input
              type="date"
              value={form.end_date}
              onChange={(event) => setField("end_date", event.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <span className="block text-[11px] font-bold text-slate-600 mb-2">Where should it run?</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {AD_FORMATS.map((format) => {
              const checked = form.formats.includes(format);
              return (
                <label
                  key={format}
                  className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg border cursor-pointer transition ${
                    checked
                      ? "border-red-600 bg-red-50 text-slate-900 font-semibold"
                      : "border-gray-200 text-slate-600 hover:border-gray-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleFormat(format)}
                    className="accent-red-600"
                  />
                  <span>{format}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            What should the campaign do? *
          </label>
          <textarea
            required
            rows={4}
            maxLength={2000}
            value={form.objective}
            onChange={(event) => setField("objective", event.target.value)}
            className={inputClass}
            placeholder="The audience you want to reach, the message, and anything we should know."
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
              <i className="fas fa-paper-plane mr-1"></i> Send enquiry
            </>
          )}
        </button>
        <p className="text-[11px] text-gray-400 leading-relaxed">
          We use these details only to answer your enquiry. See our{" "}
          <a href="/privacy" className="text-red-600 hover:underline">
            privacy policy
          </a>
          .
        </p>
      </form>
    </div>
  );
}
