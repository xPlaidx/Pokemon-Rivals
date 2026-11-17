// Time of day from the phone's clock, as HeartGold/SoulSilver split it: morning 4-9, day 10-19, night 20-3.
// Used by Johto's wild tables and by day/night evolutions.
export const timeOfDay = (hour = new Date().getHours()) => (hour >= 4 && hour < 10 ? "morning" : hour >= 10 && hour < 20 ? "day" : "night");
export const isDaytime = (hour) => timeOfDay(hour) !== "night";
