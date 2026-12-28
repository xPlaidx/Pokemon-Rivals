import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
// Friend battles need three Pokémon each, and a new account has one. Gives the named accounts three (all in the party).
export function giveThree(dir, names) {
  const db = new DatabaseSync(join(dir, "game.sqlite"));
  for (const name of names) {
    const row = JSON.parse(db.prepare("SELECT data FROM users WHERE name=?").get(name).data);
    row.party = [0, 1, 2].map((i) => ({ ...row.party[0], id: `${name}-mon-${i}` }));
    row.teamIds = row.party.map((c) => c.id);
    db.prepare("UPDATE users SET data=? WHERE name=?").run(JSON.stringify(row), name);
  }
  db.close();
  return (name) => [0, 1, 2].map((i) => `${name}-mon-${i}`);
}
