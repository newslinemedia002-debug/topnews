import ReaderFooter from "@/components/ReaderFooter";
import ReaderTopBar from "@/components/ReaderTopBar";
import { SITE_DESCRIPTION } from "@/lib/shared";

export const metadata = {
  title: "Page not found",
  description: SITE_DESCRIPTION,
  robots: { index: false, follow: true }
};

export default function NotFound() {
  return (
    <>
      <ReaderTopBar />
      <main className="max-w-3xl mx-auto px-4 py-20 w-full flex-1 text-center">
        <p className="text-6xl font-black text-red-600">404</p>
        <h1 className="text-2xl font-extrabold text-slate-900 mt-3">That story is not available</h1>
        <p className="text-sm text-gray-500 mt-2">It may have been unpublished, or the link is wrong.</p>
        <a
          href="/"
          className="inline-block mt-6 bg-red-600 hover:bg-red-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition"
        >
          Back to headlines
        </a>
      </main>
      <ReaderFooter />
    </>
  );
}
