import ReaderFooter from "@/components/ReaderFooter";
import ReaderTopBar from "@/components/ReaderTopBar";
import { SITE_NAME } from "@/lib/shared";

// Shared shell for the standing pages (about, policies, careers, advertising).
export default function InfoPage({ page, children }) {
  return (
    <>
      <ReaderTopBar />
      <main className="max-w-3xl mx-auto px-4 py-6 md:py-10 w-full flex-1">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-4 flex items-center gap-1.5">
          <a href="/" className="hover:text-red-600 transition">
            Home
          </a>
          <span className="text-gray-300">/</span>
          <span className="text-gray-400">{page.title}</span>
        </nav>

        <article className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-5 md:p-9">
            <span className="text-[11px] font-extrabold text-red-600 uppercase tracking-wider">
              {SITE_NAME}
            </span>
            <h1 className="text-2xl md:text-4xl font-extrabold text-slate-900 leading-tight mt-2">
              {page.title}
            </h1>
            <p className="text-sm md:text-base text-slate-600 mt-3 leading-relaxed">{page.intro}</p>
            <p className="text-xs text-gray-400 mt-3">Last updated {page.updated}</p>

            <div className="mt-8 space-y-7">
              {page.sections.map((section) => (
                <section key={section.heading}>
                  <h2 className="text-lg font-bold text-slate-900 mb-2">{section.heading}</h2>
                  {(section.body || []).map((paragraph) => (
                    <p
                      key={paragraph}
                      className="text-sm text-slate-600 leading-relaxed mt-2 first:mt-0"
                    >
                      {paragraph}
                    </p>
                  ))}
                  {section.list ? (
                    <ul className="mt-3 space-y-2">
                      {section.list.map((item) => (
                        <li key={item} className="text-sm text-slate-600 leading-relaxed flex gap-2">
                          <i className="fas fa-circle text-[4px] text-red-600 mt-2 shrink-0"></i>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </div>

            {children ? (
              <div id="enquiry" className="mt-9 pt-7 border-t border-gray-100">
                {children}
              </div>
            ) : null}

            <div className="mt-9 pt-6 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <a href="/" className="text-xs font-bold text-slate-700 hover:text-red-600 transition">
                <i className="fas fa-arrow-left mr-1"></i> Back to headlines
              </a>
              <a
                href={page.path === "/privacy" ? "/terms" : "/privacy"}
                className="text-xs font-bold text-red-600 hover:text-red-700 transition"
              >
                {page.path === "/privacy" ? "Terms of Service" : "Privacy Policy"}{" "}
                <i className="fas fa-arrow-right ml-1"></i>
              </a>
            </div>
          </div>
        </article>
      </main>
      <ReaderFooter />
    </>
  );
}
