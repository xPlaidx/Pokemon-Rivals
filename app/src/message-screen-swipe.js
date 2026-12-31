import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";

// Local gesture for the full-screen inbox and conversation, deliberately
// separate from generic SwipePage history/peek/view-transition machinery.
// The same portal stays mounted during keyboard panning and owns the entire
// background; no stale snapshot or outgoing transform survives a navigation.
export function useMessageScreenSwipe(surfaceRef, coverRef, screenKey, onBack) {
  const latest = useRef(onBack);
  latest.current = onBack;
  const suppressUntil = useRef(0);
  useLayoutEffect(() => {
    const node = surfaceRef.current, cover = coverRef.current;
    if (!node || !cover) return;
    let drag = null, restore = 0, commitTimer = 0, committing = false;
    const keyboardActive = () => cover.dataset.chatKeyboard === "true" ||
      document.documentElement.dataset.rivalsNativeKeyboard === "up" ||
      document.documentElement.dataset.rivalsMessageEditor === "active" ||
      !!cover.querySelector("[data-native-editing=true]") ||
      !!cover.querySelector("textarea:focus,input:focus,[contenteditable=true]:focus");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reset = animate => {
      clearTimeout(restore);
      for(const target of [node,cover]){
        target.style.transition = animate && !reduced.matches && (target.style.transform||target.style.clipPath) ? "transform 140ms ease-out, clip-path 140ms ease-out" : "";
        target.style.transform = "";
        // animate to an explicit unclipped value before clearing it.
        target.style.clipPath = animate && target.style.clipPath ? "inset(0 0 0 0)" : "";
      }
      const clear=()=>{node.style.transition="";cover.style.transition="";cover.style.clipPath="";delete cover.dataset.chatDragging;};
      if(animate) restore=setTimeout(clear,160);else clear();
    };
    const cancel = (animate = false) => {
      const pointer = drag?.id;
      if (drag?.moved) suppressUntil.current = performance.now()+350;
      drag = null;
      reset(animate);
      if (typeof pointer === "number" && cover.hasPointerCapture?.(pointer)) cover.releasePointerCapture(pointer);
    };
    const selectionActive = () => {
      const selection = window.getSelection?.();
      return !!selection && !selection.isCollapsed;
    };
    const start = (event, point, id) => {
      if (drag || committing) return;
      suppressUntil.current = 0;
      const target = event.target instanceof Element ? event.target : null;
      // A rightward drag can start anywhere in the message surface, except
      // editing/selection controls or an open action tray. Ordinary button
      // taps and row taps still work when no drag is claimed.
      if (!target || target.closest("input,textarea,select,[contenteditable],[data-gesture-lock],.message-composer") ||
          node.closest("[data-chat-closing]") || selectionActive() ||
          (id !== "touch" && target.closest(".friend-message p") && getComputedStyle(target).userSelect !== "none")) return;
      reset(false);
      const width=node.clientWidth;
      const available=Math.max(0,cover.getBoundingClientRect().right-point.clientX);
      const threshold=Math.max(56,Math.min(100,width*.28,available*.8));
      drag = {id, x:point.clientX, y:point.clientY, dx:0, moved:false, width, threshold, started:performance.now(), keyboard:keyboardActive()};
    };
    const move = (event, point, id) => {
      if (drag?.id !== id) return;
      if (id === "touch" && (!event.cancelable || event.defaultPrevented)) { cancel(); return; }
      const dx = point.clientX - drag.x, dy = Math.abs(point.clientY - drag.y);
      if (!drag.moved) {
        // A held touch belongs to the long-press/reaction or text-selection
        // gesture, not back navigation. Don't steal it after its menu opens.
        if (performance.now()-drag.started>350 || selectionActive()) { cancel(); return; }
        if (dx < -8 || (dy >= 8 && Math.abs(dx) < dy*1.5)) { cancel(); return; }
        if (dx < 12 || dx < dy*1.65) return;
        drag.moved = true;
        if (typeof id === "number") { try { cover.setPointerCapture(id); } catch {} }
      }
      if (event.cancelable) event.preventDefault();
      drag.dx = Math.max(0, Math.min(drag.width, dx));
      // A software keyboard may independently pan the viewport. Keep its
      // content pinned to that viewport rather than translating a live editor.
      // Latch keyboard involvement for the whole gesture. A native frame can
      // arrive mid-drag; immediately restore the full opaque surface, even
      // if the keyboard finishes hiding before the finger is lifted.
      if (keyboardActive()) { drag.keyboard=true; if(drag.target){reset(false);drag.target=null;} }
      if (!drag.keyboard && !reduced.matches) {
        cover.dataset.chatDragging="true";
        const offset=Math.min(drag.width,drag.dx);
        // Keep the fixed portal at the layout viewport origin, even when
        // revealing Home. Transform only the moving child; clip the fixed
        // cover so the live, untransformed destination remains visible.
        node.style.transform=`translate3d(${offset}px,0,0)`;
        if(!cover.querySelector(".message-inbox-peek"))cover.style.clipPath=`inset(0 0 0 ${offset}px)`;
        drag.target=node;
      }
    };
    const end = (id, released) => {
      if (drag?.id !== id) return;
      const commit = released && drag.moved && drag.dx >= drag.threshold;
      const hadMove = drag.moved;
      const keyboard=drag.keyboard || keyboardActive();
      const target=keyboard?null:drag.target,width=drag.width,pointer=drag.id;
      if(keyboard)reset(false);
      if(!commit){cancel(hadMove);return;}
      drag=null;committing=true;suppressUntil.current=performance.now()+450;
      if(typeof pointer==="number"&&cover.hasPointerCapture?.(pointer))cover.releasePointerCapture(pointer);
      if (commit) {
        // Navigation swaps live content only after the outgoing transform is
        // cleared. A synthetic click from the completed gesture must not hit
        // a newly revealed inbox row or the screen underneath.
        const block = event => {
          if (event.detail !== 0) { event.preventDefault(); event.stopImmediatePropagation(); }
          cleanup();
        };
        const cleanup = () => {
          document.removeEventListener("click", block, true);
          document.removeEventListener("pointerdown", cleanup, true);
          document.removeEventListener("touchstart", cleanup, true);
          clearTimeout(timer);
        };
        document.addEventListener("click", block, true);
        document.addEventListener("pointerdown", cleanup, true);
        document.addEventListener("touchstart", cleanup, true);
        const timer = setTimeout(cleanup, 350);
        const finish=()=>{reset(false);committing=false;flushSync(()=>latest.current?.({source:"swipe"}));};
        if(target&&!reduced.matches){
          target.style.transition="transform 145ms ease-out";
          target.style.transform=`translate3d(${width}px,0,0)`;
          if(cover.style.clipPath){cover.style.transition="clip-path 145ms ease-out";cover.style.clipPath=`inset(0 0 0 ${width}px)`;}
          commitTimer=setTimeout(finish,150);
        }else finish();
      }
    };
    const listeners = {
      pointerdown: e => { if (e.pointerType!=="touch" && e.isPrimary && e.button===0) start(e,e,e.pointerId); },
      pointermove: e => { if (e.pointerType!=="touch") move(e,e,e.pointerId); },
      pointerup: e => { if (e.pointerType!=="touch") end(e.pointerId,true); },
      pointercancel: e => { if (e.pointerType!=="touch") end(e.pointerId,false); },
      lostpointercapture: e => end(e.pointerId,false),
      touchstart: e => { if (e.touches.length===1) start(e,e.touches[0],"touch"); else cancel(); },
      touchmove: e => { if (e.touches.length===1) move(e,e.touches[0],"touch"); else cancel(); },
      touchend: () => end("touch",true),
      touchcancel: () => end("touch",false),
    };
    // Orientation changes invalidate the old finger path. A keyboard-only
    // visualViewport resize/pan does not invalidate the vertical bounds.
    let width = window.innerWidth;
    const resize = () => { if (window.innerWidth !== width) { width=window.innerWidth; abort(); } };
    const abort = () => { clearTimeout(commitTimer);committing=false;cancel(); };
    const visibility = () => { if (document.hidden) abort(); };
    const selectionChanged = () => { if(drag && selectionActive()) cancel(drag.moved); };
    const held = () => { if(drag) cancel(drag.moved); };
    const keyboardChanged = () => {
      if(!keyboardActive())return;
      if(drag){drag.keyboard=true; if(drag.target){reset(false);drag.target=null;}}
      if(committing){clearTimeout(commitTimer);reset(false);committing=false;flushSync(()=>latest.current?.({source:"swipe"}));}
    };
    const shield = e => {
      if(committing || (drag?.moved && !cover.contains(e.target))){
        if(e.cancelable)e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    for(const type of ["pointerdown","touchstart","click"])document.addEventListener(type,shield,{capture:true,passive:false});
    for (const [type,handler] of Object.entries(listeners))
      cover.addEventListener(type,handler,{passive:type!=="touchmove"});
    window.addEventListener("resize",resize);
    for(const type of ["rivals:native-keyboard","rivals:message-keyboard-motion","rivals:message-editor-state","focusin"])window.addEventListener(type,keyboardChanged);
    document.addEventListener("visibilitychange",visibility);
    document.addEventListener("selectionchange",selectionChanged);
    cover.addEventListener("contextmenu",held);
    return () => {
      cancel();
      clearTimeout(restore);clearTimeout(commitTimer);
      for (const [type,handler] of Object.entries(listeners)) cover.removeEventListener(type,handler);
      window.removeEventListener("resize",resize);
      for(const type of ["rivals:native-keyboard","rivals:message-keyboard-motion","rivals:message-editor-state","focusin"])window.removeEventListener(type,keyboardChanged);
      document.removeEventListener("visibilitychange",visibility);
      document.removeEventListener("selectionchange",selectionChanged);
      cover.removeEventListener("contextmenu",held);
      for(const type of ["pointerdown","touchstart","click"])document.removeEventListener(type,shield,true);
    };
  }, [surfaceRef,coverRef,screenKey]);
  return e => {
    if (e.detail!==0 && performance.now() < suppressUntil.current) {
      e.preventDefault(); e.stopPropagation();
    }
  };
}
