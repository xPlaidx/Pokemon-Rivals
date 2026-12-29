import { useLayoutEffect, useRef, useState } from "react";

const bridge = () => window.webkit?.messageHandlers?.rivalsMessageEditor;
const emit = body => { try { bridge()?.postMessage(body); return true; } catch { return false; } };
const geometry = el => {
  const r=el.getBoundingClientRect(), s=getComputedStyle(el);
  const rgb=(s.color.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
  const dark=rgb.length===3?(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)>128:window.matchMedia("(prefers-color-scheme:dark)").matches;
  // During native editing UIKit also owns the Send hit target. The visual
  // button is still rendered by the app, but touching WebKit to send must
  // not transfer first responder away from the native composer.
  const send=el.closest(".message-composer")?.querySelector(".message-send");
  const b=send?.getBoundingClientRect();
  const sendButton=b&&b.width>0&&b.height>0
    ?{x:b.x,y:b.y,width:b.width,height:b.height,enabled:!send.disabled}:undefined;
  return {x:r.x,y:r.y,width:r.width,height:r.height,viewportWidth:document.documentElement.clientWidth,sendButton,
    fontSize:parseFloat(s.fontSize)||16,padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft].map(v=>parseFloat(v)||0),
    color:s.color,dark};
};

// UIKit owns text entry only while the field is active. React remains the
// source of the draft, message delivery, typing notifications and limits.
export function useMessageNativeEditor(sheet, fields) {
  const [active,setActive]=useState("");
  const [failed,setFailed]=useState(false);
  const session=useRef(null), fieldsRef=useRef(fields), touch=useRef(null);
  fieldsRef.current=fields;
  const supported=!!bridge()&&!failed;
  const dismiss=()=>{
    const current=session.current;
    if(!current)return false;
    if(!current.closing){current.closing=true;emit({action:"close",id:current.id});}
    return true;
  };
  const layout=()=>{
    const current=session.current,el=current?.el;
    if(!current||current.closing||!el?.isConnected)return;
    const bounds=geometry(el), signature=JSON.stringify(bounds);
    if(signature===current.geometry)return;
    current.geometry=signature;
    emit({action:"layout",id:current.id,...bounds});
  };
  const open=(key,el)=>{
    if(!supported||el.disabled||sheet.current?.hasAttribute("data-chat-closing"))return;
    if(session.current?.el===el&&!session.current.closing)return;
    dismiss();
    // A browser focus left on a read-only control can reclaim the WKWebView
    // responder just after we attach the native field. Never focus it first.
    if(document.activeElement===el)el.blur();
    const id=crypto.randomUUID(), field=fieldsRef.current[key];
    const bounds=geometry(el);
    session.current={id,key,el,last:field.value,geometry:JSON.stringify(bounds),closing:false};
    if(!emit({action:"open",id,text:field.value,maxLength:field.maxLength,multiline:key==="message",...bounds})){
      session.current=null;setFailed(true);return;
    }
    setActive(key);
    window.dispatchEvent(new Event("rivals:message-editor-state"));
  };
  useLayoutEffect(()=>{
    const onNative=e=>{
      const current=session.current,d=e.detail;
      if(!current||d?.id!==current.id)return;
      if((d.type==="text"||d.type==="closed"||d.type==="send")&&typeof d.text==="string"&&d.text!==current.last){
        current.last=d.text;fieldsRef.current[current.key]?.change(d.text);
      }
      if(d.type==="send"&&!current.closing&&current.key==="message"&&typeof d.text==="string"){
        fieldsRef.current.message?.send?.(d.text);
      }
      if(d.type==="closed"||d.type==="failed"){
        session.current=null;setActive("");
        if(d.type==="failed")setFailed(true);
        window.dispatchEvent(new Event("rivals:message-editor-state"));
      }
    };
    const update=()=>requestAnimationFrame(layout);
    window.addEventListener("rivals:message-editor",onNative);
    window.addEventListener("rivals:native-keyboard",update);
    window.addEventListener("resize",update);
    window.visualViewport?.addEventListener("resize",update);
    window.visualViewport?.addEventListener("scroll",update);
    const observer=typeof ResizeObserver==="function"?new ResizeObserver(update):null;
    if(sheet.current)observer?.observe(sheet.current);
    return ()=>{
      const current=session.current;if(current)emit({action:"close",id:current.id});
      session.current=null;
      window.removeEventListener("rivals:message-editor",onNative);
      window.removeEventListener("rivals:native-keyboard",update);
      window.removeEventListener("resize",update);
      window.visualViewport?.removeEventListener("resize",update);
      window.visualViewport?.removeEventListener("scroll",update);
      observer?.disconnect();
    };
  },[]);
  useLayoutEffect(()=>{
    const c=session.current;if(!c||c.closing)return;
    if(!c.el.isConnected){dismiss();return;}
    const value=fields[c.key]?.value;
    if(typeof value==="string"&&value!==c.last){
      emit({action:"value",id:c.id,text:value,expected:c.last});c.last=value;
    }
    layout();
  });
  const props=key=>supported?{
    readOnly:true,
    "data-native-message-editor":key,
    "data-native-editing":active===key?"true":undefined,
    // On iOS the readonly text field may swallow the synthetic click or move
    // WebKit's focus after that click. Open on the completed touch itself;
    // prevent the subsequent compatibility mouse/focus event. A drag does
    // not open the editor, and mouse/keyboard/assistive click still works.
    onTouchStart:e=>{const p=e.touches[0];touch.current=e.touches.length===1?{x:p.clientX,y:p.clientY,id:p.identifier,el:e.currentTarget}:null;},
    onTouchMove:e=>{const t=touch.current,p=[...e.touches].find(p=>p.identifier===t?.id);if(!p||Math.hypot(p.clientX-t.x,p.clientY-t.y)>12)touch.current=null;},
    onTouchCancel:()=>{touch.current=null;},
    onTouchEnd:e=>{const t=touch.current,p=[...e.changedTouches].find(p=>p.identifier===t?.id);touch.current=null;
      if(!t||t.el!==e.currentTarget||!p||Math.hypot(p.clientX-t.x,p.clientY-t.y)>12)return;
      e.preventDefault();open(key,e.currentTarget);},
    onPointerDown:e=>{if(e.pointerType!=="touch")e.preventDefault();},
    onClick:e=>{e.preventDefault();open(key,e.currentTarget);},
    onKeyDown:e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open(key,e.currentTarget);}},
  }:{};
  return {props,dismiss,active,supported,layout,pending:()=>!!session.current};
}
