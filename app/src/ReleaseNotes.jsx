import React from "react";
import { Icon } from "./art";

import { groupReleaseNotes } from "./release-note-groups";
export { splitNote } from "./release-note-groups";

export function NoteList({ items, version, start = 0 }) {
  return <div className="rn-feature-groups">
    {groupReleaseNotes(items,version).map((group,i)=><section key={group.label} className="rn-feature-group" data-tone={group.tone} aria-label={group.label} style={{"--i":start+i}}>
      <header className="rn-feature-heading">
        <span className="rn-icon" aria-hidden="true"><Icon name={group.icon} size={20}/></span>
        <h4>{group.label}</h4>
      </header>
      <ul className="rn-list">
        {group.notes.map(note=><li key={note.index} className="rn-item" data-tone={group.tone}>
          <span className="rn-text"><strong>{note.title}</strong>{note.body&&<span>{note.body}</span>}</span>
        </li>)}
      </ul>
    </section>)}
  </div>;
}

// The big header: a glowing badge, the version and a short line.
export function ReleaseHero({ label, line, tag = "NEW" }) {
  return (
    <div className="rn-hero">
      <span className="rn-badge" aria-hidden="true">
        <Icon name="spark" size={30} />
      </span>
      <span className="rn-tag">{tag}</span>
      <h2>{label}</h2>
      {line && <p>{line}</p>}
    </div>
  );
}
