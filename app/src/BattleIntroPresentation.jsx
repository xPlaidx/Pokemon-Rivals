import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BadgeIcon, Icon, Sprite, TrainerPic } from "./art";
import { avatarPortrait } from "./avatar";
import "./battle-intro-presentation.css";
import { battleIntroDuration } from "./battle-intro-presentation";

const base = import.meta.env.BASE_URL;
function Portrait({card}) {
  return card.pic ? <TrainerPic pic={card.pic} size={256} /> :
    <img src={avatarPortrait(card.avatar || "brendan")} className="trainer-portrait" alt="" draggable={false} />;
}

function DuelCard({ card, index, count }) {
  const background = card.background && card.background !== "none"
    ? { "--card-intro-art": `url("${base}emerald/battle/${card.background}.png")` } : undefined;
  return <div className="duel-intro-card" data-style={card.style || "classic"} data-side={index===0?"left":"right"} style={background}>
    <div className="duel-card-light" />
    <div className="duel-card-portrait"><Portrait card={card}/></div>
    <div className="duel-card-name">
      {count === 2 && <span>{index===0?"Your side":"Opponent"}</span>}
      <strong>{card.name}</strong>
    </div>
  </div>;
}

export default function BattleIntroPresentation({ presentation, start, motion = true, children, onPresentationChange }) {
  const [shown, setShown] = useState(null);
  const [finished, setFinished] = useState(false);
  const begun = useRef(false), completed = useRef(false), timer = useRef(0);
  useLayoutEffect(() => {
    if (!start || !presentation || begun.current) return;
    begun.current = true;
    const duration = battleIntroDuration(presentation);
    setShown({ ...presentation, duration });
    onPresentationChange?.(true);
    timer.current = window.setTimeout(() => {
      completed.current = true;
      setFinished(true);
      setShown(null);
    }, duration);
  }, [start, presentation, onPresentationChange]);
  useLayoutEffect(() => () => {
    window.clearTimeout(timer.current);
    if (begun.current && !completed.current) onPresentationChange?.(false);
  }, [onPresentationChange]);
  // Hold the ordinary stage until the title sequence is complete. Its original
  // playIntro flag stays true, so the full cartridge entrance and narration
  // follow the cinematic instead of running invisibly underneath it.
  if (!shown) return start && presentation && !finished ? null : children;
  const legendary = shown.kind === "legendary";
  const style = {"--intro-display":`${shown.duration}ms`,
    ...(legendary && shown.scene ? {"--legend-scene":`url("${base}emerald/scenes/${shown.scene}.png")`} : {})};
  const stop = e=>e.stopPropagation();
  const reveal = <div className="battle-intro-presentation is-cinematic"
    data-intro={shown.kind} data-motion-on={motion?"true":"false"} aria-hidden="true"
    data-biome={shown.sky} data-element={shown.element} data-card-count={shown.cards?.length}
    style={style} onPointerDown={stop} onClick={stop}>
    <div className="intro-backdrop" />
    <div className="intro-beams"><i/><i/></div>
    <div className="intro-vignette" />
    {legendary ? <>
      <div className="legendary-frame">
        <div className="legendary-halo" />
        <div className="legendary-ring" />
        <div className="duel-intro-mist" data-biome={shown.sky}>
          {shown.species && <Sprite species={shown.species} form={shown.form} gender={shown.gender} size={256}/>}
        </div>
        <div className="legendary-foreground" />
      </div>
      <span className="battle-intro-text legendary-title">
        <small>{shown.label}</small><strong>{shown.name}</strong>
        <span className="intro-location-line">A rare presence approaches</span>
      </span>
    </> : shown.cards?.length > 1 ? <>
      <small className="duel-intro-kicker">{shown.label}</small>
      <div className="duel-intro-line">
        {shown.cards.map((card,i)=><React.Fragment key={card.name}>
          {shown.cards.length===2&&i===1&&<b className="duel-intro-vs">VS</b>}
          <DuelCard card={card} index={i} count={shown.cards.length}/>
        </React.Fragment>)}
      </div>
    </> : <>
      <div className="solo-intro-art">
        <div className="solo-intro-halo" />
        {shown.pic ? <TrainerPic pic={shown.pic} size={256}/> : shown.kind==="brain" ?
          <span className="battle-intro-emblem"><Icon name="battle" size={76}/></span> : null}
      </div>
      <span className="battle-intro-text"><small>{shown.kind==="brain"?"Frontier Brain":shown.label}</small><strong>{shown.name}</strong>
        {shown.specialty&&<span className="intro-location-line">{shown.specialty} specialist</span>}
        {shown.facility&&<span className="intro-location-line">{shown.facility}</span>}
      </span>
      {shown.badge&&<span className="duel-intro-badge" data-earned={shown.earned}>
        <BadgeIcon id={shown.badge} earned={shown.earned} size={39}/></span>}
    </>}
    <div className="intro-letterbox intro-letterbox-top" /><div className="intro-letterbox intro-letterbox-bottom" />
  </div>;
  return createPortal(reveal, document.body);
}
