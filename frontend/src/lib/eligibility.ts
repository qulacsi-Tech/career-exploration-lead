/**
 * A course's eligibility is kept one requirement per line: the lines picked from the common pool (Catalogue >
 * Eligibility) and any typed on the course. Older records hold one sentence, which reads as a single line.
 */

const tidy = (text: string) => text.split(/\s+/).filter(Boolean).join(" ");

/** The separate requirements, spacing tidied and repeats dropped. */
export function eligibilityLines(value: string | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of (value ?? "").split(/\r?\n/)) {
    const line = tidy(raw);
    if (line && !seen.has(line.toLowerCase())) {
      seen.add(line.toLowerCase());
      out.push(line);
    }
  }
  return out;
}

/** The lines back into the stored form. */
export const joinEligibility = (lines: string[]) => lines.map(tidy).filter(Boolean).join("\n");
