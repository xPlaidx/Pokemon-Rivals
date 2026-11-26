// Used by release-to-edith.sh on its clean copy of the source. Widgets need their own provisioning profile and an app
// group on the app's profile; until both exist, releases are built without the widgets instead of failing to sign.
//   node scripts/widgets-release.mjs <app folder> on|off
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [folder, mode] = process.argv.slice(2);
if (!folder || !["on", "off"].includes(mode)) {
  console.error("usage: widgets-release.mjs <app folder> on|off");
  process.exit(2);
}
const edit = (file, pattern, replacement) => {
  const path = join(folder, file);
  const text = readFileSync(path, "utf8");
  if (!pattern.test(text)) throw Error(`${file}: expected text not found`);
  writeFileSync(path, text.replace(pattern, replacement));
};
if (mode === "on") {
  edit(
    "ios/App/export-options.plist",
    /<key>provisioningProfiles<\/key><dict>/,
    "$&<key>dev.rivals.prototype.widgets</key><string>Pokemon Rivals Widgets</string>",
  );
} else {
  const project = "ios/App/App.xcodeproj/project.pbxproj";
  edit(project, /\n\t+\w+ \/\* Embed Foundation Extensions \*\/,(?=\n\t+\);\n\t+buildRules)/, "");
  edit(project, /\n\t+\w+ \/\* PBXTargetDependency \*\/,/, "");
  edit("ios/App/App/App.entitlements", /\s*<key>com\.apple\.security\.application-groups<\/key>\s*<array>[\s\S]*?<\/array>/, "");
}
