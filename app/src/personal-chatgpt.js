export function personalChatGPT() {
  return typeof globalThis.webkit?.messageHandlers?.rivalsPersonalChatGPT?.postMessage === "function";
}
export async function personalChatGPTCall(profile, body) {
  if (!personalChatGPT()) throw Error("Personal ChatGPT is not available in this build.");
  return globalThis.webkit.messageHandlers.rivalsPersonalChatGPT.postMessage({ ...body, profile });
}

export function appleIntelligence() {
  return typeof globalThis.webkit?.messageHandlers?.rivalsAppleIntelligence?.postMessage === "function";
}

export function rotomNative() {
  return personalChatGPT() || appleIntelligence();
}

export async function appleIntelligenceCall(body) {
  if (!appleIntelligence()) return { available: false, reason: "unsupported" };
  return globalThis.webkit.messageHandlers.rivalsAppleIntelligence.postMessage(body);
}
