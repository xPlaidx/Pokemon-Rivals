// "Look it up" under the Builds section on the Pokémon details page.
import React from "react";
import { speciesLabel } from "../shared/game-data.js";
import { dexLinks, openDexLink, smogonDexLink } from "./dex-links.js";

export default function DexLinks({ species }) {
  const links = dexLinks(species);
  if (!links.length) return null;
  return (
    <section className="dex-links" aria-label={`Look up ${speciesLabel(species)}`}>
      {links.map((link) => (
        <button key={link.id} type="button" className="btn secondary" onClick={() => openDexLink(link.url)}>
          {link.label} <span aria-hidden="true">↗</span>
        </button>
      ))}
    </section>
  );
}

// Same native reference browser as the existing links; a regular anchor on web.
export function SmogonLink({ species, form }) {
  const url = smogonDexLink(species, form);
  if (!url) return null;
  return (
    <a className="btn secondary smogon-link" href={url} target="_blank" rel="noopener noreferrer"
      onClick={(event) => {
        if (window.webkit?.messageHandlers?.rivalsBrowser) {
          event.preventDefault();
          openDexLink(url);
        }
      }}
    >
      Smogon <span aria-hidden="true">↗</span>
    </a>
  );
}
