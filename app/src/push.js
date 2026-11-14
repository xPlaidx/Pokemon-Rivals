// Remote (push) notifications: friend requests and battle challenges while the app is closed.
// The phone gives the app a device token; the server keeps it against the signed-in trainer.
const handler = () => window.webkit?.messageHandlers?.rivalsNotifications;
let current = "";
export const pushAvailable = () => !!handler();

// Asks iOS for a token (the answer can also arrive later as an event) and tells the server about it.
export function registerPush(api) {
  const native = handler();
  if (!native) return () => {};
  const send = (token) => {
    if (!token || token === current) return;
    current = token;
    api("push/register", { token }).catch(() => {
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
  const token = current;
  current = "";
  if (!native) return;
  try {
    if (token) await api("push/unregister", { token });
  } catch {}
  native.postMessage({ action: "unregisterPush" }).catch(() => {});
}
