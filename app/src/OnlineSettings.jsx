import React, { useEffect, useState } from "react";
import { checkServer, setServerUrl, normalizeServerUrl, useServerStatus, STATUS_TEXT, CLIENT_API_VERSION } from "./server-connection";

// Settings > Online: which game server the app talks to, and whether it can be reached.
export default function OnlineSettings({ signedIn }) {
  const live = useServerStatus();
  const [text, setText] = useState(live.url || "");
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(null);
  useEffect(() => setText(live.url || ""), [live.url]);
  const save = async () => {
    setError("");
    try {
      const url = normalizeServerUrl(text);
      if (url === live.url) return;
      setServerUrl(url);
      setText(url);
    } catch (e) {
      setError(e.message);
    }
  };
  const test = async () => {
    setError("");
    let url;
    try {
      url = normalizeServerUrl(text);
    } catch (e) {
      return setError(e.message);
    }
    if (!url) return setError("Type a server address first.");
    setTesting({ status: "checking" });
    setTesting(await checkServer(url));
  };
  const shown = testing && testing.status !== "checking" ? testing : null;
  const status = shown?.status || live.status;
  const detail = shown?.detail || live.detail;
  return (
    <div className="online-settings">
      <p className="muted">
        Friend battles and online accounts need a Rivals server. Enter its address to connect. Guest and Simulated play never need one.
      </p>
      <section className="panel online-card">
        <label className="online-field">
          <span>Server address</span>
          <input
            type="url"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="https://your-server.example.com"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setTesting(null);
            }}
            aria-label="Server address"
          />
        </label>
        {error && (
          <p className="online-error" role="alert">
            {error}
          </p>
        )}
        <div className="online-buttons">
          <button type="button" className="btn secondary" onClick={test} disabled={testing?.status === "checking"}>
            {testing?.status === "checking" ? "Testing…" : "Test connection"}
          </button>
          <button type="button" className="btn primary" onClick={save}>
            Save
          </button>
        </div>
        {live.url && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              setServerUrl("");
              setText("");
              setTesting(null);
            }}
          >
            Remove address
          </button>
        )}
      </section>
      <section className="panel online-card" aria-label="Connection status">
        <div className="online-status-row">
          <span className="online-dot" data-status={status} aria-hidden="true" />
          <strong>{STATUS_TEXT[status]}</strong>
          {live.status === "connected" && !shown && <small>{live.ms} ms</small>}
        </div>
        {detail && <p className="muted">{detail}</p>}
        <dl className="online-facts">
          <div><dt>Saved address</dt><dd>{live.url || "None"}</dd></div>
          {(shown?.version || live.version) && <div><dt>Server version</dt><dd>{shown?.version || live.version}</dd></div>}
          <div><dt>App</dt><dd>{__APP_VERSION__} (protocol {CLIENT_API_VERSION})</dd></div>
          <div><dt>Account</dt><dd>{signedIn ? "Signed in online" : "Not signed in online"}</dd></div>
        </dl>
        <button type="button" className="btn ghost" onClick={live.recheck} disabled={!live.url}>
          Check again
        </button>
      </section>
      <p className="muted online-help">
        iPhones need a secure (https) address for servers outside your home network. A private link such as Tailscale Serve works well.
      </p>
    </div>
  );
}
