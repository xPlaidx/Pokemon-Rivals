import BattleItems, { BattleItemRow, battleChoices } from "./BattleItems";
import { FRIEND_BATTLE_LEVEL, FRIEND_TEAM_SIZE, friendPool, fillFriendTeam, competitiveUnavailable, competitiveUnavailableReason, isFullTeamFriendFormat, isDoublesFriendFormat } from "../shared/friend-battle.js";
import React, { useLayoutEffect, useRef, useState } from "react";
import { friendChosenItems, friendItemKey, friendItemProblem } from "../shared/friend-item-clause.js";
import TeamPicker from "./TeamPicker";
import RosterOrder,{rosterMonView} from "./RosterOrder";
import { RoomRoster, RoomSizeOptions, baseRoomFormat, canChooseRoomSize } from "./BattleRooms";
import { SourceTabs, CompetitivePicker, BuildChooser, buildsOf } from "./Builds";
import { createPortal } from "react-dom";
import { roomPreviewCount, BATTLE_ROOM_FORMATS } from "../shared/battle-rooms.js";
import { Icon, Sprite } from "./art";
import { SeriesScore } from "./RivalsRecords";
import { buildItemOk } from "../shared/builds.js";
import { ITEMS } from "../shared/items.js";
import "./friend-roster-lock.css";

