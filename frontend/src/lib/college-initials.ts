// Little words an acronym leaves out: Indian Institute *of* Technology is IIT. Same rule as the backend search.
const SKIP = /\b(of|and|the|for|in|at|de)\b/gi;

/** Upper-case first letter of every word of a college's name: "K.R. Mangalam University" -> "KMU". */
export function nameInitials(name: string): string {
  return name
    .replace(SKIP, " ")
    .replace(/[^A-Za-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/** One word of 2 to 10 letters (BIMS, iit), which is looked for in a name's initials as well. */
export function looksLikeAcronym(term: string): boolean {
  return /^[a-z]{2,10}$/i.test(term);
}
