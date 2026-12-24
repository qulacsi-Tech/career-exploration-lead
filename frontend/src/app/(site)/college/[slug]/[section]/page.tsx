import { withSeo } from "@/lib/page-seo";
import { batchLabel } from "@/lib/batch";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, BedDouble, BookOpen, Bus, ClipboardList, FileText, FlaskConical, GraduationCap, MessageSquarePlus, Trophy, Receipt, ShieldCheck, Shirt, UtensilsCrossed, Wifi, type LucideIcon } from "lucide-react";
import { ComparisonTable } from "@/components/comparison-table";
import { CutoffCards } from "@/components/college/cutoff-cards";
import {
  AlertCards,
  CounsellorBand,
  CuratedComparisons,
  FacultyShowcase,
  NewsTimeline,
  PressGrid,
  QaList,
  SectionSpotlight,
  VsDuel,
} from "@/components/college/fancy-sections";
import { docOutline } from "@/lib/college-outline";
import {
  BigFigure,
  CardLink,
  ColumnLabel,
  DetailCard,
  EmptyCard,
  IconStat,
  MeterList,
  PollStat,
  ScoreBadge,
  Stars,
  type IconName,
} from "@/components/college/detail-ui";
import { ActionButton } from "@/components/college/college-actions";
import { StudentQA } from "@/components/college/student-qa";
import { AwardsSection } from "@/components/college/awards-section";
import { RankComparison } from "@/components/college/rank-comparison";
import { pageText } from "@/lib/page-text";
import { TabMediaCard } from "@/components/college/tab-media-card";
import { ReviewList } from "@/components/college/review-list";
import { RecruiterMarquee } from "@/components/college/recruiter-marquee";
import { PlacementBreakdownTable } from "@/components/college/placement-breakdown";
import { CollegeSectionPage } from "@/components/college/section-page";
import { visibleSections } from "@/lib/college-section-content";
import { ApplyButton, CourseApplyProvider } from "@/components/college/course-apply";
import { CourseList } from "@/components/college/course-list";
import { RichText } from "@/components/rich-text";
import { AdmissionOverview } from "@/components/college/admission-overview";
import { GalleryViewer } from "@/components/college/gallery-viewer";
import { NewsCard } from "@/components/colleges/news-card";
import { AdmissionCutoffs } from "@/components/college/admission-cutoffs";
import { splitByHeadings } from "@/lib/rich-text-sections";
import { DEFAULT_TAB_ICON } from "@/lib/tab-icons";
import { Chip } from "@/components/ui/chip";
import { examLinksFor } from "@/lib/exam-links";
import { ExamNameLink } from "@/components/exam-name-link";
import { DEFAULT_RANKINGS_PAGE, type RankingsPageConfig, type RankingsSection } from "@/lib/api";
import { faqsOf, isRealPackage, longDate, lakhValue, overallScore, percentOf, rankingTable, shortFee, programmeTitle, cutoffLabel, cutoffProgramme, isRanked, rankText } from "@/lib/college-insights";
import { plural } from "@/lib/college-rules";
import { mediaUrl } from "@/lib/media";
import { TAB_SLUG_FOR_SECTION, collegeSections, sectionBySlug, sectionHref } from "@/lib/college-sections";
import { comparisonsFeaturing, compareUrl } from "@/lib/comparison-data";
import { collegesBySlugs, publishedComparisons, similarColleges } from "@/lib/comparison-resolve";
import {
  getColleges,
  getArticles,
  getCollege,
  getCollegeSlugs,
  getHomeData,
  getLocations,
  getProgrammesPage,
  type ProgrammePage,
  type College as CollegeBase,
  type CollegeDetail as College,
} from "@/lib/api";
import { emptyDoc, isRichTextEmpty, richTextToHtml } from "@/lib/rich-text";
import { articleKey, collegeHref, collegeKey } from "@/lib/entity-url";
import { findByKey, resolveByKey } from "@/lib/entity-resolve";

/**
 * Every college section that is not the overview, on its own URL.
 *
 * ## One route rather than a file per section
 *
 * The sections differ only in what they render — the routing, the 404 rule, the
 * metadata shape and the page frame are identical across all of them. Here the
 * "does this college have this section" check is written once, read from
 * `lib/college-sections`, and the same predicate drives the rail in the layout.
 *
 * Each body is a column of `DetailCard`s built from the primitives in
 * `components/college/detail-ui`, so every tab reads in the same visual
 * language as the overview: figures, bars and badges first, prose last.
 */

export async function generateStaticParams() {
  /* Every college x every tab: each tab keeps a page at its address, even one left out of the rail for having nothing. */
  try {
    const slugs = await getCollegeSlugs();
    return slugs.flatMap((slug) =>
      collegeSections
        .filter((section) => section.slug !== "")
        .map((section) => ({ slug, section: section.slug })),
    );
  } catch {
    return [];
  }
}

async function pageMetadata({
  params,
}: {
  params: Promise<{ slug: string; section: string }>;
}): Promise<Metadata> {
  const { slug: key, section: sectionSlug } = await params;
  const college = await findByKey(key, getCollege);
  const section = sectionBySlug(sectionSlug);
  if (!college || !section) return { title: "Page not found" };

  return {
    title: `${college.name} ${section.label}: Details & Updates`,
    description: section.blurb(college),
    /* Each section owns its own URL, so each is its own canonical. */
    alternates: { canonical: `/college/${collegeKey(college)}/${section.slug}` },
  };
}

