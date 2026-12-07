import { speciesData } from "../shared/game-data.js";
import { evYieldText } from "./hunt-session.js";
import { BackButton, SwipePage, AppSelect, capturePeek } from "./ui";
import { avatarPortrait } from "./avatar";
import { areasOf, speciesAt } from "../shared/expeditions.js";
import { legendaryQuestsFor } from "../shared/research-quests.js";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { pokedexData as dexData } from "../shared/pokedex-data.js";
import { speciesAvailable, isHoennNative } from "../shared/species-availability.js";
import { GEN4_IDS } from "../shared/gen4-species.js";
import { regionOpen, openRegionsOf } from "../shared/region-content.js";
import { kantoCaught, KANTO_DEX_IDS } from "../shared/kanto-dex.js";
import { Sprite, Icon } from "./art";
import { playCry } from "./battle-audio";
import { regionalDex, visibleDexRegions, dexProgress } from "../shared/region-progress.js";
import { hasShinyCharm } from "../shared/trainer-actions.js";
import { shinyDexIds } from "../shared/shiny-dex.js";
import { SpeciesResearchPanel } from "./FieldResearch";
import "./pokedex-status.css";
const entries = Object.values(catalog.pokemon).sort(
  (a, b) => a.number - b.number,
);
const searchKey = (value) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
export default function Pokedex({ player, initialSelected = null, onBack, onPosition, switcher = null, heading = null, onClaimResearch, busy }) {
  const [selected, setSelected] = useState(initialSelected),
    [tab, setTab] = useState("Info"),
    [region, setRegion] = useState("all"),
    [statusFilter, setStatusFilter] = useState("all"),
    [shinyMode, setShinyMode] = useState(false),
    // Which Dex the open entry is shown in; opened from the list it follows the list's Dex.
    [detailShiny, setDetailShiny] = useState(false);
  useEffect(() => {
    onPosition?.(selected);
  }, [selected]);
  const listScroll = useRef(0);
  useEffect(() => {
    if (selected) {
      setTab("Info");
      window.scrollTo(0, 0);
    }
  }, [selected]);
  // Returning from an entry lands exactly where the list was left.
  useLayoutEffect(() => {
    if (!selected && listScroll.current) window.scrollTo(0, listScroll.current);
  }, [selected]);
  const dex = player.pokedex || { seen: [], caught: [] },
    seen = new Set(dex.seen),
    caught = new Set(dex.caught),
    shinies = new Set(dex.shiny || []),
    // The Shiny Dex opens with the first Shiny Charm.
    shinyDexOpen = hasShinyCharm(player),
    showShiny = shinyDexOpen && shinyMode,
    viewShiny = shinyDexOpen && detailShiny;
  const s = entries.find((s) => s.id === selected && (speciesAvailable(player, s.name) || seen.has(s.id))),
    info = s && dexData.entries[s.id];
  if (s) {
    const owned = caught.has(s.id),
      hasShiny = shinies.has(s.id),
      known = (region !== "all" && regionalDex(region).includes(s.id) ? regionalDex(region).map(id=>entries.find(e=>e.id===id)) : entries).filter((e) => e && (viewShiny ? caught.has(e.id) || shinies.has(e.id) : seen.has(e.id) && (statusFilter !== "seen" || onBack || e.id === s.id || !caught.has(e.id)))),
      index = known.findIndex((e) => e.id === s.id);
    // Where it is found: Kanto's places, plus Johto's once Johto is open.
    const habitats = openRegionsOf(player).flatMap((r) => areasOf(r)).filter((a) =>
        speciesAt(a, player).includes(s.name),
      ),
      legend = legendaryQuestsFor(player).find((l) => l.species === s.name);
    const monScale = 256 / (info.pokemonScale || 256),
      trainerScale = 256 / (info.trainerScale || 256),
      scale = Math.max(monScale, trainerScale);
    return (
      <SwipePage
        back={() => (onBack ? onBack() : setSelected(null))}
        className="dex-detail"
        inheritPeek={!onBack}
        anywhere
      >
        <header className="dex-detail-toolbar">
          <BackButton
            label={onBack ? "Back to location" : "Back to Pokédex"}
            onClick={() => (onBack ? onBack() : setSelected(null))}
          />
          <span className="page-title">
            <Icon name={viewShiny ? "shiny" : "pokedex"} size={24} />
            {viewShiny ? "Shiny Pokédex" : "Pokédex"}
          </span>
          <button
            className="btn icon-button"
            aria-label="Play cry"
            onClick={() => playCry(s.name)}
          >
            <Icon name="sound" />
          </button>
        </header>
        <section className="panel dex-record">
          <div className="dex-record-identity">
            <span className="dex-entry-number">
              #{String(region !== "all" && regionalDex(region).includes(s.id) ? regionalDex(region).indexOf(s.id) + 1 : s.number).padStart(3, "0")}
            </span>
            <span className="dex-badges">
              <button
                type="button"
                className={`dex-caught-badge${!viewShiny ? " active" : ""}`}
                aria-pressed={!viewShiny}
                disabled={!shinyDexOpen}
                onClick={() => setDetailShiny(false)}
              >
                {owned && <Icon name="ball" size={16} />}{" "}
                {owned ? "Caught" : "Seen"}
              </button>
              {shinyDexOpen && hasShiny && (
                <button
                  type="button"
                  className={`dex-caught-badge is-shiny${viewShiny ? " active" : ""}`}
                  aria-pressed={viewShiny}
                  onClick={() => setDetailShiny(true)}
                >
                  <Icon name="shiny" size={16} /> Shiny
                </button>
              )}
            </span>
          </div>
          <div className="dex-specimen">
            <div className="dex-specimen-stage">
              {viewShiny && !hasShiny ? (
                <div className="dex-silhouette dex-silhouette-large" aria-hidden="true">
                  <Sprite species={s.name} size={136} />
                </div>
              ) : (
                <Sprite species={s.name} size={136} shiny={viewShiny && hasShiny} />
              )}
              <span aria-hidden="true" />
            </div>
            <div className="dex-specimen-name">
              <h1>
                {speciesLabel(s.name)}
                {viewShiny && hasShiny && <Icon name="shiny" size={22} />}
              </h1>
              <p>{viewShiny && !hasShiny ? "No shiny caught yet" : owned ? `${info.category} Pokémon` : "Entry incomplete"}</p>
              {owned && (
                <div className="type-list">
                  {s.types.map((t) => (
                    <span className={`type ${t.toLowerCase()}`} key={t}>
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div
            className="dex-tabs segmented"
            role="group"
            aria-label="Pokédex details"
          >
            {["Info", "Area", "Size"].map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                aria-pressed={tab === t}
                disabled={!owned && t === "Size"}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="dex-entry-content">
            {tab === "Info" && (
              <>
                <section className="dex-ev-yield" aria-label="EV gains"><strong>EVs from defeating</strong><span>{evYieldText(speciesData(s.name)?.evYield)}</span></section>
                {viewShiny && !hasShiny ? (
                  <p className="dex-incomplete">
                    You don't have a shiny {speciesLabel(s.name)} yet. Catch or hatch one to add it to the Shiny Pokédex.
                  </p>
                ) : owned ? (
                  <>
                    <dl className="dex-dimensions dex-measures">
                      <div>
                        <dt>Height</dt>
                        <dd>{s.height.toFixed(1)} m</dd>
                      </div>
                      <div>
                        <dt>Weight</dt>
                        <dd>{s.weight.toFixed(1)} kg</dd>
                      </div>
                      <div>
                        <dt>Footprint</dt>
                        <dd>
                          <img
                            className="dex-footprint"
                            src={`${import.meta.env.BASE_URL}emerald/footprints/${s.id}.png`}
                            alt={`${s.name} footprint`}
                            width="24"
                            height="24"
                          />
                        </dd>
                      </div>
                    </dl>
                    <div className="dex-description">
                      <span className="eyebrow">FIELD ENTRY</span>
                      <p>{info.description}</p>
                    </div>
                  </>
                ) : (
                  <p className="dex-incomplete">
                    Catch {speciesLabel(s.name)} to complete its entry, dimensions and size
                    comparison.
                  </p>
                )}
                {!viewShiny && <SpeciesResearchPanel player={player} species={s.name} onClaim={onClaimResearch} busy={busy} />}
              </>
            )}
            {tab === "Area" && (
              <div className="dex-habitats">
                <h2>Recorded habitats</h2>
                {habitats.length ? (
                  <ul>
                    {habitats.map((a) => (
                      <li key={a.id}>
                        <Icon name="explore" size={16} />
                        {a.name}
                      </li>
                    ))}
                  </ul>
                ) : legend ? (
                  <p>
                    Research encounter · {legend.location}. Follow its permanent
                    investigation in the Journal.
                  </p>
                ) : (
                  <p>No wild habitat recorded.</p>
                )}
              </div>
            )}
            {tab === "Size" && owned && (
              <div className="dex-size">
                <span className="eyebrow">SIZE COMPARISON</span>
                <div className="dex-size-stage">
                  <div style={{ width: (120 * monScale) / scale }}>
                    <Sprite species={s.name} size={(120 * monScale) / scale} />
                  </div>
                  <div style={{ width: (120 * trainerScale) / scale }}>
                    <img
                      src={avatarPortrait()}
                      alt="Trainer"
                      style={{
                        width: "100%",
                        height: "auto",
                        imageRendering: "pixelated",
                      }}
                    />
                  </div>
                </div>
                <div className="dex-size-labels">
                  <span>
                    {speciesLabel(s.name)} · {s.height.toFixed(1)} m
                  </span>
                  <span>Trainer</span>
                </div>
              </div>
            )}
          </div>
        </section>
        <nav className="dex-entry-paging" aria-label="Pokédex entry navigation">
          <button
            className="btn secondary"
            aria-label="Previous Pokédex entry"
            disabled={index <= 0}
            onClick={() => setSelected(known[index - 1].id)}
          >
            <Icon name="back" size={16} />
            <span>{speciesLabel(known[index - 1]?.name) || "Previous"}</span>
          </button>
          <button
            className="btn secondary"
            aria-label="Next Pokédex entry"
            disabled={index >= known.length - 1}
            onClick={() => setSelected(known[index + 1].id)}
          >
            <span>{speciesLabel(known[index + 1]?.name) || "Next"}</span>
            <Icon name="arrow" size={16} />
          </button>
        </nav>
      </SwipePage>
    );
  }
  // Regions the player has opened. With only Kanto there is no region filter (the National Dex is the Kanto Dex).
  const openRegions = visibleDexRegions(player),
    shownRegion = openRegions.includes(region) ? region : "all",
    regional = shownRegion === "all" ? null : regionalDex(shownRegion),
    // A regional Dex is numbered in its own order (Johto's Dex starts at Chikorita), not by National number.
    regionalNumber = new Map((regional || []).map((id, i) => [id, i + 1]));
  const progress = regional ? dexProgress(player, shownRegion) : null;
  // Everyone's Pokédex lists Kanto's 151 plus whatever else they have seen; Johto's species join the list once Johto is open.
  const johtoOpen = regionOpen(player, "johto");
  const pool = regional
    ? regional.map((id) => entries.find((e) => e.id === id)).filter(Boolean)
    : entries.filter((e) => (speciesAvailable(player, e.name) || seen.has(e.id)) && (KANTO_DEX_IDS.has(e.id) || seen.has(e.id) || (johtoOpen && regionalDex("johto").includes(e.id)) || isHoennNative(e.name) || (regionOpen(player, "sinnoh") && (GEN4_IDS.has(e.id) || regionalDex("sinnoh").includes(e.id)))));
  const seenOnly = pool.filter(({ id }) => seen.has(id) && !caught.has(id));
  const unknown = pool.filter(({ id }) => !seen.has(id) && !caught.has(id));
  const effectiveFilter = showShiny ? "all" : statusFilter;
  const list = effectiveFilter === "seen" ? seenOnly : effectiveFilter === "unknown" ? unknown : pool;
  function toggleStatus(filter) {
    listScroll.current = 0;
    setStatusFilter(value => value === filter ? "all" : filter);
    window.scrollTo(0, 0);
  }
  const regionName = shownRegion === "all" ? (openRegions.length > 1 ? "National" : "") : shownRegion[0].toUpperCase() + shownRegion.slice(1),
    dexTitle = `${regionName ? regionName + " " : ""}${showShiny ? "Shiny Dex" : "Pokédex"}`;
  // Hoenn's two event-only entries are not required for its Shiny Dex.
  const shinyIds = regional ? shinyDexIds(shownRegion) : pool.map((e) => e.id),
    shinyTotal = shinyIds.length,
    shinyHave = shinyIds.filter((id) => shinies.has(id)).length;
  return (
    <section className="pokedex">
      <div className="pokemon-sticky">
      {heading || (
        <header className="dex-heading">
          <h1 className="page-title"><Icon name="pokedex" size={26} /> Pokédex</h1>
        </header>
      )}
      {switcher}
      {/* Like the games: pick the dex (the title is the selector), with status filters and progress beneath it. */}
      <div className="dex-titlebar">
        <label className={`dex-title-select${openRegions.length > 1 ? " has-menu" : ""}`}>
          <span className="sr-only">Pokédex region</span>
          <span className="dex-title-text">{dexTitle}</span>
          {openRegions.length > 1 && <Icon name="chevron" size={18} />}
          {openRegions.length > 1 && (
            <select aria-label="Pokédex region" value={shownRegion} onChange={(e) => setRegion(e.target.value)}>
              <option value="all">National</option>
              {openRegions.map((r) => (
                <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>
              ))}
            </select>
          )}
        </label>
        {shinyDexOpen && (
          <button
            type="button"
            className={`btn secondary icon-button dex-switch${showShiny ? " is-shiny" : ""}`}
            aria-label={showShiny ? "Showing the Shiny Dex. Switch to the Pokédex" : "Showing the Pokédex. Switch to the Shiny Dex"}
            title={showShiny ? "Shiny Dex" : "Pokédex"}
            onClick={() => setShinyMode((v) => !v)}
          >
            <Icon name={showShiny ? "shiny" : "ball"} size={20} />
            <span>{showShiny ? "Shiny" : "Dex"}</span>
          </button>
        )}
      </div>
      <div className={`dex-counter${showShiny ? "" : " dex-status-counter"}`} role="group" aria-label={showShiny ? "Shiny Pokédex progress" : "Pokédex status filters"}>
        {showShiny ? (
          <>
            <span>Shiny <strong>{shinyHave} / {shinyTotal}</strong></span>
            {shinyHave === shinyTotal && shinyTotal > 0 && <span className="dex-complete">Complete</span>}
          </>
        ) : (
          <>
            <button type="button" className={`btn dex-status-pill ${statusFilter === "seen" ? "primary" : "secondary"}`}
              aria-pressed={statusFilter === "seen"} title="Seen but not caught" onClick={() => toggleStatus("seen")}>
              Seen <strong>{seenOnly.length}</strong>
            </button>
            <button type="button" className={`btn dex-status-pill ${statusFilter === "unknown" ? "primary" : "secondary"}`}
              aria-pressed={statusFilter === "unknown"} title="Never seen or caught" onClick={() => toggleStatus("unknown")}>
              Unknown <strong>{unknown.length}</strong>
            </button>
            <span className="dex-own-counter">Own <strong>{progress ? progress.caught : johtoOpen ? caught.size : kantoCaught(player)} / {progress ? progress.total : johtoOpen ? pool.length : KANTO_DEX_IDS.size}</strong></span>
          </>
        )}
      </div>
      </div>
      {/* Recreate moved SVG images when switching Dex order so WebKit/Chromium repaint every sprite. */}
      <div className="dex-list" key={shownRegion}>
        {list.map((s) => (
          <button
            key={s.id}
            className="panel dex-row"
            disabled={!(showShiny ? shinies.has(s.id) || caught.has(s.id) : seen.has(s.id))}
            onClick={() => {
              listScroll.current = window.scrollY;
              capturePeek();
              setDetailShiny(showShiny);
              setSelected(s.id);
            }}
            aria-label={`Pokédex ${String(regional ? regionalNumber.get(s.id) : s.number).padStart(3, "0")} ${seen.has(s.id) ? s.name : "unknown"}`}
          >
            <span className="dex-number">
              #{String(regional ? regionalNumber.get(s.id) : s.number).padStart(3, "0")}
            </span>
            {showShiny ? (
              shinies.has(s.id) ? (
                <Sprite species={s.name} size={48} shiny />
              ) : caught.has(s.id) ? (
                <span className="dex-silhouette" aria-hidden="true">
                  <Sprite species={s.name} size={48} />
                </span>
              ) : (
                <span className="dex-unknown" aria-hidden="true">
                  ?
                </span>
              )
            ) : seen.has(s.id) ? (
              <Sprite species={s.name} size={48} />
            ) : (
              <span className="dex-unknown" aria-hidden="true">
                ?
              </span>
            )}
            <strong>{(showShiny ? caught.has(s.id) || shinies.has(s.id) : seen.has(s.id)) ? s.name : "––––––"}</strong>
            {showShiny ? (
              shinies.has(s.id) ? (
                <Icon name="shiny" size={20} />
              ) : null
            ) : caught.has(s.id) ? (
              <Icon name="ball" size={20} />
            ) : seen.has(s.id) ? (
              <small>Seen</small>
            ) : null}
          </button>
        ))}
      </div>
      {!list.length && (
        <p role="status">
          {effectiveFilter === "seen" ? "No seen-but-uncaught Pokémon in this Pokédex."
            : effectiveFilter === "unknown" ? "No unknown Pokémon in this Pokédex."
            : "No matching entries."}
        </p>
      )}
    </section>
  );
}
