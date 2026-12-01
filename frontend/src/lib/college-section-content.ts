/**
 * Which of a college's tabs have something to show. A tab with nothing (no courses, no reviews, no placement record,
 * no written text...) is left out of the tab rail and skipped by "Next", so a visitor is never sent to an empty page.
 * Each rule matches the empty state of that tab's page (app/(site)/college/[slug]/[section]/page.tsx); the page itself
 * still answers at its address, with its empty-state card, for a link made before.
 *
 * Server only: News and Compare look up the college's linked articles and similar colleges.
 */
import { cache } from "react";
import { getArticles, type CollegeDetail as College } from "@/lib/api";
import { collegeSections, TAB_SLUG_FOR_SECTION, type CollegeSection } from "@/lib/college-sections";
import { faqsOf } from "@/lib/college-insights";
import { collegesBySlugs, similarColleges } from "@/lib/comparison-resolve";
import { comparisonsFeaturing } from "@/lib/comparison-data";
import { isRichTextEmpty } from "@/lib/rich-text";

/** How many news items are linked to the college in the admin (articles written about it). */
const linkedNewsCount = cache(async (slug: string) => {
  try {
    return (await getArticles({ college: slug, limit: 1 })).meta.total;
  } catch {
    return 0;
  }
});

/** Whether there is any college to compare it with: the ones pinned in the editor, the nearest ones, or a curated comparison. */
const hasComparison = cache(async (college: College) => {
  if (comparisonsFeaturing(college.slug).length > 0) return true;
  try {
    if (college.similarSlugs.length > 0 && (await collegesBySlugs(college.similarSlugs.slice(0, 2))).length > 0) return true;
    return (await similarColleges(college, 2)).length > 0;
  } catch {
    return false;
  }
});

async function hasContent(college: College, slug: string): Promise<boolean> {
  switch (slug) {
    case "":
      return true;
    case "courses":
    case "fees":
      return college.courses.length > 0;
    case "reviews":
      return college.reviews.length > 0;
    case "placements":
      return !!college.placement || college.placements.length > 0;
    case "cutoffs":
      return college.cutoffs.length > 0;
    case "rankings":
      return (college.allRankings ?? []).length > 0 || (college.ranking?.rank ?? 0) > 0;
    case "gallery":
      return college.gallery.length > 0 || college.videos.length > 0;
    case "faculty": {
      const roster = college.faculty;
      return roster.count !== null || roster.studentRatio !== "" || roster.phdPercent !== null || roster.members.length > 0;
    }
    case "compare":
      return hasComparison(college);
    case "qna":
      return faqsOf(college).length > 0;
    case "articles":
      return college.articles.length > 0 || college.alerts.length > 0 || college.media.length > 0 || (await linkedNewsCount(college.slug)) > 0;
    default: {
      // The written tabs (Admissions, Infrastructure, Scholarships): text, or pictures and videos added to the tab.
      const tab = TAB_SLUG_FOR_SECTION[slug];
      if (!tab) return true;
      const doc = college.tabs?.[tab];
      return (!!doc && !isRichTextEmpty(doc)) || (college.tabMedia?.[tab] ?? []).length > 0;
    }
  }
}

/** The college's tabs that have something to show, in the rail's order. College Info is always there. */
export const visibleSections = cache(async (college: College): Promise<CollegeSection[]> => {
  const shown = await Promise.all(collegeSections.map((section) => hasContent(college, section.slug)));
  return collegeSections.filter((_, i) => shown[i]);
});