export default async function CollegeSectionRoute({
  params,
}: {
  params: Promise<{ slug: string; section: string }>;
}) {
  const { slug: key, section: sectionSlug } = await params;

  const college = await resolveByKey(key, getCollege, (c) => `${collegeHref(c)}/${sectionSlug}`);

  /* Videos used to be a tab of its own; it now shares the Gallery page. The
     old URL is linked from outside, so it forwards rather than 404s. */
  if (sectionSlug === "videos") permanentRedirect(`/college/${collegeKey(college)}/gallery`);

  const section = sectionBySlug(sectionSlug);
  /* Only a segment that is not a section at all 404s. A section this college
     has nothing for is left out of the rail, but its address still answers with the empty state. */
  if (!section || section.slug === "") notFound();

  return (
    <CollegeSectionPage
      available={await visibleSections(college)}
      college={college}
      sectionSlug={section.slug}
      heading={section.slug === "rankings" ? college.rankingsPage?.heading : reworded(college, `${section.slug}.heading`)}
      description={section.slug === "rankings" ? college.rankingsPage?.description : reworded(college, `${section.slug}.description`)}
    >
      <SectionBody college={college} sectionSlug={section.slug} available={(await visibleSections(college)).map((s) => s.slug)} />
    </CollegeSectionPage>
  );
}

/** The admin's own wording for a key, or undefined when none was written (the usual one is then used). */
function reworded(college: College, key: string): string | undefined {
  return college.pageText?.[key]?.trim() ? pageText(college, key) : undefined;
}

const RICH_TEXT_ICON: Record<string, IconName> = {
  scholarships: "award",
  hostel: "building",
  "admission-process": "grad",
};

/** The address of another tab of this college, or undefined when that tab has nothing to show (so no link leads to an empty page). */
function tabLink(college: College, available: string[], slug: string): string | undefined {
  return available.includes(slug) ? sectionHref(collegeKey(college), slug) : undefined;
}

async function SectionBody({ college, sectionSlug, available }: { college: College; sectionSlug: string; available: string[] }) {
  // Each accepted exam opens that exam's page, when the exam has one.
  const examLinks = await examLinksFor([...(college.examsAccepted ?? []), ...(college.cutoffs ?? []).map((c) => c.exam)]);
  switch (sectionSlug) {
    case "courses":
      return <Courses college={college} />;
    case "fees":
      return <Fees college={college} scholarshipsHref={tabLink(college, available, "scholarships")} />;
    case "faculty":
      return <Faculty college={college} />;
    case "reviews":
      return <Reviews college={college} rankingsHref={tabLink(college, available, "rankings")} />;
    case "placements":
      return <Placements college={college} />;
    case "cutoffs":
      return <Cutoffs college={college} />;
    case "rankings":
      return <Rankings college={college} reviewsHref={tabLink(college, available, "reviews")} />;
    case "gallery":
      return <Gallery college={college} />;
    case "compare":
      return <Compare college={college} />;
    case "qna":
      return <QnA college={college} />;
    case "articles":
      return <News college={college} />;
    default: {
      /* The rich-text sections — Admissions, Infrastructure, Scholarships.
         All three render the same way; only the template differs. */
      const tabSlug = TAB_SLUG_FOR_SECTION[sectionSlug];
      if (!tabSlug) return null;
      const doc = college.tabs?.[tabSlug] ?? emptyDoc();
      if (isRichTextEmpty(doc)) {
        const label = sectionBySlug(sectionSlug)?.label.toLowerCase() ?? "these";
        // No text, but pictures or videos were added: show those rather than the empty message.
        if ((college.tabMedia?.[tabSlug] ?? []).length > 0) {
          return <TabMediaCard items={college.tabMedia?.[tabSlug] ?? []} title={pageText(college, "written.media")} college={college.name} />;
        }
        return (
          <EmptyCard
            icon={RICH_TEXT_ICON[sectionSlug] ?? "grad"}
            title={`No ${label} details yet`}
            body={`${college.name} has not published ${label} information here yet. A counsellor can get you the latest from the college.`}
          />
        );
      }
      const label = sectionBySlug(sectionSlug)?.label ?? "";
      const outline = docOutline(doc);
      // Admissions: a long page of eligibility and dates for several courses is shown a course at a time, when
      // the text has more than one heading to cut it at.
      const admission = sectionSlug === "admission-process";
      const parts = admission ? splitByHeadings(doc) : [];
      const sections = parts.length >= 2 ? parts.map((part, i) => ({ id: `s${i}`, title: part.title, text: part.text, html: richTextToHtml(part.doc) })) : null;
      // Admissions with a course at each heading: each course as its own card, with the facts that hold for all
      // of them in a column beside, instead of one long list of every point.
      if (admission && sections) {
        const header = college.tabHeaders?.[tabSlug];
        const shownLabel = header?.label?.trim() || label;
        return (
          <AdmissionOverview
            icon={header?.icon || DEFAULT_TAB_ICON[tabSlug] || "grad"}
            label={shownLabel}
            heading={header?.heading?.trim() || `Everything about ${shownLabel.toLowerCase()} at ${college.name}`}
            collegeName={college.name}
            courses={sections.map((section, i) => ({ ...section, points: docOutline(parts[i].doc).points }))}
            words={outline.words}
            exams={college.examsAccepted}
            examLinks={examLinks}
            cutoffs={college.cutoffs ?? []}
          >
            {(college.cutoffs ?? []).length > 0 && (
              <div id="cutoff-snapshot" className="scroll-mt-48">
                <AdmissionCutoffs cutoffs={college.cutoffs ?? []} href={`/college/${collegeKey(college)}/cutoffs`} />
              </div>
            )}
          </AdmissionOverview>
        );
      }
      return (
        <>
          <SectionSpotlight
            icon={college.tabHeaders?.[tabSlug]?.icon || DEFAULT_TAB_ICON[tabSlug] || "grad"}
            label={college.tabHeaders?.[tabSlug]?.label?.trim() || label}
            heading={college.tabHeaders?.[tabSlug]?.heading}
            collegeName={college.name}
            topics={outline.topics}
            points={outline.points}
            words={outline.words}
          />
          <DetailCard
            title={pageText(college, "written.full")}
            footer={
              sectionSlug === "admission-process" && college.examsAccepted.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-sm font-semibold text-ink">Exams accepted</span>
{college.examsAccepted.map((exam) => (
                    <ExamNameLink key={exam} name={exam} known={examLinks} className="rounded-full transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-brand">
                      <Chip tone="brand">{exam}</Chip>
                    </ExamNameLink>
                  ))}
                </div>
              ) : undefined
            }
          >
            <RichText doc={doc} className="max-w-3xl" />
          </DetailCard>
          <TabMediaCard items={college.tabMedia?.[tabSlug] ?? []} title={pageText(college, "written.media")} college={college.name} />
          {/* What score it takes, without leaving the page. */}
          {admission && (college.cutoffs ?? []).length > 0 && <AdmissionCutoffs cutoffs={college.cutoffs ?? []} href={`/college/${collegeKey(college)}/cutoffs`} />}
          <CounsellorBand label={label} collegeName={college.name} />
        </>
      );
    }
  }
}

