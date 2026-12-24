import { formatDuration } from "@/lib/program-format";
import { withSeo } from "@/lib/page-seo";
import { batchLabel } from "@/lib/batch";
import { Suspense } from "react";
import type { Metadata } from "next";
import { AwardsSection } from "@/components/college/awards-section";
import { FacultyGlance } from "@/components/college/faculty-glance";
import { pageText } from "@/lib/page-text";
import { BellRing, Headset, MessagesSquare, PhoneCall, ShieldCheck, Sparkles, Trophy } from "lucide-react";
import {
  BigFigure,
  CardLink,
  ColumnLabel,
  DataList,
  DetailCard,
  FaqAccordion,
  IconStat,
  MeterList,
  PeerGrid,
  PollStat,
  ReviewSnippet,
  ScoreRow,
} from "@/components/college/detail-ui";
import { Chip } from "@/components/ui/chip";
import { ExamNameLink } from "@/components/exam-name-link";
import { examLinksFor } from "@/lib/exam-links";
import { examNameHref } from "@/lib/exam-name-href";
import {
  faqsOf,
  isRealPackage,
  longDate,
  lakhValue,
  packageHeadline,
  percentOf,
  shortFee,
  shortNameOf,
  cutoffLabel,
} from "@/lib/college-insights";
import { plural } from "@/lib/college-rules";
import { sectionHref } from "@/lib/college-sections";
import { visibleSections } from "@/lib/college-section-content";
import { TabGlimpse } from "@/components/college/tab-glimpse";
import { getCollege, getCollegeSlugs, getHomeData, getLocations, getSimilarColleges } from "@/lib/api";
import type { College, CollegeDetail } from "@/lib/api";
import { CollegeEnquiryModal } from "@/components/college/college-enquiry-modal";
import { PageSearch } from "@/components/college/page-search";
import { ActionButton } from "@/components/college/college-actions";
import { RecruiterMarquee } from "@/components/college/recruiter-marquee";
import { collegeHref, collegeKey } from "@/lib/entity-url";
import { findByKey, resolveByKey } from "@/lib/entity-resolve";

export async function generateStaticParams() {
  try {
    const slugs = await getCollegeSlugs();
    return slugs.map((slug) => ({ slug }));
  } catch {
    // Backend unavailable at build time — pages render on-demand
    return [];
  }
}

async function pageMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug: key } = await params;
  try {
    const college = await findByKey(key, getCollege);
    if (!college) return { title: "College not found" };
    return {
      title: college.seo.metaTitle || `${college.name}: Courses, Fees, Placements & Reviews`,
      description: college.seo.metaDescription || college.about,
      alternates: { canonical: `/college/${collegeKey(college)}` },
    };
  } catch {
    return { title: "College not found" };
  }
}

