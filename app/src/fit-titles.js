// Page titles shrink to fit instead of breaking mid-word: a title may take two lines at its normal size; if it does
// not fit, the font size steps down (to 15px at the smallest) until it does. A single word that is still too wide at
// the smallest size is allowed to break (and shows in full), as a last resort.
const SELECTOR = "h1.page-title, h2.page-title";
const MIN = 15;
function fit(el) {
  el.style.fontSize = "";
  delete el.dataset.fit;
  if (!el.isConnected || !el.clientWidth) return;
  const max = parseFloat(getComputedStyle(el).fontSize) || 24;
  const lineHeight = () => {
    const lh = parseFloat(getComputedStyle(el).lineHeight);
    return Number.isFinite(lh) ? lh : parseFloat(getComputedStyle(el).fontSize) * 1.2;
  };
  const tooBig = () => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().height > lineHeight() * 2 + 2;
  let size = max;
  while (size > MIN && tooBig()) {
    size -= 1;
    el.style.fontSize = `${size}px`;
  }
  if (tooBig()) el.dataset.fit = "break";
  else if (size < max) el.dataset.fit = "shrunk";
}
let frame = 0;
const run = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => document.querySelectorAll(SELECTOR).forEach(fit));
};
export function installFitTitles() {
  if (typeof window === "undefined" || window.__rivalsFitTitles) return;
  window.__rivalsFitTitles = true;
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true, characterData: true });
  window.addEventListener("resize", run);
  window.addEventListener("orientationchange", run);
  document.fonts?.ready?.then(run);
  run();
}
