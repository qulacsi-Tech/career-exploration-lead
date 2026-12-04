import { adminGetCatalogue, adminGetCollegePools, adminGetEligibility, adminGetFields } from "@/lib/api";
import { withAdminToken } from "@/lib/admin-session";
import { CatalogueAdmin, type CatalogueTab } from "@/components/admin/catalogue-admin";

const TABS: CatalogueTab[] = ["categories", "courses", "specialisations", "eligibility"];

/*
  Server component: the three lists a college is described with, read through the admin API
  with the session token. The categories are the homepage fields; the other two come from the
  catalogue.
*/
export default async function AdminCataloguePage({ searchParams }: PageProps<"/admin/catalogue">) {
  const { tab } = await searchParams;
  const [categories, { courses, specialisations }, eligibility, pools] = await withAdminToken((token) =>
    // The exams a course page can list come from the directory (a failure only empties the suggestions).
    Promise.all([adminGetFields(token), adminGetCatalogue(token), adminGetEligibility(token), adminGetCollegePools(token).catch(() => null)]),
  );
  const initialTab = TABS.find((t) => t === tab) ?? "categories";
  return <CatalogueAdmin categories={categories} courses={courses} specialisations={specialisations} eligibility={eligibility} exams={pools?.exams ?? []} initialTab={initialTab} />;
}
