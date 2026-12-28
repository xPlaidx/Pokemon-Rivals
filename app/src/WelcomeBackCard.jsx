import React, { useId, useState } from "react";
import { Icon } from "./art";
import { EggGlyph } from "./EggMark";
import "./welcome-back.css";

const Glyph = ({ name }) => <span className={`wb-tile wb-tile-${name}`}>
  {name === "egg" ? <EggGlyph size={19} /> : <Icon name={name} size={19} />}
</span>;

export default function WelcomeBackCard({ mode, rows, dismiss, safari }) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId(), compact = mode === "compact", priority = mode === "priority";
  const renderRow = (row, lead = false) => <button className={`wb-row${lead ? " wb-priority" : ""}`} type="button" key={row.id} onClick={row.onClick}>
    <Glyph name={row.icon} />
    <span className="wb-copy"><strong>{row.title}</strong><small>{row.text}</small></span>
    <Icon className="wb-chevron" name="chevron" size={16} />
  </button>;
  const headline = <><Glyph name="clock" /><span className="wb-copy"><strong>Welcome Back</strong>
    <small>{compact && !expanded ? rows.map(r => r.short).join(" · ") : `${rows.length} update${rows.length === 1 ? "" : "s"} while you were away`}</small>
  </span></>;
  return <section className={`panel welcome-back-card${compact && !expanded ? " wb-collapsed" : ""}`} aria-label="Welcome Back">
    <div className="wb-head">
      {compact
        ? <button type="button" className="wb-summary" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(x => !x)}>
            {headline}<Icon className="wb-chevron" name={expanded ? "up" : "down"} size={16} />
          </button>
        : headline}
      <button className="icon-button wb-close" type="button" aria-label="Dismiss Welcome Back" onClick={dismiss}><Icon name="close" size={16} /></button>
    </div>
    {priority && renderRow(rows[0], true)}
    {priority && rows.length > 1 && <button className="wb-more" type="button" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(x => !x)}>
      {expanded ? "Show less" : `See ${rows.length - 1} more update${rows.length > 2 ? "s" : ""}`}<Icon name={expanded ? "up" : "down"} size={16} />
    </button>}
    <div id={listId} hidden={(compact || priority) && !expanded}>
      {(priority ? rows.slice(1) : rows).map(row => renderRow(row))}
    </div>
    {safari && renderRow(safari)}
  </section>;
}
