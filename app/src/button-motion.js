// Press feedback is independent of the glass material preference.
export function installButtonMotion() {
  const states = new WeakMap(),
    active = new Set();
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function target(button, value) {
    if (button.dataset.pressStyle === "flat") return;
    // Grouped item rows keep their backgrounds still while only the contents spring.
    const node = button.dataset.pressStyle === "content"
      ? button.querySelector("[data-press-content]")
      : button;
    if (!node) return;
    let s = states.get(node);
    if (!s) {
      s = { value: 1, v: 0, target: 1, raf: 0 };
      states.set(node, s);
    }
    s.target = value;
    cancelAnimationFrame(s.raf);
    if (reduced()) {
      node.style.scale = "";
      return;
    }
    active.add(node);
    let last = performance.now();
    const tick = (now) => {
      if (!node.isConnected) {
        active.delete(node);
        return;
      }
      let dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 120);
        s.v += (-600 * (s.value - s.target) - 49 * s.v) * h;
        s.value += s.v * h;
        dt -= h;
      }
      node.style.scale = String(s.value);
      if (Math.abs(s.value - s.target) > 0.0002 || Math.abs(s.v) > 0.005)
        s.raf = requestAnimationFrame(tick);
      else {
        node.style.scale = value === 1 ? "" : String(value);
        active.delete(node);
      }
    };
    s.raf = requestAnimationFrame(tick);
  }
  let pressed;
  const down = (e) => {
    const node = e.target.closest("button");
    if (!node || node.disabled || node.closest("[data-storage-zone]")) return;
    if (pressed) {
      delete pressed.dataset.press;
      target(pressed, 1);
    }
    pressed = node;
    const r = node.getBoundingClientRect();
    node.style.setProperty("--press-x", `${e.clientX - r.x}px`);
    node.style.setProperty("--press-y", `${e.clientY - r.y}px`);
    node.dataset.press = "true";
    target(node, 0.965);
  };
  const up = () => {
    if (pressed) {
      delete pressed.dataset.press;
      target(pressed, 1);
      pressed = null;
    }
  };
  document.addEventListener("pointerdown", down, true);
  document.addEventListener("pointerup", up, true);
  document.addEventListener("pointercancel", up, true);
  window.addEventListener("blur", up);
  return () => {
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("pointerup", up, true);
    document.removeEventListener("pointercancel", up, true);
    window.removeEventListener("blur", up);
    if (pressed) delete pressed.dataset.press;
    for (const node of active) {
      cancelAnimationFrame(states.get(node).raf);
      node.style.scale = "";
      delete node.dataset.press;
    }
  };
}
