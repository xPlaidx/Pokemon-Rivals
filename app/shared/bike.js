// Rydel's bikes (Dec 2026). Oak's "Rydel's Cycle Works" project hands you an Acro Bike. Load one Torkoal Coal when an idle
// expedition starts and the team rides: the same encounter schedule and ball allowance, but home sooner (3 hours instead of
// 4). After MACH_RIDES rides a second Oak project, Rydel’s Mach Tuning, opens; finish it and the bike becomes a Mach Bike, which gets the team home in 2 hours.
// Project ids are unchanged from 1.6.8 (cycleworks = first bike at 3 hours, acrotuning = upgrade at 2 hours), so saves keep what they finished. The ride is
// fixed at start and saved in the session's rules, so progress, results and the server all replay the same expedition.
import { projectReady } from "./items.js";
export const BIKE_PROJECT = "cycleworks";
export const MACH_PROJECT = "acrotuning"; // id kept so saves that finished the upgrade keep it
export const FUEL = "torkoalcoal";
export const MACH_RIDES = 15; // Acro Bike rides before the Mach Bike upgrade
export const HOUR = 60 * 60 * 1000;
export const BIKES = {
  acro: { id: "acro", name: "Acro Bike", hours: 3 },
  mach: { id: "mach", name: "Mach Bike", hours: 2 },
};
export const bikeUnlocked = (p) => !!p && (!!p.simulated || projectReady(p, BIKE_PROJECT));
export const bikeRides = (p) => (Number.isSafeInteger(p?.bike?.rides) && p.bike.rides > 0 ? p.bike.rides : 0);
// The bike you would ride now, or null before Rydel's Cycle Works is finished.
export const machUnlocked = (p) => !!p && bikeRides(p) >= MACH_RIDES && (!!p.simulated || projectReady(p, MACH_PROJECT));
// Anyone who finished the upgrade project keeps the faster bike, even if their first project is somehow missing.
export const currentBike = (p) => (machUnlocked(p) ? BIKES.mach : bikeUnlocked(p) ? BIKES.acro : null);
// Hours a started expedition really runs, read from its saved rules so a ride started before an update keeps its own length.
export const rideHours = (rules) => (rules?.bike && rules.intervalMs && rules.encounters ? Math.round((rules.intervalMs * rules.encounters) / HOUR) : (BIKES[rules?.bike]?.hours || 3) * ((rules?.nominalHours || 4) / 4));
export const fuelCount = (p) => p?.items?.[FUEL] || 0;
