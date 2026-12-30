import React from "react";

// Keep the main card action and retire as sibling controls, never nested buttons.
export default function FrontierFacilityCard({ facility, name, art, busy, onOpen, expanded, children, details, retire, error, activeHelp }) {
  return (
    <section className="panel expedition-region frontier-facility frontier-location-card" data-facility={facility} data-active={!!retire} data-expanded-details={!!details} aria-label={name}>
      {art}
      <span className="region-card-shade" aria-hidden="true" />
      <button type="button" className="frontier-location-open" aria-expanded={expanded} disabled={busy} onClick={onOpen}>
        {children}
      </button>
      {details}
      {error && <p className="small frontier-problem frontier-location-error" role="status">{error}</p>}
      {retire && <div className="frontier-location-footer">
        {activeHelp&&<span className="frontier-location-help">{activeHelp}</span>}
        <button type="button" className="btn secondary frontier-retire" disabled={busy} aria-label={"Retire from "+name.replace(/^Battle /, "")} onClick={retire}>Retire</button>
      </div>}
    </section>
  );
}
