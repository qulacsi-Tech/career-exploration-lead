import Link from "next/link";
import {
  Award,
  BookOpen,
  Building2,
  ChevronRight,
  ClipboardList,
  GitCompareArrows,
  Images,
  IndianRupee,
  MessageCircleQuestion,
  Newspaper,
  Scale,
  Star,
  Trophy,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { CollegeDetail as College } from "@/lib/api";
import { batchLabel } from "@/lib/batch";
import { plural } from "@/lib/college-rules";
import { sectionHref, type CollegeSection } from "@/lib/college-sections";
import { faqsOf, isRanked, lakhValue, overallScore, packageHeadline, rankText, shortFee } from "@/lib/college-insights";
import { collegeKey } from "@/lib/entity-url";

/**
 * "At a glance" on College Info: one tile per tab the college has something for, each with that tab's headline
 * figure (the same one its page opens with) and a link to it. Tabs with nothing are not offered, so a tile never
 * leads to an empty page.
 */

type Glimpse = { icon: LucideIcon; value: string; note: string };

/** What each tab's tile says, from the college record. Undefined: the tab gets no tile (College Info itself). */
function glimpseOf(college: College, slug: string): Glimpse | undefined {
  const courses = college.courses ?? [];
  const programmes = new Set(courses.map((c) => c.name.trim().toLowerCase())).size;
  switch (slug) {
    case "courses": {
      const modes = [...new Set(courses.map((c) => c.mode).filter(Boolean))];
      return { icon: BookOpen, value: plural(programmes, "programme"), note: [modes.slice(0, 2).join(", "), college.examsAccepted.slice(0, 2).join(", ")].filter(Boolean).join(" · ") || "Duration, mode and exams" };
    }
    case "fees": {
      const priced = courses.map((c) => ({ c, l: lakhValue(c.fees) })).filter((x) => x.l !== null).sort((a, b) => (a.l ?? 0) - (b.l ?? 0));
      const range = college.feesRange || (priced.length ? `${shortFee(priced[0].c.fees)} – ${shortFee(priced[priced.length - 1].c.fees)}` : "");
      const extra = (college.additionalFees ?? []).length;
      return { icon: IndianRupee, value: range || "See fees", note: extra > 0 ? `+ ${plural(extra, "other charge")}, like hostel` : "Total fees by programme" };
    }
    case "reviews":
      return { icon: Star, value: `${overallScore(college).toFixed(1)} / 5`, note: `From ${plural(college.reviewCount || college.reviews.length, "student review")}` };
    case "admission-process":
      return { icon: ClipboardList, value: college.admissionsOpen ? "Admissions open" : "How to apply", note: "Steps, documents and dates" };
    case "placements": {
      const p = college.placement;
      const headline = packageHeadline(p);
      return {
        icon: TrendingUp,
        value: headline?.value ?? (p?.placedPercent != null ? `${p.placedPercent}% placed` : "Placement record"),
        note: p ? [headline ? `${headline.label}, ${batchLabel(p)}` : batchLabel(p), p.placedPercent != null && headline ? `${p.placedPercent}% placed` : ""].filter(Boolean).join(" · ") : "Packages and recruiters",
      };
    }
    case "cutoffs": {
      const first = college.cutoffs[0];
      return { icon: Scale, value: first ? `${first.exam} ${first.score}` : "Cut-offs", note: `${plural(college.cutoffs.length, "cut-off")} by exam and category` };
    }
    case "rankings": {
      const lists = college.allRankings ?? [];
      const best = lists.length ? [...lists].sort((a, b) => a.rank - b.rank)[0] : undefined;
      return {
        icon: Trophy,
        value: best ? `#${best.rank} ${best.shortName || best.authority || ""}`.trim() : isRanked(college.ranking) ? rankText(college.ranking) : "N/A",
        note: lists.length > 1 ? `Ranked in ${lists.length} lists` : best?.name || "Where it ranks",
      };
    }
    case "gallery":
      // Whichever there is: a gallery of videos only does not open with "0 photos".
      return college.gallery.length > 0
        ? { icon: Images, value: plural(college.gallery.length, "photo"), note: college.videos.length > 0 ? plural(college.videos.length, "video") : "Campus pictures" }
        : { icon: Images, value: plural(college.videos.length, "video"), note: "Campus videos" };
    case "hostel": {
      const hostel = (college.additionalFees ?? []).find((f) => /hostel|accommodation/i.test(f.label));
      return { icon: Building2, value: hostel ? `Hostel ${shortFee(hostel.amount)}` : "Campus & hostel", note: hostel ? hostel.period : "Hostel, mess, labs and sports" };
    }
    case "faculty": {
      const f = college.faculty;
      return {
        icon: Users,
        value: f.count !== null ? plural(f.count, "faculty member") : f.members.length > 0 ? plural(f.members.length, "profile") : "Faculty",
        note: [f.studentRatio && `${f.studentRatio} student ratio`, f.phdPercent !== null && `${f.phdPercent}% PhDs`].filter(Boolean).join(" · ") || "Who teaches here",
      };
    }
    case "compare":
      return { icon: GitCompareArrows, value: "Compare", note: "Side by side with similar colleges" };
    case "qna":
      return { icon: MessageCircleQuestion, value: plural(faqsOf(college).length, "answer"), note: "Questions students ask most" };
    case "scholarships":
      return { icon: Award, value: "Scholarships", note: "Who can apply and how" };
    case "articles": {
      const count = college.articles.length + college.alerts.length + college.media.length;
      return { icon: Newspaper, value: count > 0 ? plural(count, "update") : "News", note: college.alerts[0]?.title || "Latest news and alerts" };
    }
    default:
      return undefined;
  }
}

export function TabGlimpse({ college, sections }: { college: College; sections: CollegeSection[] }) {
  const tiles = sections.flatMap((section) => {
    const g = section.slug ? glimpseOf(college, section.slug) : undefined;
    return g ? [{ section, ...g }] : [];
  });
  if (tiles.length === 0) return null;
  const key = collegeKey(college);

  return (
    <nav aria-label={`${college.name} at a glance`} className="rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_3px_rgba(28,33,40,0.06)] sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-ink">At a glance</h3>
        <p className="text-xs text-ink-faint">Pick any to open its tab</p>
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map(({ section, icon: Icon, value, note }) => (
          <li key={section.slug}>
            <Link
              href={sectionHref(key, section.slug)}
              className="group/tile flex h-full items-center gap-3 rounded-xl border border-line bg-bg-alt/50 px-3.5 py-3 transition hover:-translate-y-0.5 hover:border-brand/50 hover:bg-brand-soft/40 hover:shadow-sm"
            >
              <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand transition group-hover/tile:bg-brand group-hover/tile:text-white">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold uppercase tracking-wide text-ink-faint">{section.label}</span>
                <span className="block truncate font-display text-base font-bold text-ink" title={value}>{value}</span>
                <span className="block truncate text-xs text-ink-soft" title={note}>{note}</span>
              </span>
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-ink-faint transition group-hover/tile:translate-x-0.5 group-hover/tile:text-brand" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
