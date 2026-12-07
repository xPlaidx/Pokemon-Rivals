// Remote pushes for friend requests, battles and messages, gifts, and updates.
// The phone gives the app a device token; the server keeps it against the signed-in trainer.
const handler = () => window.webkit?.messageHandlers?.rivalsNotifications;
let current = null, deviceToken = "";
export const pushAvailable = () => !!handler();

// Retry a failed opt-in registration once, then wait for a foreground or network event.
// This does not poll for messages or send extra registrations once a token is accepted.
export function registerPush(api, { friends = true, updates = true, gifts = false } = {}) {
  const native = handler();
  if (!native) return () => {};
  let active = true, requestingToken = false, retried = false, timer;
  let token = "";
  const send = async (value) => {
    if (!active) return;
    if (typeof value === "string" && value) deviceToken = token = value;
    if (!token) return;
    const signature = `${token}|${friends}|${updates}|${gifts}`;
    if (signature === current?.signature) return;
    const attempt = { signature };
    current = attempt;
    try {
      await api("push/register", { token, friends, updates, gifts });
      if (current === attempt) clearTimeout(timer);
    } catch {
      if (current !== attempt) return;
      current = null;
      if (active && !retried) {
        retried = true;
        timer = setTimeout(retry, 2500);
      }
    }
  };
  const requestToken = async () => {
    if (requestingToken) return;
    requestingToken = true;
    try { await send(await native.postMessage({ action: "registerPush" })); }
    catch {} finally { requestingToken = false; }
  };
  const retry = () => {
    if (!active || document.hidden) return;
    if (token) void send();
    else void requestToken();
  };
  const onToken = (e) => void send(e.detail?.token);
  window.addEventListener("rivals:push-token", onToken);
  window.addEventListener("online", retry);
  document.addEventListener("visibilitychange", retry);
  void requestToken();
  return () => {
    active = false;
    clearTimeout(timer);
    window.removeEventListener("rivals:push-token", onToken);
    window.removeEventListener("online", retry);
    document.removeEventListener("visibilitychange", retry);
  };
}

// Stops pushes for this phone (sign out, or the switch turned off).
export async function unregisterPush(api) {
  const native = handler();
  const token = deviceToken;
  current = null;
  deviceToken = "";
  if (!native) return;
  try {
    if (token) await api("push/unregister", { token });
  } catch {}
  native.postMessage({ action: "unregisterPush" }).catch(() => {});
}

// Asks the server to send a test notification to this trainer's phones. Resolves a sentence for the player.
export async function sendTestPush(api) {
  try {
    const r = await api("push/test", {});
    if (r?.reason === "not-configured") return "Push isn't set up on the game server yet.";
    if (r?.reason === "no-device") return "This phone isn't registered for push yet. Turn App Notifications on, allow notifications in iOS Settings, then try again.";
    if (r?.ok) return `Sent at ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}. It should arrive in a few seconds (it won't show while Pokemon Rivals is open, so leave the app first).`;
    return `Apple didn't accept it${r?.failures?.length ? ` (${r.failures[0]})` : ""}. Check the server's push setup.`;
  } catch (e) {
    return e?.message || "Couldn't reach the server.";
  }
}
