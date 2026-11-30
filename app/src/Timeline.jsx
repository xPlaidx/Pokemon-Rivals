// The trainer's timeline (opened from the Trainer ID card): notable moments, newest first, grouped by day.
import React from "react";
import { BackButton, SwipePage } from "./ui";
import { Sprite, Icon, BadgeIcon, ShinyMark, TrainerPortrait } from "./art";
import { speciesLabel } from "../shared/game-data.js";

const name = (s) => (s ? speciesLabel(s) : "a Pokémon");
function describe(m) {
  switch (m.kind) {
    case "start":
      return { title: "Your timeline began", text: "From here on, your big moments are kept here." };
    case "dex":
      return { title: `Registered ${name(m.species)}`, text: `Pokédex entry ${m.number}`, species: m.species };
    case "shiny":
      return { title: `Caught a shiny ${name(m.species)}!`, text: m.idle ? "On an idle expedition" : "In the wild", species: m.species, shiny: true };
    case "gift":
      return { title: `Received ${name(m.species)}`, text: "A Pokémon gift", species: m.species, shiny: m.shiny };
    case "hatch":
      return { title: `Hatched ${m.shiny ? "a shiny " : ""}${name(m.species)}`, text: m.tier ? `From a ${m.tier} egg` : "From an egg", species: m.species, shiny: m.shiny };
    case "evolve":
      return { title: `${name(m.from)} evolved into ${name(m.to)}`, species: m.to, shiny: m.shiny };
    case "level":
      return { title: `Reached Trainer Lv. ${m.level}`, trainer: true };
    case "badge":
      return { title: `Earned the ${m.name || "Gym badge"}`, text: m.leader ? `Beat ${m.leader}` : "", badge: m.badge };
    case "champion":
      return { title: m.region && m.region !== "kanto" ? `Became the ${m.region[0].toUpperCase() + m.region.slice(1)} Champion!` : "Became the Pokémon League Champion!", trainer: true };
    case "grand-champion":
      return { title: "Became a Grand Champion!", text: "Champion of every region", trainer: true };
    case "trade":
      return {
        title: `Traded ${name(m.gave)} for ${name(m.got)}`,
        text: `With ${m.with}${m.evolved ? ` · it evolved into ${name(m.evolved)}` : ""}`,
        species: m.evolved || m.got,
      };
    case "pokerus":
      return { title: `${name(m.species)} caught Pokérus`, text: "It gains double EVs from now on", species: m.species };
    default:
      return { title: m.kind };
  }
}
const dayLabel = (at) => {
  const d = new Date(at),
    today = new Date();
  const same = (a, b) => a.toDateString() === b.toDateString();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (same(d, today)) return "Today";
  if (same(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
};
const timeLabel = (at) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export default function Timeline({ player: p, back }) {
  const list = [...(p.timeline || [])].sort((a, b) => b.at - a.at);
  const days = [];
  for (const m of list) {
    const label = dayLabel(m.at);
    if (days.at(-1)?.label !== label) days.push({ label, items: [] });
    days.at(-1).items.push(m);
  }
  return (
    <SwipePage back={back} className="timeline-page">
      <header className="subpage-heading">
        <BackButton label="Back" onClick={back} />
        <h1 className="page-title">
          <Icon name="journal" size={26} />
          Timeline
        </h1>
      </header>
      {!list.length && <p className="muted">Your big moments will show up here.</p>}
      {days.map((d) => (
        <section key={d.label} className="timeline-day" aria-label={d.label}>
          <h2>{d.label}</h2>
          <ol className="timeline-list">
            {d.items.map((m, i) => {
              const v = describe(m);
              return (
                <li key={`${m.at}-${i}`} className="timeline-item" data-kind={m.kind}>
                  <span className="timeline-mark" aria-hidden="true">
                    {v.badge ? (
                      <BadgeIcon id={v.badge} earned size={30} />
                    ) : v.species ? (
                      <Sprite species={v.species} form={v.form} gender={v.gender} shiny={v.shiny} size={40} />
                    ) : v.trainer ? (
                      <TrainerPortrait size={34} />
                    ) : (
                      <Icon name="journal" size={22} />
                    )}
                  </span>
                  <span className="timeline-body">
                    <strong>
                      {v.title} {v.shiny && <ShinyMark />}
                    </strong>
                    {v.text && <small>{v.text}</small>}
                  </span>
                  <time className="timeline-time" dateTime={new Date(m.at).toISOString()}>
                    {timeLabel(m.at)}
                  </time>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </SwipePage>
  );
}
