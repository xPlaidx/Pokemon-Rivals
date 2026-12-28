import React from "react";
import artwork from "./capture-seal.svg?raw";
import "./capture-seal.css";

// The Home Screen icon uses this same artwork in its settled pose.
const artworkContent = artwork.slice(artwork.indexOf(">") + 1, artwork.lastIndexOf("</svg>"));

export default function CaptureSeal() {
  return <svg className="scene-emblem capture-seal" aria-hidden="true" focusable="false"
    viewBox="-82 -82 164 164" dangerouslySetInnerHTML={{ __html: artworkContent }} />;
}
