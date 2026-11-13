import React, { useLayoutEffect, useRef, useState } from "react";
// Retain the outgoing content so dismissal can settle instead of unmounting mid-frame.
export default function NoticeMotion({
  show,
  children,
  className = "",
  ...props
}) {
  const node = useRef(),
    last = useRef(children),
    spring = useRef({ x: 1, v: 0, raf: 0 });
  const [present, setPresent] = useState(show);
  if (show) last.current = children;
  useLayoutEffect(() => {
    const a = spring.current;
    cancelAnimationFrame(a.raf);
    if (show) setPresent(true);
    const target = show ? 0 : 1;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let previous = performance.now();
    const tick = (now) => {
      let dt = Math.min(0.032, (now - previous) / 1000);
      previous = now;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 120);
        a.v += (-400 * (a.x - target) - 40 * a.v) * h;
        a.x += a.v * h;
        dt -= h;
      }
      if (node.current) {
        node.current.style.opacity = String(Math.max(0, Math.min(1, 1 - a.x)));
        node.current.style.transform = reduced
          ? "none"
          : `translate3d(0,${-24 * a.x}px,0)`;
      }
      if (Math.abs(a.x - target) > 0.002 || Math.abs(a.v) > 0.01)
        a.raf = requestAnimationFrame(tick);
      else {
        a.x = target;
        a.v = 0;
        if (!show) setPresent(false);
      }
    };
    a.raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(a.raf);
  }, [show]);
  return present ? (
    <div
      {...props}
      ref={node}
      className={`notice-motion ${className}`}
      style={{
        pointerEvents: show ? undefined : "none",
        opacity: Math.max(0, Math.min(1, 1 - spring.current.x)),
      }}
    >
      {last.current}
    </div>
  ) : null;
}
