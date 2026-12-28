#!/usr/bin/env bash
# Test the native storage contract with synthetic data; never read the real Keychain.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
source_file="$here/ios/App/App/SceneDelegate.swift"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
{
  printf '%s\n' 'import Foundation' 'import CryptoKit' 'import Security'
  sed -n '/^struct ProbeFailure: /,/^}/p' "$source_file"
  sed -n '/^\/\/ Rotom session storage (native only/,/^\/\/ End Rotom session storage\./p' "$source_file"
  cat <<'SWIFT'

struct TestFault: Error {}
func check(_ condition: Bool, _ description: String) {
    if !condition { fatalError(description) }
}
let now = Date(timeIntervalSince1970: 2_000_000_000)
let session = RotomPlanSession(access: "synthetic-access", model: "test-model", expiry: now.addingTimeInterval(60))
var records: [String: Data] = [:]
var locked = false
let backing = RotomSessionVault.Store(read: { key in
    if locked { throw TestFault() }
    return records[key]
}, write: { key, value in
    if locked { throw TestFault() }
    records[key] = value
}, remove: { key in
    if locked { throw TestFault() }
    records.removeValue(forKey: key)
})
let original = RotomSessionVault(store: backing)
try original.save(session, for: "online:trainer-A", at: now)
check(records.keys.allSatisfy { !$0.contains("trainer-A") }, "The raw profile must not be a stored account name.")
let restarted = RotomSessionVault(store: backing)
check(try restarted.restore(for: "online:trainer-A", at: now)?.access == session.access, "A new vault must restore the saved grant.")
check(try restarted.restore(for: "online:trainer-B", at: now) == nil, "Switching accounts must not share a grant.")
check(try restarted.restore(for: "local:trainer-A", at: now) == nil, "Local and online profiles must be separate.")
locked = true
do { _ = try restarted.restore(for: "online:trainer-A", at: now); fatalError("Locked storage must not look like sign-out.") }
catch is TestFault {}
do { try restarted.remove(for: "online:trainer-A"); fatalError("Do not report a failed deletion as disconnected.") }
catch is TestFault {}
locked = false
check(try restarted.restore(for: "online:trainer-A", at: now) != nil, "Temporary Keychain errors must not clear the grant.")
check(try restarted.restore(for: "online:trainer-A", at: session.expiry) == nil && records.isEmpty, "Expired grants must be deleted.")
try restarted.save(session, for: "online:trainer-A", at: now)
try restarted.save(session, for: "online:trainer-B", at: now)
try restarted.remove(for: "online:trainer-A")
let reopened = RotomSessionVault(store: backing)
check(try reopened.restore(for: "online:trainer-A", at: now) == nil, "A disconnected grant must not return.")
check(try reopened.restore(for: "online:trainer-B", at: now) != nil, "Disconnecting one profile must not remove another's grant.")
records[records.keys.first!] = Data([0, 1, 2])
check(try reopened.restore(for: "online:trainer-B", at: now) == nil && records.isEmpty, "Invalid records must not restore a grant.")
print("Rotom vault: restore, profile isolation, locked storage, expiry, disconnect, and corrupt record checks passed.")
SWIFT
} > "$tmp/vault.swift"
xcrun swift "$tmp/vault.swift"

# Type-check the complete iPhone authorization handler, not just the storage helpers.
{
  printf '%s\n' 'import UIKit' 'import AuthenticationServices' 'import CryptoKit' 'import Network' 'import Security'
  sed -n '/^struct PlanAttempt {/,/^#endif/p' "$source_file" | sed '$d'
} > "$tmp/rotom-ios.swift"
sdk=$(xcrun --sdk iphoneos --show-sdk-path)
xcrun --sdk iphoneos swiftc -disable-sandbox -typecheck -sdk "$sdk" -target arm64-apple-ios15.0 -module-cache-path "$tmp/module-cache" "$tmp/rotom-ios.swift"
echo 'Native Rotom authorization handler type-checked for iPhone.'