/* ------------------------------------------------------------------ *
   Section bodies
 * ------------------------------------------------------------------ */

async function Courses({ college }: { college: College }) {
  // Each entrance exam in the summary opens its page.
  const examLinks = await examLinksFor(college.examsAccepted ?? []);
  if (college.courses.length === 0) {
    return (
      <EmptyCard
        icon="book"
        title={pageText(college, "courses.empty.title")}
        body={pageText(college, "courses.empty.body")}
      />
    );
  }

  // The courses, each with the specialisations it is offered in: a college lists "MBA" once, however many
  // specialisations it has. A course with none is a single entry.
  const groups: { name: string; rows: College["courses"] }[] = [];
  for (const course of college.courses) {
    const group = groups.find((g) => g.name === course.name);
    if (group) group.rows.push(course);
    else groups.push({ name: course.name, rows: [course] });
  }
  const onlineCourses = groups.filter((g) => g.rows.some((r) => r.onlineOffered)).length;
  // What the Apply dialog offers, and the options its form needs. It still opens with none if either request fails.
  const programmes = college.courses.map((c, i) => ({ key: String(i), course: c.name, specialisation: c.specialisation ?? "", duration: c.duration, mode: c.mode, fees: c.fees }));
  // Three courses to begin with, two specialisations each. The rest are fetched as the visitor asks and scrolls.
  const initial: ProgrammePage = await getProgrammesPage(college.slug, 0, 6, 2).catch(() => ({
    total: groups.length,
    items: groups.slice(0, 3).map((g) => {
      const specialised = g.rows.filter((r) => r.specialisation);
      return { name: g.name, whole: g.rows.find((r) => !r.specialisation) ?? null, specialisations: specialised.slice(0, 2), specialisationTotal: specialised.length };
    }),
  }));
  const [enquiryStreams, enquiryCities] = await Promise.all([
    getHomeData().then((h) => h.streams.map((s) => ({ slug: s.slug, name: s.name }))).catch(() => []),
    getLocations().then((l) => l.map((x) => ({ slug: x.slug, name: x.name }))).catch(() => []),
  ]);
  const modes = [...new Set([...college.courses.map((course) => course.mode), ...(onlineCourses > 0 ? ["Online"] : [])])];

  return (
    <CourseApplyProvider collegeSlug={college.slug} collegeName={college.name} stream={college.stream} programmes={programmes} streams={enquiryStreams} cities={enquiryCities}>
      <DetailCard>
        <div className="grid gap-8 sm:grid-cols-2">
          <IconStat icon="book" value={groups.length} label={groups.length === 1 ? "Course offered" : "Courses offered"} />
          <IconStat icon="layers" value={modes.join(", ")} label="Study modes" />
          {onlineCourses > 0 && <IconStat icon="grad" value={onlineCourses} label={onlineCourses === 1 ? "Course also online" : "Courses also online"} />}
          <IconStat
            icon="grad"
            value={
              college.examsAccepted.length > 0
                ? college.examsAccepted.map((exam, i) => (
                    <span key={exam}>
                      {i > 0 && ", "}
                      <ExamNameLink name={exam} known={examLinks} className="underline-offset-4 transition hover:text-brand hover:underline" />
                    </span>
                  ))
                : null
            }
            label="Entrance exams accepted"
          />
          <IconStat icon="rupee" value={college.feesRange} label="Total fee range" />
        </div>
      </DetailCard>

      <DetailCard title={pageText(college, "courses.all")} action={<ApplyButton />}>
        <p className="-mt-4 mb-5 text-sm text-ink-soft">Click a course to apply for it, or use Apply now to choose from everything on offer.</p>
        <CourseList slug={college.slug} initial={initial} />
      </DetailCard>
    </CourseApplyProvider>
  );
}

