import React, { useEffect, useMemo, useRef, useState } from "react";
import { areaUnlocked, lockText } from "../shared/trainer-progress.js";
import "./town-map.css";

export function TownMapPicker({ active, onChange }) {
  return <div className="town-map-switch" role="group" aria-label="Destinations view">
    <button type="button" aria-pressed={!active} onClick={() => onChange(false)}>{!active && <span className="town-map-check" aria-hidden="true">✓</span>}List</button>
    <button type="button" aria-pressed={active} onClick={() => onChange(true)}>{active && <span className="town-map-check" aria-hidden="true">✓</span>}Map</button>
  </div>;
}

const FIT = { scale: 1, x: 0, y: 0 };
function MapViewport({ map, name, children }) {
  const viewport = useRef(null), current = useRef(FIT), points = useRef(new Map());
  const gesture = useRef(null), moved = useRef(false);
  const [scale, setScale] = useState(1);
  const apply = (next) => {
    const el = viewport.current;
    const x = Math.max(el.clientWidth * (1 - next.scale), Math.min(0, next.x));
    const y = Math.max(el.clientHeight * (1 - next.scale), Math.min(0, next.y));
    current.current = { scale: next.scale, x, y };
    el.firstElementChild.style.transform = `translate(${x}px,${y}px) scale(${next.scale})`;
    el.style.setProperty("--pin-scale", 1 / next.scale);
    setScale(next.scale);
  };
  useEffect(() => {
    const el = viewport.current;
    let size = [el.clientWidth, el.clientHeight];
    const observer = new ResizeObserver(() => {
      const next = [el.clientWidth, el.clientHeight];
      if (next.some((n,i) => n !== size[i])) {
        size = next;
        apply(current.current);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const revealFocusedPin = (e) => {
    const pin = e.target;
    if (!pin.matches("button:focus-visible")) return;
    const el = viewport.current;
    // Clipped descendants must not shift the viewport via automatic focus scrolling.
    el.scrollLeft = el.scrollTop = 0;
    const box = el.getBoundingClientRect(), dot = pin.getBoundingClientRect();
    const dx = dot.left < box.left ? box.left - dot.left : Math.min(0, box.right - dot.right);
    const dy = dot.top < box.top ? box.top - dot.top : Math.min(0, box.bottom - dot.bottom);
    if (dx || dy) apply({ ...current.current, x: current.current.x + dx, y: current.current.y + dy });
  };
  const local = (e) => {
    const bounds = viewport.current.getBoundingClientRect();
    return { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
  };
  const measure = () => {
    const [a,b] = points.current.values();
    if (!b) return a && { ...a, distance: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const snapshot = () => { gesture.current = { origin: measure(), view: current.current }; };
  const down = (e) => {
    if (e.button !== 0 || points.current.size >= 2) return;
    e.stopPropagation();
    if (!points.current.size) moved.current = false;
    points.current.set(e.pointerId, local(e));
    // Capture on the original target so a tap is still a normal pin click.
    e.target.setPointerCapture(e.pointerId);
    if (points.current.size === 2) moved.current = true;
    snapshot();
  };
  const change = (e) => {
    if (!points.current.has(e.pointerId)) return;
    e.stopPropagation();
    points.current.set(e.pointerId, local(e));
    const { origin, view } = gesture.current;
    const at = measure();
    if (!moved.current && Math.hypot(at.x - origin.x, at.y - origin.y) < 7) return;
    moved.current = true;
    const scale = origin.distance > 0 ? Math.max(1, Math.min(4, view.scale * at.distance / origin.distance)) : view.scale;
    const ratio = scale / view.scale;
    apply({ scale, x: at.x - (origin.x - view.x) * ratio, y: at.y - (origin.y - view.y) * ratio });
  };
  const end = (e) => {
    if (!points.current.delete(e.pointerId)) return;
    e.stopPropagation();
    if (points.current.size) snapshot();
  };
  const step = (amount) => {
    const view = current.current;
    const next = Math.max(1, Math.min(4, Math.round((view.scale + amount) * 10) / 10));
    const ratio = next / view.scale;
    const { clientWidth: w, clientHeight: h } = viewport.current;
    apply({ scale: next, x: w / 2 - (w / 2 - view.x) * ratio, y: h / 2 - (h / 2 - view.y) * ratio });
  };
  return <>
    <div ref={viewport} className="town-map-art" data-zoom={scale.toFixed(2)} style={{aspectRatio:`${map.width}/${map.height}`}}
      onTouchStart={(e) => e.stopPropagation()} onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()} onTouchCancel={(e) => e.stopPropagation()}
      onFocus={revealFocusedPin} onPointerDown={down} onPointerMove={change} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onClickCapture={(e) => { if (moved.current && e.detail) { e.stopPropagation(); e.preventDefault(); } }}>
      <div className="town-map-plane">
        <img src={`${import.meta.env.BASE_URL}${map.artwork}`} alt={`Original Pokémon ${map.edition} ${name} Town Map`} width={map.width} height={map.height} draggable="false" />
        {children}
      </div>
    </div>
    <div className="town-map-zoom" role="group" aria-label="Map zoom">
      <span>Pinch to zoom</span>
      <button type="button" aria-label="Zoom out" disabled={scale <= 1} onClick={() => step(-0.5)}>−</button>
      <button type="button" aria-label="Zoom in" disabled={scale >= 4} onClick={() => step(0.5)}>+</button>
      <button type="button" aria-label="Reset map zoom" onClick={() => apply(FIT)} disabled={scale <= 1}>Fit</button>
    </div>
  </>;
}

export default function TownMap({ map, name, player, areas, onOpen }) {
  const pins = useMemo(() => {
    const byId = new Map(areas.map(area => [area.id, area]));
    return map.pins.flatMap(pin => byId.has(pin.id) ? [{...pin, area:byId.get(pin.id)}] : []);
  }, [map, areas]);
  const [selection, setSelection] = useState(() => pins.find(p => p.id === "johto-route-38" && areaUnlocked(player,p.area))?.id || pins[0]?.id);
  const selected = pins.find(p => p.id === selection) || pins[0];
  if (!selected) return null;
  const unlocked = areaUnlocked(player, selected.area);
  return <>
    <section className="panel town-map-card">
      <div className="town-map-heading"><h2>{name} Town Map</h2><span>{map.edition}</span></div>
      <MapViewport key={map.artwork} map={map} name={name}>
        {pins.map(({id,x,y,area}) => (
          <button key={id} type="button" aria-label={area.name} aria-pressed={id === selected.id}
            style={{left:`${x/map.width*100}%`,top:`${y/map.height*100}%`}} onClick={() => setSelection(id)} />
        ))}
      </MapViewport>
      <label className="town-map-find">Find a map location<select value={selected.id} onChange={e=>setSelection(e.target.value)}>
        {pins.map(p => <option key={p.id} value={p.id}>{p.area.name}</option>)}
      </select></label>
    </section>
    <section className="panel town-map-card" aria-live="polite">
      <small>SELECTED LOCATION</small><h2>{selected.area.name}</h2>
      {!unlocked && <p>{lockText(selected.area)}</p>}
      <button type="button" className="btn primary" onClick={()=>onOpen(selected.area)}>Open {selected.area.name}</button>
    </section>
  </>;
}
