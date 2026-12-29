import { useEffect, useMemo } from "react";

// A single in-memory view for the current authenticated session and server.
// Nothing is saved to disk, and an old session's promise can't update a new one.
export function createCooperativeResearchCache() {
  let snapshot = { data: null, error: "", refreshing: false, saving: false };
  let read, write, flight = null, revision = 0;
  const listeners = new Set();
  const publish = patch => {
    snapshot = { ...snapshot, ...patch };
    for (const notify of listeners) notify();
  };
  const errorText = e => e?.status === 404
    ? "The server update is needed for cooperative research."
    : e?.message || "Could not load research.";
  const expired = view => Number.isFinite(view?.resetAt) && view.resetAt <= Date.now();
  function refresh() {
    if (!read || snapshot.saving) return Promise.resolve();
    if (flight?.revision === revision) return flight.promise;
    const started = revision;
    publish({ refreshing: true, error: "", ...(expired(snapshot.data) ? { data: null } : {}) });
    // Register the flight before invoking the asynchronous request. Opening
    // Research and selecting Co-op during prefetch share this one GET.
    const record = {revision: started};
    flight = record;
    record.promise = Promise.resolve().then(read).then(
      data => {
        if (started === revision && !snapshot.saving)
          publish({ data, error: "", refreshing: false });
      },
      error => {
        if (started === revision && !snapshot.saving)
          publish({ error: errorText(error), refreshing: false });
      },
    ).finally(() => { if (flight === record) flight = null; });
    return record.promise;
  }
  async function action(body) {
    if (snapshot.saving || !write) return {ok:false,error:"Another research action is still saving."};
    revision++;
    publish({saving:true,refreshing:false,error:""});
    try {
      const result = await write(body);
      if (result?.ok && result.view) publish({data:result.view,error:""});
      return result;
    } catch (error) {
      return {ok:false,error:errorText(error)};
    } finally {
      publish({saving:false});
    }
  }
  return {
    connect(nextRead,nextWrite) { read = nextRead; write = nextWrite; },
    subscribe(notify) { listeners.add(notify); return () => listeners.delete(notify); },
    getSnapshot: () => snapshot,
    refresh,
    action,
  };
}

export function useCooperativeResearch({owner,open,read,write}) {
  // Key by the authenticated account, server and session, not by the tab.
  const cache = useMemo(createCooperativeResearchCache, [owner]);
  cache.connect(owner ? read : null, owner ? write : null);
  useEffect(() => {
    if (owner && open) void cache.refresh();
  }, [cache,owner,open]);
  return cache;
}
