import React, { useState } from "react";

// Keep selection and drag targets in the owner. Only the rendered grid is paged.
export function useSearchWindow(results, enabled, filters, extra = "") {
  const size = 48;
  const key = JSON.stringify([enabled, filters.query, filters.favorites, filters.shiny,
    filters.sort, filters.evMax, filters.ivMax, filters.recent, extra]);
  const [cursor, setCursor] = useState({ key, page: 0 });
  if (key !== cursor.key) setCursor({ key, page: 0 });
  const count = results.length;
  const pages = enabled ? Math.ceil(count / size) : 1;
  const page = Math.max(0, Math.min(pages - 1, cursor.key === key ? cursor.page : 0));
  const start = page * size;
  if (pages <= 1) return { rows: results, controls: null };
  const move = delta => setCursor({ key, page: page + delta });
  return {
    rows: results.slice(start, start + size),
    controls: (
      <div className="box-toolbar" role="group" aria-label="Search result pages">
        <button type="button" disabled={!page} aria-label="Previous results" onClick={() => move(-1)}>‹</button>
        <strong role="status" aria-atomic="true">{start + 1}–{Math.min(start + size, count)} of {count}</strong>
        <button type="button" disabled={page === pages - 1} aria-label="Next results" onClick={() => move(1)}>›</button>
      </div>
    ),
  };
}
