// Rydell's bikes (Dec 2026). Oak's "Rydell's Cycle Works" project hands you a Mach Bike. Load one Torkoal Coal when an idle
// expedition starts and the team rides: the same 32 encounters, balls and rewards, but home sooner (3 hours instead of
// 4). After ACRO_RIDES rides a second Oak project, Rydell’s Acro Tuning, opens; finish it and the bike becomes an Acro Bike, which gets the team home in 2 hours. The ride is
// fixed at start and saved in the session's rules, so progress, results and the server all replay the same expedition.
import { projectReady } from "./items.js";
export const BIKE_PROJECT = "cycleworks";
export const ACRO_PROJECT = "acrotuning";
export const FUEL = "torkoalcoal";
export const ACRO_RIDES = 15; // Mach Bike rides before the Acro Bike upgrade
export const HOUR = 60 * 60 * 1000;
export const BIKES = {
  mach: { id: "mach", name: "Mach Bike", hours: 3 },
  acro: { id: "acro", name: "Acro Bike", hours: 2 },
};
export const bikeUnlocked = (p) => !!p && (!!p.simulated || projectReady(p, BIKE_PROJECT));
export const bikeRides = (p) => (Number.isSafeInteger(p?.bike?.rides) && p.bike.rides > 0 ? p.bike.rides : 0);
// The bike you would ride now, or null before Rydell's Cycle Works is finished.
export const acroUnlocked = (p) => !!p && bikeRides(p) >= ACRO_RIDES && (!!p.simulated || projectReady(p, ACRO_PROJECT));
export const currentBike = (p) => (!bikeUnlocked(p) ? null : acroUnlocked(p) ? BIKES.acro : BIKES.mach);
export const fuelCount = (p) => p?.items?.[FUEL] || 0;
