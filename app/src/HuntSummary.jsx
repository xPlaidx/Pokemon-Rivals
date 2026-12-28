import React, { useState } from "react";
import { Sprite, Icon, TrainerPortrait, ShinyMark } from "./art";
import { ItemIcon } from "./item-art";
import { speciesLabel } from "../shared/game-data.js";
import { EV_NAMES } from "./hunt-session.js";
import { ITEMS } from "../shared/items.js";
import { familyCandyLabel } from "../shared/catch-candy.js";
import { fossilById } from "../shared/fossils.js";
const BALL_LABELS = { balls: ["basic", "Poké Ball"], great: ["great", "Great Ball"], ultra: ["ultra", "Ultra Ball"], master: ["master", "Master Ball"] };
const CATCH_PAGE_SIZE = 40;
const number = (n) => (n || 0).toLocaleString();
function Pill({ children, tone, icon }) {
  return (
    <span className="hunt-pill" data-tone={tone}>
      {icon}
      {children}
    </span>
  );
}
export default function HuntSummary({ session, bank, busy, error, repeatLocation, onContinue }) {
  const [shown, setShown] = useState(CATCH_PAGE_SIZE);
  const count = (outcome) =>
    session.records.filter((r) => r.outcome === outcome).length;
  const caught = session.records.flatMap((r) => (r.caught ? [r.caught] : []));
  const xp = Object.values(session.xp),
    items = Object.values(session.items);
  const bankItems = [
    ...Object.entries(bank?.items || {}).map(([id, amount]) => ({ id, label: ITEMS[id]?.name || id, icon: id, amount })),
    ...Object.entries(BALL_LABELS).flatMap(([key, [icon, label]]) => bank?.amounts?.[key] ? [{ id: key, label, icon, amount: bank.amounts[key] }] : []),
    ...Object.entries(bank?.pokemonCandies || {}).map(([family, amount]) => ({ id: `candy:${family}`, label: familyCandyLabel(family), amount })),
    ...(bank?.fossils || []).map((id) => ({ id: `fossil:${id}`, label: fossilById(id)?.name || id, amount: 1 })),
    ...(bank?.amounts?.tickets ? [{ id: "tickets", label: "Expedition Tickets", amount: bank.amounts.tickets }] : []),
  ];
  const bankTrainerXP = Object.values(bank?.trainerXP || {}).reduce((sum, amount) => sum + amount, 0);
  const evs = Object.entries(EV_NAMES).filter(([id]) => session.evs?.[id] > 0);
  const featured = caught.find((c) => c.shiny) || caught[0] || xp[0]?.mon;
  return (
    <div className="modal-backdrop" onClick={(e) => !busy && !bank && e.target === e.currentTarget && onContinue()}>
      <section
        className="panel modal hunt-summary"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hunt-summary-title"
      >
        <header className="hunt-summary-heading">
          <span className="hunt-summary-emblem" aria-hidden="true">
            {featured ? (
              <Sprite
                species={featured.species} form={featured.form} gender={featured.gender}
                shiny={featured.shiny}
                size={56}
              />
            ) : (
              <ItemIcon id="basic" size={36} />
            )}
          </span>
          <div>
            <h2 id="hunt-summary-title">Hunt summary</h2>
            <p className="muted">{session.area}</p>
          </div>
        </header>
        <div className="hunt-summary-scroll">
          <dl className="hunt-summary-totals" aria-label="Battle outcomes">
            {[
              ["Battles", session.records.length, "total"],
              ["Caught", count("catch"), "catch"],
              ["Defeated", count("win"), "win"],
              ["Fled", count("flee"), "quiet"],
              ["Lost / drawn", count("loss"), "quiet"],
            ].map(([label, value, tone]) => (
              <div key={label} data-tone={value ? tone : "quiet"}>
                <dt>{label}</dt>
                <dd>{number(value)}</dd>
              </div>
            ))}
          </dl>
          <section className="hunt-summary-group" aria-label="Hunt rewards">
            <h3>{bank ? "Hunt rewards" : "Rewards"}</h3>
            {bank && <p className="muted">Banked rewards are added when you collect them. Your Pokémon already earned their EXP.</p>}
            <div className="hunt-pill-group">
              <Pill
                tone={session.research || bank?.amounts?.research ? "reward" : "quiet"}
                icon={<Icon name="research" size={18} />}
              >
                <span>Research</span>
                <b>+{number(session.research + (bank?.amounts?.research || 0))}</b>
              </Pill>
              <Pill
                tone={session.trainerXP || bankTrainerXP ? "reward" : "quiet"}
                icon={<TrainerPortrait size={22} />}
              >
                <span>Trainer EXP</span>
                <b>+{number(session.trainerXP + bankTrainerXP)}</b>
              </Pill>
              <Pill
                tone={session.money || bank?.amounts?.money ? "reward" : "quiet"}
                icon={
                  <span className="money-glyph" aria-hidden="true">
                    ₽
                  </span>
                }
              >
                <span>Pokédollars</span>
                <b>
                  {session.money + (bank?.amounts?.money || 0) < 0 ? "−" : "+"}₽
                  {number(Math.abs(session.money + (bank?.amounts?.money || 0)))}
                </b>
              </Pill>
            </div>
          </section>
          {caught.length > 0 && (
            <section className="hunt-summary-group" aria-label="Pokémon caught">
              <h3>Pokémon caught</h3>
              <ul className="hunt-summary-list">
                {caught.slice(0, shown).map((mon, i) => (
                  <li key={mon.id || i}>
                    <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={48} />
                    <span className="hunt-mon-name">
                      {speciesLabel(mon.species)}
                      {mon.shiny && (
                        <span className="hunt-shiny">
                          <ShinyMark /> Shiny
                        </span>
                      )}
                    </span>
                    <Pill>Lv. {mon.level}</Pill>
                  </li>
                ))}
              </ul>
              {shown < caught.length && (
                <button className="btn secondary" type="button" onClick={() => setShown((n) => n + CATCH_PAGE_SIZE)}>
                  Show more catches ({caught.length - shown} remaining)
                </button>
              )}
            </section>
          )}
          <section
            className="hunt-summary-group"
            aria-label="Pokémon EXP and EVs"
          >
            <h3>Pokémon growth</h3>
            {xp.length ? (
              <ul className="hunt-summary-list">
                {xp.map(({ mon, amount }) => (
                  <li key={mon.id}>
                    <Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={44} />
                    <span className="hunt-mon-name">
                      {mon.nickname || speciesLabel(mon.species)}
                    </span>
                    <Pill tone="xp">+{number(amount)} EXP</Pill>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hunt-summary-empty">
                <Icon name="collection" size={20} />
                No Pokémon EXP earned
              </p>
            )}
            <div className="hunt-ev-row">
              <span>EVs gained</span>
              <div className="hunt-pill-group">
                {evs.length ? (
                  evs.map(([id, name]) => (
                    <Pill key={id} tone="xp">
                      <b>+{number(session.evs[id])}</b> {name}
                    </Pill>
                  ))
                ) : (
                  <Pill tone="quiet">None</Pill>
                )}
              </div>
            </div>
          </section>
          <section className="hunt-summary-group" aria-label="Items received">
            <h3>Items received</h3>
            {items.length || bankItems.length ? (
              <ul className="hunt-summary-list">
                {items.map(({ id, name, amount }) => (
                  <li key={id}>
                    <ItemIcon id={id} size={36} />
                    <span className="hunt-mon-name">{name}</span>
                    <Pill tone="reward">×{number(amount)}</Pill>
                  </li>
                ))}
                {bankItems.map(({ id, label, icon, amount }) => (
                  <li key={`bank:${id}`}>
                    {icon && <ItemIcon id={icon} size={36} />}
                    <span className="hunt-mon-name">{label}</span>
                    <Pill tone="reward">×{number(amount)}</Pill>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hunt-summary-empty">
                <Icon name="bag" size={20} />
                No items received
              </p>
            )}
          </section>
        </div>
        {error && <p role="alert">{error} Your hunt rewards are still saved. Try again when you’re ready.</p>}
        {repeatLocation && (
          <div className="hunt-summary-repeat">
            <p className="muted small">Same route and approach · No ticket needed</p>
            <button type="button" className="btn secondary" disabled={busy} onClick={() => onContinue(true)}>
              {bank ? "Collect & run again" : "Run again"}
            </button>
          </div>
        )}
        <button
          type="button"
          className="btn primary"
          autoFocus
          disabled={busy}
          onClick={() => onContinue()}
        >
          {busy ? "Saving…" : bank ? "Collect & continue" : "Continue"}
        </button>
      </section>
    </div>
  );
}
