// Hosting entry point: `npm run host`. Sets sensible defaults for running the game
// server on a PC, then starts the normal server. Override any of these with
// environment variables (PORT, RIVALS_HOST, RIVALS_DATA_DIR, RIVALS_ORIGINS).
import os from "node:os";
import path from "node:path";

const win = process.platform === "win32";
process.env.PORT ||= "3001";
process.env.RIVALS_HOST ||= "0.0.0.0";
process.env.RIVALS_DATA_DIR ||= win
  ? "C:\\RivalsData"
  : path.join(os.homedir(), "rivals-data");
process.env.RIVALS_ORIGINS ||=
  "capacitor://localhost,http://localhost:5173,http://127.0.0.1:5173";

const port = process.env.PORT;
const addresses = Object.values(os.networkInterfaces())
  .flat()
  .filter((a) => a && a.family === "IPv4" && !a.internal)
  .map((a) => a.address);
const tailscale = addresses.filter((a) => a.startsWith("100."));

console.log("Rivals game server (host mode)");
console.log(`  Data folder : ${process.env.RIVALS_DATA_DIR}`);
console.log(`  Listening on: ${process.env.RIVALS_HOST}:${port}`);
console.log(`  Health check: http://127.0.0.1:${port}/api/health`);
if (tailscale.length)
  console.log(
    `  Tailscale   : ${tailscale.map((a) => `http://${a}:${port}`).join(", ")}`,
  );
else console.log("  Tailscale   : not detected (install/sign in to Tailscale)");
const others = addresses.filter((a) => !a.startsWith("100."));
if (others.length)
  console.log(`  Local network: ${others.map((a) => `http://${a}:${port}`).join(", ")}`);

await import("../server/index.js");
