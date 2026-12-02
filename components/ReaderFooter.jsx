import { SITE_NAME } from "@/lib/shared";
import { SITE_URL, absoluteUrl } from "@/lib/site";

export default function ReaderFooter() {
  return (
    <footer className="bg-brand-navy text-slate-400 text-xs mt-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col sm:flex-row justify-between items-center gap-3">
        <p>
          &copy; {new Date().getFullYear()} {SITE_NAME} ({SITE_URL.replace(/^https?:\/\//, "")}). All
          rights reserved.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <a href="/" className="hover:text-white transition">
            Headlines
          </a>
          <a href={absoluteUrl("/feed.xml")} className="hover:text-white transition">
            RSS feed
          </a>
          <a href="/privacy" className="hover:text-white transition">
            Privacy
          </a>
          <a href="/terms" className="hover:text-white transition">
            Terms
          </a>
          <a href={absoluteUrl("/sitemap.xml")} className="hover:text-white transition">
            Sitemap
          </a>
        </div>
      </div>
    </footer>
  );
}
