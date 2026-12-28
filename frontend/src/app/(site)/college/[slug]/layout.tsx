import { mediaUrl } from "@/lib/media";
import { notFound } from "next/navigation";
import { CollegeActions } from "@/components/college/college-actions";
import { CollegeMasthead } from "@/components/college/college-masthead";
import { collegePhoto } from "@/lib/college-images";
import { faqsOf, monogram, packageHeadline, shortNameOf, taglineOf } from "@/lib/college-insights";
import { getCollege } from "@/lib/api";
import { collegeKey } from "@/lib/entity-url";
import { findByKey } from "@/lib/entity-resolve";
import { sectionHref } from "@/lib/college-sections";
import { visibleSections } from "@/lib/college-section-content";
import { collegesHref } from "@/lib/listing-url";
import { listingLinks } from "@/lib/listing-resolve";

/**
 * Chrome shared by every one of a college's pages: the masthead and the tab
 * rail, over the warm ground the section cards sit on.
 *
 * ## Why a layout and not a component each page renders
 *
 * Next keeps a layout mounted across navigations between its own children, so
 * moving from Courses to Cut-Offs re-renders only the panel below. The banner
 * photograph is not re-fetched or re-decoded and its entrance animation does
 * not replay. The rail's sliding underline also depends on this: a `layoutId`
 * transition needs both the old and new element to exist in one persistent
 * tree, so in any other arrangement the underline would cut rather than slide.
 *
 * Everything on it comes from the college's record in the API (the short title,
 * locality, logo, brochure, Q&A count, photo and video counts, last-saved date),
 * so what an editor saves in the admin is what the masthead shows.
 */
export default async function CollegeLayout({
  children,
  params,
}: LayoutProps<"/college/[slug]">) {
  const { slug: key } = await params;
  // Only looked up here: the page under it owns the redirect to the address with the id.
  const college = await findByKey(key, getCollege);
  if (!college) notFound();

  /* The rail in the usual order, without the tabs this college has nothing for (lib/college-section-content). */
  const sections = (await visibleSections(college)).map((section) => ({
    slug: section.slug,
    label: section.label,
    href: sectionHref(collegeKey(college), section.slug),
  }));

  /*
    Dates resolved here, on the server, so the client never renders a
    different value from the one in the static HTML. "Last updated" is the
    record's own save date from the admin; a record without one falls back to
    the build date, which is when this static page last refreshed.
  */
  // The city and state in the masthead open the colleges list for this college's category in that place.
  const { ents, slugs } = await listingLinks();
  const placeHref = (key: "city" | "state", value: string) => {
    const search = new URLSearchParams({ [key]: value });
    if (college.stream) search.set("stream", college.stream);
    return collegesHref(search, ents, slugs);
  };

  const now = new Date();
  const intake = now.getFullYear() + 1;
  const saved = college.updatedAt ? new Date(college.updatedAt) : null;
  const updatedOn = shortDate(saved && !Number.isNaN(saved.getTime()) ? saved : now);

  // The courses the college runs, for the review form to suggest (one entry per course, not per specialisation).
  const courseNames = [...new Set((college.courses ?? []).map((c) => c.name))];
  // Every course and specialisation as "MBA · Finance", for the apply and brochure forms.
  const programmeLabels = [...new Set((college.courses ?? []).map((c) => (c.specialisation ? `${c.name} · ${c.specialisation}` : c.name)))];

  return (
    <CollegeActions slug={college.slug} name={college.name} courses={courseNames} programmes={programmeLabels} brochureUrl={college.brochureUrl || ""}>
    <div className="bg-bg-alt pb-4">
      <CollegeMasthead
        slug={college.slug}
        name={college.name}
        title={`${shortNameOf(college)}: ${taglineOf(college, intake)}`}
        locality={college.locality || undefined}
        city={college.city}
        state={college.state}
        cityHref={college.city ? placeHref("city", college.city) : undefined}
        stateHref={college.state ? placeHref("state", college.state) : undefined}
        ownership={college.ownership}
        established={college.established ?? 0}
        approvals={college.approvals}
        rating={college.rating}
        reviewCount={college.reviewCount}
        averagePackage={packageHeadline(college.placement)?.value ?? ""}
        averagePackageLabel="Avg. Package"
        qnaCount={faqsOf(college).length}
        photo={college.image || collegePhoto(college.slug)}
        logo={college.logo || undefined}
        monogram={monogram(college.name)}
        brochureHref={college.brochureUrl ? mediaUrl(college.brochureUrl) : "/enquiry"}
        admissionsOpen={!!college.admissionsOpen}
        mediaCount={{
          photos: college.gallery.length,
          videos: college.videos.length,
        }}
        sections={sections}
        updatedOn={updatedOn}
      />

      {children}
    </div>
    </CollegeActions>
  );
}

/** "28 Sep '26". Built by hand: `toLocaleDateString` gives "Sept" on some runtimes. */
function shortDate(date: Date): string {
  const month = date.toLocaleString("en", { month: "short" }).slice(0, 3);
  return `${date.getDate()} ${month} '${String(date.getFullYear()).slice(-2)}`;
}
