// Window scrolling and visual viewport scrolling are different on iOS. With a
// software keyboard the visible viewport can shrink or pan. Main navigation is
// not keyboard chrome: hide it until the keyboard is gone, then restore its
// ordinary physical bottom anchor.
const inputSelector="textarea,input:not([type]),input[type=text],input[type=search],input[type=email],input[type=tel],input[type=password],input[type=url],input[type=number],[contenteditable]:not([contenteditable=false])";
export function tabBarViewportBottom({ layoutHeight, visualHeight, visualTop=0, scale=1, editing=false, native=false }) {
  if (!Number.isFinite(visualHeight) || visualHeight<=0 || Math.abs(scale-1)>.05) return layoutHeight;
  // Native full-screen app: after an editor is dismissed the layout height
  // is the intended screen. The visualViewport can report an old keyboard
  // height until its delayed resize event arrives.
  if (native&&layoutHeight-visualHeight>120) return layoutHeight;
  return visualHeight+visualTop;
}
// The native signal is authoritative when available; browsers use focused
// editors and the unoccluded viewport size. Keep the fallback latched during
// keyboard dismissal (focusout can arrive before the keyboard animation ends).
export function tabBarKeyboardHidden({nativeState, editing=false, previouslyHidden=false, layoutHeight, visualHeight, baselineHeight=layoutHeight, scale=1, popupKeyboard=false}) {
  if (nativeState === "up") return true;
  if (nativeState === "down") return false;
  if (!Number.isFinite(visualHeight) || visualHeight<=0 || Math.abs(scale-1)>.05) return false;
  const shrink = Math.max(layoutHeight, baselineHeight)-visualHeight > 120;
  return !!(shrink && (editing || previouslyHidden || popupKeyboard));
}
export function tabBarCorrection({viewportBottom,bottomInset,rectBottom,previous=0}) {
  const correction=previous+viewportBottom-bottomInset-rectBottom;
  if (!Number.isFinite(correction)) return 0;
  // Subpixel WebKit scroll rounding should not cause a continual repaint.
  return Math.abs(correction)<1?0:Math.round(correction);
}
export function anchorTabBar(nav) {
  if (!nav) return ()=>{};
  const vv=window.visualViewport;
  let frame=0, previous=0, timers=[], keyboardHidden=false;
  let baselineHeight=0, lastWidth=0;
  const clearTimers=()=>{timers.forEach(clearTimeout);timers=[];};
  const measure=()=>{
    frame=0;
    if(!nav.isConnected)return;
    const root=document.documentElement;
    const editing=!!document.activeElement?.matches?.(inputSelector)||!!document.activeElement?.isContentEditable;
    const layoutHeight=Math.max(window.innerHeight,root.clientHeight);
    const width=root.clientWidth;
    if(width!==lastWidth){lastWidth=width;baselineHeight=layoutHeight;}
    if(!editing&&!keyboardHidden)baselineHeight=layoutHeight;
    else baselineHeight=Math.max(baselineHeight,layoutHeight);
    keyboardHidden=tabBarKeyboardHidden({nativeState:root.dataset.rivalsNativeKeyboard,editing,previouslyHidden:keyboardHidden,layoutHeight,visualHeight:vv?.height??layoutHeight,baselineHeight,scale:vv?.scale,popupKeyboard:root.dataset.keyboard==="up"});
    if(keyboardHidden){nav.dataset.keyboardHidden="true";return;}
    delete nav.dataset.keyboardHidden;
    const style=getComputedStyle(nav),bottom=parseFloat(style.bottom);
    if(style.display==="none"||style.position!=="fixed"||!Number.isFinite(bottom))return;
    const r=nav.getBoundingClientRect();
    if(!r.height)return;
    // Browser layouts with a vertically centred rail are not bottom tabs.
    if(r.height>140 && style.top!=="auto")return;
    const viewportBottom=tabBarViewportBottom({layoutHeight,visualHeight:vv?.height,visualTop:vv?.offsetTop,scale:vv?.scale,editing,native:location.protocol==="capacitor:"||root.dataset.rivalsNativeKeyboard==="down"});
    const correction=tabBarCorrection({viewportBottom,bottomInset:bottom,rectBottom:r.bottom,previous});
    if(correction===previous)return;
    previous=correction;
    if(correction)nav.style.setProperty("--tab-anchor-y",correction+"px");
    else nav.style.removeProperty("--tab-anchor-y");
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  const resettle=()=>{clearTimers();queue();for(const delay of [100,350,700])timers.push(setTimeout(queue,delay));};
  const events=[["scroll",queue],["resize",resettle],["orientationchange",resettle],["focusin",resettle],["focusout",resettle],["pageshow",resettle],["rivals:native-keyboard",resettle]];
  for(const [event,fn] of events)window.addEventListener(event,fn,{passive:true});
  vv?.addEventListener("resize",resettle);vv?.addEventListener("scroll",queue,{passive:true});
  document.addEventListener("visibilitychange",resettle);
  // Recheck after the transition snapshot layer disappears.
  const motion=new MutationObserver(resettle);
  motion.observe(document.documentElement,{attributes:true,attributeFilter:["data-push-transition","data-swipe-transition","data-route-sweep","data-keyboard","data-rivals-native-keyboard"]});
  measure();
  return ()=>{for(const [event,fn] of events)window.removeEventListener(event,fn);
    vv?.removeEventListener("resize",resettle);vv?.removeEventListener("scroll",queue);
    document.removeEventListener("visibilitychange",resettle);motion.disconnect();clearTimers();cancelAnimationFrame(frame);nav.style.removeProperty("--tab-anchor-y");delete nav.dataset.keyboardHidden;};
}
