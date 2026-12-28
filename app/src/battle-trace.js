// Debug trace for battle playback checks: a page that defines window.__rivalsTrace (an array) gets a timestamped log of
// what the battle screen did (text shown and finished, HP hits, faints, send-outs). Nothing happens when it is not defined.
export const trace = (kind, data = {}) => {
  if (typeof window !== "undefined" && Array.isArray(window.__rivalsTrace)) window.__rivalsTrace.push({ t: Math.round(performance.now()), kind, ...data });
};
