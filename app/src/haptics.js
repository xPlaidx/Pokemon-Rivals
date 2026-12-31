export const HAPTIC_KEY = "rivals.haptics.v1";
export function hapticLevel() {
  try {
    return localStorage.getItem(HAPTIC_KEY) || "light";
  } catch {
    return "light";
  }
}
export function setHapticLevel(level) {
  if (["off", "light", "medium", "strong"].includes(level))
    localStorage.setItem(HAPTIC_KEY, level);
}
// The native bridge is absent in browsers; never fake vibration support there.
/** One tap. `strength` ("light" | "medium" | "strong") is capped by nothing
 * but the player's own setting: when haptics are off nothing is sent. */
let lastTap = 0;
export function haptic(strength, {distinct = false} = {}) {
  const level = hapticLevel();
  if (level === "off") return;
  // Coalesce ordinary tap feedback, not an explicit confirmed-action receipt.
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (!distinct && now - lastTap < 30) return;
  lastTap = now;
  try {
    window.webkit?.messageHandlers?.rivalsHaptic?.postMessage(strength || level);
  } catch {}
}
// Anything the player can press, not just <button>.
const PRESSABLE =
  'button, [role="button"], [role="tab"], [role="switch"], [role="menuitem"], a[href], summary, select, label[for], input[type="checkbox"], input[type="radio"], input[type="range"]';
export function installHaptics() {
  const pulse = (e) => {
    if (e.type === "keydown" && (!["Enter", " "].includes(e.key) || e.repeat))
      return;
    const b = e.target.closest?.(PRESSABLE);
    // Quantity buttons pulse on each actual step, not when a hold first starts.
    if (!b || b.disabled || b.getAttribute("aria-disabled") === "true" || b.classList.contains("hold-button")) return;
    haptic();
  };
  document.addEventListener("pointerdown", pulse, { passive: true });
  document.addEventListener("keydown", pulse);
  return () => {
    document.removeEventListener("pointerdown", pulse);
    document.removeEventListener("keydown", pulse);
  };
}
