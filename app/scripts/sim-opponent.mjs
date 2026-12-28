// A scripted opponent for testing friend battles from one iOS simulator against a LOCAL server.
// It signs in as the second seeded trainer, opens a challenge, prints its code, accepts when you join,
// plays random moves, and opens a fresh challenge after each battle.
// Usage: node scripts/sim-opponent.mjs [serverUrl] [accountsFile] [singles|doubles]
// With "doubles" (or RIVALS_SIM_STYLE=doubles) the challenge is a double battle: pick Doubles in the app when you join.
//   defaults: http://localhost:3001  /tmp/rivals-sim-data/sim-accounts.json   (see scripts/seed-sim-battle.mjs)
import { readFileSync, writeFileSync } from "node:fs";
const server = process.argv[2] || "http://localhost:3001";
const file = process.argv[3] || "/tmp/rivals-sim-data/sim-accounts.json";
const style = (process.argv[4] || process.env.RIVALS_SIM_STYLE) === "doubles" ? "doubles" : "singles";
const me = JSON.parse(readFileSync(file, "utf8"))[1];
let token = "";
const call = async (path, body) => {
  const r = await fetch(`${server}/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = r.status === 204 ? null : await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (m) => console.log(new Date().toLocaleTimeString(), m);
const login = async () => {
  const r = await call("auth", { email: me.email, password: me.password, register: false });
  if (!r.ok) throw Error(`sign-in failed: ${r.status} ${r.data?.error}`);
  token = r.data.token;
  say(`Signed in as ${me.name}`);
};
await login();
const doublesChoice = (req) => {
  const forced = Array.isArray(req.forceSwitch) ? req.forceSwitch : null;
  const slots = forced ? forced.length : req.active?.length || 2;
  const down = (c) => /\bfnt\b/.test(String(c?.condition || ""));
  const bench = req.side.pokemon.map((c, i) => ({ c, i: i + 1 })).filter(({ c }) => !c.active && !down(c));
  const used = new Set();
  const parts = [];
  for (let i = 0; i < slots; i++) {
    if (forced ? !forced[i] : down(req.side.pokemon[i]) || !req.active?.[i]) { parts.push("pass"); continue; }
    if (forced) {
      const next = bench.find((x) => !used.has(x.i));
      if (next) used.add(next.i);
      parts.push(next ? `switch ${next.i}` : "pass");
      continue;
    }
    const moves = req.active[i].moves, n = Math.floor(Math.random() * moves.length) + 1;
    parts.push(["normal", "any", "adjacentFoe"].includes(moves[n - 1].target) ? `move ${n} ${1 + Math.floor(Math.random() * 2)}` : `move ${n}`);
  }
  return parts.join(", ");
};
const choices = ["move 1", "move 2", "move 3", "move 4", "switch 2", "switch 3", "switch 4", "switch 5", "switch 6"];
let announced = "";
let lastBattleKey = "";
for (;;) {
  try {
    let rooms = await call("rooms");
    if (rooms.status === 401) { await login(); continue; }
    let room = rooms.data?.[0];
    if (!room) {
      const made = await call("rooms", { mode: "owned", style });
      if (made.ok) {
        room = made.data;
        say(`Challenge open. In the app: Battles > Join a challenge > code ${room.id}`);
        writeFileSync("/tmp/rivals-sim-code.txt", room.id + "\n");
      }
    } else if (announced !== room.id && !room.guest) {
      announced = room.id;
      say(`Waiting for you. Code: ${room.id}`);
    }
    if (room?.guest && !room.started && !room.consent.includes(me.name)) {
      await call(`rooms/${room.id}/accept`, { style });
      say(`${room.guest === me.name ? room.host : room.guest} joined; accepted the battle.`);
    }
    if (room?.started) {
      const b = room.battle;
      if (b?.ended) {
        say(`Battle over (winner: ${b.winner ?? "?"}). Closing the room.`);
        await call(`rooms/${room.id}/leave`, {});
        await sleep(4000);
        continue;
      }
      // Double battles: answer the request (a replacement when one is needed, otherwise a move for each live Pokémon).
      const request = style === "doubles" ? b?.request : null;
      const options = style === "doubles" ? (request && !request.wait ? [doublesChoice(request)] : []) : choices;
      for (const c of options) {
        const r = await call(`rooms/${room.id}/move`, { choice: c });
        if (r.ok) { if (lastBattleKey !== c + room.id) say(`played ${c}`); lastBattleKey = c + room.id; break; }
        if (r.status === 409) break; // already locked in, waiting for you
        if (r.status === 400 && /No active/.test(r.data?.error || "")) {
          await call(`rooms/${room.id}/leave`, {});
          break;
        }
      }
    }
  } catch (e) {
    say(`(${e.message})`);
  }
  await sleep(1500);
}
