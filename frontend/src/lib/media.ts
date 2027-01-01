const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

/**
 * The browser address for an uploaded image.
 *
 * The database keeps only the relative path (/api/uploads/...), so the files can
 * move to another disk or host without breaking saved pages. The path is served
 * by the API, so it is joined to the API's origin: the public domain behind the
 * reverse proxy on a server, or the API host when the site is hosted apart.
 * Anything that is not an upload path (the built-in /images art) is returned as is.
 */
export function mediaUrl(path: string): string {
  if (!path) return "";
  if (!path.startsWith("/api/")) return path;
  return `${API_BASE.replace(/\/api\/v1\/?$/, "")}${path}`;
}

/** The widths the image optimizer serves (Next's default device and image sizes); any other width is refused. */
const OPTIMIZER_WIDTHS = [64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920];

/**
 * A raster picture the optimizer can resize: an upload (/api/uploads/...) or one of the site's own photos
 * (/images/...jpg, a few hundred KB each at full size). SVG and GIF go out as they are.
 */
const resizable = (path: string) => (path.startsWith("/api/uploads/") || path.startsWith("/images/")) && /\.(jpe?g|png|webp|avif)$/i.test(path);

/**
 * The address of an uploaded picture resized to about `width` CSS pixels (through Next's image optimizer, as WebP or
 * AVIF), for a plain <img>. Admin uploads are often several megabytes; a card or a banner needs a small fraction of
 * that. Anything that is not a resizable upload gets its usual address.
 */
export function mediaImage(path: string, width: number): string {
  if (!resizable(path)) return mediaUrl(path);
  const w = OPTIMIZER_WIDTHS.find((x) => x >= width) ?? OPTIMIZER_WIDTHS[OPTIMIZER_WIDTHS.length - 1];
  // An upload is fetched from the API's origin; a site photo by its own path.
  return `/_next/image?url=${encodeURIComponent(path.startsWith("/api/") ? mediaUrl(path) : path)}&w=${w}&q=75`;
}

/**
 * A `srcSet` for an uploaded picture shown at most `width` CSS pixels wide: the sizes up to twice that (for sharp
 * screens), so the browser picks the smallest that is enough. Undefined for anything that is not a resizable upload.
 */
export function mediaSrcSet(path: string, width: number): string | undefined {
  if (!resizable(path)) return undefined;
  const widths = OPTIMIZER_WIDTHS.filter((x) => x >= Math.min(width, 640) / 2 && x <= width * 2);
  return widths.map((w) => `${mediaImage(path, w)} ${w}w`).join(", ");
}
