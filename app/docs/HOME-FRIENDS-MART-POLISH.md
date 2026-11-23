# Home Friends and Pokémart filters

Pending UI changes following the Oak/progression work. Source only; no native build or publication requested.

Home Friends now shows the latest two activities as stacked rows. Trade rows pair the trainer name with both Pokémon sprites/names and a trade arrow; battle rows retain win/loss and trainer. The full activity history and Friends destination remain unchanged. Long names wrap, and both full and user-selected half-width cards keep the same two-entry limit.

Pokémart replaces the separate Show all items button with a 44px touch target carrying a compact X in the filter row. It appears when category/search filters are active, clears both together, closes search and persists the All category. The chosen sort and Buy/Sell mode are preserved. Empty results point to the X. Reset is available while searching. A distinct back arrow closes search, avoiding two identical X buttons.

Native dropdowns retain full option names, accessible labels, selected values and keyboard behavior. Closed sort labels are abbreviated on narrow screens to leave room for the category; wider layouts retain full labels. Focus uses a rounded inset accent outline to avoid clipped square native highlights. Other AppSelect controls retain their existing rendering unless explicitly given the optional compact display label.

Validation: production web build, diff check and three production-browser scenarios passed. Coverage includes latest-two activity limit and Friends navigation; full cards at320/393/852px in light/dark plus a half-width card; single-row filter/reset/search controls and focused dropdown screenshots; category-only, combined category/search and empty-result resets; sort preservation and All after reload. Screenshots reviewed. Evidence: work/home-friends-mart/.

Prior708 game tests remain applicable to unchanged game/server code. All pending Oak upgrades15/30/60 (cap25), exploration EV berries, trainer unlocks and weekly V3 changes remain included. PublishedBeta1.3.1/230 andMain1.3.0/229 remain unchanged; prior pending gameplay still needs a future matching manual server update.
