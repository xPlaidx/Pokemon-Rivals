export { GEMINI_GOALS, buildMoveName, makeBuildPrompt, parseBuildReply } from "../shared/ai-build.js";

export const AI_PROVIDERS = Object.freeze({
  gemini: { name: "Gemini" },
  chatgpt: { name: "ChatGPT", url: "https://chatgpt.com/" },
  claude: { name: "Claude", url: "https://claude.ai/new" },
});
const KEY = "rivals.ai-build-provider.v1";
export function aiProvider(value) {
  return Object.hasOwn(AI_PROVIDERS, value) ? value : "chatgpt";
}
export function readAIProvider() {
  try { return aiProvider(localStorage.getItem(KEY)); } catch { return "chatgpt"; }
}
export function saveAIProvider(value) {
  try { localStorage.setItem(KEY, aiProvider(value)); } catch {}
}
