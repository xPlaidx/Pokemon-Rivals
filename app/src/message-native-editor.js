import { useLayoutEffect, useRef, useState } from "react";

const bridge = () => window.webkit?.messageHandlers?.rivalsMessageEditor;
const emit = body => { try { bridge()?.postMessage(body); } catch {} };
const geometry = el => {
  const r=el.getBoundingClientRect(), s=getComputedStyle(el);
  const rgb=(s.color.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
  const dark=rgb.length===3?(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)>128:window.matchMedia("(prefers-color-scheme:dark)").matches;
  return {x:r.x,y:r.y,width:r.width,height:r.height,viewportWidth:document.documentElement.clientWidth,
    fontSize:parseFloat(s.fontSize)||16,padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft].map(v=>parseFloat(v)||0),
    color:s.color,dark};
};

// UIKit owns text entry only while the field is active. React remains the
// source of the draft, message delivery, typing notifications and limits.
export function useMessageNativeEditor(sheet, fields) {
  const [active,setActive]=useState("");
  const [failed,setFailed]=useState(false);
  const session=useRef(null), fieldsRef=useRef(fields);
  fieldsRef.current=fields;
  const supported=!!bridge()&&!failed;
  const dismiss=()=>{
    if(!session.current)return false;
    emit({action:"close",id:session.current.id});
    session.current=null;setActive("");
    return true;
  };
  const layout=()=>{
    const current=session.current,el=current?.el;
    if(!current||!el?.isConnected)return;
    const bounds=geometry(el), signature=JSON.stringify(bounds);
    if(signature===current.geometry)return;
    current.geometry=signature;
    emit({action:"layout",id:current.id,...bounds});
  };
  const open=(key,el)=>{
    if(!supported||el.disabled)return;
    if(session.current?.el===el)return;
    dismiss();
    const id=crypto.randomUUID(), field=fieldsRef.current[key];
    const bounds=geometry(el);
    session.current={id,key,el,last:field.value,geometry:JSON.stringify(bounds)};
    setActive(key);
    emit({action:"open",id,text:field.value,maxLength:field.maxLength,multiline:key==="message",...bounds});
  };
  useLayoutEffect(()=>{
    const onNative=e=>{
      const current=session.current,d=e.detail;
      if(!current||d?.id!==current.id)return;
      if(d.type==="text"&&typeof d.text==="string"){
        current.last=d.text;fieldsRef.current[current.key]?.change(d.text);
      }else if(d.type==="closed"||d.type==="failed"){
        session.current=null;setActive("");
        if(d.type==="failed")setFailed(true);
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
    const c=session.current;if(!c)return;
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
    onPointerDown:e=>e.preventDefault(),
    onClick:e=>open(key,e.currentTarget),
    onKeyDown:e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open(key,e.currentTarget);}},
  }:{};
  return {props,dismiss,active,supported,layout};
}
