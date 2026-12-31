import { isBattleInviteId } from "../shared/notification-destinations.js";
import { isTradeNoticeId } from "../shared/trade-notice.js";

// In-game notices come in two tiers:
//  - a toast: a small one-line pill for quick confirmations ("Your name was copied.") and errors;
//  - a card: a bigger notice for events that matter (level-ups, objectives, challenges), with a matching icon,
//    and a tap that goes to the right place.
export const TOAST_MS = 2200;
export const ERROR_MS = 4000;
export const MAX_CARDS = 2;
// Pages a notice may take the player to (the tap action is "go:<page>").
export const NOTICE_PAGES = ["home", "goals", "research", "research-points", "collection", "friends", "explore", "pokedex", "eggs"];

export function noticeTier(options = {}) {
  if (options.tier === "card" || options.tier === "toast") return options.tier;
  if (options.error) return "toast";
  const category = options.category || "general";
  return options.title || options.details?.length || options.species || options.action || ["unlock", "level", "social"].includes(category)
    ? "card"
    : "toast";
}
// How long a notice stays: toasts are brief, errors a bit longer, cards use the player's display-duration setting.
export function noticeLifetime(options = {}, cardMs = 4000) {
  if (noticeTier(options) === "card") return cardMs;
  return options.error ? ERROR_MS : TOAST_MS;
}
// "go:research" -> "research"; the older "battle" / "friends" actions have their own events.
export function actionPage(action) {
  const page = String(action || "").startsWith("go:") ? String(action).slice(3) : null;
  return page && NOTICE_PAGES.includes(page) ? page : null;
}
// Toasts replace each other (only the newest shows); cards stack, newest first, without exact repeats.
export function addNotice(list, notice) {
  const same = (n) => n.text === notice.text && n.title === notice.title && !n.error === !notice.error;
  // Repeated successful item uses each deserve a new receipt and success pulse.
  if (notice.category !== "item-feedback" && list.some(same)) return list;
  const base = notice.tier === "toast" ? list.filter((n) => n.tier !== "toast") : list;
  return [notice, ...base];
}

export function noticeDestination(action) {
  if (action && typeof action === "object") {
    if (!NOTICE_PAGES.includes(action.page)) return null;
    if (action.page === "friends" && isBattleInviteId(action.invite)) return { page: "friends", invite: action.invite };
    if (action.page === "friends" && isTradeNoticeId(action.trade)) return { page: "friends", trade: action.trade };
    if (action.page === "friends" && typeof action.group === "string" && /^[a-f0-9-]{36}$/.test(action.group)) return { page: "friends", group: action.group };
    if (action.page === "friends" && typeof action.friend === "string" && action.friend.length <= 29) return { page: "friends", friend: action.friend };
    if (action.page === "goals") return { page: "goals", goal: typeof action.goal === "string" ? action.goal : null };
    if (action.page === "research" && ["daily", "weekly"].includes(action.period))
      return { page: action.page, period: action.period, goal: typeof action.goal === "string" ? action.goal : null };
    return { page: action.page };
  }
  const page = actionPage(action);
  return page ? { page } : null;
}