export default async function CollegeOverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: key } = await params;

  const college: CollegeDetail = await resolveByKey(key, getCollege, collegeHref);
  // Each accepted exam's chip opens that exam's page, when the exam has one.
  const examLinks = await examLinksFor([...(college.examsAccepted ?? []), ...(college.cutoffs ?? []).map((c) => c.exam)]);
  const slug = college.slug;

  // college-insights helpers accept the same College shape (structural compat)
  const short = shortNameOf(college);
  const href  = (section: string) => sectionHref(collegeKey(college), section);

  const alerts = [...college.alerts].sort(
    (a, b) => Number(b.isUrgent) - Number(a.isUrgent) || b.date.localeCompare(a.date),
  );

  // Fees as bars against the dearest programme, dearest first
  // One entry per course (PGDM, MBA): its specialisations are rows of the same course, so they are not counted or listed.
  const byCourse = new Map<string, NonNullable<typeof college.courses>>();
  for (const course of college.courses ?? []) byCourse.set(course.name, [...(byCourse.get(course.name) ?? []), course]);
  const courseGroups = [...byCourse.values()];
  const feeRows = courseGroups
    .map((rows) => {
      const priced = rows.map((course) => ({ course, lakh: lakhValue(course.fees) })).sort((a, b) => (a.lakh ?? 0) - (b.lakh ?? 0));
      const low = priced[0];
      const high = priced[priced.length - 1];
      // A course whose specialisations differ in fee shows the span.
      const display = shortFee(low.course.fees) === shortFee(high.course.fees) ? shortFee(high.course.fees) : `${shortFee(low.course.fees)} – ${shortFee(high.course.fees)}`;
      return { course: high.course, lakh: high.lakh, display };
    })
    .sort((a, b) => (b.lakh ?? 0) - (a.lakh ?? 0));
  const maxFee = Math.max(...feeRows.map((row) => row.lakh ?? 0), 1);

  // Package spread
  const placement = college.placement;
  const packages = placement
    ? [
        { label: "Average package", value: placement.average },
        { label: "Highest package", value: placement.highest },
      ].filter((p) => isRealPackage(p.value))
    : [];
  const headline = packageHeadline(placement);
  const maxPackage = Math.max(...packages.map((p) => lakhValue(p.value) ?? 0), 1);

  // Options for the enquiry dialog. It still opens with none if either request fails.
  const [enquiryStreams, enquiryCities] = await Promise.all([
    getHomeData().then((h) => h.streams.map((s) => ({ slug: s.slug, name: s.name }))).catch(() => []),
    getLocations().then((l) => l.map((x) => ({ slug: x.slug, name: x.name }))).catch(() => []),
  ]);

  // Peer grid — similar colleges from API
  let peers: College[] = [];
  try {
    peers = await getSimilarColleges(slug, 8);
  } catch {
    peers = [];
  }

  const reviews = [...(college.reviews ?? [])]
    .sort((a, b) => b.rating - a.rating || b.body.length - a.body.length)
    .slice(0, 2);

  // faqsFor needs placement — guard for missing data
  const faqs = college.placement
    ? faqsOf(college as Parameters<typeof faqsOf>[0])
    : [];
  const overall = college.rating;

  return (
    <div id="college-page-content" className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <PageSearch targetId="college-page-content" />
      {/* Opens on ?enquire=1 (the Recommended programs cards link here). Reads the address, so it sits in Suspense. */}
      <Suspense fallback={null}>
        <CollegeEnquiryModal
          collegeSlug={college.slug}
          collegeName={college.name}
          stream={college.stream}
          streams={enquiryStreams}
          cities={enquiryCities}
        />
      </Suspense>
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        {college.name} Overview
      </h2>

      {/* Every other tab's headline figure, each a link to its tab. */}
      <TabGlimpse college={college} sections={await visibleSections(college)} />

      {/* What's new */}
      {alerts.length > 0 && (
        <DetailCard
          title="What's new?"
          action={
            <span className="inline-flex items-center gap-1.5 text-sm text-ink-faint">
              <BellRing className="h-4 w-4" />
              For all courses
            </span>
          }
        >
          <ul className="space-y-3">
            {alerts.map((alert) => (
              <li
                key={`${alert.date}-${alert.title}`}
                className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3.5 ${
                  alert.isUrgent ? "bg-brand-soft" : "bg-bg-alt"
                }`}
              >
                {alert.isUrgent && (
                  <span aria-hidden className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand" />
                  </span>
                )}
                <Chip tone={alert.isUrgent ? "brand" : undefined}>{alert.kind}</Chip>
                <span className="min-w-0 flex-1 font-medium text-ink">{alert.title}</span>
                <span className="shrink-0 text-sm text-ink-faint">{longDate(alert.date)}</span>
              </li>
            ))}
          </ul>
        </DetailCard>
      )}

      {/* Snapshot */}
      <DetailCard>
        <div className="grid gap-10 md:grid-cols-2">
          <div className="space-y-6">
            {(college.ratingBreakdown ?? []).length > 0
              ? (college.ratingBreakdown ?? []).map((row) => <ScoreRow key={row.label} score={row.score} label={row.label} />)
              : ["Placements", "Faculty", "Infrastructure", "Campus Life"].map((label) => <ScoreRow key={label} score={null} label={label} />)}
          </div>
          <div className="space-y-6">
            {/* Each figure keeps its place when missing, so the card never collapses into a blank white box. */}
            <IconStat
              icon="trophy"
              value={college.ranking.rank > 0 ? `#${college.ranking.rank}` : "N/A"}
              label={college.ranking.rank > 0 ? `${[college.ranking.authority, college.stream].filter(Boolean).join(" ")} ranking` : "Ranking"}
            />
            <IconStat icon="rupee" value={college.feesRange || null} label="Total fees, all programmes" />
            <IconStat
              icon="trend"
              value={placement && headline ? headline.value : null}
              label={placement && headline ? `${headline.label}, ${batchLabel(placement)}` : "Average package"}
            />
            <IconStat
              icon="calendar"
              value={college.established ? `${college.established}` : null}
              label={college.established ? `Established · ${college.ownership}` : "Established"}
            />
          </div>
        </div>
      </DetailCard>

      {/* About */}
      {college.about && (
        <DetailCard title={pageText(college, "overview.about")}>
          <p className="max-w-3xl text-lg leading-relaxed text-ink-soft">{college.about}</p>
          <div className="mt-9 grid gap-8 sm:grid-cols-3">
            <BigFigure label="Programmes" value={`${courseGroups.length || college.coursesOffered}`} note="Degrees on offer" />
            <BigFigure
              label="Student rating"
              value={college.rating.toFixed(1)}
              note={`From ${plural(college.reviewCount, "review")}`}
            />
            {college.established && (
              <BigFigure
                label="Years running"
                value={`${new Date().getFullYear() - college.established}`}
                note={`Since ${college.established}`}
              />
            )}
          </div>
        </DetailCard>
      )}

      {/* Approvals, accreditations and rankings, straight under About. */}
      {((college.approvals ?? []).length > 0 || (college.allRankings ?? []).length > 0) && (
        <section aria-label="Approvals, accreditations and rankings" className="overflow-hidden rounded-2xl border border-brand/30 bg-gradient-to-br from-brand-soft via-surface to-surface shadow-sm">
          {/* Side by side only when both have something; one alone takes the full width, with no empty half. */}
          <div
            className={`grid divide-y divide-brand/15 ${
              (college.approvals ?? []).length > 0 && (college.allRankings ?? []).length > 0 ? "md:grid-cols-2 md:divide-x md:divide-y-0" : ""
            }`}
          >
            {(college.approvals ?? []).length > 0 && (
              <div className="p-6">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                  <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" /> Approvals &amp; Accreditations
                </h2>
                <ul className="mt-4 flex flex-wrap gap-2.5">
                  {(college.approvals ?? []).map((approval) => (
                    <li key={approval} className="flex items-center gap-1.5 rounded-xl border border-brand/30 bg-surface px-3.5 py-2 text-sm font-bold text-brand-ink shadow-sm">
                      <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
                      {approval}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(college.allRankings ?? []).length > 0 && (
              <div className="p-6">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                  <Trophy className="h-5 w-5 text-brand" aria-hidden="true" /> Rankings
                </h2>
                <ul className="mt-4 flex flex-wrap gap-2.5">
                  {(college.allRankings ?? []).map((r) => (
                    <li key={`${r.slug ?? r.name}-${r.rank}`} title={r.name} className="flex items-center gap-2 rounded-xl border border-brand/30 bg-surface py-1.5 pl-1.5 pr-3.5 text-sm font-semibold text-ink shadow-sm">
                      <span className="grid h-8 min-w-8 place-items-center rounded-lg bg-brand px-2 font-display font-extrabold text-white">#{r.rank}</span>
                      {r.shortName || r.name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {college.faculty && <FacultyGlance faculty={college.faculty} href={href("faculty")} />}

      <AwardsSection awards={college.awards ?? []} college={college.name} />

      {/* Courses & fees */}
      {feeRows.length > 0 && (
        <DetailCard
          id="courses"
          title={pageText(college, "overview.courses")}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-sm font-semibold text-ink">Exams accepted</span>
{(college.examsAccepted ?? []).map((exam) => (
                  <ExamNameLink key={exam} name={exam} known={examLinks} className="rounded-full transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-brand">
                    <Chip>{exam}</Chip>
                  </ExamNameLink>
                ))}
              </div>
              <CardLink href={href("courses")}>All courses &amp; fees</CardLink>
            </div>
          }
        >
          <div className="grid gap-10 md:grid-cols-2">
            <div>
              <ColumnLabel>Total fees by programme</ColumnLabel>
              <MeterList
                rows={feeRows.map(({ course, lakh, display }) => ({
                  label: course.name,
                  display,
                  fraction: lakh === null ? null : lakh / maxFee,
                }))}
              />
            </div>
            <div>
              <ColumnLabel>Programmes offered</ColumnLabel>
              <DataList
                rows={courseGroups.map(([course]) => ({
                  label: course.name,
                  value: (
                    <>
                      <span className="font-display text-base font-bold text-ink">
                        {formatDuration(course.duration)}
                      </span>{" "}
                      &middot; {course.mode}
                    </>
                  ),
                }))}
              />
            </div>
          </div>
        </DetailCard>
      )}

      {/* Placements */}
      {placement && (
        <DetailCard
          title={`${short} Placements ${batchLabel(placement)}`}
          footer={
            <div className="flex flex-wrap items-center justify-end gap-4">
              <CardLink href={href("placements")}>Full placement report</CardLink>
            </div>
          }
        >
          <div className="grid gap-10 md:grid-cols-2">
            <BigFigure
              label={headline?.label ?? "Average package"}
              value={headline?.value ?? "Not published"}
              note={isRealPackage(placement.highest) ? `Highest ${placement.highest}` : undefined}
            />
            <div>
              <ColumnLabel>Package spread</ColumnLabel>
              <MeterList
                rows={packages.map((p) => {
                  const lakh = lakhValue(p.value);
                  return {
                    label: p.label,
                    display: p.value,
                    fraction: lakh === null ? null : lakh / maxPackage,
                    highlight: p.label === "Average package",
                  };
                })}
              />
            </div>
          </div>
        </DetailCard>
      )}

      {/* Top recruiters: the same moving strip as the Placements tab, so the names are not a single line of small print. */}
      {placement && placement.topRecruiters.length > 0 && (
        <DetailCard title={pageText(college, "overview.recruiters")}>
          <RecruiterMarquee recruiters={placement.recruiters?.length ? placement.recruiters : placement.topRecruiters} />
        </DetailCard>
      )}

      {/* Counsellor call-out */}
      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(28,33,40,0.06)] sm:p-9">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <p className="font-display text-2xl font-extrabold tracking-tight text-brand sm:text-3xl">
              Confused about {short}?
            </p>
            <p className="mt-2 text-base text-ink-soft">
              Talk to an admission counsellor about fees, cut-offs and your chances — free.
            </p>
            <ActionButton
              kind="callback"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-dark"
            >
              <PhoneCall className="h-4 w-4" />
              Get a free callback
            </ActionButton>
          </div>
          <div aria-hidden className="relative mx-auto h-32 w-40 shrink-0 sm:mx-0">
            <span className="absolute inset-4 rotate-6 rounded-3xl bg-brand-soft" />
            <span className="absolute inset-4 -rotate-3 rounded-3xl border-2 border-brand/30 bg-surface" />
            <Headset className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 text-brand" />
            <Sparkles className="absolute right-0 top-0 h-6 w-6 text-gold" />
            <Sparkles className="absolute bottom-1 left-0 h-4 w-4 text-brand/60" />
          </div>
        </div>
      </section>

      {/* What students say */}
      {(college.ratingBreakdown ?? []).length > 0 && (
        <DetailCard
          title={pageText(college, "overview.students")}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-soft">
                Overall <strong className="text-ink">{overall.toFixed(1)} / 5</strong> across{" "}
                {plural(college.reviewCount, "review")}
              </p>
              <CardLink href={href("reviews")}>Read all reviews</CardLink>
            </div>
          }
        >
          <div className="grid gap-10 sm:grid-cols-2">
            {(college.ratingBreakdown ?? []).map((row) => (
              <PollStat
                key={row.label}
                fraction={row.score / 5}
                value={row.score}
                caption={`out of 5 for ${row.label.toLowerCase()}.`}
                note={plural(college.reviewCount, "review")}
              />
            ))}
          </div>
        </DetailCard>
      )}

      {/* Cutoffs */}
      {(college.cutoffs ?? []).length > 0 && (
        <DetailCard
          title={pageText(college, "overview.cutoffs")}
          action={<CardLink href={href("cutoffs")}>All cut-offs</CardLink>}
        >
          <MeterList
            rows={(college.cutoffs ?? []).map((cutoff) => {
              const percent = percentOf(cutoff.score);
              return {
                label: cutoffLabel(cutoff),
                // The row opens the exam's page.
                href: examNameHref(cutoff.exam, examLinks),
                display: cutoff.score,
                fraction: percent === null ? null : percent / 100,
              };
            })}
          />
        </DetailCard>
      )}

      {/* Reviews */}
      {reviews.length > 0 && (
        <DetailCard
          title={pageText(college, "overview.reviews")}
          action={<CardLink href={href("reviews")}>All reviews</CardLink>}
        >
          <div className="space-y-5">
            {reviews.map((review, i) => (
              <ReviewSnippet key={`${review.author}-${i}`} review={review} clamp />
            ))}
          </div>
        </DetailCard>
      )}

      {/* Similar colleges — live from API */}
      {peers.length > 0 && (
        <DetailCard
          title={pageText(college, "overview.similar")}
          action={<CardLink href={href("compare")}>Compare</CardLink>}
        >
          <PeerGrid
            peers={peers.map((peer) => ({
              slug: peer.slug,
              name: peer.name,
              score: peer.rating,
              ownership: peer.ownership,
              city: peer.city,
              state: peer.state,
              reviewCount: peer.reviewCount,
            }))}
          />
        </DetailCard>
      )}

      {/* Q&A */}
      {faqs.length > 0 && (
        <DetailCard footer={<CardLink href={href("qna")}>See all questions</CardLink>}>
          <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-start">
            <span
              aria-hidden
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand"
            >
              <MessagesSquare className="h-8 w-8" />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-brand sm:text-2xl">
                What do students ask about {college.name}?
              </h2>
              <p className="mt-2 text-base leading-relaxed text-ink-soft">
                Quick answers on fees, admissions, cut-offs and placements at{" "}
                <strong className="text-ink">{college.name}</strong>.
              </p>
            </div>
          </div>
          <FaqAccordion faqs={faqs.slice(0, 3)} />
        </DetailCard>
      )}
    </div>
  );
}

export async function generateMetadata(props: Parameters<typeof pageMetadata>[0]): Promise<Metadata> {
  return withSeo(`/college/${(await props.params).slug}`, await pageMetadata(props));
}
