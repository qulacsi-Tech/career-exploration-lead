import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CompareProvider, CompareTraySpacer } from "@/components/compare-tray";
import { PageSeoCode } from "@/components/page-seo-code";
import { allPageSeo } from "@/lib/page-seo";
import { SiteActions } from "@/components/college/college-actions";

/**
 * Chrome for the public marketing site. /admin and /login sit outside it.
 *
 * The compare provider wraps the whole site rather than the listings alone:
 * the tray has to survive navigating from a listing to a college page and back,
 * which it cannot do if the provider unmounts with the route.
 */
export default async function SiteLayout({ children }: LayoutProps<"/">) {
  // Only the schema and code travel to the browser; the tags are written by each page on the server.
  const code = Object.fromEntries(
    Object.entries(await allPageSeo())
      .filter(([, v]) => v.schema || v.code || v.headCode || v.bodyCode)
      // Tracking saved before head and body were split belongs in the head.
      .map(([path, v]) => [path, { schema: v.schema, headCode: [v.headCode, v.code].filter(Boolean).join("\n"), bodyCode: v.bodyCode ?? "" }]),
  );
  return (
    <CompareProvider>
      <SiteActions>
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <PageSeoCode pages={code} />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        {/* Clears the fixed tray so it never sits over the footer's last row, but only while the tray is showing. */}
        <CompareTraySpacer />
      </div>
      </SiteActions>
    </CompareProvider>
  );
}
