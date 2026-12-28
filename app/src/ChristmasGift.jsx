import React, {useEffect, useRef} from "react";
import {Icon,ShinyMark} from "./art";
import {ItemIcon} from "./item-art";
import {christmasBlock} from "../shared/christmas-gift.js";
import "./christmas-gift.css";
const asset=path=>`${import.meta.env.BASE_URL}${path}`;
export function Snowfall({small=false}) {
  return <div className={`christmas-snow${small?" christmas-snow-card":""}`} aria-hidden="true">{Array.from({length:small?24:26},(_,i)=><i key={i} style={{"--x":`${(i*37+7)%100}%`,"--delay":`-${(i*3.71)%19}s`,"--speed":`${12+(i%7)*2.4}s`,"--size":`${2+i%4}px`,"--drift":`${i%2?22:-22}px`}} />)}</div>;
}
export function ChristmasHomeCard({onOpen}) {
  return <button className="panel christmas-home-card" onClick={onOpen}><span className="christmas-home-gift-icon"><Icon name="gift" size={32}/></span><span><strong>Delibird Special Delivery</strong><small>A little Christmas surprise awaits!</small></span><Icon name="chevron" size={18}/></button>;
}
export default function ChristmasGift({player,onClose,onClaim,busy,claimed,error}) {
  const ref=useRef(null);
  useEffect(()=>{const prev=document.activeElement; ref.current?.querySelector("button")?.focus({preventScroll:true});const key=e=>{if(e.key==="Escape")onClose()};document.addEventListener("keydown",key);return()=>{document.removeEventListener("keydown",key);if(prev?.isConnected)prev.focus({preventScroll:true})}},[]);
  const blocked=christmasBlock(player);
  return <div className="modal-backdrop christmas-backdrop"><section ref={ref} className="panel modal christmas-gift" role="dialog" aria-modal="true" aria-label="Delibird Special Delivery">
    <Snowfall small/><div className="christmas-gift-inner"><div className="christmas-lights" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i}/>)}</div>
    <div className="christmas-eyebrow">🎄  SPECIAL DELIVERY  ·  2026</div>
    <div className="christmas-heading"><h2>Merry Christmas!</h2></div>
    <div className="christmas-meme"><img src={asset("art/christmas-2026/greeting.jpg")} alt="Merry Christmas, you filthy animal!" onError={e=>{e.currentTarget.hidden=true;e.currentTarget.nextElementSibling.hidden=false}}/><div hidden className="christmas-meme-placeholder">Merry Christmas<br/><strong>You filthy animal!</strong></div></div>
    <div className="christmas-rewards" aria-label="Christmas gifts">
      <div><span className="christmas-egg"><img src={asset("emerald/eggs/tall-egg-rare.png")} alt=""/><ShinyMark size={17}/></span><strong>×1</strong><small>Guaranteed Shiny Rare Egg</small></div>
      <div><span className="christmas-coin">₽</span><strong>100,000</strong><small>Pokédollars</small></div>
      <div><ItemIcon id="rarecandy" size={40}/><strong>×25</strong><small>Rare Candies</small></div>
      <div><span className="christmas-rp">RP</span><strong>5,000</strong><small>Research Points</small></div>
      <div><ItemIcon id="mastertrainingcandy" size={40}/><strong>×1</strong><small>Master Training Candy</small></div>
    </div>
    <p className="christmas-keepsake"><Icon name="gift" size={15}/> Holiday 2026 keepsake included</p>
    {claimed ? <><p role="status" className="christmas-status">Gift received! Enjoy your Christmas goodies.</p><button className="btn primary christmas-primary" onClick={onClose}>Done</button></> : <>
      <p className="christmas-deadline">Claim once through January 1.</p>{(error||blocked)&&<p role="alert" className="christmas-status">{error||blocked}</p>}
      <div className="christmas-actions"><button className="btn secondary" onClick={onClose}>Later</button><button className="btn primary christmas-primary" disabled={busy||!!blocked} onClick={onClaim}>{busy?"Opening…":"Open present"}</button></div>
    </>}
    </div>
  </section></div>;
}
