import React from "react";

// Catches a crash anywhere in the app so the player sees a way back instead
// of a blank screen. The save is never touched here.
const KEY = "rivals.lastError";
export function rememberError(error, where = "") {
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
    return (
      <div className="crash-screen" role="alert">
        <div className="panel crash-card">
          <h1>Something went wrong</h1>
          <p>
            Pokemon Rivals hit a problem and had to stop. Your save has not been changed. Reload to carry on
            where you left off.
          </p>
          <button className="btn primary" onClick={() => location.reload()}>
            Reload
          </button>
          <button className="btn ghost" onClick={() => this.setState({ details: !details })}>
            {details ? "Hide details" : "Show details"}
          </button>
          {details && <pre className="crash-details">{String(error?.stack || error?.message || error)}</pre>}
        </div>
      </div>
    );
  }
}
