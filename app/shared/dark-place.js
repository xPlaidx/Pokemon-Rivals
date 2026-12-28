// Where a Dusk Ball does well: at night on the player's clock, or in a cave.
import { areaFor } from "./expeditions.js";
import { timeOfDayFor } from "./time-of-day.js";

export const isDarkFor = (p, encounter, at = Date.now()) =>
  timeOfDayFor(p, at) === "night" || /cave|tunnel/i.test(areaFor(encounter?.area)?.name || "");