/** One bar per programme: a course offered with several specialisations is one row, its fees shown as a range. */
function programmeFeeRows(courses: College["courses"]) {
  const groups = new Map<string, { name: string; fees: { text: string; lakh: number | null }[] }>();
  for (const course of courses) {
    const key = course.name.trim().toLowerCase();
    const group = groups.get(key) ?? { name: course.name.trim(), fees: [] };
    group.fees.push({ text: course.fees, lakh: lakhValue(course.fees) });
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ name, fees }) => {
      const known = fees.filter((f) => f.lakh !== null).sort((a, b) => (a.lakh ?? 0) - (b.lakh ?? 0));
      const low = known[0];
      const high = known[known.length - 1];
      const display = !high ? shortFee(fees[0].text) : low.lakh === high.lakh ? shortFee(high.text) : `${shortFee(low.text)} – ${shortFee(high.text)}`;
      return { name, display, lakh: high?.lakh ?? null };
    })
    .sort((a, b) => (b.lakh ?? 0) - (a.lakh ?? 0));
}

const PERIOD_TEXT: Record<string, string> = { "per year": "per year", "per semester": "per semester", "per month": "per month", "one-time": "one-time", "full course": "for the full course" };

/** An icon that says what a charge is for, from its name. */
function chargeIcon(label: string): LucideIcon {
  const l = label.toLowerCase();
  if (/hostel|room|accommodation|boarding/.test(l)) return BedDouble;
  if (/mess|canteen|food|meal|dining/.test(l)) return UtensilsCrossed;
  if (/transport|bus|travel/.test(l)) return Bus;
  if (/deposit|caution|security|refund/.test(l)) return ShieldCheck;
  if (/admission|registration|enrol/.test(l)) return ClipboardList;
  if (/exam/.test(l)) return FileText;
  if (/lab/.test(l)) return FlaskConical;
  if (/library|book/.test(l)) return BookOpen;
  if (/uniform|kit/.test(l)) return Shirt;
  if (/internet|wi-?fi/.test(l)) return Wifi;
  return Receipt;
}

