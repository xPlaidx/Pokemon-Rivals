import IdlePokemonPicker from "./IdlePokemonPicker";
// Trading with a friend: pick a Pokémon, see theirs, both confirm, then the Gen III trade animation plays.
// The animation follows pokefirered's trade_scene.c with its own art (public/emerald/trade, made by
// scripts/import-trade-art.py): your Pokémon goes into its Poké Ball, the ball leaves, the glowing orb runs
// up the link cable from your GBA, passes the other one in the cable, comes back down, and the new Pokémon
// comes out of its ball.
import React, { useEffect, useRef, useState } from "react";
import { BackButton, SwipePage } from "./ui";
import { Sprite, Icon, ShinyMark } from "./art";
import { ItemIcon } from "./item-art";
import { ITEMS } from "../shared/items.js";
import { tradeBlock } from "../shared/trades.js";
import { speciesData, speciesLabel } from "../shared/game-data.js";
import { storageSlots } from "../shared/storage.js";
import { tradeWishlistOf } from "../shared/trade-wishlist.js";
import "./action-review.css";

const art = (f) => `${import.meta.env.BASE_URL}emerald/trade/${f}`;
const nameOf = (c) => (c ? c.nickname || speciesLabel(c.species) : "");

function MonCard({ c, empty, label }) {
  return (
    <div className={`trade-slot${c ? "" : " is-empty"}`}>
      <small className="eyebrow">{label}</small>
      {c ? (
        <>
          <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={88} />
          <strong>
            {nameOf(c)} {c.shiny && <ShinyMark />}
          </strong>
          <small>
            Lv. {c.level}
            {c.nature ? ` · ${c.nature}` : ""}
          </small>
          {c.heldItem && (
            <small className="trade-held">
              <ItemIcon id={c.heldItem} size={16} />{" "}
              {ITEMS[c.heldItem]?.name || c.heldItem}
            </small>
          )}
          {c.ot && <small className="muted">OT {c.ot}</small>}
        </>
      ) : (
        <p className="muted">{empty}</p>
      )}
    </div>
  );
}

// The Gen III trade sequence. `phase` steps through it on a timer; tapping skips to the end.
const PHASES = [
  ["send", 1300], // your Pokémon glows and goes into its ball
  ["ball-up", 1000], // the ball spins and flies up
  ["cable-up", 1500], // the orb runs up the cable from your GBA
  ["tube", 1400], // the two orbs pass in the cable
  ["cable-down", 1500], // the orb comes back down to your GBA
  ["ball-down", 1100], // the new ball drops in and opens
  ["receive", 1300], // the new Pokémon appears
  ["done", 0],
];
export function TradeAnimation({ sent, received, partner, onDone }) {
  const [i, setI] = useState(0);
  const phase = PHASES[i][0];
  useEffect(() => {
    if (phase === "done") return;
    const t = setTimeout(() => setI((n) => n + 1), PHASES[i][1]);
    return () => clearTimeout(t);
  }, [i]);
  const skip = () => setI(PHASES.length - 1);
  const ball = ["ball-up", "ball-down"].includes(phase);
  const cable = ["cable-up", "cable-down"].includes(phase);
  return (
    <div
      className="trade-anim"
      data-phase={phase}
      role="dialog"
      aria-modal="true"
      aria-label={`Trading ${nameOf(sent)} for ${nameOf(received)}`}
      onClick={phase === "done" ? undefined : skip}
    >
      <div className="trade-stage">
        {(phase === "send" || phase === "receive" || phase === "done") && (
          <>
            <img className="trade-light" src={art("light.png")} alt="" />
            <span className="trade-mon">
              <Sprite
                species={(phase === "send" ? sent : received).species}
                form={(phase === "send" ? sent : received).form} gender={(phase === "send" ? sent : received).gender}
                shiny={(phase === "send" ? sent : received).shiny}
                size={112}
              />
            </span>
          </>
        )}
        {(phase === "send" || ball) && (
          <span
            className="trade-ball"
            style={{ backgroundImage: `url(${art("pokeball.png")})` }}
          />
        )}
        {cable && (
          <span className="trade-gba">
            <img src={art("gba-cable.png")} alt="" />
            <img className="trade-orb" src={art("glow.png")} alt="" />
          </span>
        )}
        {phase === "tube" && (
          <span className="trade-tube">
            <img src={art("cable.png")} alt="" />
            <img className="trade-orb up" src={art("glow.png")} alt="" />
            <img className="trade-orb down" src={art("glow.png")} alt="" />
          </span>
        )}
      </div>
      <p className="trade-text" aria-live="polite">
        {phase === "send" || phase === "ball-up"
          ? `Sending ${nameOf(sent)} to ${partner}…`
          : phase === "receive" || phase === "done"
            ? `${partner} sent over ${nameOf(received)}!`
            : "Trading…"}
      </p>
      {phase === "done" ? (
        <div className="trade-finish">
          <p>Take good care of {nameOf(received)}!</p>
          <button
            type="button"
            className="btn primary"
            onClick={onDone}
            autoFocus
          >
            Done
          </button>
        </div>
      ) : (
        <small className="trade-skip">Tap to skip</small>
      )}
    </div>
  );
}

