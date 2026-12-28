// Over-the-air Ad Hoc install: the pieces shared by the publish script (on the Mac) and the server (on the game server).
// Pure functions only, so both can use them.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
export const escapeXml = esc;

// "0.1.08" -> "Beta 0.1.08" (alpha 0.0.x, beta 0.x.x, final x.x.x), matching the label inside the app.
export function displayVersion(version) {
  const parts = String(version).split(".").map((n) => parseInt(n, 10) || 0);
  if (parts.length < 3 || (parts[0] === 0 && parts[1] === 0)) return `Alpha ${version}`;
  return parts[0] === 0 ? `Beta ${version}` : `Version ${version}`;
}

// The manifest iOS reads for an itms-services install. `ipaUrl` must be https.
export function buildManifest({ ipaUrl, bundleId, version, title = "Pokémon Rivals" }) {
  if (!/^https:\/\//i.test(ipaUrl)) throw Error("The IPA URL must be https (iOS refuses anything else).");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>items</key>
	<array>
		<dict>
			<key>assets</key>
			<array>
				<dict>
					<key>kind</key>
					<string>software-package</string>
					<key>url</key>
					<string>${esc(ipaUrl)}</string>
				</dict>
			</array>
			<key>metadata</key>
			<dict>
				<key>bundle-identifier</key>
				<string>${esc(bundleId)}</string>
				<key>bundle-version</key>
				<string>${esc(version)}</string>
				<key>kind</key>
				<string>software</string>
				<key>title</key>
				<string>${esc(title)}</string>
			</dict>
		</dict>
	</array>
</dict>
</plist>
`;
}

// The link that makes iOS install from a manifest.
export const installLink = (manifestUrl) => `itms-services://?action=download-manifest&url=${encodeURIComponent(manifestUrl)}`;

// What a release folder's release.json must contain to be published.
export function cleanRelease(raw) {
  if (!raw || typeof raw !== "object") return null;
  const build = Number(raw.build);
  const version = typeof raw.version === "string" ? raw.version.trim().slice(0, 40) : "";
  const bundleId = typeof raw.bundleId === "string" ? raw.bundleId.trim().slice(0, 200) : "";
  if (!Number.isInteger(build) || build < 1 || build > 1e9 || !version || !bundleId) return null;
  const notes = (Array.isArray(raw.notes) ? raw.notes : []).map((n) => (typeof n === "string" ? n.trim().slice(0, 240) : "")).filter(Boolean).slice(0, 12);
  const ok = (v) => (typeof v === "string" ? v.slice(0, 80) : "");
  return {
    build,
    version,
    displayVersion: ok(raw.displayVersion) || displayVersion(version),
    bundleId,
    notes,
    sha256: ok(raw.sha256),
    size: Number(raw.size) > 0 ? Number(raw.size) : 0,
    profileName: ok(raw.profileName),
    profileExpires: ok(raw.profileExpires),
    publishedAt: ok(raw.publishedAt),
  };
}
