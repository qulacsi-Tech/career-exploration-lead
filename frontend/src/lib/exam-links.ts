import { getExams, type Exam } from "@/lib/api";
import { examHref } from "@/lib/entity-url";
import { examShortName } from "@/lib/exam-insights";

/**
 * Exam names as colleges list them ("CAT", "Common Admission Test", "cat") -> the exam's page address. A college
 * lists the exams it accepts as typed words, so each is matched, case aside, against an exam's full name, its name
 * without the bracketed part, its short name and its slug. A name no exam matches is left out: it stays plain text.
 */
export function examLinkMap(exams: Exam[], names: string[]): Record<string, string> {
  const index = new Map<string, string>();
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  for (const exam of exams) {
    const href = examHref(exam);
    for (const key of [exam.name, exam.name.replace(/\s*\(.*\)\s*/, ""), examShortName(exam), exam.slug]) {
      const k = norm(key);
      if (k && !index.has(k)) index.set(k, href);
    }
  }
  const out: Record<string, string> = {};
  for (const name of names) {
    const href = index.get(norm(name));
    if (href) out[name] = href;
  }
  return out;
}

/** The exam page addresses for some exam names, for server components. Nothing when the exams cannot be read. */
export async function examLinksFor(names: string[]): Promise<Record<string, string>> {
  if (!names.length) return {};
  const exams = await getExams({ limit: 100 })
    .then((r) => r.data)
    .catch((): Exam[] => []);
  return examLinkMap(exams, names);
}

