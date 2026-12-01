import React from "react";
import { AppSelect } from "./ui";
import { Icon } from "./art";

// Shared building blocks for the Settings pages: a titled group, then rows with the label on the left and the control on the right.
export function Section({ title, hint, children, className = "" }) {
  return (
    <section className={`sx-section ${className}`.trim()}>
      {title && <h2 className="sx-title">{title}</h2>}
      <div className="panel sx-list">{children}</div>
      {hint && <p className="sx-hint">{hint}</p>}
    </section>
  );
}

// A row: label (and an optional few-word hint) on the left, the control on the right. `stack` puts the control under the label.
export function Row({ label, hint, children, stack = false }) {
  return (
    <div className={`sx-row${stack ? " sx-stack" : ""}`}>
      <span className="sx-text">
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <span className="sx-control">{children}</span>
    </div>
  );
}

export function ToggleRow({ label, hint, checked, onChange }) {
  return (
    <label className="audio-toggle-row sx-row sx-toggle">
      <span className="sx-text">
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" role="switch" aria-label={label} checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden="true">
        <span />
      </span>
    </label>
  );
}

export function SelectRow({ label, hint, value, onChange, children, ...rest }) {
  return (
    <Row label={label} hint={hint}>
      <AppSelect hideLabel label={label} value={value} onChange={onChange} {...rest}>
        {children}
      </AppSelect>
    </Row>
  );
}

// A row that is a button (opens something, or runs an action).
export function ActionRow({ label, hint, onClick, disabled, chevron = true, children }) {
  return (
    <button type="button" className="sx-row sx-action" onClick={onClick} disabled={disabled}>
      <span className="sx-text">
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </span>
      {children}
      {chevron && <Icon name="chevron" size={18} />}
    </button>
  );
}
