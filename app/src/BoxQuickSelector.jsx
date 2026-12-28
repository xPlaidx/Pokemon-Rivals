import React, { useEffect, useRef, useState } from "react";
import { Icon } from "./art";
import { haptic } from "./haptics";
import "./box-quick-selector.css";

export default function BoxQuickSelector({ boxes, currentBox, busy, onChoose, onRename, onReorder }) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const menu = useRef(null);
  const gesture = useRef(null);
  const timer = useRef(null);
  const current = boxes[currentBox];
  function stopTimer() { clearTimeout(timer.current); timer.current = null; }
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const list = menu.current?.querySelector(".box-jump-list");
    const row = list?.querySelector("[aria-current=true]");
    if (row && list) list.scrollTop = Math.max(0, row.offsetTop - list.offsetTop - list.clientHeight / 2 + row.offsetHeight / 2);
    function dismiss(e) {
      if (!button.current?.contains(e.target) && !menu.current?.contains(e.target)) setOpen(false);
    }
    function escape(e) {
      if (e.key === "Escape") { setOpen(false); button.current?.focus(); }
    }
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  useEffect(() => { if (busy) { stopTimer(); gesture.current = null; setOpen(false); } }, [busy]);
  function rename() {
    stopTimer();
    setOpen(false);
    haptic("medium");
    onRename();
  }
  return <>
    <button
      ref={button} type="button" className="box-name-button box-jump-trigger"
      aria-label={`Choose box, currently ${current.label}`}
      aria-expanded={open} aria-controls="box-jump-menu"
      aria-keyshortcuts="F2" disabled={busy}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary) return;
        stopTimer();
        gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, canceled: false };
        e.currentTarget.setPointerCapture(e.pointerId);
        timer.current = setTimeout(() => {
          if (!gesture.current?.canceled) rename();
        }, 500);
      }}
      onPointerMove={e => {
        const g = gesture.current;
        if (g && g.id === e.pointerId && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 10) {
          g.canceled = true; stopTimer();
        }
      }}
      onPointerUp={stopTimer}
      onPointerCancel={() => { stopTimer(); gesture.current = null; }}
      onLostPointerCapture={stopTimer}
      onContextMenu={e => e.preventDefault()}
      onKeyDown={e => {
        if (e.key === "F2") { e.preventDefault(); rename(); }
      }}
      onClick={e => {
        const canceled = gesture.current?.canceled;
        gesture.current = null;
        if (e.detail !== 0 && canceled) return;
        setOpen(v => !v);
      }}
    >
      <strong className="box-jump-label"><span>{current.label}</span><Icon name="chevron" size={15} className="box-jump-chevron" /></strong>
      <small>{current.count} stored</small>
    </button>
    <div ref={menu} className="box-jump-menu" id="box-jump-menu" role="group" aria-label="Choose a collection box" data-open={open ? "true" : "false"} aria-hidden={!open} inert={!open} data-expandable={!!onReorder}>
      {onReorder&&<div className="box-jump-capacity"><span>{boxes.length} boxes</span><span>{boxes.filter(b=>b.count===24).length} full</span></div>}
      <div className="box-jump-list">
        {boxes.map((box, index) => <button key={index} type="button" className="box-jump-option"
          aria-current={currentBox === index ? true : undefined}
          onClick={() => { setOpen(false); onChoose(index); }}>
          <span>{box.label}</span><small>{box.count} stored</small>
        </button>)}
      </div>
      <div className="box-jump-actions">
        <button type="button" aria-label="Rename current box" className="box-jump-action" onClick={rename}><span aria-hidden="true">✎</span> Rename</button>
        {onReorder&&<button type="button" aria-label="Reorder boxes" className="box-jump-action" onClick={()=>{setOpen(false);onReorder();}}><span aria-hidden="true">⠿</span> Reorder</button>}
      </div>
    </div>
  </>;
}
