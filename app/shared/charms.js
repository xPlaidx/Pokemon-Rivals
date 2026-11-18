// Four Shiny Charms exist: one for each Pokédex (Kanto, Johto, Hoenn) and one for becoming Grand Champion.
// Every charm doubles the shiny odds again, so all four make them 16 times higher (1 in 4,096 becomes 1 in 256). The best chance with charms and a chain together is capped at 1 in 25.
export const MAX_SHINY_CHARMS = 4;
export const CHARM_MULTIPLIERS = [1, 2, 4, 8, 16];
export const charmMultiplier = (p) => CHARM_MULTIPLIERS[Math.min(MAX_SHINY_CHARMS, Math.max(0, p?.items?.shinycharm || 0))];
