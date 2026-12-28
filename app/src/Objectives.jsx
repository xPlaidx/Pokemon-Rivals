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

// Shared navigation, summaries and filters for the three objective screens.
export function ProgressOverview({ metrics, note, children }) {
  return <section className="progress-overview" aria-label="Progress overview">
    <div className="progress-metrics">{metrics.map(([label,value,accent]) =>
      <div key={label} data-accent={!!accent}><strong>{value}</strong><small>{label}</small></div>
    )}</div>
    {note && <div className="progress-overview-note">{note}{children}</div>}
  </section>;
}
export function ProgressTabs({ options, value, onChange, label="Category" }) {
  return <div className="segmented progress-tabs" role="group" aria-label={label}>
    {options.map(([id,title,count,fresh])=><button key={id} className={id===value?"active":""} aria-pressed={id===value} onClick={()=>onChange(id)}>
      <span>{title}</span>{fresh&&<i className="progress-new-dot" aria-label="New objectives"/>}{count>0&&<b className="progress-tab-count">{count}</b>}
    </button>)}
  </div>;
}
export function ProgressSearch({ value, onChange, placeholder, options, filter, onFilter, filterLabel="Filter" }) {
  return <div className="progress-search-row">
    <label className="progress-search"><Icon name="search" size={18}/><input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>onChange(e.target.value)}/>{value&&<button type="button" aria-label="Clear search" onClick={()=>onChange("")}>×</button>}</label>
    {options&&<select aria-label={filterLabel} value={filter} onChange={e=>onFilter(e.target.value)}>{options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>}
  </div>;
}
export function ProgressSection({ title, count, children }) {
  return <section className="obj-section progress-section" aria-label={title}><h2 className="obj-section-head"><span>{title}</span>{count!=null&&<small>{count}</small>}</h2>{children}</section>;
}
