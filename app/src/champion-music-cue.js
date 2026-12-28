// The shipped trainer score uses a 198-BPM beat grid, with its loop points on
// beats 40 and 296. An eight-beat stem stays in phase across a loop.
export const CHAMPION_STEM = "battle/mus_trainer_final_pulse.wav";
export const CHAMPION_BEAT = 60 / 198;
export const CHAMPION_STEM_BEATS = 8;

const CHAMPIONS = new Set(["champion", "champion-johto", "champion-hoenn", "champion-sinnoh"]);

export const isChampionBattle = battle => battle?.kind === "trainer" && CHAMPIONS.has(battle.trainer?.id);

export function isChampionFinalPokemon(battle, laterEvents = []) {
  return isChampionBattle(battle) && isFinalOpponentEntry(battle, laterEvents);
}

export function isFinalOpponentEntry(battle, laterEvents = []) {
  if (!battle || battle.ended) return false;
  if (!Array.isArray(battle.opponentBalls)) return false;
  const opponentSide = battle.side === "p2" ? "p1" : "p2";
  const alive = battle.opponentBalls.filter(ball => ball === "ok").length;
  // A snapshot can contain an ordinary switch and then a knockout. Rewind
  // later opponent faints to get the team size at this specific send-out.
  return alive === 1 && !laterEvents.some(event =>
    event.kind === "faint" && (event.target ?? event.actor) === opponentSide
  );
}

export function championStemStart(playhead, minimumLead = 0.05) {
  const beatIndex = Math.ceil((playhead + minimumLead) / CHAMPION_BEAT);
  return {
    delay: beatIndex * CHAMPION_BEAT - playhead,
    offset: (beatIndex % CHAMPION_STEM_BEATS) * CHAMPION_BEAT,
  };
}
