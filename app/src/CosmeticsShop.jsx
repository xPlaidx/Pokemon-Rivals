// Trainer ID cosmetics: card styles, backgrounds and Poké Ball seals, bought with Pokédollars.
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { COSMETICS, MAX_SEALS, ensureCosmetics } from "../shared/cosmetics.js";
import { Icon, TrainerPortrait } from "./art";
import { openAvatars, setAvatar, useAvatar } from "./avatar";
import { ItemIcon } from "./item-art";
import { SwipePage } from "./ui";
import { formatMoney } from "../shared/money.js";

const TABS = [
  ["pictures", "Pictures"],
  ["styles", "Styles"],
  ["backgrounds", "Backgrounds"],
  ["seals", "Seals"],
];
const bgUrl = (id) => `url("${import.meta.env.BASE_URL}emerald/battle/${id}.png")`;

export default function CosmeticsShop({ p, busy, onBuy, onEquip, onClose }) {
  const [tab, setTab] = useState("pictures");
  const avatar = useAvatar();
  const state = ensureCosmetics(structuredClone({ cosmetics: p.cosmetics || {}, simulated: p.simulated }));
  const owned = (kind, id) => state.owned[kind].includes(id);
  const free = !!p.simulated;
  const preview = (kind, item) =>
    kind === "styles" ? (
      <span className="cosmetic-swatch trainer-id" data-card-style={item.id} aria-hidden="true" />
    ) : kind === "backgrounds" ? (
      <span className="cosmetic-swatch cosmetic-bg" style={item.id === "none" ? undefined : { backgroundImage: bgUrl(item.id) }} aria-hidden="true" />
    ) : (
      <span className="cosmetic-swatch cosmetic-seal" aria-hidden="true">
        <ItemIcon id={item.id} size={28} />
      </span>
    );
  const action = (kind, item) => {
    const have = owned(kind, item.id);
    if (kind === "seals") {
      const on = state.equipped.seals.includes(item.id);
      if (!have)
        return (
          <button type="button" className="btn primary" disabled={busy || (!free && (p.money || 0) < item.price)} onClick={() => onBuy(kind, item.id)}>
            {free ? "Get" : `Buy · ${formatMoney(item.price)}`}
          </button>
        );
      return (
        <button
          type="button"
          className={`btn ${on ? "secondary" : "primary"}`}
          disabled={busy || (!on && state.equipped.seals.length >= MAX_SEALS)}
          onClick={() => onEquip("seals", on ? state.equipped.seals.filter((s) => s !== item.id) : [...state.equipped.seals, item.id])}
        >
          {on ? "Remove" : state.equipped.seals.length >= MAX_SEALS ? "Card is full" : "Stick on"}
        </button>
      );
    }
    const current = kind === "styles" ? state.equipped.style : state.equipped.background;
    if (!have)
      return (
        <button type="button" className="btn primary" disabled={busy || (!free && (p.money || 0) < item.price)} onClick={() => onBuy(kind, item.id)}>
          {free ? "Get" : `Buy · ${formatMoney(item.price)}`}
        </button>
      );
    return (
      <button type="button" className="btn secondary" disabled={busy || current === item.id} onClick={() => onEquip(kind, item.id)}>
        {current === item.id ? "In use" : "Use"}
      </button>
    );
  };
  return createPortal(
    <div className="catch-summary-backdrop" onClick={onClose}>
      <SwipePage back={onClose} className="panel catch-summary cosmetics-shop" role="dialog" aria-modal="true" aria-label="Trainer ID cosmetics" onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">TRAINER ID</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <h2>Customize your card</h2>
        <p className="muted small">{free ? "Test accounts get everything free." : `You have ${formatMoney(p.money || 0)}.`} Cosmetics are only for looks.</p>
        <div className="segmented cosmetics-tabs" role="tablist">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
        {tab === "seals" && <p className="muted small">Pick up to {MAX_SEALS} seals to stick on your card ({state.equipped.seals.length}/{MAX_SEALS}).</p>}
        {tab === "pictures" && (
          <ul className="cosmetics-list">
            {openAvatars().map((a) => (
              <li key={a.id}>
                <span className="cosmetic-swatch avatar-pic" aria-hidden="true">
                  <TrainerPortrait avatar={a.id} />
                </span>
                <span className="cosmetic-name">
                  <strong>{a.name}</strong>
                  <small>Free</small>
                </span>
                <button type="button" className="btn secondary" disabled={avatar === a.id} onClick={() => setAvatar(a.id)}>
                  {avatar === a.id ? "In use" : "Use"}
                </button>
              </li>
            ))}
          </ul>
        )}
        <ul className="cosmetics-list" hidden={tab === "pictures"}>
          {(COSMETICS[tab] || []).map((item) => (
            <li key={item.id}>
              {preview(tab, item)}
              <span className="cosmetic-name">
                <strong>{item.name}</strong>
                <small>{owned(tab, item.id) ? "Owned" : item.price ? formatMoney(item.price) : "Free"}</small>
              </span>
              {action(tab, item)}
            </li>
          ))}
        </ul>
      </SwipePage>
    </div>,
    document.body,
  );
}
