import React, { useEffect, useRef, useState } from "react";
import { STACK_MAX } from "../shared/stack.js";
import { restockStock } from "../shared/mart.js";
import { formatMoney } from "../shared/money.js";
import { ItemIcon } from "./item-art";
import "./bag-restock.css";
import "./special-orders.css";

const keyFor = p => `rivals.restock-quantities.v2:${p.trainerId || p.name}`;
function readQuantities(p, favorites) {
  try {
    const saved = localStorage.getItem(keyFor(p));
    if (saved !== null) return JSON.parse(saved) || {};
    // Legacy values were final stock targets. Preserve the intended first purchase,
    // rather than treating an old target as the number of additional items.
    const legacy = JSON.parse(localStorage.getItem(`rivals.restock-targets.v1:${p.trainerId || p.name}`)) || {};
    return Object.fromEntries(favorites.flatMap(id => {
      const row = restockStock(p, id), target = legacy[id];
      return row && Number.isSafeInteger(target) && target >= 1 && target <= 99
        ? [[id, Math.max(0, target - row.owned)]] : [];
    }));
  } catch { return {}; }
}

// Keep a text draft while editing so an empty field or a multi-digit entry stays editable.
function QuantityField({ label, value, max, disabled, change }) {
  const [draft, setDraft] = useState(null);
  return <input className="bag-restock-input" type="text" inputMode="numeric" pattern="[0-9]*"
    aria-label={label} disabled={disabled || max === 0} value={draft ?? String(value)}
    onFocus={e => { setDraft(value ? String(value) : ""); if (value) e.currentTarget.select(); }}
    onChange={e => {
      const digits = e.target.value;
      if (!/^[0-9]*$/.test(digits)) return;
      const next = Math.min(max, Number(digits));
      setDraft(digits === "" ? "" : String(next));
      change(next);
    }}
    onBlur={() => setDraft(null)}
    onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
  />;
}

export default function BagRestock({ player, favorites, close, buy, check, busy, blocked }) {
  const dialog = useRef(null), pending = useRef(false);
  const [quantities, setQuantities] = useState(() => readQuantities(player, favorites));
  const [status, setStatus] = useState("checking");
  const [saving, setSaving] = useState(false);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const stocks = favorites.map(id => restockStock(player, id)).filter(Boolean);
  useEffect(() => {
    let live = true;
    check().then(ok => { if (live) setStatus(ok ? "ready" : "unavailable"); })
      .catch(() => { if (live) setStatus("offline"); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (quote && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [!!quote]);
  const save = () => {
    localStorage.setItem(keyFor(player), JSON.stringify(quantities));
    setQuote(stocks.filter(r => Number(quantities[r.id]) > 0).map(r => {
      const wanted = Number(quantities[r.id]);
      const max = Math.min(wanted, r.room);
      return { ...r, wanted, max, quantity: max };
    }));
    setError("");
  };
  const chosen = quote?.filter(r => r.quantity > 0) || [];
  const total = chosen.reduce((sum, r) => sum + r.quantity * r.price, 0);
  const short = Math.max(0, total - (player.money || 0));
  async function confirm() {
    if (pending.current || busy || blocked || short || !chosen.length) return;
    pending.current = true;
    setSaving(true);
    try {
      const result = await buy(chosen.map(({ id, quantity, owned, price, room }) => ({ id, quantity, owned, price, room })), total);
      if (result.ok) { close(); return; }
      setError(result.error);
      setQuote(null);
      setRefreshing(!result.refreshed);
    } finally { pending.current = false; setSaving(false); }
  }
  const quantityButton = (label, disabled, fn, text) =>
    <button type="button" className="btn secondary" aria-label={label} disabled={disabled} onClick={fn}>{text}</button>;
  const content = <>
    {status === "checking" ? <p role="status">Checking restock availability…</p>
      : status === "unavailable" ? <p>Restock requires an update to your Rivals server. You can still shop in Pokémart.</p>
      : status === "offline" ? <p>Couldn’t check the server. Close and reopen Restock when you’re connected.</p>
      : <>
        <p className="muted">{quote ? `Available: ${formatMoney(player.money || 0)}` : "Choose how many more to buy."}</p>
        {error && <p role="alert">{error}{refreshing ? " Close and reopen Restock to refresh your Bag before buying again." : " Review your quantities again before confirming."}</p>}
        <div className="bag-restock-rows">
        {!quote && stocks.length === 0 && <p>No favorites can be restocked in Pokémart yet.</p>}
        {quote && !quote.length && <p>No quantities selected. Edit quantities to add items.</p>}
        {quote?.length > 0 && !chosen.length && <p role="status">No room to restock the selected items. Nothing will be charged.</p>}
        {(quote || stocks).map(r => {
          const value = quote ? r.quantity : Number(quantities[r.id]) || 0;
          const max = quote ? r.room : STACK_MAX;
          const change = next => quote ? setQuote(prev => prev.map(x => x.id === r.id ? { ...x, quantity: next } : x))
            : setQuantities(prev => ({ ...prev, [r.id]: next }));
          return <div className={quote ? "panel bag-restock-row" : "bag-restock-row"} key={r.id}>
            <ItemIcon id={r.id} size={26} fitted />
            <div><strong>{r.name}</strong><small>{r.owned} owned{quote && r.quantity ? ` · ${r.owned + r.quantity} after · ${formatMoney(r.price * r.quantity)}` : ""}</small>
              {r.lock ? <small>{r.lock}</small> : quote && r.wanted > r.max ? <small>{r.room === 0 ? "Skipped · no room or stock" : `Only ${r.max} fit within current limits`} · no charge for skipped items.</small> : null}</div>
            <div className="bag-restock-quantity">
              {quantityButton(`Decrease ${r.name}`, saving || !value, () => change(value - 1), "−")}
              <QuantityField key={quote ? "review" : "quantity"} label={`${r.name} quantity`}
                value={value} max={max} disabled={saving} change={change} />
              {quantityButton(`Increase ${r.name}`, saving || value >= max, () => change(value + 1), "+")}
              {quote && value > 0 && <button type="button" className="btn secondary bag-restock-skip" disabled={saving} onClick={() => change(0)}>Skip</button>}
            </div>
          </div>;
        })}
        </div>
        <footer className="bag-restock-actions">
          {quote && short > 0 && <p role="status">Short {formatMoney(short)}. Lower the quantities or skip an item. Nothing has been purchased.</p>}
          {quote && <button type="button" className="btn secondary" disabled={saving} onClick={() => setQuote(null)}>Edit quantities</button>}
          {quote ? <button type="button" className="btn primary" disabled={saving || busy || blocked || short > 0 || !chosen.length} onClick={confirm}>{saving ? "Buying…" : `Confirm restock · ${formatMoney(total)}`}</button>
            : <button type="button" className="btn primary" disabled={!stocks.length || refreshing} onClick={save}>Save quantities & review</button>}
        </footer>
      </>}
  </>;
  return quote ? <dialog ref={dialog} className="panel modal bag-restock-modal" aria-labelledby="bag-restock-title"
    onCancel={e => { e.preventDefault(); if (!saving) close(); }}>
      <header className="panel-heading">
        <h2 id="bag-restock-title">Review restock</h2>
        <button type="button" className="icon-button" aria-label="Close restock" disabled={saving} onClick={close}>×</button>
      </header>
      {content}
    </dialog> : <div className="mart-special-content bag-restock-content">{content}</div>;
}
