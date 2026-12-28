// Creates two test trainers in a LOCAL data folder so friend battles can be tried between two iOS simulators.
// Usage: node scripts/seed-sim-battle.mjs [dataDir]   (default /tmp/rivals-sim-data)
// It starts the server in its test-registration mode on a throwaway port, registers the trainers, picks their
// partner and rival name, and writes the sign-in details to <dataDir>/sim-accounts.json. Never use these on the live server.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
const dir = process.argv[2] || "/tmp/rivals-sim-data";
mkdirSync(dir, { recursive: true });
if (existsSync(`${dir}/sim-accounts.json`)) {
  console.log("Already seeded:", `${dir}/sim-accounts.json`);
  process.exit(0);
}
const child = spawn(process.execPath, ["server/index.js"], {
  env: { ...process.env, NODE_ENV: "test", PORT: "0", RIVALS_HOST: "127.0.0.1", RIVALS_DATA_DIR: dir, RIVALS_TRUSTED_PROXY_IPS: "", RIVALS_TEST_REGISTRATION: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
const base = await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(Error("server did not start")), 15000);
  child.stdout.on("data", (d) => {
    const m = String(d).match(/127\.0\.0\.1:(\d+)/);
    if (m) { clearTimeout(t); resolve(`http://127.0.0.1:${m[1]}/api/`); }
  });
});
const call = async (path, body, token) => {
  const r = await fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const data = r.status === 204 ? null : await r.json();
  if (!r.ok) throw Error(`${path}: ${r.status} ${data?.error}`);
  return data;
};
const accounts = [
  { name: "SimAsh", email: "sim-ash@example.test", starter: "Charmander", rival: "Gary" },
  { name: "SimMisty", email: "sim-misty@example.test", starter: "Squirtle", rival: "Blue" },
].map((a) => ({ ...a, password: randomBytes(9).toString("base64url") + "-Sim1" }));
for (const a of accounts) {
  const { token } = await call("auth", { name: a.name, email: a.email, password: a.password, register: true, starter: a.starter });
  await call("starter", { starter: a.starter }, token);
  await call("rival/name", { name: a.rival }, token);
}
child.kill();
await new Promise((r) => setTimeout(r, 500));
// A double battle needs 2 to 4 Pokémon each, and a new account has only its starter: give each trainer a small team.
{
  const { DatabaseSync } = await import("node:sqlite");
  const { speciesData } = await import("../shared/game-data.js");
  const { randomUUID } = await import("node:crypto");
  const db = new DatabaseSync(`${dir}/game.sqlite`);
  const extra = ["Pikachu", "Rattata", "Pidgey", "Geodude"];
  for (const a of accounts) {
    const row = db.prepare("SELECT data FROM users WHERE name = ?").get(a.name);
    const data = JSON.parse(row.data);
    for (const species of extra.filter((x) => x !== data.party[0].species).slice(0, 3)) {
      const abilities = speciesData(species).abilities;
      data.party.push({ gender: "M", ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 }, evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, nature: "Hardy", abilitySlot: 0, ability: abilities[0], id: randomUUID(), species, level: 10, xp: 0, shiny: false, region: "kanto", growthVersion: 1 });
    }
    data.teamIds = data.party.map((c) => c.id);
    db.prepare("UPDATE users SET data = ? WHERE name = ?").run(JSON.stringify(data), a.name);
  }
  db.close();
}
writeFileSync(`${dir}/sim-accounts.json`, JSON.stringify(accounts.map(({ name, email, password }) => ({ name, email, password })), null, 2), { mode: 0o600 });
child.kill();
console.log("Seeded", accounts.map((a) => a.email).join(", "), "->", `${dir}/sim-accounts.json`);
