// An open trade is actionable only once the other trainer has picked a Pokémon.
export function tradeWaitingOn(trade, name) {
  if (!trade.names.includes(name)) return false;
  if (trade.status === "done") return !trade.seen.includes(name);
  if (trade.status !== "open") return false;
  const other = trade.names.find(peer => peer !== name);
  return !!trade.picks[other] && (!trade.picks[name] || !trade.confirmed.includes(name));
}

export const isTradeNoticeId = id => typeof id === "string" && id.length === 8 && /^[0-9A-F]{8}$/.test(id);
export function tradeNoticeId(screen) {
  if (typeof screen !== "string" || !screen.startsWith("trade-")) return null;
  const id = screen.slice(6);
  return isTradeNoticeId(id) ? id : null;
}
export function tradeNoticeTarget(rows, id) {
  if (!isTradeNoticeId(id)) return null;
  return rows.find(t => t.id === id && (t.status === "open" || (t.status === "done" && !t.seen))) || null;
}
