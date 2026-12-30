import { createHmac, randomBytes } from "node:crypto";
import { gameDay } from "../shared/reset-clock.js";

// Stable across server restarts and shared by every player on this server.
// Secret stays in the private database, never inside a player response or
// source distribution. INSERT OR IGNORE also makes initial creation safe.
export function createPyramidDailySeedStore(db) {
  db.exec("CREATE TABLE IF NOT EXISTS pyramid_daily_seed_secret (id INTEGER PRIMARY KEY CHECK(id=1), secret TEXT NOT NULL)");
  db.prepare("INSERT OR IGNORE INTO pyramid_daily_seed_secret(id,secret) VALUES(1,?)").run(randomBytes(32).toString("hex"));
  const {secret}=db.prepare("SELECT secret FROM pyramid_daily_seed_secret WHERE id=1").get();
  return (now=Date.now())=>createHmac("sha256",Buffer.from(secret,"hex")).update("rivals-pyramid-daily-v1:"+gameDay(now)).digest().readUInt32BE(0);
}
