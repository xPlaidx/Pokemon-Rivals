// The Home Journal is a summary, not a list of individually assigned quest slots.
// Keep the exact number of complete goals and actual per-goal progress, but arrange
// visual segments by descending completion so completed goals always lead.
export function journalProgressWidths(goals) {
  return (goals || []).map(({value, target}) =>
    Math.min(100, Math.max(0, 100 * (Number(value) || 0) / Math.max(1, Number(target) || 1)))
  ).sort((a, b) => b - a);
}