// Choose a public roster or private lineup from the player’s party and boxes.
export default function BattleSetup({ title, player, busy, onConfirm, onClose, initialStyle = "singles", lockStyle = false, friends = [], readyRoom = false, initialTeam = [], initialChoices = {}, lockedBuilds = null, roomPhase, allowedRoster = [], opponentRosters = [], showSeriesChoice = false, series = null, fullTeamRooms = false, chooseTeamSize = false, orderLocked=false }) {
  const first = Object.hasOwn(FRIEND_TEAM_SIZE,initialStyle) ? initialStyle : "singles";
  const [style, setStyle] = useState(first);
  const [bestOf, setBestOf] = useState(1);
  const [showRosterInfo, setShowRosterInfo] = useState(false);
  const allowSeries = showSeriesChoice && (["singles", "doubles"].includes(style) || isFullTeamFriendFormat(style));
  // A three-way battle needs a third trainer: another friend, or a trainer AI.
  const [third, setThird] = useState("ai");
  // Quads (2v2): the host also picks their partner; the friend they tapped is the first opponent and "third" is the second.
  const [partner, setPartner] = useState("ai");
  const squadSize = FRIEND_TEAM_SIZE[style];
  const revealing = roomPhase === "roster";
  const liningUp = roomPhase === "lineup";
  const revealCount = isFullTeamFriendFormat(style) ? 6 : roomPreviewCount(player);
  const size = revealing ? { min: revealCount, max: revealCount } : squadSize;
  // Idle, Day Care and Training Camp Pokémon are unavailable. The server checks the same pool.
  const pool = friendPool(player, "collection");
  const [items, setItems] = useState(() => Object.fromEntries(Object.entries(initialChoices).filter(([, v]) => v && typeof v === "object" && Object.hasOwn(v, "item")).map(([id, v]) => [id, v.item])));
  const [builds, setBuilds] = useState(() => Object.fromEntries(Object.entries(initialChoices).map(([id, v]) => [id, typeof v === "string" ? v : v?.buildId]).filter(([, id]) => id))); // { pokemonId: buildId }: worn in this battle only, never saved on the Pokémon
  const canPick = (mon) => !competitiveUnavailable(player, mon.id) && (!liningUp || allowedRoster.includes(mon.id));
  const [picked, setPicked] = useState(() => liningUp
    ? initialTeam.filter(id => allowedRoster.includes(id) && pool.some(c => c.id === id)).slice(0, FRIEND_TEAM_SIZE[first].max)
    : revealing
      ? initialTeam.filter(id => pool.some(c => c.id === id)).slice(0, revealCount)
      : initialTeam.length
        ? fillFriendTeam(pool, initialTeam, FRIEND_TEAM_SIZE[first].max)
        : fillFriendTeam(friendPool(player, "party"), [], FRIEND_TEAM_SIZE[first].max));
  const [tab, setTab] = useState("competitive");
  const [adjusting, setAdjusting] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const lineupScroll = useRef(null);
  const returnScroll = useRef(null);
  const openConflictEditor = id => {
    returnScroll.current = {top:lineupScroll.current?.scrollTop||0,id};
    setAdjusting(id);setEditingItem(id);
  };
  const closeConflictEditor = () => { setAdjusting(null);setEditingItem(null); };
  useLayoutEffect(()=>{
    if(adjusting || !returnScroll.current || !lineupScroll.current)return;
    const {top,id}=returnScroll.current;
    lineupScroll.current.scrollTop=top;
    lineupScroll.current.querySelector(`[data-conflict-id="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
    returnScroll.current=null;
  },[adjusting]);
  const toggle = (id) => {
    // A revealed roster is immutable. Selection, order and conflict-only battle items may change.
    closeConflictEditor();
    if(liningUp && picked.includes(id))setItems(now=>{const next={...now};delete next[id];return next;});
    if (!liningUp) {
      setItems((now) => { const { [id]: _, ...rest } = now; return rest; });
      setBuilds((now) => {
        const { [id]: _, ...rest } = now;
        return rest;
      });
    }
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length < size.max ? [...now, id] : now));
  };
  const choose = (next) => {
    setStyle(next);
    if (baseRoomFormat(next) !== baseRoomFormat(style)) setBestOf(1);
    if (!revealing) setPicked((now) => now.slice(0, FRIEND_TEAM_SIZE[next].max));
  };
  const lockedItem = id => lockedBuilds?.[id]?.item || null;
  const originalConflict = (id, team=picked) => {
    const key=friendItemKey(lockedItem(id));
    return !!key && team.some(other=>other!==id && friendItemKey(lockedItem(other))===key);
  };
  const effectiveLockedItem = id => originalConflict(id) && Object.hasOwn(items,id) ? items[id] : lockedItem(id);
  const itemOverrides = liningUp ? Object.fromEntries(picked.filter(id=>originalConflict(id)&&Object.hasOwn(items,id)&&items[id]!==lockedItem(id)).map(id=>[id,items[id]])) : {};
  const effectiveLockedBuilds = liningUp && lockedBuilds ? Object.fromEntries(Object.entries(lockedBuilds).map(([id,b])=>[id,{...b,item:effectiveLockedItem(id)}])) : null;
  const chosenItems = liningUp ? picked.map(effectiveLockedItem) : friendChosenItems(player,picked,battleChoices(picked,builds,items));
  const adjustingMon = adjusting ? pool.find(c=>c.id===adjusting) : null;
  const prospective = adjusting && !picked.includes(adjusting) && picked.length<size.max ? [...picked,adjusting] : picked;
  const prospectiveItem = id => originalConflict(id,prospective) && Object.hasOwn(items,id) ? items[id] : lockedItem(id);
  const optionsFor = id => Object.keys(ITEMS).filter(item=>buildItemOk(player,item)&&!prospective.some(other=>other!==id&&friendItemKey(prospectiveItem(other))===friendItemKey(item))).sort((a,b)=>ITEMS[a].name.localeCompare(ITEMS[b].name));
  const changeConflictItem = (id,value) => {
    if(!adjusting||busy||!originalConflict(id,prospective))return;
    if(!picked.includes(adjusting)&&picked.length<size.max)setPicked(now=>[...now,adjusting]);
    setItems(now=>{const next={...now};if(value==="default")delete next[id];else next[id]=value==="none"?null:value;return next;});
    closeConflictEditor();
  };
  const itemProblem = revealing
    ? picked.length === size.min ? friendItemProblem(chosenItems, squadSize.min) : null
    : friendItemProblem(chosenItems);
  const short = pool.filter(canPick).length < squadSize.min;
  const action = revealing ? "Reveal roster" : liningUp ? "Lock lineup" : readyRoom ? "Ready" : "Battle";
  // Use the very same framed team picker, team strip, item rows, search,
  // keyboard handling and footer styling as TowerSetup. Replace the lineup
  // while editing rather than stacking another modal or pushing cards down.
  if(adjustingMon){
    const effective=prospective.map(prospectiveItem).filter(Boolean);
    const duplicates=[...new Set(effective.filter((id,index)=>effective.indexOf(id)!==index))];
    return createPortal(
      <div className="catch-summary-backdrop" data-gesture-lock onClick={closeConflictEditor}>
        <div className="panel catch-summary battle-setup tower-setup frontier-team-picker friend-conflict-picker"
          data-popup-layout="framed" data-refreshed-arrival="local" role="dialog" aria-modal="true" aria-label="Adjust held items" onClick={e=>e.stopPropagation()}
          onKeyDown={e=>{if(e.key==="Escape"&&!e.defaultPrevented){e.preventDefault();closeConflictEditor();}}}>
          <div className="catch-summary-heading">
            <span className="eyebrow">{title}</span>
            <button type="button" className="icon-button" aria-label="Back to lineup" onClick={closeConflictEditor}><Icon name="close"/></button>
          </div>
          <div className="tower-setup-scroll">
            <h2>Adjust held item</h2>
            <div className="ix-strip tower-strip" aria-label="Your battle lineup">
              {prospective.map(id=>{const mon=pool.find(c=>c.id===id);return mon?<span className="ix-slot on" key={id}><Sprite species={mon.species} form={mon.form} gender={mon.gender} shiny={mon.shiny} size={40}/></span>:null;})}
            </div>
            <section className="battle-items" aria-label="Battle held items">
              <strong>Held items for this battle</strong>
              {duplicates.length>0&&<p className="small" role="status">{duplicates.map(id=>ITEMS[id]?.name||id).join(", ")} is selected more than once.</p>}
              {prospective.map(id=>{
                const mon=pool.find(c=>c.id===id);if(!mon)return null;
                const allowed=originalConflict(id,prospective)&&canPick(mon);
                return <BattleItemRow key={id} name={mon.nickname||mon.species} original={lockedItem(id)}
                  value={allowed&&Object.hasOwn(items,id)?items[id]||"none":"default"} choices={allowed?optionsFor(id):[]}
                  searchable disabled={busy||!allowed} conflict={allowed} open={allowed&&editingItem===id}
                  onOpen={open=>setEditingItem(open?id:null)} onSelect={value=>changeConflictItem(id,value)}/>;
              })}
            </section>
          </div>
          <div className="tower-setup-footer">
            <p className="small frontier-problem">Only conflicting items can change. Saved builds stay unchanged.</p>
            <button type="button" className="btn primary" onClick={closeConflictEditor}>Back to lineup</button>
          </div>
        </div>
      </div>,document.body);
  }
  return createPortal(
    <div className="catch-summary-backdrop" data-popup-standard="off" onClick={onClose}>
      <div className="panel catch-summary battle-setup team-setup" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="catch-summary-heading">
          <span className="eyebrow">{title}</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="team-setup-body" ref={lineupScroll}>
          <div className="friend-roster-heading">
            <h2>{revealing ? "Pick your preview roster" : liningUp ? "Pick your private lineup" : "Pick your team"}</h2>
            {(revealing || liningUp) && <button type="button" className="icon-button friend-roster-info" aria-label="Roster information" aria-expanded={showRosterInfo} aria-controls="friend-roster-instructions" onClick={() => setShowRosterInfo(value => !value)}><Icon name="info" size={18}/></button>}
          </div>
          {!lockStyle && <>
            <div className={`segmented battle-style${fullTeamRooms ? " grouped-room-formats" : ""}`} role="group" aria-label="Battle style">
              {Object.entries(BATTLE_ROOM_FORMATS).filter(([id]) => !isFullTeamFriendFormat(id)).map(([id, {label}]) => (
                <button key={id} type="button" className={baseRoomFormat(style) === id ? "active" : ""} aria-pressed={baseRoomFormat(style) === id} onClick={() => {if(baseRoomFormat(style)!==id)choose(id)}}>{label}</button>
              ))}
            </div>
          </>}
          {allowSeries && <div className="segmented rivals-match-length" role="group" aria-label="Match length">
            {[1,3].map(n => <button type="button" key={n} aria-pressed={bestOf === n} className={bestOf === n ? "active" : ""} onClick={() => setBestOf(n)}>{n === 1 ? "Single match" : "Best of three"}</button>)}
          </div>}
          {allowSeries && bestOf === 3 && <p className="muted small">First to 2 wins. Keep your preview roster and choose a private lineup each game.</p>}
          {revealing && fullTeamRooms && chooseTeamSize && canChooseRoomSize(style) && <RoomSizeOptions format={style} onSelect={choose} disabled={busy} />}

          <SeriesScore series={series} player={player.name} />
          {style === "ffa" && !lockStyle && (
            <label className="muted small ffa-third">
              Third trainer{" "}
              <select value={third} onChange={(e) => setThird(e.target.value)} aria-label="Third trainer">
                <option value="ai">Trainer AI</option>
                {friends.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          )}
          {style === "quads" && !lockStyle && (
            <div className="quads-seats">
              {[["Your partner", partner, setPartner, third], ["Second opponent", third, setThird, partner]].map(([label, value, set, other]) => (
                <label key={label} className="muted small ffa-third">
                  {label}{" "}
                  <select value={value} onChange={(e) => set(e.target.value)} aria-label={label}>
                    <option value="ai">Trainer AI</option>
                    {friends.filter((n) => n !== other || n === value).map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              ))}
            </div>
          )}
          {revealing || liningUp ? <>
            <p className="muted small friend-roster-summary">{revealing
              ? `Choose ${revealCount} Pokémon · Builds lock on reveal`
              : `Choose ${size.max} · First ${isDoublesFriendFormat(style) ? "two picks lead" : "pick leads"}`}</p>
            {showRosterInfo && <div id="friend-roster-instructions" className="friend-roster-help muted small">
              {revealing ? "All battles are Lv. 50. Builds and moves lock before your opponent reveals their roster. Only species, forms and shiny appearance are shared. If held items conflict, adjust one for the battle only."
                : isFullTeamFriendFormat(style) ? "All six revealed Pokémon will battle. Choose their private order. Builds are locked. Adjust a held item only to resolve a lineup conflict. Each held item can appear once."
                  : `Choose ${size.max} from your revealed roster. Builds are locked. Choose your selection and order; adjust a held item only to resolve a lineup conflict.`}
            </div>}
          </> : <p className="muted small">Tap {size.max} Pokémon; they lead in tap order. All battle at Lv. {FRIEND_BATTLE_LEVEL}, saved levels unchanged.</p>}
          {liningUp && opponentRosters.map(({ name, roster }) => <section key={name} className="battle-lineup-opponent">
            <strong>{name}</strong><RoomRoster roster={roster} label={`${name}’s revealed roster`} />
          </section>)}
          {short && <p className="small battle-setup-short" role="status">You need at least {squadSize.min} Pokémon available for a friend battle.</p>}
          {liningUp && !lockedBuilds && <p className="small battle-setup-short" role="status">The game server must support locked builds before you can choose your lineup.</p>}
          {picked.length>=2&&<div className="roster-order-action"><small>{picked.length}/{size.max} selected</small><RosterOrder ids={picked} getMon={id=>rosterMonView(player,id,{builds,items,lockedBuilds:liningUp?effectiveLockedBuilds:null})} onOrder={setPicked} busy={busy} disabled={orderLocked||(liningUp&&!lockedBuilds)} leadCount={revealing?0:isDoublesFriendFormat(style)?2:1}/></div>}
          {!liningUp && <SourceTabs value={tab} onChange={setTab} />}
          {liningUp ? (
            <section className="friend-private-roster">
              <strong>Your revealed roster</strong>
              <div className="battle-private-lineup" role="group" aria-label="Your revealed roster">
              {allowedRoster.map(id => {
                const c = pool.find(mon => mon.id === id);
                if (!c) return null;
                const pos = picked.indexOf(id);
                const item = effectiveLockedItem(id);
                const key = friendItemKey(item);
                const itemTaken = !!key && picked.some(other=>other!==id&&friendItemKey(effectiveLockedItem(other))===key);
                const canAdjust = !!lockedBuilds && originalConflict(id) && (pos>=0||picked.length<size.max) && canPick(c);
                return <div className="friend-lineup-candidate" key={id}>
                  <button type="button" className="btn secondary" aria-pressed={pos >= 0}
                    aria-label={`${c.nickname || c.species}${pos >= 0 ? `, lineup slot ${pos + 1}` : ""}`}
                    disabled={busy || !canPick(c) || (pos < 0 && picked.length >= size.max)} onClick={() => toggle(id)}>
                    <Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={44} />
                    <span>{c.nickname || c.species}</span>
                    <small className="friend-locked-build"><Icon name="lock" size={12}/> {lockedBuilds?.[id]?.name || "Base"}</small>
                    <small className="friend-locked-item">{item ? ITEMS[item]?.name || item : "No item"}</small>
                    <small className="friend-lineup-position">{pos >= 0 ? (pos < (isDoublesFriendFormat(style) ? 2 : 1) ? `Lead · ${pos + 1}` : `Slot ${pos + 1}`) : itemTaken ? "Item conflict" : ""}</small>
                  </button>
                  {canAdjust && <button type="button" className={`friend-conflict-action${itemTaken?" is-conflict":""}`} disabled={busy} aria-haspopup="dialog" data-conflict-id={id} aria-label={`Change held item for ${c.nickname||c.species}`} onClick={()=>openConflictEditor(id)}>Change item</button>}
                </div>;
              })}
              </div>

            </section>
          ) : tab === "collection" ? (
            <TeamPicker
              player={player}
              selected={picked}
              max={size.max}
              busy={busy}
              onToggle={toggle}
              canPick={canPick}
              note={(c) => competitiveUnavailableReason(player,c.id)}
              levelNote={`Battle Lv. ${FRIEND_BATTLE_LEVEL}`}
            />
          ) : (
            <CompetitivePicker compactHelp={revealing} previewRoster={revealing} player={player} max={size.max} picked={picked} builds={builds} busy={busy} canPick={canPick} onChange={(ids, b) => { setPicked(ids); setBuilds(b); setItems(current => Object.fromEntries(Object.entries(current).filter(([id]) => ids.includes(id) && (b[id] || null) === (builds[id] || null)))); }} />
          )}
          {revealing && picked.length > 0 && <section className="friend-preview-builds" aria-label="Preview roster builds">
            <strong>Roster builds <small>{picked.length}/{revealCount}</small></strong>
            {picked.map(id => {
              const c=pool.find(mon => mon.id===id);
              if(!c)return null;
              return <div className="friend-preview-build" key={id} role="group" aria-label={`Build for ${c.nickname || c.species}`}>
                <span><Sprite species={c.species} form={c.form} gender={c.gender} shiny={c.shiny} size={36}/><b>{c.nickname || c.species}</b></span>
                {buildsOf(player,id).length ? <BuildChooser player={player} pokemonId={id} value={builds[id]} disabled={busy}
                  onChange={buildId => {setBuilds(now=>({...now,[id]:buildId}));setItems(now=>{const {[id]:_,...rest}=now;return rest;});}}/> : <small>Base</small>}
              </div>;
            })}
          </section>}
          {!liningUp && <BattleItems player={player} picked={picked} builds={builds} items={items} onChange={setItems} searchable friendPreviewSize={revealing ? squadSize.min : null} friendClause />}
        </div>
        {itemProblem && <div className="friend-item-clause-warning" role="status"><span>{itemProblem}</span>{!liningUp && <button type="button" className="btn secondary friend-adjust-jump" onClick={e=>{const section=e.currentTarget.closest(".team-setup").querySelector(".battle-items");const trigger=section?.querySelector("[data-item-conflict=true] .battle-item-trigger")||section?.querySelector(".battle-item-trigger");trigger?.scrollIntoView({block:"nearest"});trigger?.focus({preventScroll:true});if(trigger?.getAttribute("aria-expanded")==="false")trigger.click();}}>Adjust held items</button>}</div>}
        <div className="battle-setup-actions">
          <button type="button" className="btn secondary team-setup-close" onClick={onClose}>Close</button>
          <button type="button" className="btn primary" disabled={busy || orderLocked || short || !!itemProblem || picked.length !== size.min || picked.some(id=>!pool.some(c=>c.id===id&&canPick(c))) || (liningUp && !lockedBuilds)} onClick={() => onConfirm({ mode: "owned", team: picked, source: "collection", style, ...(allowSeries && bestOf === 3 ? { bestOf: 3 } : {}), builds: liningUp ? {} : battleChoices(picked, builds, items), ...(liningUp && Object.keys(itemOverrides).length ? {itemOverrides} : {}), ...(style === "ffa" ? { third } : style === "quads" ? { partner, third } : {}) })}>
            {picked.length === size.min ? `${action} · ${size.min} of ${size.max}` : `Pick ${size.min - picked.length} more · ${picked.length} of ${size.max}`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