function AdditionalCharges({ fees }: { fees: College["additionalFees"] }) {
  return (
    <div className="mt-8 border-t border-line pt-6">
      <h3 className="font-display text-lg font-bold text-ink">Additional charges</h3>
      <p className="mt-1 text-sm text-ink-soft">On top of the programme fees above, as published by the college.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {fees.map((fee) => {
          const Icon = chargeIcon(fee.label);
          return (
            <li key={fee.label} className="flex gap-4 rounded-xl border border-brand/30 bg-brand-soft p-4">
              <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-brand text-white">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-semibold text-ink">{fee.label}</p>
                  <p className="font-display text-xl font-extrabold text-brand-ink">{shortFee(fee.amount)}</p>
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                  <span>{PERIOD_TEXT[fee.period] ?? fee.period}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${fee.optional ? "bg-surface text-ink-soft ring-1 ring-line" : "bg-brand-ink text-white"}`}>
                    {fee.optional ? "Optional" : "Mandatory"}
                  </span>
                </p>
                {fee.note && <p className="mt-2 text-sm text-ink-soft">{fee.note}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Fees({ college, scholarshipsHref }: { college: College; scholarshipsHref?: string }) {
  if (college.courses.length === 0) {
    return (
      <EmptyCard
        icon="rupee"
        title={pageText(college, "fees.empty.title")}
        body={pageText(college, "fees.empty.body")}
      />
    );
  }
  const priced = college.courses
    .map((course) => ({ course, lakh: lakhValue(course.fees) }))
    .sort((a, b) => (b.lakh ?? 0) - (a.lakh ?? 0));
  const lowest = priced[priced.length - 1];
  const highest = priced[0];
  const rows = programmeFeeRows(college.courses);
  const maxFee = Math.max(...rows.map((row) => row.lakh ?? 0), 1);
  const charges = college.additionalFees ?? [];

  return (
    <>
      <DetailCard>
        <div className="grid gap-8 sm:grid-cols-3">
          <BigFigure label="Fee range" value={college.feesRange} note="Total, across all programmes" />
          <BigFigure label="Lowest" value={shortFee(lowest.course.fees)} note={programmeTitle(lowest.course)} />
          <BigFigure label="Highest" value={shortFee(highest.course.fees)} note={programmeTitle(highest.course)} />
        </div>
        {scholarshipsHref && (
          <Link
            href={scholarshipsHref}
            className="group/sch mt-8 flex items-center gap-4 rounded-xl border border-gold/40 bg-gradient-to-r from-gold-soft to-bg-alt px-4 py-3.5 transition hover:border-gold hover:shadow-sm"
          >
            <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-gold text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">Scholarships can bring these fees down</span>
              <span className="block text-sm text-ink-soft">See the scholarships {college.shortName || college.name} offers, who can apply and how.</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-brand">
              View scholarships <ArrowRight className="h-4 w-4 transition group-hover/sch:translate-x-0.5" />
            </span>
          </Link>
        )}
      </DetailCard>

      <DetailCard
        title={pageText(college, "fees.total")}
        footer={
          <p className="text-sm text-ink-soft">
            {charges.length > 0
              ? "Total programme fees as published by the college. Hostel, mess and other charges are listed under Fee Structure."
              : "Total programme fees as published by the college. Hostel and mess charges are covered under Infrastructure."}
          </p>
        }
      >
        <MeterList
          rows={rows.map((row) => ({
            label: row.name,
            display: row.display,
            fraction: row.lakh === null ? null : row.lakh / maxFee,
          }))}
        />
      </DetailCard>

      <DetailCard title={pageText(college, "fees.structure")}>
        <div className="-mx-2 overflow-x-auto px-2">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-ink-faint">
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Programme
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Duration
                </th>
                <th scope="col" className="py-3 pr-4 font-semibold">
                  Mode
                </th>
                <th scope="col" className="py-3 text-right font-semibold">
                  Total fees
                </th>
              </tr>
            </thead>
            <tbody>
              {college.courses.flatMap((course, i) => [
                <tr key={`${programmeTitle(course)}-${i}`} className="border-b border-line-soft">
                  <th scope="row" className="py-4 pr-4 font-semibold text-ink">
                    {programmeTitle(course)}
                  </th>
                  <td className="py-4 pr-4 text-ink-soft">{course.duration}</td>
                  <td className="py-4 pr-4 text-ink-soft">{course.mode}</td>
                  <td className="py-4 text-right font-display font-bold text-ink">
                    {shortFee(course.fees)}
                  </td>
                </tr>,
                ...(course.onlineOffered
                  ? [
                      <tr key={`${programmeTitle(course)}-${i}-online`} className="border-b border-line-soft bg-sky-50/50">
                        <th scope="row" className="py-4 pr-4 font-semibold text-ink">
                          {programmeTitle(course)} <span className="ml-1 rounded-full bg-sky-600 px-2 py-0.5 align-middle text-xs font-bold text-white">Online</span>
                        </th>
                        <td className="py-4 pr-4 text-ink-soft">{course.onlineDuration || "—"}</td>
                        <td className="py-4 pr-4 text-ink-soft">Online</td>
                        <td className="py-4 text-right font-display font-bold text-ink">{course.onlineFees ? shortFee(course.onlineFees) : "—"}</td>
                      </tr>,
                    ]
                  : []),
              ])}
            </tbody>
          </table>
        </div>
        {charges.length > 0 && <AdditionalCharges fees={charges} />}
      </DetailCard>
    </>
  );
}

function Faculty({ college }: { college: College }) {
  const faculty = college.ratingBreakdown.find((row) => row.label === "Faculty");
  const roster = college.faculty;
  const hasStats = roster.count !== null || roster.studentRatio !== "" || roster.phdPercent !== null;
  const hasRoster = hasStats || roster.members.length > 0;

  return (
    <>
      {hasRoster && (
        <DetailCard title={pageText(college, "faculty.glance")}>
          <FacultyShowcase
            count={roster.count}
            ratio={roster.studentRatio}
            phdPercent={roster.phdPercent}
            members={roster.members}
          />
        </DetailCard>
      )}
      {faculty && (
        <DetailCard title={pageText(college, "faculty.say")}>
          <div className="grid gap-10 md:grid-cols-2 md:items-center">
            <PollStat
              fraction={faculty.score / 5}
              value={faculty.score}
              caption="out of 5 is how students rate the faculty."
              note={plural(college.reviewCount, "review")}
            />
            <div>
              <ColumnLabel>Faculty against the other categories</ColumnLabel>
              <MeterList
                rows={college.ratingBreakdown.map((row) => ({
                  label: row.label,
                  display: `${row.score.toFixed(1)} / 5`,
                  fraction: row.score / 5,
                  highlight: row.label === "Faculty",
                }))}
              />
            </div>
          </div>
        </DetailCard>
      )}
      {!hasRoster && (
        <EmptyCard
          icon="users"
          title={pageText(college, "faculty.empty.title")}
          body={pageText(college, "faculty.empty.body")}
        />
      )}
    </>
  );
}

function Reviews({ college, rankingsHref }: { college: College; rankingsHref?: string }) {
  if (college.reviews.length === 0) {
    return (
      <EmptyCard
        icon="star"
        title={pageText(college, "reviews.empty.title")}
        body={pageText(college, "reviews.empty.body")}
      />
    );
  }
  const overall = overallScore(college);

  return (
    <>
      <DetailCard>
        <div className="grid gap-10 md:grid-cols-[240px_minmax(0,1fr)] md:items-center">
          <div className="text-center md:text-left">
            <p className="font-display text-7xl font-extrabold leading-none text-ink">
              {overall.toFixed(1)}
            </p>
            <div className="mt-3 flex justify-center md:justify-start">
              <Stars score={overall} className="h-5 w-5" />
            </div>
            <p className="mt-2 text-sm text-ink-soft">
              {plural(college.reviewCount, "student review")}
            </p>
            {rankingsHref && (
              <Link
                href={rankingsHref}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand-soft/60 px-3.5 py-1.5 text-sm font-semibold text-brand-ink transition hover:border-brand hover:bg-brand hover:text-white"
              >
                <Trophy className="h-4 w-4" aria-hidden="true" />
                {isRanked(college.ranking) ? `Ranked ${rankText(college.ranking)}` : "See its rankings"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
          <div>
            <ColumnLabel>{pageText(college, "reviews.category")}</ColumnLabel>
            <MeterList
              rows={college.ratingBreakdown.map((row) => ({
                label: row.label,
                display: `${row.score.toFixed(1)} / 5`,
                fraction: row.score / 5,
              }))}
            />
          </div>
        </div>
      </DetailCard>

      <DetailCard
        title={pageText(college, "reviews.list")}
        action={
          <ActionButton
            kind="review"
            className="inline-flex items-center gap-2 rounded-full border-2 border-brand px-4 py-2 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white"
          >
            <MessageSquarePlus className="h-4 w-4" />
            Write a review
          </ActionButton>
        }
      >
        <ReviewList reviews={college.reviews} />
      </DetailCard>
    </>
  );
}

function Placements({ college }: { college: College }) {
  const placement = college.placement;
  if (!placement) {
    return (
      <EmptyCard icon="grad" title={pageText(college, "placements.empty.title")} body={pageText(college, "placements.empty.body")} />
    );
  }
  const packages = [
    { label: "Average package", value: placement.average },
    { label: "Highest package", value: placement.highest },
  ].filter((p) => isRealPackage(p.value));
  const max = Math.max(...packages.map((p) => lakhValue(p.value) ?? 0), 1);
  const placementScore = college.ratingBreakdown.find((row) => row.label === "Placements");

  return (
    <>
      <DetailCard title={`${pageText(college, "placements.stats")} ${batchLabel(placement)}`}>
        <div className="grid gap-8 sm:grid-cols-2">
          {packages.map((p) => (
            <BigFigure key={p.label} label={p.label} value={p.value} />
          ))}
        </div>
        {placement.placedPercent != null && (
          <div className="mt-8">
            <BigFigure label="Of the batch placed" value={`${placement.placedPercent}%`} />
          </div>
        )}
        <div className="mt-10">
          <ColumnLabel>{pageText(college, "placements.spread")}</ColumnLabel>
          <MeterList
            rows={packages.map((p) => {
              const lakh = lakhValue(p.value);
              return {
                label: p.label,
                display: p.value,
                fraction: lakh === null ? null : lakh / max,
                highlight: p.label === "Average package",
              };
            })}
          />
        </div>
      </DetailCard>

      {placement.topRecruiters.length > 0 && (
        <DetailCard title={pageText(college, "placements.recruiters")}>
          <RecruiterMarquee recruiters={placement.recruiters?.length ? placement.recruiters : placement.topRecruiters} />
        </DetailCard>
      )}

      {(placement.breakdown?.length ?? 0) > 0 && (
        <DetailCard title={`${pageText(college, "placements.byCourse")} ${batchLabel(placement)}`}>
          <PlacementBreakdownTable rows={placement.breakdown} />
        </DetailCard>
      )}

      {college.placements.length > 1 && (
        <DetailCard title={pageText(college, "placements.earlier")}>
          <div className="-mx-2 overflow-x-auto px-2">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-ink-faint">
                  <th scope="col" className="py-3 pr-4 font-semibold">Year</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Average</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">Highest</th>
                  <th scope="col" className="py-3 text-right font-semibold">Placed</th>
                </tr>
              </thead>
              <tbody>
                {college.placements.slice(1).map((row) => (
                  <tr key={row.year} className="border-b border-line-soft">
                    <th scope="row" className="py-4 pr-4 font-semibold text-ink">{batchLabel(row)}</th>
                    <td className="py-4 pr-4 text-ink-soft">{row.average}</td>
                    <td className="py-4 pr-4 text-ink-soft">{row.highest}</td>
                    <td className="py-4 text-right text-ink-soft">{row.placedPercent != null ? `${row.placedPercent}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {college.placements.slice(1).filter((row) => (row.breakdown?.length ?? 0) > 0).map((row) => (
            <details key={row.year} className="mt-4 rounded-lg border border-line">
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-ink">{batchLabel(row)}: by course and specialisation</summary>
              <div className="border-t border-line px-4 pb-2">
                <PlacementBreakdownTable rows={row.breakdown} />
              </div>
            </details>
          ))}
        </DetailCard>
      )}

      {placementScore && (
        <DetailCard title={pageText(college, "placements.say")}>
          <PollStat
            fraction={placementScore.score / 5}
            value={placementScore.score}
            caption="out of 5 is how students rate placement support."
            note={plural(college.reviewCount, "review")}
          />
        </DetailCard>
      )}
    </>
  );
}

function Cutoffs({ college }: { college: College }) {
  if (college.cutoffs.length === 0) {
    return (
      <EmptyCard
        icon="trend"
        title={pageText(college, "cutoffs.empty.title")}
        body={pageText(college, "cutoffs.empty.body")}
      />
    );
  }
  return (
    <>
      <DetailCard title={pageText(college, "cutoffs.summary")}>
        <MeterList
          rows={college.cutoffs.map((cutoff) => {
            const percent = percentOf(cutoff.score);
            return {
              label: cutoffLabel(cutoff),
              display: cutoff.score,
              fraction: percent === null ? null : percent / 100,
            };
          })}
        />
      </DetailCard>
      {/* One card for every programme (no course picked), then one for each course or specialisation. */}
      {[...new Set(college.cutoffs.map((cutoff) => cutoffProgramme(cutoff)))]
        .sort((a, b) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b)))
        .map((programme) => (
          <DetailCard key={programme || "all"} title={programme ? `${programme}: ${pageText(college, "cutoffs.byExam")}` : pageText(college, "cutoffs.byExam")}>
            <CutoffCards cutoffs={college.cutoffs.filter((cutoff) => cutoffProgramme(cutoff) === programme)} />
          </DetailCard>
        ))}
    </>
  );
}

