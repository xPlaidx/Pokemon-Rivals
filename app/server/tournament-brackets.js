import { validateFrontierFormat,formatOf,formatTeamSize } from "../shared/frontier-formats.js";
import { randomUUID } from "node:crypto";
import { tournamentOpen, tournamentTeam } from "../shared/world-tournament.js";

const TIMEOUT = 24 * 60 * 60 * 1000;
const HUMAN_ORDER = [0,2,1,3]; // Two humans get separate semifinal lanes.
const CPUS = [
  { id:"rival-hoenn-5", label:"Rival May" }, { id:"rival-johto-7", label:"Rival Silver" },
  { id:"rival-sinnoh-7", label:"Rival Barry" }, { id:"cinnabar-gym", label:"Gym Leader Blaine" },
];
const cpuSeat = i => ({ key:`cpu:${i}`, cpu:true, ...CPUS[i] });
const humanSeat = name => ({ key:`human:${name}`, name, label:name, cpu:false });

export function createTournamentBrackets({ load, save, clock = Date.now, uuid = randomUUID }) {
  const brackets = new Map();
  const time = () => clock();
  const find = (name, id) => {
    prune();
    const b = brackets.get(id);
    if (!b?.names.includes(name)) throw Error("Bracket not found.");
    return b;
  };
  const accepted = b => b.names.every(name => b.joined.has(name));
  const fullTeams = b => accepted(b) && b.names.every(name=> b.teams.has(name));
  const current = (b,name) => b.matches.find(match=>!match.done && match.seats.some(seat=>seat.name === name));
  const semiStatus = (b,name) => {
    const match = b.matches.find(m=>!m.final && m.seats.some(seat=>seat.name === name));
    return !match?.done ? null : match.winner?.name === name ? "won" : "lost";
  };
  function prune() {
    for (const b of brackets.values()) {
      if (time() - b.touched > TIMEOUT && !b.result) finish(b,null,accepted(b) ? "expired" : "cancelled");
      if (time() - b.touched > TIMEOUT && b.result) brackets.delete(b.id);
    }
  }
  function view(b,name) {
    const opponent = b.names.find(n=>n !== name);
    const match = current(b,name);
    return {
      id:b.id, format:formatOf(b), host:b.names[0], friend:opponent, accepted:accepted(b), joined:b.joined.has(name), locked:!!b.locked,
      ready:b.teams.has(name), theirReady:b.teams.has(opponent), semi:semiStatus(b,name), theirSemi:semiStatus(b,opponent),
      queued:!!match?.ready.has(name), finalId:b.matches.find(m=>m.final)?.room,
      result:b.result, readyToPlay:fullTeams(b),
      players:b.names.map(n=>({ name:n, joined:b.joined.has(n), ready:b.teams.has(n), semifinal:semiStatus(b,n) })),
      matches:b.matches.map(m=>({
        final:m.final,seats:m.seats.map(({label,cpu})=>({label,cpu})), done:m.done, winner:m.winner?.label,
      })),
      match:match && { final:match.final, cpu:match.seats.some(seat=>seat.cpu), room:match.room, queued:match.ready.has(name) },
    };
  }
  function finish(b, champion, reason = "", currentPlayer = null) {
    if (b.result) return;
    const winner = champion?.label ?? null;
    b.result = { winner, reason, at:time() };
    b.touched = time();
    if (!accepted(b) || reason === "cancelled" || reason === "expired") return;
    for (const name of b.names) {
      const p = currentPlayer?.name === name ? currentPlayer : load(name);
      if (!p) continue;
      const t = p.tournament ??= { clears:{},run:null };
      const row = { id:b.id, outcome:!champion ? "draw" : champion.name === name && !champion.cpu ? "win" : "loss", at:b.result.at, ...(formatOf(b)==="doubles"?{format:"doubles"}:{}) };
      if (!(t.friendResults || []).some(r=>r.id === b.id)) {
        t.friendResults = [row,...(t.friendResults || [])].slice(0,30);
        save(p);
      }
    }
  }
  function progress(b,match,winner,p=null) {
    if (b.result || match.done) return;
    match.done = true;
    match.winner = winner;
    b.touched = time();
    if (match.final) return finish(b,winner,winner ? winner.cpu ? "cpu" : "human" : "draw",p);
    if (b.matches.slice(0,2).some(m=>!m.done)) return;
    const finalists = b.matches.slice(0,2).map(m=>m.winner).filter(Boolean);
    if (finalists.length < 2) {
      return finish(b,finalists[0],finalists[0] ? finalists[0].cpu ? "cpu" : "human" : "draw",p);
    }
    const final = { final:true, seats:finalists, ready:new Set(), done:false };
    b.matches.push(final);
    if (finalists.every(seat=>seat.cpu)) progress(b,final,finalists[0],p);
  }
  return {
    reservedIds(name) {
      return [...new Set([...brackets.values()].filter(b=>!b.result && time()-b.touched<=TIMEOUT && b.names.includes(name) && semiStatus(b,name)!=="lost").flatMap(b=>(b.teams.get(name)||[]).map(m=>m.id)))];
    },
    list(p) {
      prune();
      return [...brackets.values()].filter(b=>b.names.includes(p.name) &&
        (accepted(b) || b.names[0] === p.name || p.friends?.includes(b.names[0]))).map(b=>view(b,p.name)).reverse().slice(0,30);
    },
    invite(p,invitees,format="singles") {
      validateFrontierFormat(format);
      prune();
      if (!tournamentOpen(p)) throw Error("Become Kanto Champion first.");
      const friends = Array.isArray(invitees) ? [...new Set(invitees)] : [invitees];
      if (friends.length < 1 || friends.length > 3 || friends.some(friend=>typeof friend !== "string" || !p.friends?.includes(friend) || !load(friend)?.friends?.includes(p.name)))
        throw Error("Choose one to three friends.");
      const names = [p.name,...friends];
      if ([...brackets.values()].some(b=>!b.result && b.names.some(name=>names.includes(name))))
        throw Error("Someone already has a bracket open.");
      const seats = CPUS.map((_,i)=>cpuSeat(i));
      names.forEach((name,i)=>{seats[HUMAN_ORDER[i]] = humanSeat(name)});
      const matches = [seats.slice(0,2),seats.slice(2)].map(pair=>({ seats:pair, final:false, ready:new Set(), done:false }));
      const b = { id:uuid(), names, ...(format==="doubles"?{format}:{}), joined:new Set([p.name]), teams:new Map(), matches, touched:time() };
      brackets.set(b.id,b);
      return view(b,p.name);
    },
    join(p,id) {
      const b = find(p.name,id);
      if (!tournamentOpen(p)) throw Error("Become Kanto Champion first.");
      if (b.names[0] === p.name || b.result) throw Error("This invite is no longer available.");
      if (!p.friends?.includes(b.names[0]) || !load(b.names[0])?.friends?.includes(p.name)) throw Error("The host must be your friend.");
      b.joined.add(p.name);
      b.touched = time();
      return view(b,p.name);
    },
    pick(p,id,body) {
      const b = find(p.name,id);
      if (!b.joined.has(p.name) || b.result || b.locked) throw Error("Teams are locked once a semifinal begins.");
      b.teams.set(p.name,tournamentTeam(p,body.ids,body.builds,formatTeamSize(formatOf(b))));
      b.touched = time();
      return view(b,p.name);
    },
    prepareNpc(p,id) {
      const b = find(p.name,id);
      if (!fullTeams(b) || b.result) throw Error("Wait for all trainers to choose their teams.");
      const match = current(b,p.name), cpu = match?.seats.find(seat=>seat.cpu);
      if (!cpu) throw Error("Your next available match isn’t against a CPU.");
      b.locked = true;
      b.touched = time();
      return { id:b.id, final:match.final, team:b.teams.get(p.name), trainerId:cpu.id, format:formatOf(b) };
    },
    settleNpc(p,e) {
      if (!e.tournament?.friend || !e.battle.ended || e.settled) return;
      e.settled = true;
      const b = brackets.get(e.tournament.id), match = b && current(b,p.name);
      if (!match || b.result || match.final !== e.tournament.final) return;
      const won = e.battle.winner === p.name, cpu = match.seats.find(seat=>seat.cpu);
      progress(b,match,won ? humanSeat(p.name) : cpu,p);
      e.tournament.result = { won,clear:won && match.final };
    },
    final(p,id,createRoom) {
      const b = find(p.name,id);
      if (b.result || !fullTeams(b)) throw Error("Wait for all trainers to choose their teams.");
      const match = current(b,p.name);
      if (!match || match.seats.some(seat=>seat.cpu)) throw Error("You don’t have a head-to-head match ready.");
      match.ready.add(p.name);
      b.locked = true;
      b.touched = time();
      if (match.ready.size === 2 && !match.room) {
        try { match.room = createRoom(match.seats.map(seat=>seat.name),b.teams,id,match.final,b.names,formatOf(b)); }
        catch (error) { match.ready.clear(); throw error; }
      }
      return view(b,p.name);
    },
    settleFinal(id,room,winner) {
      const b = brackets.get(id), match = b?.matches.find(m=>m.room === room);
      if (match) progress(b,match,match.seats.find(seat=>seat.name === winner));
    },
    leave(p,id) {
      const b = find(p.name,id);
      if (b.result) return view(b,p.name);
      if (!accepted(b)) finish(b,null,"cancelled");
      else {
        const match = current(b,p.name);
        if (!match) throw Error("You don’t have a match to withdraw from.");
        if (match.room) throw Error("Forfeit from the battle screen.");
        progress(b,match,match.seats.find(seat=>seat.name !== p.name),p);
      }
      return view(b,p.name);
    },
    abandonNpc(p,e) {
      const b = brackets.get(e.tournament.id), match = b && current(b,p.name);
      if (!match || match.final !== e.tournament.final) return;
      progress(b,match,match.seats.find(seat=>seat.cpu),p);
    },
  };
}
