// Google wants the bare domain (topcollegepath.com), so any scheme, "www." and trailing slash are dropped.
const HOST =
  (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "") || "topcollegepath.com";

/**
 * Google's "preferred source" button. It opens Google's own page where the reader can pick this site as a
 * preferred source for Top Stories, so our articles show up more often in their search results.
 */
export function PreferredSource({ className = "" }: { className?: string }) {
  const href = `https://www.google.com/preferences/source?q=${encodeURIComponent(HOST)}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2 text-left shadow-sm transition hover:border-brand/40 hover:shadow-md ${className}`}
    >
      <svg viewBox="0 0 48 48" className="h-6 w-6 shrink-0" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
        <path fill="#FBBC05" d="M10.5 28.7a14.500 14.500 0 0 1 0-9.4l-7.9-6.100a24 24 0 0 0 0 21.600l7.900-6.100z" />
        <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.500-5.800c-2.100 1.400-4.800 2.300-8.400 2.300-6.300 0-11.600-4.100-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z" />
      </svg>
      <span className="text-xs font-medium leading-tight text-ink-soft">
        Add Top College Path as
        <br />
        Preferred Source
      </span>
    </a>
  );
}