async function Rankings({ college, reviewsHref }: { college: College; reviewsHref?: string }) {
  const cfg: RankingsPageConfig = { ...DEFAULT_RANKINGS_PAGE, ...(college.rankingsPage ?? {}) };
  const held = college.allRankings ?? [];

  // The comparison: the colleges the admin chose, or else this college's peers in its category by rank.
  type Peer = { slug: string; name: string; ranking: { authority: string; rank: number } };
  let peers: Peer[] = [];
  if (cfg.showCompare) {
    try {
      if (cfg.comparePeers.length > 0) {
        const chosen = (await collegesBySlugs(cfg.comparePeers.filter((s) => s !== college.slug))).map((c) => ({ slug: c.slug, name: c.name, ranking: c.ranking }));
        peers = [{ slug: college.slug, name: college.name, ranking: college.ranking }, ...chosen].filter((p) => p.ranking.rank > 0).sort((a, b) => a.ranking.rank - b.ranking.rank);
      } else {
        const directory = (await getColleges({ stream: college.stream, limit: 100 })).data;
        peers = rankingTable(college, directory).rows;
      }
    } catch {
      peers = [];
    }
  }

  // The top row: at most two rankings, the ones chosen for it (else the first two, the pinned one first), then the student rating.
  const chosen = cfg.summaryRankings.length > 0 ? held.filter((r) => r.slug && cfg.summaryRankings.includes(r.slug)) : held;
  const top = [...chosen].sort((a, b) => Number(b.slug === college.pinnedRanking) - Number(a.slug === college.pinnedRanking)).slice(0, 2);

  const sections: Record<RankingsSection, React.ReactNode> = {
    summary:
      top.length > 0 || cfg.showRating ? (
        <DetailCard key="summary">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(10.5rem,1fr))] gap-x-8 gap-y-8">
            {top.map((r) => (
              <BigFigure key={`${r.slug ?? r.name}-${r.rank}`} label={r.shortName || r.authority || "Ranking"} value={`#${r.rank}`} note={r.name} />
            ))}
            {cfg.showRating && (
              <div>
                <p className="text-base text-ink">{cfg.ratingLabel || "Student rating"}</p>
                <div className="mt-2 flex items-center gap-3">
                  <ScoreBadge score={overallScore(college)} size="lg" />
                  <Stars score={overallScore(college)} className="h-5 w-5" />
                </div>
                {reviewsHref && (
                  <Link href={reviewsHref} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
                    From {plural(college.reviewCount, "student review")}: read them
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}
          </div>
        </DetailCard>
      ) : null,

    // Every ranking list the college has been placed in, as entered in the admin (Rankings tab of the college).
    all:
      cfg.showAll && held.length > 0 ? (
        <DetailCard key="all" title={cfg.allTitle ? `${cfg.allTitle} (${held.length})` : `All Rankings (${held.length})`}>
          <ul className="divide-y divide-line border-y border-line">
            {held.map((r) => (
              <li key={`${r.slug ?? r.name}-${r.rank}`} className="py-4">
                <div className="flex items-center gap-4">
                  <span className="grid h-12 min-w-12 shrink-0 place-items-center rounded-xl bg-brand-soft px-2 font-display text-lg font-extrabold text-brand-ink">#{r.rank}</span>
                  <div className="min-w-0">
                    <p className="font-display text-base font-bold text-ink">{r.name}</p>
                    <p className="mt-0.5 text-sm text-ink-soft">
                      {[r.authority, r.stream, r.score ? `Score ${r.score}` : ""].filter(Boolean).join(" · ") || "Ranking"}
                    </p>
                  </div>
                </div>
                {/* This ranking's own banner, whole and uncropped. */}
                {r.slug && college.rankingBanners?.[r.slug] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(college.rankingBanners[r.slug])} alt={`${college.name}: ${r.name}`} className="mt-4 h-auto w-full rounded-xl border border-line bg-surface" />
                )}
              </li>
            ))}
          </ul>
        </DetailCard>
      ) : null,

    awards: cfg.showAwards ? <AwardsSection key="awards" awards={college.awards ?? []} college={college.name} title={cfg.awardsTitle || undefined} /> : null,

    compare:
      cfg.showCompare && peers.length > 0 ? (
        <DetailCard key="compare" title={cfg.compareTitle || `${college.ranking.authority ? `${college.ranking.authority} ` : ""}Rank Among ${college.stream} Peers`}>
          <p className="mb-5 text-sm text-ink-soft">{cfg.compareDescription || "Longer bars rank higher. Bars are drawn relative to the best-ranked college shown."}</p>
          <RankComparison currentSlug={college.slug} peers={peers.map((row) => ({ slug: row.slug, name: row.name, rank: row.ranking.rank }))} />
        </DetailCard>
      ) : null,
  };

  return <>{cfg.order.map((key) => sections[key])}</>;
}

