# Gift Desk

The owner-only web page is at `/gift-desk`. It does not work until the server ZIP installs
`server/gift-desk-admin.sha256` (or an administrator installs an override in the persistent data folder), with the SHA-256 digest of a random 64-character lowercase hexadecimal
access code. The actual code lives in Jared's Mac login Keychain under **Rivals Gift Desk**; do not
ship it in a ZIP, commit it, use an install code, or post it in chat. The credential is sent as a
Bearer header over HTTPS and is kept in memory for that browser tab, not in a cookie or local storage.

Use **Preview gift** to validate the reward and freeze the list of existing eligible accounts. The
preview ID expires in 15 minutes unless it was sent. Review the title, message, quantity and count,
then confirm and send the same ID. Sending that ID again is safe and returns the original result.
Changing the draft in the form invalidates its preview. A new preview creates a separate campaign.

Audience can be All existing accounts, Beta, or Main. For a branch send, use the account's last
reported App updates branch. Beta reports require valid Beta access; expired access and accounts that
have never synced a branch are excluded from branch-only sends. The preview freezes the selected
audience and recipients together. A branch switch after preview does not change the approved list.

Choose a guaranteed-shiny egg, a valid inventory item, or Pokédollars. A full item stack waits for space rather than
losing any part of the gift. Each signed-in account receives a sent gift once on sync; battles defer
delivery. Guest and simulated saves are excluded. To change a message or item before sending, make a
new preview. A sent gift is a historical receipt and is not edited or sent again automatically.

`node scripts/gift-desk.mjs preview < draft.json` and
`node scripts/gift-desk.mjs send CONFIRMED_PREVIEW_ID` provide the same owner flow from the Mac.
Always show the exact preview and get confirmation before sending. Do not send a real gift merely
to test setup.

The Beta app understands the custom popup. Existing older builds ignore its metadata; only send once
you're ready for the chosen existing accounts to receive the gift. Panel installation is a one-time
server update; after it, preview and send do not require an app update, ZIP, or restart.

## Gift notifications

In Settings → Notifications, turn on App Notifications and then Gifts. The server notifies only opted-in devices of the frozen campaign audience, after exactly one confirmed send. Old registrations start off; retries do not repeat the push. An APNs failure never undoes the gift. While Rivals is open, its existing alerts check carries the unread gift ID; it refreshes the save only for a new gift and waits until combat ends. Bringing Rivals forward or tapping the gift notification uses that same existing check. There is no new polling timer.
