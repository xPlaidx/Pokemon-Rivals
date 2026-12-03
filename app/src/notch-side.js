// Landscape on a notch / Dynamic Island iPhone: iOS reports the same safe-area inset on both sides, but the
// cut-out is only on one. Record which side so the layout can keep the inset there and use the other edge.
// Angle 90 = device turned counter-clockwise (top, and the Dynamic Island, on the left); 270 = on the right.
export function notchSide(angle) {
  const a = ((Math.round(Number(angle) || 0) % 360) + 360) % 360;
  return a === 90 ? "left" : a === 270 ? "right" : "";
}

const KEY = "rivals.notch-side";
let remembered = "";
try { remembered = localStorage.getItem(KEY) || ""; } catch { /* storage unavailable */ }

function currentAngle() {
  if (typeof screen !== "undefined" && screen.orientation && typeof screen.orientation.angle === "number")
    return screen.orientation.angle;
  return typeof window.orientation === "number" ? window.orientation : 0;
}

// While turning, the resize event can arrive before the new angle is readable. Rather than dropping the side (which
// shows the symmetric layout for a moment and then jumps), keep the last known side until the angle settles.
export function applyNotchSide() {
  const side = notchSide(currentAngle());
  const root = document.documentElement;
  if (side && side !== remembered) {
    remembered = side;
    try { localStorage.setItem(KEY, side); } catch { /* ignore */ }
  }
  const landscape = window.innerWidth > window.innerHeight;
  const use = side || (landscape ? remembered || "left" : "");
  if (use) root.dataset.notch = use;
  else delete root.dataset.notch;
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const settle = () => {
    applyNotchSide();
    requestAnimationFrame(applyNotchSide);
    setTimeout(applyNotchSide, 120);
    setTimeout(applyNotchSide, 400);
  };
  applyNotchSide();
  window.addEventListener("orientationchange", settle);
  window.addEventListener("resize", applyNotchSide);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener("change", settle);
}
