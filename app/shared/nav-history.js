// The trail of pages visited, so Back always returns to the page you came from (not a fixed parent).
//  - a tab press starts a fresh trail;
//  - Back (or a page's own Back handler) pops to the page before;
//  - going to a page already on the trail returns to it, dropping what came after;
//  - anything else adds the page you are leaving.
export function createNavHistory(limit = 24) {
  const trail = [];
  return {
    trail,
    top: () => trail.at(-1),
    // Returns the page to show.
    go(current, next, { tab = false, back = false } = {}) {
      if (tab) {
        trail.length = 0;
        return next;
      }
      if (back) return trail.length ? trail.pop() : next; // no trail: the page's own fallback, nothing added
      if (next === current) return next;
      const at = trail.lastIndexOf(next);
      if (at >= 0) trail.length = at;
      else {
        trail.push(current);
        if (trail.length > limit) trail.shift();
      }
      return next;
    },
  };
}
