// Candy is stored by base evolution family, including when multiple families are claimed at once.
export function candyRewards(before, after) {
  return Object.entries(after?.pokemonCandies || {}).flatMap(([species, total]) => {
    const amount = total - (before?.pokemonCandies?.[species] || 0);
    return amount > 0 ? [{ species, amount }] : [];
  });
}
