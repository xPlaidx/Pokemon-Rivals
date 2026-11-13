import React from "react";
import { changelog, releaseLabel } from "./changelog";
import { Icon } from "./art";

// Settings → What's New: the release notes for the latest builds.
export default function WhatsNewPage({ current }) {
  return (
    <div className="whats-new-list">
      {changelog.slice(0, 8).map((entry, i) => (
        <section className="panel whats-new-entry" key={entry.version}>
          <h2>
            {releaseLabel(entry.version)}
            {i === 0 && <span className="new-pill">Latest</span>}
          </h2>
          <ul>
            {entry.items.map((item) => (
              <li key={item}>
                <Icon name="check" size={16} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
