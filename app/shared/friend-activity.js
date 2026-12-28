export const TEST_TRAINER = "Test Trainer";

export function recordFriendActivity(player, activity) {
  player.friendActivity = [
    { ...activity, at: Date.now() },
    ...(player.friendActivity || []),
  ].slice(0, 12);
}

export function recordTradeActivity(player, friend, receipt) {
  recordFriendActivity(player, {
    kind: "trade",
    friend,
    sent: receipt.sent.species,
    received: receipt.received.species,
  });
}
