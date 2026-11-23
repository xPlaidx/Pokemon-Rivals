import React from "react";
import { useServerStatus, STATUS_TEXT, CLIENT_API_VERSION } from "./server-connection";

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
        <dl className="online-facts">
          {live.version && <div><dt>Server version</dt><dd>{live.version}</dd></div>}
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
