/** Colleges share a rank in a list only when their score is the same too. No score on either counts as the same. */
export function sameScore(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = (a ?? "").trim();
  const y = (b ?? "").trim();
  return x === y || (x !== "" && y !== "" && Number(x) === Number(y));
}