// The trade screen with one friend.
export default function TradeScreen({
  player: p,
  initialSpecies,
  trade,
  partner,
  partnerWishlist,
  missing,
  busy,
  onChoose,
  onConfirm,
  onCancel,
  onAnimationDone,
  back,
}) {
  const [picking, setPicking] = useState(!trade || !!initialSpecies);
  const [source, setSource] = useState(initialSpecies ? "collection" : "party");
  const [wanted, setWanted] = useState(null);
  const [pickerQuery, setPickerQuery] = useState(initialSpecies || "");
  const wishlist = tradeWishlistOf({ tradeWishlist: partnerWishlist });
  const activeWanted = wishlist.includes(wanted) ? wanted : null;
  const initialOffer = useRef(trade?.mine?.id);
  useEffect(() => {
    if (trade?.mine && (!initialSpecies || trade.mine.id !== initialOffer.current)) setPicking(false);
  }, [trade?.mine?.id]);
  if (missing) return (
    <SwipePage back={back} className="trade-screen">
      <header className="subpage-heading">
        <BackButton label="Back to Battles" onClick={back} />
        <h1 className="page-title"><Icon name="friends" size={26} /> Trade with {partner}</h1>
      </header>
      <section className="panel">
        <p role="status">That trade is no longer open.</p>
      </section>
    </SwipePage>
  );
  if (trade?.status === "done" && !trade.seen)
    return (
      <TradeAnimation
        sent={trade.mine}
        received={trade.theirs}
        partner={trade.with}
        onDone={() => onAnimationDone(trade)}
      />
    );
  if (picking) {
    const wantedSources = new Map(wishlist.map((id) => [id, new Set()]));
    if (wishlist.length) {
      const party = new Set(p.teamIds);
      const boxed = new Set(storageSlots(p).filter(Boolean));
      for (const mon of p.party) {
        const available = wantedSources.get(speciesData(mon.species)?.id);
        if (!available || tradeBlock(p, mon.id)) continue;
        if (party.has(mon.id)) available.add("party");
        if (boxed.has(mon.id)) available.add("collection");
      }
    }
    const toggleWanted = (id) => {
      setPickerQuery("");
      if (activeWanted === id) return setWanted(null);
      setWanted(id);
      const available = wantedSources.get(id);
      if (!available.has(source)) setSource(available.has("collection") ? "collection" : "party");
    };
    const closePicker = () => trade ? setPicking(false) : back();
    return (
      <SwipePage back={closePicker} className="trade-collection-picker">
        <header className="subpage-heading">
          <BackButton label={trade ? "Back to trade" : "Back to Battles"} onClick={closePicker} />
          <h1 className="page-title"><Icon name="collection" size={26} /> Choose Pokémon</h1>
        </header>
        <section className="panel trade-picker-heading">
          <Icon name="friends" size={26} />
          <div><strong>Trade with {partner}</strong><p className="small muted">Choose a Pokémon to {trade?.theirs || trade?.mine ? "send" : "offer"}.</p></div>
        </section>
        {!!wishlist.length && (
          <section className="trade-picker-wishlist" aria-label={`${partner}’s wishlist`}>
            <strong><Icon name="handshake" size={16} /> {partner}’s wishlist</strong>
            <ul>
              {wishlist.map((id) => {
                const species = speciesData(id).name;
                const name = speciesLabel(species);
                const available = wantedSources.get(id).size > 0;
                return <li key={id}>
                  <button type="button" className="trade-picker-want" aria-pressed={activeWanted === id}
                    aria-label={available ? `Filter for ${name}` : `${name}, no tradable match`}
                    disabled={!available} onClick={() => toggleWanted(id)}>
                    <Sprite species={species} size={26} />
                    <span>{name}</span>
                  </button>
                </li>;
              })}
            </ul>
            {activeWanted && <p className="small muted">Showing {speciesLabel(speciesData(activeWanted).name)}. Tap it again to clear.</p>}
          </section>
        )}
        <div className="ix-tabs" role="tablist" aria-label="Choose Pokémon from">
          {[["party", "Party"], ["collection", "Collection"]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={source === id} className={source === id ? "on" : ""} onClick={() => setSource(id)}>{label}</button>
          ))}
        </div>
        <IdlePokemonPicker
          key={activeWanted || "all"}
          player={p} source={source} selected={[]} max={1} busy={busy} fitArt initialQuery={pickerQuery} speciesFilter={activeWanted}
          canPick={(c) => !tradeBlock(p, c.id)}
          note={(c) => tradeBlock(p, c.id)}
          onToggle={(id) => id === trade?.mine?.id ? setPicking(false) : onChoose(id)}
        />
      </SwipePage>
    );
  }
  const ready = trade?.mine && trade?.theirs;
  return (
    <SwipePage back={back} className="trade-screen">
      <header className="subpage-heading">
        <BackButton label="Back to Battles" onClick={back} />
        <h1 className="page-title">
          <Icon name="friends" size={26} />
          Trade with {partner}
        </h1>
      </header>
      <section className="trade-pair">
        <MonCard
          c={trade?.mine}
          label="You send"
          empty="Choose a Pokémon to offer."
        />
        <span className="trade-arrows" aria-hidden="true">
          ⇄
        </span>
        <MonCard
          c={trade?.theirs}
          label={`${partner} sends`}
          empty={
            trade
              ? `Waiting for ${partner} to choose…`
              : `${partner} chooses after your offer.`
          }
        />
      </section>
      {trade && (
        <p className="trade-status" role="status">
          {!ready
            ? trade.mine
              ? `Waiting for ${partner} to choose a Pokémon.`
              : `${partner} offered a Pokémon. Choose one to trade back.`
            : trade.iConfirmed
              ? `Waiting for ${partner} to confirm.`
              : trade.theyConfirmed
                ? `${partner} confirmed. Your turn!`
                : "Both Pokémon are in. Confirm to trade."}
        </p>
      )}
      {ready && !trade.iConfirmed && (
        <section className="panel trade-review-note" aria-label="Review trade">
          <strong>Send {nameOf(trade.mine)} to {partner}</strong>
          <p className="small muted" id="trade-confirm-copy">You’ll receive {nameOf(trade.theirs)} once you both confirm.</p>
        </section>
      )}
      <div className={`trade-actions ${ready ? "action-review-row" : "button-row"}`}>
        {trade && !trade.mine && (
          <button type="button" className="btn primary" disabled={busy} onClick={() => setPicking(true)}>Choose Pokémon</button>
        )}
        {trade && (
          <button
            type="button"
            className="btn secondary"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel trade
          </button>
        )}
        {ready && (
          <button
            type="button"
            className="btn primary"
            disabled={busy || trade.iConfirmed}
            aria-describedby={trade.iConfirmed ? undefined : "trade-confirm-copy"}
            onClick={onConfirm}
          >
            {trade.iConfirmed ? "Confirmed" : "Confirm trade"}
          </button>
        )}
        {trade?.mine && !trade.iConfirmed && (
          <button
            type="button"
            className="btn ghost"
            disabled={busy}
            onClick={() => setPicking(true)}
          >
            Change
          </button>
        )}
      </div>
      <p className="small muted trade-note">
        <span>Back leaves this offer open. Cancel trade withdraws it without swapping Pokémon.</span>
        {" "}A traded Pokémon keeps its original trainer, moves, friendship and held item.
        Kadabra, Machoke, Graveler and Haunter evolve when traded.
      </p>
    </SwipePage>
  );
}
