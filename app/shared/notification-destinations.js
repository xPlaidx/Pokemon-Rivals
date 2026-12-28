// Exact destinations carried through the existing iOS notification bridge.
export const isBattleInviteId = id => typeof id === "string" && id.length === 8 && /^[0-9A-F]{8}$/.test(id);
export function battleInviteNoticeId(screen) {
  return typeof screen === "string" && screen.startsWith("invite-") && isBattleInviteId(screen.slice(7))
    ? screen.slice(7) : null;
}

export function daycareNoticePair(screen) {
  return typeof screen === "string" && screen.length === 9 && /^daycare-[0-2]$/.test(screen) ? Number(screen.slice(-1)) : null;
}
