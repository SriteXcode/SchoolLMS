import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-10 max-w-md w-full">
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">404 — Page Not Found</p>
        <h1 className="text-2xl font-bold text-slate-900 mb-3">Route Not Found</h1>
        <p className="text-sm text-slate-500 mb-6">
          The campus page you requested does not exist or may have moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition"
        >
          Back to Campus Home
        </Link>
      </div>
    </div>
  );
}
