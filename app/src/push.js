// Remote (push) notifications: friend requests and battle requests while the app is closed.
// The phone gives the app a device token; the server keeps it against the signed-in trainer.
const handler = () => window.webkit?.messageHandlers?.rivalsNotifications;
let current = "";
export const pushAvailable = () => !!handler();

// Asks iOS for a token (the answer can also arrive later as an event) and tells the server about it, along with which
// kinds of push this phone wants ({ friends, updates, gifts }). Calling again with different choices updates the server.
export function registerPush(api, { friends = true, updates = true, gifts = false } = {}) {
  const native = handler();
  if (!native) return () => {};
  let token = "";
  const send = (value) => {
    if (value) token = value;
    if (!token) return;
    const signature = `${token}|${friends}|${updates}|${gifts}`;
    if (signature === current) return;
    current = signature;
    api("push/register", { token, friends, updates, gifts }).catch(() => {
      current = ""; // try again next time
    });
  };
  const onToken = (e) => send(e.detail?.token);
  window.addEventListener("rivals:push-token", onToken);
  native.postMessage({ action: "registerPush" }).then(send, () => {});
  return () => window.removeEventListener("rivals:push-token", onToken);
}

// Stops pushes for this phone (sign out, or the switch turned off).
export async function unregisterPush(api) {
  const native = handler();
  const token = current.split("|")[0];
  current = "";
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
