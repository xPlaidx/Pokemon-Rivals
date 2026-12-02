import React from "react";
import { Icon } from "./art";
import { BackButton } from "./ui";

// One shared look for Goals, Journal and Research: same page header, intro line, section headings and empty state.
export function ObjectiveHeader({ icon, title, back, summary, action }) {
  return (
    <header className="subpage-heading obj-head">
      <BackButton label="Back to Home" onClick={back} />
      <h1 className="page-title">
        <Icon name={icon} size={26} />
        {title}
      </h1>
      <span className="obj-head-end">
        {summary}
        {action}
      </span>
    </header>
  );
}
export function ObjIntro({ children, className = "" }) {
  return <div className={`obj-intro ${className}`.trim()}>{children}</div>;
}
// A heading with the same treatment as the collapsible sections, for parts that never fold.
export function ObjSection({ title, count, note, label, className = "", children }) {
  return (
    <section className={`obj-section obj-static ${className}`.trim()} aria-label={label || title}>
      <h2 className="obj-section-head">
        <span>{title}</span>
        {count && <small>{count}</small>}
      </h2>
      {note && <p className="obj-note">{note}</p>}
      {children}
    </section>
  );
}
export function ObjEmpty({ icon = "check", title, children }) {
  return (
    <div className="obj-empty" role="status">
      <span className="obj-empty-mark">
        <Icon name={icon} size={22} />
      </span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}
