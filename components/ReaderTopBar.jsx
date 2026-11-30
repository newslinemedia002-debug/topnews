import { SITE_CATEGORIES, SITE_NAME, SITE_TAGLINE, categoryPath } from "@/lib/shared";

export default function ReaderTopBar() {
  return (
    <div className="bg-brand-navy text-slate-300 text-xs py-2 px-4 border-b border-slate-800">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <a href="/" className="flex items-center space-x-2 shrink-0">
          <img
            src="/brand/logo-mark-light.png"
            alt=""
            width={512}
            height={353}
            className="h-9 w-auto object-contain shrink-0"
          />
          <span className="text-sm font-black tracking-tight text-white">
            Top News<span className="text-red-600"> Kenya</span>
          </span>
          <span className="hidden md:inline text-[10px] uppercase tracking-wider text-slate-500">
            {SITE_TAGLINE}
          </span>
        </a>
        <nav aria-label="Sections" className="flex items-center gap-4 overflow-x-auto py-0.5">
          {SITE_CATEGORIES.map((category) => (
            <a
              key={category}
              href={categoryPath(category)}
              className="hover:text-white whitespace-nowrap transition"
            >
              {category}
            </a>
          ))}
        </nav>
      </div>
      <span className="sr-only">{SITE_NAME}</span>
    </div>
  );
}
