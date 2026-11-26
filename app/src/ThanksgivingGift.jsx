// The Thanksgiving gift popup: the gift's own sprites on an autumn card with falling leaves. Every other reward (and
// every gift without a theme) uses the ordinary RewardPopup.
import React, { useEffect, useRef } from "react";
import RewardPopup from "./RewardPopup";
import { ItemIcon } from "./item-art";
import { SwipePage } from "./ui";
import { Celebrate } from "./premium";
import { ShinyMark } from "./art";
import "./thanksgiving.css";

const asset = (path) => `${import.meta.env.BASE_URL}${path}`;
const Picture = ({ path }) => <img src={asset(path)} alt="" />;

// The game writes money as ₽ and has no money sprite, so the tile gets a gold Pokédollar coin.
const Coin = () => (
  <svg className="tg-coin" viewBox="0 0 48 48" aria-hidden="true">
    <circle className="tg-coin-rim" cx="24" cy="24" r="22" />
    <circle className="tg-coin-face" cx="24" cy="24" r="17" />
    <text x="24" y="32" textAnchor="middle">₽</text>
  </svg>
);

function giftTiles(gift) {
  const eggs = (gift.eggs || []).map((egg) =>
    egg.kind === "special"
      ? { id: "special", name: "Special Egg", count: "×1", art: <Picture path="art/special-eggs/tall-egg.png" /> }
      : { id: "legendary", shiny: egg.shiny, name: "Legendary Egg", count: "×1", art: <Picture path="emerald/eggs/tall-egg-legendary.png" /> },
  );
  return [
    ...eggs,
    gift.master > 0 && { id: "master", name: "Master Ball", count: `×${gift.master}`, art: <ItemIcon id="master" size={48} /> },
    gift.money > 0 && { id: "money", name: "Pokédollars", count: `₽${gift.money.toLocaleString("en-US")}`, art: <Coin /> },
    gift.tickets > 0 && { id: "tickets", name: "Expedition Tickets", count: `×${gift.tickets}`, art: <ItemIcon id="ticket" size={48} /> },
  ].filter(Boolean);
}

function Leaf({ index }) {
  return (
    <svg className={`tg-leaf tg-leaf-${index}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1l2.2 5 3.3-1.7-.8 6 4.6-2.1-1.4 4.4 3.1 1-5.4 4.3.9 2.6-5.7-1V23h-1.6v-3.5l-5.7 1 .9-2.6L1 13.6l3.1-1-1.4-4.4 4.6 2.1-.8-6L9.8 6z" />
    </svg>
  );
}

function Pumpkin({ className }) {
  return (
    <svg className={`tg-pumpkin ${className}`} viewBox="0 0 48 40" aria-hidden="true">
      <path className="tg-stem" d="M22 10c0-5 2-8 7-9l2 3c-3 1-4 3-4 6z" />
      <ellipse className="tg-skin-dark" cx="13" cy="24" rx="12" ry="15" />
      <ellipse className="tg-skin-dark" cx="35" cy="24" rx="12" ry="15" />
      <ellipse className="tg-skin" cx="24" cy="24" rx="13" ry="16" />
    </svg>
  );
}

function ThanksgivingPopup({ gift, onClose }) {
  const node = useRef();
  useEffect(() => {
    const prior = document.activeElement;
    node.current?.querySelector("button")?.focus();
    const key = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        e.preventDefault();
        node.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (prior?.isConnected) prior.focus();
    };
  }, []);
  return (
    <div className="reward-backdrop modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <SwipePage back={onClose} forwardedRef={node} className="panel modal reward-popup thanksgiving-popup" role="dialog" aria-modal="true" aria-label={gift.title}>
        <Celebrate kind="reward" />
        <div className="tg-leaves">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <Leaf key={i} index={i} />
          ))}
        </div>
        <div className="tg-banner">
          <Pumpkin className="tg-left" />
          <h2>{gift.title}</h2>
          <Pumpkin className="tg-right" />
          <p>{gift.text}</p>
        </div>
        <ul className="tg-tiles">
          {giftTiles(gift).map((tile) => (
            <li key={tile.id}>
              <span className="tg-art">{tile.art}</span>
              {tile.shiny && (
                <span className="tg-shiny">
                  <ShinyMark size={20} title="Guaranteed shiny" />
                </span>
              )}
              <span className="tg-name">{tile.name}</span>
              <strong>{tile.count}</strong>
            </li>
          ))}
        </ul>
        {!!gift.eggs?.length && <p className="tg-note">Put your eggs in an incubator: they hatch in 1 minute.</p>}
        <button className="tg-done popup-done" onClick={onClose}>
          Done
        </button>
      </SwipePage>
    </div>
  );
}

export default function GiftOrRewardPopup({ reward, onClose }) {
  return reward.gift?.theme === "thanksgiving" ? <ThanksgivingPopup gift={reward.gift} onClose={onClose} /> : <RewardPopup reward={reward} onClose={onClose} />;
}
