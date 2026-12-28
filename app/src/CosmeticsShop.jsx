// Trainer ID customizing: pictures, card styles and scenes (bought with Pokédollars), and seals (earned achievements).
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COSMETICS, ensureCosmetics } from "../shared/cosmetics.js";
import { Icon, TrainerPortrait } from "./art";
import { openAvatars, setAvatar, useAvatar } from "./avatar";
import { SwipePage } from "./ui";
import { formatMoney } from "../shared/money.js";
import PinBadge from "./PinBadge";
import { pinStatus, MAX_PINS } from "../shared/trainer-pins.js";

const TABS = [
  ["pictures", "Pictures"],
  ["styles", "Styles"],
  ["backgrounds", "Scenes"],
  ["pins", "Seals"],
];
const bgUrl = (id) => `url("${import.meta.env.BASE_URL}emerald/battle/${id}.png")`;

export default function CosmeticsShop({ p, busy, onBuy, onEquip, onClose }) {
  const [tab, setTab] = useState("pictures");
  const panel = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prior = document.activeElement;
    panel.current?.querySelector("button")?.focus({ preventScroll: true });
    const key = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      closeRef.current();
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      requestAnimationFrame(() => { if (prior?.isConnected) prior.focus({ preventScroll: true }); });
    };
  }, []);
  const avatar = useAvatar();
  const state = ensureCosmetics({ ...p, cosmetics: structuredClone(p.cosmetics || {}) });
  const owned = (kind, id) => state.owned[kind].includes(id);
  const free = !!p.simulated;
  const preview = (kind, item) =>
    kind === "styles" ? (
      <span className="cosmetic-swatch trainer-id" data-card-style={item.id} aria-hidden="true" />
    ) : kind === "backgrounds" ? (
      <span className="cosmetic-swatch cosmetic-bg" style={item.id === "none" ? undefined : { backgroundImage: bgUrl(item.id) }} aria-hidden="true" />
    ) : null;
  const action = (kind, item) => {
    const have = owned(kind, item.id);
    const current = kind === "styles" ? state.equipped.style : state.equipped.background;
    if (!have)
      return (
        <button type="button" className="btn primary" disabled={busy || (!free && (p.money || 0) < item.price)} aria-label={free ? `Get ${item.name}` : `Buy ${item.name} for ${formatMoney(item.price)}`} onClick={() => onBuy(kind, item.id)}>
          {free ? "Get" : "Buy"}
        </button>
      );
    return (
      <button type="button" className="btn secondary" disabled={busy || current === item.id} onClick={() => onEquip(kind, item.id)}>
        {current === item.id ? "In use" : "Use"}
      </button>
    );
  };
  return createPortal(
    <div className="catch-summary-backdrop" data-swipe-modal-surface="" onClick={onClose}>
      <SwipePage forwardedRef={panel} back={onClose} swipeModal liveUnderlay className="panel catch-summary cosmetics-shop" role="dialog" aria-modal="true" aria-label="Trainer ID cosmetics" onClick={(e) => e.stopPropagation()}>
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
        <div className="cosmetics-body">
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
        {tab === "pins" && (() => {
          const pins = pinStatus(p);
          const on = state.equipped.pins;
          const groups = [...new Set(pins.map((x) => x.group))];
          return (
            <>
              <p className="muted small">Stick up to {MAX_PINS} achievements on your card as seals ({on.length}/{MAX_PINS}). Seals are earned by playing; they can’t be bought.</p>
              {groups.map((g) => (
                <section key={g} className="pin-group" aria-label={g}>
                  <h3>{g}</h3>
                  <ul className="cosmetics-list pins-list">
                    {pins.filter((x) => x.group === g).map((pin) => {
                      const pinned = on.includes(pin.id);
                      return (
                        <li key={pin.id} className={pin.earned ? "" : "pin-locked"}>
                          <PinBadge pin={pin} size={44} locked={!pin.earned} />
                          <span className="cosmetic-name">
                            <strong>{pin.name}</strong>
                            <small>{pin.earned ? pin.text : `${pin.text}${pin.progress ? ` · ${pin.progress}` : ""}`}</small>
                          </span>
                          {pin.earned ? (
                            <button type="button" className={`btn ${pinned ? "secondary" : "primary"}`} disabled={busy || (!pinned && on.length >= MAX_PINS)} onClick={() => onEquip("pins", pinned ? on.filter((x) => x !== pin.id) : [...on, pin.id])}>
                              {pinned ? "Remove" : on.length >= MAX_PINS ? "Full" : "Stick on"}
                            </button>
                          ) : (
                            <span className="pin-lock-label">Locked</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </>
          );
        })()}
        <ul className="cosmetics-list" hidden={tab === "pictures" || tab === "pins"}>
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
        </div>
      </SwipePage>
    </div>,
    document.body,
  );
}
