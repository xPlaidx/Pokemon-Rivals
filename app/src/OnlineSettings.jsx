import React from "react";
import { useServerStatus, STATUS_TEXT, CLIENT_API_VERSION } from "./server-connection";
// True when version a (like "1.4.23") is older than version b.
const versionBefore = (a, b) => {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
};

// Settings > Online: whether the app can reach the Rivals game server.
export default function OnlineSettings({ signedIn }) {
  const live = useServerStatus();
  return (
    <div className="online-settings">
      <p className="muted">
        Friend battles and online accounts need the Pokemon Rivals server. Local and Simulated play never need it.
      </p>
      <section className="panel online-card" aria-label="Connection status">
        <div className="online-status-row">
          <span className="online-dot" data-status={live.status} aria-hidden="true" />
          <strong>{live.url ? STATUS_TEXT[live.status] : "Not available in this version"}</strong>
          {live.status === "connected" && <small>{live.ms} ms</small>}
        </div>
        {live.detail && <p className="muted">{live.detail}</p>}
        {live.status === "connected" && live.version && (!live.serverApp || versionBefore(live.serverApp, __APP_VERSION__)) && (
          <p className="muted">This server is older than the app. New battle features, such as the multi-hit “Hit N time(s)!” text, need the matching server.</p>
        )}
        <dl className="online-facts">
          {live.version && <div><dt>Server version</dt><dd>{live.serverApp ? `${live.serverApp} (build ${live.serverBuild})` : `${live.version} (older than 1.4.24)`}</dd></div>}
          <div><dt>App</dt><dd>{__APP_VERSION__} (protocol {CLIENT_API_VERSION})</dd></div>
          <div><dt>Account</dt><dd>{signedIn ? "Signed in online" : "Not signed in online"}</dd></div>
        </dl>
        <button type="button" className="btn ghost" onClick={live.recheck} disabled={!live.url}>
          Check again
        </button>
      </section>
    </div>
  );
}
