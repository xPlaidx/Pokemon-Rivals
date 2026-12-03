// Landscape on a notch / Dynamic Island iPhone: iOS reports the same safe-area inset on both sides, but the
// cut-out is only on one. Record which side so the layout can keep the inset there and use the other edge.
// Angle 90 = device turned counter-clockwise (top, and the Dynamic Island, on the left); 270 = on the right.
export function notchSide(angle) {
  const a = ((Math.round(Number(angle) || 0) % 360) + 360) % 360;
  return a === 90 ? "left" : a === 270 ? "right" : "";
}

function currentAngle() {
  if (typeof screen !== "undefined" && screen.orientation && typeof screen.orientation.angle === "number")
    return screen.orientation.angle;
  return typeof window.orientation === "number" ? window.orientation : 0;
}

export function applyNotchSide() {
  const side = notchSide(currentAngle());
  const root = document.documentElement;
  if (side) root.dataset.notch = side;
  else delete root.dataset.notch;
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  applyNotchSide();
  window.addEventListener("orientationchange", applyNotchSide);
  window.addEventListener("resize", applyNotchSide);
  if (screen.orientation && screen.orientation.addEventListener)
    screen.orientation.addEventListener("change", applyNotchSide);
}
