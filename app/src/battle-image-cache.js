// Keep image decoding work reusable without pinning a new Image for each
// encounter in a long-running hunt. Keys are resolved asset URLs, not battles.
export function createBattleImageCache({
  limit = 64,
  timeoutMs = 4000,
  createImage = () => new Image(),
} = {}) {
  const entries = new Map();

  return function warm(url) {
    const cached = entries.get(url);
    if (cached) {
      entries.delete(url);
      entries.set(url, cached);
      return cached.ready;
    }

    const entry = { image: createImage(), ready: null };
    const image = entry.image;
    let settle;
    entry.ready = new Promise((resolve) => { settle = resolve; });
    entries.set(url, entry);
    if (entries.size > limit) entries.delete(entries.keys().next().value);

    let finished = false;
    const timer = setTimeout(() => finish(false), timeoutMs);
    function finish(loaded) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      image.onload = image.onerror = null;
      // An older, evicted request must not remove a newer entry for this URL.
      if (!loaded && entries.get(url) === entry) entries.delete(url);
      settle();
    }

    image.decoding = "async";
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = url;
    image.decode?.().then(() => finish(true), () => {
      // Some images can still load after a decode rejection. Let the load,
      // error, or timeout finish the warmup instead of blocking the encounter.
    });
    return entry.ready;
  };
}