function Gallery({ college }: { college: College }) {
  // Photos the editor flagged as highlights come first.
  const photos = [...college.gallery].sort((a, b) => Number(b.highlight) - Number(a.highlight));
  const videos = college.videos;
  if (photos.length === 0 && videos.length === 0) {
    return (
      <EmptyCard
        icon="images"
        title={pageText(college, "gallery.empty.title")}
        body={pageText(college, "gallery.empty.body")}
      />
    );
  }

  // Each photo and video opens full size in a viewer, with Previous and Next through all of them.
  return <GalleryViewer photos={photos} videos={videos} />;
}

async function Compare({ college }: { college: College }) {
  // Colleges the editor pinned as similar, else the nearest by stream and rank.
  let pinned: CollegeBase[] = [];
  try {
    pinned = college.similarSlugs.length > 0 ? await collegesBySlugs(college.similarSlugs.slice(0, 2)) : [];
  } catch {
    pinned = [];
  }
  let peers: CollegeBase[] = [];
  try {
    peers = pinned.length > 0 ? pinned : await similarColleges(college, 2);
  } catch {
    peers = [];
  }
  const curated = (await publishedComparisons(comparisonsFeaturing(college.slug))).map((p) => p.comparison);
  if (peers.length === 0 && curated.length === 0) {
    return (
      <EmptyCard
        icon="compare"
        title={pageText(college, "compare.empty.title")}
        body={pageText(college, "compare.empty.body")}
      />
    );
  }

  return (
    <>
      {peers.length > 0 && (
        <DetailCard
          title={pageText(college, "compare.vs")}
          footer={
            <CardLink href={compareUrl([college.slug, ...peers.map((c) => c.slug)])}>
              Open full comparison
            </CardLink>
          }
        >
          <VsDuel
            colleges={[college, ...peers].map((c) => ({
              slug: c.slug,
              name: c.name,
              location: `${c.city}, ${c.state}`,
              rank: c.ranking.rank,
              authority: c.ranking.authority,
              rating: c.rating,
              fees: c.feesRange ?? "",
            }))}
          />
          <div className="mt-8">
            <ComparisonTable colleges={[college, ...peers]} />
          </div>
        </DetailCard>
      )}

      {curated.length > 0 && (
        <DetailCard title={pageText(college, "compare.choose")}>
          <CuratedComparisons
            items={curated.map((c) => ({ slug: c.slug, title: c.title, intro: c.intro }))}
          />
        </DetailCard>
      )}
    </>
  );
}

