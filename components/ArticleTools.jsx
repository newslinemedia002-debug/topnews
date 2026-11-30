"use client";

import { useEffect, useState } from "react";

const SAVED_KEY = "mln_saved_articles";

function readSaved() {
  try {
    const value = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export default function ArticleTools({ articleId }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSaved(readSaved().includes(articleId));
  }, [articleId]);

  const toggleSave = () => {
    const ids = readSaved();
    const next = ids.includes(articleId)
      ? ids.filter((id) => id !== articleId)
      : [...ids, articleId];
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
    setSaved(next.includes(articleId));
  };

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title: document.title, url }).catch(() => {});
      return;
    }
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
        return;
      } catch {
        // Fall through to the prompt below.
      }
    }
    window.prompt("Copy this link:", url);
  };

  return (
    <span className="ml-auto flex items-center gap-2">
      <button
        type="button"
        onClick={toggleSave}
        title={saved ? "Remove bookmark" : "Save article"}
        aria-label={saved ? "Remove bookmark" : "Save article"}
        className="w-8 h-8 rounded-lg border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 transition"
      >
        <i className={`${saved ? "fas text-red-600" : "far"} fa-bookmark`}></i>
      </button>
      <button
        type="button"
        onClick={share}
        title="Share article"
        aria-label="Share article"
        className="w-8 h-8 rounded-lg border border-gray-200 text-gray-500 hover:text-blue-600 hover:border-blue-200 transition"
      >
        <i className="fas fa-share-alt"></i>
      </button>
      {copied ? (
        <span className="text-[11px] font-semibold text-emerald-600">
          <i className="fas fa-check mr-1"></i> Link copied
        </span>
      ) : null}
    </span>
  );
}
