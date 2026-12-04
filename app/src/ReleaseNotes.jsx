import React from "react";
import { Icon } from "./art";

// Release notes made easy to scan: each note gets a topic icon, a short bold headline and the detail underneath.
const TOPICS = [
  [/egg|hatch|incubator/i, "gift", "egg"],
  [/shiny|sparkle/i, "shiny", "shiny"],
  [/sound|audio|haptic|music|chime/i, "sound", "sound"],
  [/battle|gym|league|champion|trainer|move\b|moves\b|victory road/i, "battle", "battle"],
  [/pok[eé]dex|dex\b/i, "pokedex", "dex"],
  [/mart|shop|bag|item|buy|sell|ticket/i, "mart", "shop"],
  [/research|journal|oak|quest|goal/i, "research", "research"],
  [/friend|trade|online/i, "friends", "social"],
  [/region|expedition|explor|location|map|safari/i, "explore", "explore"],
  [/team|party|box|collection|pok[eé]mon details|nickname/i, "collection", "team"],
  [/setting|tip|motion|accessib/i, "settings", "settings"],
  [/fix|bug|no longer|now works|works again|correct/i, "shield", "fix"],
];
export const topicOf = (text) => TOPICS.find(([re]) => re.test(text)) || [null, "spark", "new"];

// "Title: detail" or "First sentence. The rest." -> { title, body }
export function splitNote(text) {
  const clean = String(text).trim();
  const colon = clean.indexOf(": ");
  if (colon > 3 && colon <= 44) return { title: clean.slice(0, colon), body: clean.slice(colon + 2) };
  const stop = clean.search(/[.!?](\s|$)/);
  if (stop > 0 && stop < clean.length - 1 && stop <= 90) return { title: clean.slice(0, stop + 1), body: clean.slice(stop + 2) };
  return { title: clean, body: "" };
}

export function NoteList({ items, start = 0 }) {
  return (
    <ul className="rn-list">
      {items.map((line, i) => {
        const { title, body } = splitNote(line),
          [, icon, tone] = TOPICS.find(([pattern]) => pattern.test(title)) || topicOf(line);
        return (
          <li key={i} className="rn-item" data-tone={tone} style={{ "--i": start + i }}>
            <span className="rn-icon" aria-hidden="true">
              <Icon name={icon} size={20} />
            </span>
            <span className="rn-text">
              <strong>{title}</strong>
              {body && <span>{body}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// The big header: a glowing badge, the version and a short line.
export function ReleaseHero({ label, line, tag = "NEW" }) {
  return (
    <div className="rn-hero">
      <span className="rn-badge" aria-hidden="true">
        <Icon name="spark" size={30} />
      </span>
      <span className="rn-tag">{tag}</span>
      <h2>{label}</h2>
      {line && <p>{line}</p>}
    </div>
  );
}
