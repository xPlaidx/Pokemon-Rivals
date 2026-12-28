import React, { useState } from "react";
import { Section, ToggleRow } from "./settings-ui";
import { AppSelect } from "./ui";
import { ItemIcon } from "./item-art";
import { HoldButton, QuantityValue } from "./quantity";
import { readIdleDefaults,saveIdleDefaults,changeIdleBallType,setIdleBallAmount,idleBallQuantity,idleSupportedBallTypes,IDLE_BALL_NAMES } from "./idle-defaults";
import { projectReady } from "../shared/items.js";
import { STACK_MAX } from "../shared/stack.js";

export default function IdleDefaultsSettings({p}) {
  const [prefs,setPrefs]=useState(()=>readIdleDefaults(p));
  const [error,setError]=useState(false);
  function update(next) {
    const ok=saveIdleDefaults(p,next);setError(!ok);if(ok)setPrefs(readIdleDefaults(p));
  }
  return <Section title="Idle expeditions" className="idle-default-settings">
    <ToggleRow label="Preferred balls" hint="Choose up to three types and their usual amounts." checked={prefs.preferredBalls} onChange={preferredBalls=>update({...prefs,preferredBalls})}/>
    {prefs.preferredBalls && <div className="ix-balls idle-ball-slots" aria-label="Preferred ball quantities">
      {prefs.ballTypes.map((id,i)=>{
        const name=IDLE_BALL_NAMES[id],value=idleBallQuantity(prefs,id),options=idleSupportedBallTypes(p).filter(t=>t===id||!prefs.ballTypes.includes(t));
        const set=n=>update(setIdleBallAmount(prefs,id,n));
        return <div className="ix-ball idle-ball-slot" key={i}>
          {id?<ItemIcon id={id} size={28}/>:<span className="idle-empty-ball" aria-hidden="true">+</span>}
          <span>
            <AppSelect hideLabel label={`Ball type ${i+1}`} value={id||""} onChange={e=>update(changeIdleBallType(prefs,i,e.target.value||null))}>
              <option value="">None</option>
              {options.map(t=><option key={t} value={t}>{IDLE_BALL_NAMES[t]}</option>)}
            </AppSelect>
            {id==="ultra"&&!p.simulated&&!projectReady(p,"ultra")&&<small>After Ultra Ball research</small>}
          </span>
          {id&&<div className="ix-stepper">
            <HoldButton value={value} aria-label={`Fewer preferred ${name}s`} disabled={!value} onStep={()=>set(value-1)}>−</HoldButton>
            <QuantityValue label={`Preferred ${name}s`} value={value} min={0} max={STACK_MAX} onChange={set}/>
            <HoldButton value={value} aria-label={`More preferred ${name}s`} disabled={value>=STACK_MAX} onStep={()=>set(value+1)}>+</HoldButton>
          </div>}
        </div>;
      })}
      <small className="fine-print">Choose ball types here. Adjust amounts for each expedition as needed.</small>
    </div>}
    <ToggleRow label="Ride bike by default" hint="When a bike is unlocked and you have Torkoal Coal." checked={prefs.bike} onChange={bike=>update({...prefs,bike})}/>
    {error&&<p role="alert">Couldn’t save your idle expedition setting.</p>}
  </Section>;
}
