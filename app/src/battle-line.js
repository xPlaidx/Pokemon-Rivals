// The battle text box fits about two short lines, and the level-up card and
// evolution screen already cover levels and evolutions, so a notice shown there
// is cut down to the one thing a battle needs: what was learned (or asked about).
export function battleLine(text, options = {}) {
  const category = options.category || "general";
  if (category === "level" && !(options.details || []).length) return "";
  let parts = [options.title, text, ...(options.details || [])].filter(Boolean);
  if (parts.length > 1)
    parts = parts.filter(
      (part) => !/ reached Lv\. \d+$/.test(part) && !/^Evolved from /.test(part),
    );
  parts = parts.filter(
    (part, i) =>
      parts.indexOf(part) === i &&
      !parts.some((other, j) => j !== i && other !== part && other.includes(part)),
  );
  // "X learned A!" + "X learned B!" read better as one line.
  const learned = parts.map((part) => part.match(/^(.+) learned (.+)!$/));
  if (parts.length > 1 && learned.every(Boolean) && new Set(learned.map((m) => m[1])).size === 1)
    parts = [`${learned[0][1]} learned ${learned.map((m) => m[2]).join(" and ")}!`];
  return parts.join(" ");
}
