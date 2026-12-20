import { redirect } from "next/navigation";
import { SeoManager } from "@/components/admin/seo-manager";
import { requireAdminToken } from "@/lib/admin-session";
import { adminGetPageSeo, ApiError } from "@/lib/api";

export default async function AdminSeoPage() {
  const token = await requireAdminToken();
  let pages;
  try {
    pages = await adminGetPageSeo(token);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) redirect("/login");
    throw err;
  }
  return <SeoManager initial={pages} />;
}
