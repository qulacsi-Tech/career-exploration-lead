import type { NextConfig } from "next";

/*
  Where uploaded pictures are served from: the API's origin (/api/uploads/...). The image optimizer may fetch from
  there and nowhere else, so admin uploads (often several megabytes straight off a camera) go out resized for the
  screen and as WebP/AVIF instead of at full size. On a developer's machine the API is on localhost, which Next 16
  refuses to fetch by default; that is allowed only then.
*/
const API_ORIGIN = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1");
const API_IS_LOCAL = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(API_ORIGIN.hostname);

const nextConfig: NextConfig = {
  // Self-contained server output for the Docker image (frontend/Dockerfile only).
  // Left off elsewhere: Vercel manages its own output and fails the build with it on.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,

  // Hides the floating Next.js dev badge in the bottom-left corner. Compile and
  // runtime errors are still surfaced. Dev-only — it never shipped to prod.
  devIndicators: false,
  // Lets a production build go in its own folder (NEXT_DIST_DIR=.next-prod), so it can run beside `next dev`.
  distDir: process.env.NEXT_DIST_DIR || undefined,

  // Seconds one page may take to prerender (default 60). A page's API read can take up to about 104 s while the
  // backend restarts during a deploy (see the retry note in lib/api.ts), and a page waits on several reads.
  staticPageGenerationTimeout: 180,

  experimental: {
    // Admin image uploads go through a Server Action. The default 1 MB cap is
    // below the 4 MB the API accepts. Vercel itself caps a request body at 4.5 MB.
    serverActions: { bodySizeLimit: "5mb" },
  },

  /*
    A colleges list lives at the site root, with no /colleges in front: /mba-c5/pune-ct23, or a collection's own slug
    /mba-colleges-in-pune. The page itself is app/(site)/listing/[...segments]. The rewrite runs last ("fallback"), only
    for an address no other page claims, and only for up to three plain segments (letters, digits, dashes), so files
    and the site's own sections are never touched.
  */
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/:path([A-Za-z0-9-]+(?:/[A-Za-z0-9-]+){0,2})", destination: "/listing/:path" }] };
  },

  images: {
    remotePatterns: [
      {
        protocol: API_ORIGIN.protocol.replace(":", "") as "http" | "https",
        hostname: API_ORIGIN.hostname,
        port: API_ORIGIN.port,
        pathname: "/api/uploads/**",
      },
    ],
    dangerouslyAllowLocalIP: API_IS_LOCAL,
    // Uploads keep their quality long after the first request: cache the resized copies for a week.
    minimumCacheTTL: 60 * 60 * 24 * 7,
    formats: ["image/avif", "image/webp"],
    /*
      The card art under /public/images is authored in this repo and served
      from our own origin, so the usual reason the optimizer refuses SVG —
      remote, untrusted files can carry <script> — does not apply here.
      Without this every .svg 400s with "image type is not allowed" and the
      article, programme, university, data and banner art renders blank; only
      the .jpg photos survive.

      The two settings below keep the exemption narrow rather than trusting
      SVG wholesale: the CSP strips scripting from anything the optimizer
      returns, and the attachment disposition stops an SVG from being opened
      as a top-level document. Revisit if images ever start coming from user
      uploads or a remote host.
    */
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

export default nextConfig;
