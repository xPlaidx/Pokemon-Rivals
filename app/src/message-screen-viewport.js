// A full-screen Messages portal owns an opaque layout-viewport cover. Only
// its inner content follows the visual viewport; no underlying app surface
// should become visible when WKWebView pans or resizes for a software keyboard.
const editors = "textarea,input:not([type]),input[type=text],input[type=search],input[type=email],input[type=tel],input[type=number],input[type=password],input[type=url],[contenteditable]:not([contenteditable=false])";
export function messageEditor(surface) {
  const active = document.activeElement;
  return surface?.contains(active) && active?.matches?.(editors) ? active : null;
}
export function fitMessageViewport({ layoutHeight, baselineHeight = layoutHeight, visualHeight = layoutHeight, visualTop = 0, nativeState, nativeVisibleHeight, nativeFrame, editing = false, previouslyOpen = false }) {
  const layout = Math.max(1, Math.round(layoutHeight || 1));
  const cover = Math.max(layout, Math.round(baselineHeight || layout));
  // UIKit's native editor sits beside WebKit; its keyboard frame is already
  // expressed in physical WebView coordinates. Do not squeeze the panel a
  // second time using a stale WebKit visual viewport.
  if(nativeFrame && Number.isFinite(nativeFrame.height)){
    const height=Math.max(1,Math.min(cover,Math.round(nativeFrame.height)));
    return {cover,top:0,height,keyboard:!!nativeFrame.open || cover-height>4 || !!nativeFrame.moving};
  }
  const measuredVisual = Number.isFinite(visualHeight) && visualHeight > 0 ? Math.min(cover, Math.round(visualHeight)) : layout;
  const measured = nativeState==="up" && Number.isFinite(nativeVisibleHeight) && nativeVisibleHeight>0 ? Math.min(measuredVisual,Math.round(nativeVisibleHeight)) : measuredVisual;
  const shrunk = cover - measured > 50;
  const keyboard = nativeState === "up" || (nativeState !== "down" && shrunk && (editing || previouslyOpen));
  // UIKit down is authoritative when focus has left the composer. WKWebView
  // may still report the previous small or panned bounds during dismissal.
  const height = !editing && nativeState === "down" ? cover : Math.min(cover, measured);
  const top = keyboard ? Math.max(0, Math.min(Math.round(visualTop || 0), cover - height)) : 0;
  return { cover, top, height: Math.max(1, height), keyboard };
}

// A native "down" notification alone does not mean that the WebKit visual
// viewport has finished panning. Keep the outgoing page mounted, then wait
// for the native responder *and* the viewport to be clear before revealing
// the untouched destination (especially its sticky Home header).
export function messageKeyboardSettled({ nativeState, nativeEditor, domEditor, layoutHeight, restingHeight, visualHeight, visualTop=0, tolerance=8 }) {
  if (nativeState === "up" || nativeEditor || domEditor) return false;
  const full = Math.max(layoutHeight || 0, restingHeight || 0);
  const visible = Number.isFinite(visualHeight) && visualHeight > 0 ? visualHeight : layoutHeight;
  return visible >= full - tolerance && Math.abs(visualTop || 0) <= tolerance;
}


// UIKit reports the target keyboard geometry on "will", not its current
// presentation frame. Interpolate the native viewport over that same
// duration. Repeated will-show/will-change for one target must not restart
// the transition; interrupted frame changes start at the current position.
export function sampleMessageKeyboardMotion(motion, now) {
  if(!motion)return null;
  const progress=motion.duration>0?Math.min(1,Math.max(0,(now-motion.started)/motion.duration)):1;
  const t=motion.curve===3?progress:motion.curve===1?progress*progress:motion.curve===2?1-(1-progress)**2:progress*progress*(3-2*progress);
  return {height:motion.from+(motion.to-motion.from)*t,open:motion.open,moving:progress<1};
}
export function retargetMessageKeyboardMotion(previous, next, now, currentHeight, reduced=false) {
  const to=Math.max(1,Number(next.height)||currentHeight);
  const completed=next.phase==="did" || reduced || !(next.duration>0);
  if(!completed&&previous?.to===to&&previous.open===!!next.open)return previous;
  const from=completed?to:(sampleMessageKeyboardMotion(previous,now)?.height??currentHeight);
  return {from,to,open:!!next.open,started:now,duration:completed?0:Math.min(1000,next.duration),curve:Number(next.curve)};
}
