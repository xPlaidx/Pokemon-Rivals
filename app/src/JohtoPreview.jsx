import React, { useEffect, useMemo, useState } from "react";
import { BackButton } from "./ui";
import { Icon, Sprite } from "./art";
import { METHOD_NAMES } from "../shared/expeditions.js";
import { speciesData } from "../shared/game-data.js";

// Simulator-only preview of Johto: browse the imported places and the wild Pokémon found in each, read-only.
// Wild battles, expeditions and Gyms there come when Johto is built. The data loads on demand so the app
// bundle does not carry it for everyone else.
const TIMES = { any: "Any time", morning: "Morning", day: "Day", night: "Night" };
export default function JohtoPreview({ onBack }) {
  const [data, setData] = useState(null),
    [selected, setSelected] = useState(null),
    [query, setQuery] = useState("");
  useEffect(() => {
    let alive = true;
    import("../shared/data/johto.json").then((m) => alive && setData(m.default || m));
    return () => { alive = false; };
  }, []);
  const areas = useMemo(
    () => [...(data?.areas || [])].sort((a, b) => a.order - b.order),
    [data],
  );
  const area = areas.find((a) => a.id === selected);
  const back = () => (selected ? setSelected(null) : onBack());
  const heading = (title, label) => (
    <header className="subpage-heading expedition-heading">
      <BackButton label={label} onClick={back} />
      <div className="expedition-title-row">
        <Icon name="explore" size={26} />
        <h1 className="page-title">{title}</h1>
        <small>Johto preview</small>
      </div>
    </header>
  );
  if (!data)
    return <section className="johto-preview">{heading("Johto", "Back to Expeditions")}<p className="muted">Loading Johto…</p></section>;
  if (area) {
    const groups = {};
    for (const t of area.tables || []) {
      const key = `${t.method}|${t.time || "any"}`;
      (groups[key] ||= { method: t.method, time: t.time || "any", mons: {} });
      for (const s of t.slots) {
        const m = (groups[key].mons[s.species] ||= { min: s.minLevel, max: s.maxLevel, weight: 0 });
        m.min = Math.min(m.min, s.minLevel);
        m.max = Math.max(m.max, s.maxLevel);
        m.weight += s.weight;
      }
    }
    return (
      <section className="johto-preview">
        {heading(area.name, "Back to Johto")}
        <p className="muted johto-note">Preview only: wild battles and expeditions here arrive when Johto is built.</p>
        {Object.values(groups).length === 0 && <p className="muted">No wild Pokémon here.</p>}
        {Object.values(groups).map((g) => (
          <section className="panel johto-group" key={`${g.method}${g.time}`}>
            <h3>{METHOD_NAMES[g.method] || g.method} · {TIMES[g.time] || g.time}</h3>
            <div className="johto-mons">
              {Object.entries(g.mons).map(([species, m]) => (
                <span className="johto-mon" key={species}>
                  {speciesData(species) ? <Sprite species={species} size={48} /> : <span className="johto-unknown" aria-hidden="true">?</span>}
                  <strong>{species}</strong>
                  <small>Lv. {m.min === m.max ? m.min : `${m.min}-${m.max}`}</small>
                </span>
              ))}
            </div>
          </section>
        ))}
      </section>
    );
  }
  const q = query.trim().toLowerCase();
  return (
    <section className="johto-preview">
      {heading("Johto", "Back to Expeditions")}
      <p className="muted johto-note">Preview only. Browse Johto's {areas.length} places and the Pokémon found there.</p>
      <input
        className="johto-search"
        type="search"
        placeholder="Search places"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search Johto places"
      />
      {areas
        .filter((a) => !q || a.name.toLowerCase().includes(q))
        .map((a) => {
          const n = new Set((a.tables || []).flatMap((t) => t.slots.map((s) => s.species))).size;
          return (
            <button key={a.id} className="panel history-row johto-row" onClick={() => setSelected(a.id)}>
              <span>
                <strong>{a.name}</strong>
                <small>{a.kind} · {n ? `${n} Pokémon` : "No wild Pokémon"}</small>
              </span>
              <Icon name="chevron" size={16} />
            </button>
          );
        })}
    </section>
  );
}