function QnA({ college }: { college: College }) {
  return (
    <div className="space-y-8">
      <QaList faqs={faqsOf(college)} collegeName={college.name} />
      <StudentQA slug={college.slug} />
    </div>
  );
}

async function News({ college }: { college: College }) {
  // The articles written about this college (Content > Colleges > News), in the site's article format.
  const linked = await getArticles({ college: college.slug, limit: 50 })
    .then((r) => r.data)
    .catch(() => []);
  // Short notes written on the college record before its news used articles.
  const articles = [...college.articles].sort((a, b) => b.date.localeCompare(a.date));
  const alerts = [...college.alerts].sort((a, b) => Number(b.isUrgent) - Number(a.isUrgent) || b.date.localeCompare(a.date));
  const press = [...college.media].sort((a, b) => b.date.localeCompare(a.date));
  if (linked.length === 0 && articles.length === 0 && alerts.length === 0 && press.length === 0) {
    return (
      <EmptyCard
        icon="news"
        title={pageText(college, "news.empty.title")}
        body={pageText(college, "news.empty.body")}
      />
    );
  }

  return (
    <>
      {alerts.length > 0 && (
        <DetailCard title={pageText(college, "news.alerts")}>
          <AlertCards
            alerts={alerts.map((a) => ({
              title: a.title,
              kind: a.kind,
              date: longDate(a.date),
              link: a.link,
              urgent: a.isUrgent,
            }))}
          />
        </DetailCard>
      )}

      {linked.length > 0 && (
        <DetailCard title={pageText(college, "news.latest")}>
          {/* The newest in full, then the rest as a compact list. */}
          <NewsCard article={linked[0]} lead />
          {linked.length > 1 && (
            <section aria-label="More news" className="mt-8">
              <h3 className="font-display text-base font-bold text-ink">More news</h3>
              <ul className="mt-3 divide-y divide-line-soft rounded-2xl border border-line bg-surface">
                {linked.slice(1).map((article) => (
                  <li key={article.slug}>
                    <Link href={`/articles/${articleKey(article)}`} className="group flex items-center gap-4 px-4 py-3.5 transition hover:bg-brand-soft/30">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-[15px] font-bold text-ink transition group-hover:text-brand">{article.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-ink-soft">
                          {[article.date, article.category, article.readMinutes ? `${article.readMinutes} min read` : ""].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </DetailCard>
      )}

      {articles.length > 0 && (
        <DetailCard title={linked.length > 0 ? pageText(college, "news.more") : pageText(college, "news.latest")}>
          <NewsTimeline
            articles={articles.map((a) => ({
              title: a.title,
              date: longDate(a.date),
              author: a.author,
              summary: a.summary,
              paragraphs: a.body ? a.body.split(/\n\s*\n/).filter(Boolean) : [],
            }))}
          />
        </DetailCard>
      )}

      {press.length > 0 && (
        <DetailCard title={pageText(college, "news.press")}>
          <PressGrid
            items={press.map((m) => ({
              title: m.title,
              meta: [m.publication, m.date && longDate(m.date)].filter(Boolean).join(" · "),
              link: m.link,
            }))}
          />
        </DetailCard>
      )}
    </>
  );
}

export async function generateMetadata(props: Parameters<typeof pageMetadata>[0]): Promise<Metadata> {
  return withSeo(`/college/${(await props.params).slug}/${(await props.params).section}`, await pageMetadata(props));
}
