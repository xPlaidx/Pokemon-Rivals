import { expect, test } from "@playwright/test";
import { setup } from "../server/test-support/hoenn-journey.js";
import { GUEST_KEY } from "../src/guest.js";

async function open(page, { pending = "", solo = false, inviteGone = false, guest = false } = {}) {
  const { store, client } = setup();
  const save = JSON.parse(store.getItem(GUEST_KEY));
  Object.assign(save.player, { currentRegion: "kanto", regionsOpen: [], regionChampions: [], badges: [] });
  save.player.trainerBattles.rival.done = [];
  for (const mon of save.player.party) mon.stats ??= { hp: 200 };
  save.player.daycare = { pairs: [{}, { eggs: [{ id: "qa-egg", tier: "common" }] }] };
  store.setItem(GUEST_KEY, JSON.stringify(save));
  const state = solo ? client.api("expedition", { region: "route-1", method: "land" }) : save;
  await page.addInitScript(({ pending, guest, saved }) => {
    if (guest) {
      localStorage.setItem("rivals.mode", "guest");
      localStorage.setItem("rivals.guest.v1", saved);
    } else {
      localStorage.setItem("rivals.token", "notification-test");
      localStorage.setItem("rivals.token.server", "");
    }
    localStorage.setItem("rivals.whats-changed.v1", "999.9.9");
    localStorage.setItem("rivals.tipsSeen.v1", JSON.stringify(["pokemon", "journal", "quests", "research", "friends", "daycare"]));
    const webkit = { messageHandlers: { rivalsNotifications: { postMessage: async ({ action }) => {
      if (action !== "pending") return true;
      const value = pending;
      pending = "";
      return value;
    } } } };
    Object.defineProperty(window, "webkit", { configurable: true, value: webkit });
  }, { pending, guest, saved: JSON.stringify(save) });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const writes = [];
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname.slice(5);
    if (route.request().method() === "POST") writes.push(path);
    if (path === "flee" && solo) return route.fulfill({ json: client.api("flee", {}) });
    const replies = {
      me: state.player, battle: state.battle ?? null,
      "battle-rooms": [
        { id: "00001234", format: "singles", host: "Another trainer", invited: true, seats: [{ occupied: true }, { joinable: true }] },
        ...(!inviteGone ? [{ id: "A001B234", format: "doubles", host: "Exact trainer", invited: true, seats: [{ occupied: true }, { joinable: true }] }] : []),
      ],
      rooms: [],
      friends: { friends: [], incoming: [], outgoing: [] },
      alerts: { requests: [], outgoing: [], friends: [], challenges: [] },
    };
    await route.fulfill({ json: Object.hasOwn(replies, path) ? replies[path] : {} });
  });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  return writes;
}
const tapNotice = (page, screen) => page.evaluate(screen =>
  window.dispatchEvent(new CustomEvent("rivals:notification", { detail: { screen } })), screen);

test("cold native Day Care callback focuses the exact Collect egg, without collecting it", async ({ page }) => {
  const writes = await open(page, { pending: "daycare-1" });
  await expect(page.getByRole("heading", { name: "Day Care", exact: true })).toBeVisible();
  await expect(page.locator(".daycare-pair").nth(1).getByRole("button", { name: "Collect egg" })).toBeFocused();
  expect(writes).not.toContain("daycare/collect");
  await tapNotice(page, "daycare-0");
  await expect(page.getByText("There’s no egg waiting from that notification.")).toBeVisible();
});

test("battle invite picks the correct format and invitation card, without joining", async ({ page }) => {
  const writes = await open(page, { pending: "invite-A001B234" });
  const room = page.getByRole("region", { name: "Exact trainer’s room" });
  await expect(room).toBeFocused();
  await expect(room.getByRole("button", { name: /Join as/ })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Doubles", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(writes).not.toContain("battle-rooms/A001B234/join");
});

test("stale invite opens Battles without targeting another invitation", async ({ page }) => {
  const writes = await open(page, { pending: "invite-A001B234", inviteGone: true });
  await expect(page.getByText("This battle invitation is no longer available.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Another trainer’s room" })).not.toBeFocused();
  expect(writes).not.toContain("battle-rooms/00001234/join");
});

test("healed notification opens Party rather than Home", async ({ page }) => {
  await open(page, { pending: "collection" });
  await expect(page.getByRole("heading", { name: "My Pokémon" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Party", exact: true, selected: true })).toBeVisible();
});

test("a notice received during a restored live battle does not leave the arena", async ({ page }) => {
  await open(page, { solo: true });
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Battles/ }).click();
  await expect(page.locator(".move-grid")).toBeVisible();
  await tapNotice(page, "collection");
  await expect(page.locator(".move-grid")).toBeVisible();
  await expect(page.getByRole("heading", { name: "My Pokémon" })).toHaveCount(0);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("button", { name: "Leave battle", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Party", exact: true, selected: true })).toBeVisible();
});
