// Tells phones the moment a new build is published. The publish script (on the owner's Mac) just copies files and
// flips releases/latest.json, so the server watches that pointer: when the latest build number goes up, every phone
// that asked for app-update pushes gets one notification ("Beta 0.1.12 is available"). Each build is announced once,
// remembered in <data>/update-announced.json, so a restart never repeats it. The first time it runs it only records
// the current build (deploying the server must not announce an old release).
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";

export function createUpdateAnnouncer({ dataDir, ota, push, log = console }) {
  const file = join(dataDir, "update-announced.json");
  const read = () => {
    try {
      return JSON.parse(readFileSync(file, "utf8"));
    } catch {
      return null;
    }
  };
  const write = (state) => {
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(state) + "\n");
    renameSync(tmp, file);
  };
  let busy = false;
  // Returns what it did: "baseline" | "sent" | "none" (nothing new).
  async function check() {
    if (busy) return "none";
    busy = true;
    try {
      const latest = ota.latest?.();
      if (!latest) return "none";
      const seen = read();
      if (!seen) {
        write({ build: latest.build });
        return "baseline";
      }
      if (!(latest.build > seen.build)) return "none";
      // Record first: a crash mid-send must not announce the same build over and over.
      write({ build: latest.build, announcedAt: new Date().toISOString() });
      if (push.configured) {
        const results = await push.notifyUpdates(
          {
            title: `${latest.displayVersion || `Version ${latest.version}`} is available`,
            body: latest.notes?.[0] ? String(latest.notes[0]).slice(0, 140) : "A new version of Rivals is ready to install.",
            screen: "update",
            kind: "update",
            build: latest.build,
          },
          { collapseId: `update-${latest.build}` },
        );
        log.log?.(`Announced build ${latest.build} to ${results.length} phone(s).`);
      }
      return "sent";
    } catch (error) {
      log.error?.("Update announcement failed:", error.message);
      return "none";
    } finally {
      busy = false;
    }
  }
  return {
    check,
    // Polls the pointer file (cheap: one small read). The timer never keeps the process alive.
    start(intervalMs = 15000) {
      check();
      const timer = setInterval(check, intervalMs);
      timer.unref?.();
      return () => clearInterval(timer);
    },
  };
}
