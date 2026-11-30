"use client";

export default function GlobalError({ reset }) {
  return (
    <main className="max-w-3xl mx-auto px-4 py-20 w-full flex-1 text-center">
      <p className="text-5xl font-black text-slate-300">500</p>
      <h1 className="text-2xl font-extrabold text-slate-900 mt-3">This page could not be loaded</h1>
      <p className="text-sm text-gray-500 mt-2">
        The newsroom database did not answer. Please try again in a moment.
      </p>
      <div className="flex items-center justify-center gap-3 mt-6">
        <button
          type="button"
          onClick={() => reset()}
          className="bg-slate-900 hover:bg-slate-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition"
        >
          Try again
        </button>
        <a
          href="/"
          className="bg-red-600 hover:bg-red-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition"
        >
          Back to headlines
        </a>
      </div>
    </main>
  );
}
