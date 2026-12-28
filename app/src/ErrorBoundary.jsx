import { marker, forgetScreen } from "./resume-screen.js";
import React from "react";

// Catches a crash anywhere in the app so the player sees a way back instead
// of a blank screen. The save is never touched here.
const KEY = "rivals.lastError";
export function rememberError(error, where = "") {
  marker(where === "window" || where === "promise" ? where : "render-error");
  try {
    const text = `${new Date().toISOString()} ${where} ${error?.stack || error?.message || error}`;
    localStorage.setItem(KEY, text.slice(0, 4000));
  } catch {}
}
export const lastError = () => {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
};
if (typeof window !== "undefined") {
  window.addEventListener("error", (e) => rememberError(e.error || e.message, "window"));
  window.addEventListener("unhandledrejection", (e) => rememberError(e.reason, "promise"));
}
export default class ErrorBoundary extends React.Component {
  state = { error: null, details: false };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    rememberError(error, info?.componentStack?.split("\n")[1]?.trim() || "render");
  }
  render() {
    const { error, details } = this.state;
    if (!error) return this.props.children;
    if (this.props.onHome) return (
      <section className="panel" role="alert">
        <h2>Collection couldn’t open</h2>
        <p>Try opening your boxes again or return to Home.</p>
        <button className="btn primary" onClick={() => this.setState({ error: null })}>Try again</button>
        <button className="btn secondary" onClick={this.props.onHome}>Return Home</button>
      </section>
    );
    return (
      <div className="crash-screen" role="alert">
        <div className="panel crash-card">
          <h1>Something went wrong</h1>
          <p>
            Reload to reconnect to your save, or return to Home.
          </p>
          <button className="btn primary" onClick={() => { marker("retry"); location.reload(); }}>
            Reload
          </button>
          <button className="btn secondary" onClick={() => {
            forgetScreen();
            marker("home-escape");
            location.reload();
          }}>Return Home</button>
          <button className="btn ghost" onClick={() => this.setState({ details: !details })}>
            {details ? "Hide details" : "Show details"}
          </button>
          {details && <pre className="crash-details">{String(error?.stack || error?.message || error)}</pre>}
        </div>
      </div>
    );
  }
}
