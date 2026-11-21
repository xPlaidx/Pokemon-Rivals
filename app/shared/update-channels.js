// Main retains the original URLs and pointers for installed clients and existing releases.
export const UPDATE_CHANNELS = ["main", "beta"];
export function updateChannel(value = "main") {
  if (!UPDATE_CHANNELS.includes(value)) throw Error("Update channel must be main or beta.");
  return value;
}
export const updateFeed = (channel = "main") => updateChannel(channel) === "beta" ? "/app-update/beta/ios.json" : "/app-update/ios.json";
export const installPage = (channel = "main") => updateChannel(channel) === "beta" ? "/install/beta" : "/install";
export const releasePointer = (channel = "main", previous = false) => `releases/${previous ? "previous" : "latest"}${updateChannel(channel) === "beta" ? "-beta" : ""}.json`;
