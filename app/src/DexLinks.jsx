// "Look it up" under the Builds section on the Pokémon details page.
import React from "react";
import { speciesLabel } from "../shared/game-data.js";
import { dexLinks, openDexLink } from "./dex-links.js";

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
