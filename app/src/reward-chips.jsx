import React from "react";
import { ITEMS } from "../shared/items.js";
import { Icon, TrainerPortrait } from "./art";
import { ItemIcon } from "./item-art";
import { EggArt, IncubatorArt } from "./Eggs";
import { CountText } from "./premium";

const BALL_IDS = { "Poké Balls": "basic", "Great Balls": "great", "Ultra Balls": "ultra", "Master Balls": "master", Tickets: "ticket" };
const ITEM_IDS = Object.fromEntries(Object.entries(ITEMS).map(([id, i]) => [i.name, id]));
const num = (s) => Number(String(s).replace(/,/g, ""));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Like rewards are added together: three Rare eggs become one "×3 Rare eggs" chip, two "+10 Poké Balls" one "+20".
export function groupRewardLines(lines = []) {
  const out = [],
    seen = new Map();
  for (const line of lines) {
    let key = line,
      n = 1,
      m;
    if ((m = /^(\w+) egg$/.exec(line))) key = `egg:${m[1]}`;
    else if ((m = /^\+([\d,]+) (.+)$/.exec(line)) && (BALL_IDS[m[2]] || /^(Trainer EXP|Research points)$/.test(m[2]))) {
      key = `add:${m[2]}`;
      n = num(m[1]);
    } else if ((m = /^(.+) ×(\d+)$/.exec(line))) {
      key = `item:${m[1]}`;
      n = Number(m[2]);
    }
    if (seen.has(key)) seen.get(key).n += n;
    else {
      const row = { key, line, n };
      seen.set(key, row);
      out.push(row);
    }
  }
  // Identical lines and eggs count their repeats; summed lines carry their total in `n`.
  const counts = new Map();
  for (const line of lines) {
    const k = /^(\w+) egg$/.test(line) ? `egg:${/^(\w+) egg$/.exec(line)[1]}` : line;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return out.map((r) => {
    const times = counts.get(r.key) || 1;
    let m;
    if ((m = /^egg:(\w+)$/.exec(r.key))) {
      const tier = m[1];
      return { kind: "egg", tier, icon: <EggArt tier={tier.toLowerCase()} size={24} />, text: times > 1 ? `×${times} ${cap(tier)} eggs` : `${cap(tier)} egg` };
    }
    if ((m = /^add:(.+)$/.exec(r.key))) {
      const name = m[1],
        total = r.n.toLocaleString("en-US");
      if (name === "Trainer EXP") return { kind: "trainer", icon: <TrainerPortrait size={20} />, text: `+${total} EXP` };
      if (name === "Research points") return { kind: "research", icon: <Icon name="research" size={20} />, text: `+${total} ${name}` };
      return { kind: "ball", icon: <ItemIcon id={BALL_IDS[name]} size={22} />, text: `+${total} ${name}` };
    }
    if ((m = /^item:(.+)$/.exec(r.key))) {
      const id = ITEM_IDS[m[1]];
      return { kind: "item", icon: id ? <ItemIcon id={id} size={22} /> : <Icon name="gift" size={20} />, text: `${m[1]} ×${r.n}` };
    }
    const line = r.line;
    let icon;
    if (/\b(?:Old|Good|Super) Rod\b/i.test(line)) icon = <Icon name="fishing" size={22} />;
    else if (/odds/i.test(line)) icon = <EggArt tier="rare" size={24} />;
    else if (/incubator/i.test(line)) icon = <IncubatorArt size={24} />;
    else if (/^\+₽/.test(line)) icon = <span className="money-glyph" aria-hidden="true">₽</span>;
    else if (/Research point|research encounter permit|research reports/i.test(line)) icon = <Icon name="research" size={20} />;
    else if (/ EXP$/.test(line)) icon = <Icon name="collection" size={20} />;
    else if (/charm/i.test(line)) icon = <Icon name="shiny" size={20} />;
    else icon = <Icon name="gift" size={20} />;
    return { kind: "other", icon, text: times > 1 ? `×${times} ${line}` : line };
  });
}

// The chips of a rewards popup: a sprite, then the (grouped) text.
export function RewardChipItems({ lines }) {
  return groupRewardLines(lines).map((r, i) => (
    <li key={r.text + i} style={{ "--i": i }}>
      {r.icon}
      <span className="reward-chip-text">
        <CountText text={r.text} />
      </span>
    </li>
  ));
}
