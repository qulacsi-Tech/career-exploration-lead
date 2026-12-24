import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { MobileNav } from "@/components/mobile-nav";
import { HeaderAccount } from "@/components/header-account";
import { CollegesMenu, type MenuGroup } from "@/components/colleges-menu";
import { listingLinks } from "@/lib/listing-resolve";
import { canonicalCollegesHref } from "@/lib/listing-url";
import { getCollegesMenu } from "@/components/colleges-menu-data";
import { getCoursesMenu } from "@/components/courses-menu-data";
import { HEADER_HREF, loadSiteChrome, visibleHeaderItems } from "@/lib/site-chrome";

export async function SiteHeader() {
  // The logo, and the order and wording of the links, as set under Navigation > Header & Footer.
  const [rawColleges, rawCourses, chrome, links] = await Promise.all([getCollegesMenu(), getCoursesMenu(), loadSiteChrome(), listingLinks()]);
  // The addresses the admin gave to selections replace the generated ones in the menu links.
  const withSlugs = (groups: MenuGroup[]): MenuGroup[] =>
    groups.map((g) => ({
      ...g,
      items: g.items.map((i) => ({
        ...i,
        href: canonicalCollegesHref(i.href, links.ents, links.slugs),
        children: i.children?.map((c) => ({ ...c, href: canonicalCollegesHref(c.href, links.ents, links.slugs) })),
      })),
    }));
  const collegesMenu = withSlugs(rawColleges);
  const coursesMenu = withSlugs(rawCourses);
  const navLinks = visibleHeaderItems(chrome);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-3 min-[440px]:gap-4 min-[440px]:px-4 sm:px-6 lg:gap-6 lg:px-8">
        {/* Inline via SiteLogo rather than an <Image>: the badge reads --logo-*
            custom properties, so it recolours with the palette switcher instead
            of carrying a fixed plate colour. */}
        <Link href="/" className="flex shrink-0 items-center" aria-label="TopCollegePath — home">
          {/* Tagline included, per the client's 5 Sep note. 3.66:1, so height
              drives width: 40px tall is 146px wide, 56px is 205px, 64px is
              234px, 72px is 263px. Below 440px the lockup drops to 40px so the
              bar (logo, Login, menu button) fits a 320px phone without the
              page scrolling sideways — the responsive report found 56px forced
              the page out to 439px. */}
          <BrandLogo logo={chrome.headerLogo} className="h-10 w-auto min-[440px]:h-14 sm:h-16 lg:h-[72px]" />
        </Link>

        <nav className="ml-auto hidden items-center gap-6 text-sm font-medium text-ink-soft lg:flex">
          {navLinks.map((link) =>
            link.id === "colleges" ? (
              <CollegesMenu key={link.id} label={link.label} href={link.href} groups={collegesMenu} />
            ) : link.id === "courses" ? (
              <CollegesMenu key={link.id} label={link.label} href={link.href} groups={coursesMenu} allLink="All Courses" />
            ) : (
              <Link key={link.id} href={link.href} className="hover:text-brand">
                {link.label}
              </Link>
            ),
          )}
        </nav>

        {/* In flow so the header sizes to it; ml-auto pins it right on the
            narrower breakpoints where the nav above is hidden. Client component:
            reading the session here would make every public page dynamic. */}
        <HeaderAccount />

        {/* Below lg the links above are hidden, so they move in here. */}
        <MobileNav
          links={navLinks.map((l) => ({ label: l.label, href: l.href }))}
          menus={[{ href: HEADER_HREF.colleges, groups: collegesMenu }, { href: HEADER_HREF.courses, groups: coursesMenu }]}
        />
      </div>
    </header>
  );
}
