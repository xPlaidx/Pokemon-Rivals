// Persist only the non-legacy format. Missing format means Singles.
export const formatOf = run => run?.format === "doubles" ? "doubles" : "singles";
export function validateFrontierFormat(format = "singles") {
  if (!["singles","doubles"].includes(format)) throw Error("Choose Singles or Doubles.");
  return format;
}
export const formatTeamSize = format => format === "doubles" ? 4 : 3;
export function formatRecord(base, format = "singles") {
  return format === "doubles" ? (base.doubles ??= { best:0, symbols:{}, totalWins:0, trades:0 }) : base;
}
