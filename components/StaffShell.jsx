"use client";

import { ROLE_LABELS } from "@/lib/shared";

const CONSOLES = {
  newsroom: { title: "Newsroom", note: "Editorial desk", accent: "bg-amber-400 text-slate-900" },
  administration: {
    title: "Administration",
    note: "Accounts, wire & ads",
    accent: "bg-red-600 text-white"
  }
};

function NavItem({ item, active }) {
  const className = `px-4 py-2.5 text-xs font-bold whitespace-nowrap border-b-2 transition flex items-center space-x-2 ${
    active
      ? "border-red-500 text-white"
      : "border-transparent text-slate-400 hover:text-white hover:border-slate-600"
  }`;
  const content = (
    <>
      <i className={`fas ${item.icon} text-[11px]`}></i>
      <span>{item.label}</span>
    </>
  );

  if (active) {
    return (
      <span aria-current="page" className={className}>
        {content}
      </span>
    );
  }
  if (item.href) {
    return (
      <a href={item.href} className={className}>
        {content}
      </a>
    );
  }
  return (
    <button type="button" onClick={item.onClick} className={className}>
      {content}
    </button>
  );
}

// Shared header, section navigation and footer for the newsroom and the
// administrator console. Each page supplies its own <main> content.
export default function StaffShell({ session, active, items = [], onLogout, children }) {
  const console = active === "stories" ? CONSOLES.newsroom : CONSOLES.administration;
  const role = session?.role || "editor";

  return (
    <>
      <header className="bg-brand-navy text-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <a href="/" className="flex items-center space-x-2 group min-w-0">
            <img
              src="/brand/logo-mark-light.png"
              alt=""
              width={512}
              height={353}
              className="h-11 w-auto object-contain shrink-0"
            />
            <span className="min-w-0">
              <span className="block text-lg font-black tracking-tight leading-tight">
                Top News<span className="text-red-600"> Kenya</span>
              </span>
              <span className="block text-[10px] uppercase tracking-[0.18em] text-slate-400">
                {console.title}
                <span className="text-slate-600"> · </span>
                {console.note}
              </span>
            </span>
          </a>

          <div className="flex items-center gap-2 sm:gap-3 text-xs">
            <a
              href="/"
              className="text-slate-300 hover:text-white transition px-2 py-1.5 rounded-lg hover:bg-slate-800"
            >
              <i className="fas fa-arrow-up-right-from-square mr-1"></i>
              <span className="hidden sm:inline">View site</span>
            </a>
            {session ? (
              <span className="hidden md:flex items-center gap-2 text-slate-300 pl-3 border-l border-slate-700">
                <i className="fas fa-circle-user text-slate-500"></i>
                <span className="max-w-[180px] truncate">{session.name || session.email}</span>
                <span
                  className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded ${console.accent}`}
                >
                  {ROLE_LABELS[role] || role}
                </span>
              </span>
            ) : (
              <span className="text-slate-400 hidden sm:inline">Staff access</span>
            )}
            {session && onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                className="bg-slate-800 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg transition font-semibold"
              >
                <i className="fas fa-arrow-right-from-bracket mr-1"></i> Log out
              </button>
            ) : null}
          </div>
        </div>

        {items.length ? (
          <div className="border-t border-slate-800/80 bg-slate-950/30">
            <nav
              aria-label="Console sections"
              className="max-w-7xl mx-auto px-2 sm:px-4 flex overflow-x-auto scrollbar-none"
            >
              {items.map((item) => (
                <NavItem key={item.key} item={item} active={item.key === active} />
              ))}
            </nav>
          </div>
        ) : null}
      </header>

      {children}

      <footer className="bg-white border-t border-gray-200 py-4 mt-10 text-[11px] text-gray-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
          <span>
            Top News Kenya &middot; {console.title} &middot; staff only
          </span>
          <span>
            {session
              ? `${ROLE_LABELS[role] || role} access · ${session.email}`
              : "Sign in with an editor or administrator account"}
          </span>
        </div>
      </footer>
    </>
  );
}
