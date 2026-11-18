import { BackButton, SwipePage, AppSelect, capturePeek } from "./ui";
import { avatarPortrait } from "./avatar";
import { areasOf } from "../shared/expeditions.js";
import { legendaryQuestsFor } from "../shared/research-quests.js";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { catalog, speciesLabel } from "../shared/game-data.js";
import { pokedexData as dexData } from "../shared/pokedex-data.js";
import { speciesAvailable, isHoennNative } from "../shared/species-availability.js";
import { regionOpen, openRegionsOf } from "../shared/region-content.js";
import { kantoCaught, KANTO_DEX_IDS } from "../shared/kanto-dex.js";
import { Sprite, Icon } from "./art";
import { playCry } from "./battle-audio";
import { regionalDex, visibleDexRegions, dexProgress } from "../shared/region-progress.js";
const entries = Object.values(catalog.pokemon).sort(
  (a, b) => a.number - b.number,
);
const searchKey = (value) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
export default function Pokedex({ player, initialSelected = null, onBack, onPosition, switcher = null, heading = null }) {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [selected, setSelected] = useState(initialSelected),
    [tab, setTab] = useState("Info"),
    [region, setRegion] = useState("all");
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
    caught = new Set(dex.caught);
  const s = entries.find((s) => s.id === selected && speciesAvailable(player, s.name)),
    info = s && dexData.entries[s.id];
  if (s) {
    const owned = caught.has(s.id),
      known = (region !== "all" && regionalDex(region).includes(s.id) ? regionalDex(region).map(id=>entries.find(e=>e.id===id)) : entries).filter((e) => e && seen.has(e.id) && speciesAvailable(player, e.name)),
      index = known.findIndex((e) => e.id === s.id);
    // Where it is found: Kanto's places, plus Johto's once Johto is open.
    const habitats = openRegionsOf(player).flatMap((r) => areasOf(r)).filter((a) =>
        a.tables.some((t) => t.slots.some((slot) => slot.species === s.name)),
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
            <Icon name="pokedex" size={24} />
            Pokédex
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
            <span className="dex-caught-badge">
              {owned && <Icon name="ball" size={16} />}{" "}
              {owned ? "Caught" : "Seen"}
            </span>
          </div>
          <div className="dex-specimen">
            <div className="dex-specimen-stage">
              <Sprite species={s.name} size={136} />
              <span aria-hidden="true" />
            </div>
            <div className="dex-specimen-name">
              <h1>{speciesLabel(s.name)}</h1>
              <p>{owned ? `${info.category} Pokémon` : "Entry incomplete"}</p>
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
                {owned ? (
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
  const search = searchKey(query);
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
    : entries.filter((e) => speciesAvailable(player, e.name) && (KANTO_DEX_IDS.has(e.id) || seen.has(e.id) || (johtoOpen && regionalDex("johto").includes(e.id)) || isHoennNative(e.name)));
  const list = pool.filter(
    (s) =>
      (!search ||
        searchKey(s.name).includes(search) ||
        `#${String(regional ? regionalNumber.get(s.id) : s.number).padStart(3, "0")}`.includes(search)) &&
      (filter === "All" ||
        (filter === "Caught" ? caught.has(s.id) : seen.has(s.id))),
  );
  return (
    <section className="pokedex">
      {heading || (
        <header className="dex-heading">
          <h1 className="page-title"><Icon name="pokedex" size={26} /> Pokédex</h1>
        </header>
      )}
      {switcher}
      <div className="dex-counts dex-pills">
        <span className="dex-pill">Seen <strong>{progress ? progress.seen : seen.size}</strong></span>
        <span className="dex-pill">Caught <strong>{progress ? progress.caught : johtoOpen ? caught.size : kantoCaught(player)} / {progress ? progress.total : johtoOpen ? pool.length : KANTO_DEX_IDS.size}</strong></span>
      </div>
      <label className="dex-search">
        <span className="sr-only">Find a Pokémon</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name or Pokédex number"
        />
      </label>
      <div className="dex-filter-row dex-header-tools">
        <div className="area-filters" role="group" aria-label="Pokédex filter">
          {["All", "Seen", "Caught"].map((f) => (
            <button
              className="btn secondary"
              key={f}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
        {openRegions.length > 1 && (
          <AppSelect
            label="Region"
            hideLabel
            fitContent
            value={shownRegion}
            onChange={(e) => setRegion(e.target.value)}
          >
            <option value="all">All</option>
            {openRegions.map((r) => (
              <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>
            ))}
          </AppSelect>
        )}
      </div>
      {/* Recreate moved SVG images when switching Dex order so WebKit/Chromium repaint every sprite. */}
      <div className="dex-list" key={shownRegion}>
        {list.map((s) => (
          <button
            key={s.id}
            className="panel dex-row"
            disabled={!seen.has(s.id)}
            onClick={() => {
              listScroll.current = window.scrollY;
              capturePeek();
              setSelected(s.id);
            }}
            aria-label={`Pokédex ${String(regional ? regionalNumber.get(s.id) : s.number).padStart(3, "0")} ${seen.has(s.id) ? s.name : "unknown"}`}
          >
            <span className="dex-number">
              #{String(regional ? regionalNumber.get(s.id) : s.number).padStart(3, "0")}
            </span>
            {seen.has(s.id) ? (
              <Sprite species={s.name} size={48} />
            ) : (
              <span className="dex-unknown" aria-hidden="true">
                ?
              </span>
            )}
            <strong>{seen.has(s.id) ? s.name : "––––––"}</strong>
            {caught.has(s.id) ? (
              <Icon name="ball" size={20} />
            ) : seen.has(s.id) ? (
              <small>Seen</small>
            ) : null}
          </button>
        ))}
      </div>
      {!list.length && <p>No matching entries.</p>}
    </section>
  );
}
