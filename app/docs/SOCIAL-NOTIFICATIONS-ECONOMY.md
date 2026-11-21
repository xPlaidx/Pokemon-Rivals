# Friends, notifications, and economy review

Local source changes, November 20, 2026. Published version remains 1.0.14 (214). No IPA, native sync, GitHub update, OTA update, or backend deployment performed.

## Friend messaging

Persistent one-to-one text conversations are available only between mutually accepted friends. Friends and trainer cards open the conversation; battle controls allow messaging during PvP without advancing the turn. Conversations include unread indicators, in-app alerts, history pagination, and read acknowledgments. Text is escaped, limited to 500 Unicode characters, rate limited, and safely retried with an idempotency key. Account deletion removes messages and read cursors. New-message alerts are in-app; closed-app message push was not added. Deploy the matching server code before releasing this client.

## Notifications

Social listings are deduplicated and settings show one friend requests, battles, and messages category. Existing notification opt-outs remain respected. Natural party recovery schedules one local phone alert and produces one in-game full-party-healed alert, including foreground catch-up. Away or active-battle parties are excluded; quiet hours apply. Native delivery was tested through a mocked bridge, not a physical iPhone.

## Approved economy tuning

| Badges | Daily basic balls | Great balls | Ultra balls | Wild win money per level |
| --- | --- | --- | --- | --- |
| 0–2 | 10 | 0 | 0 | ₽2 |
| 3–5 | 15 | 3 | 0 | ₽4 |
| 6–7 | 20 | 5 | 3 after unlock | ₽6 |
| 8+ | 25 | 5 | 3 after unlock | ₽8 |

Great Balls cost ₽450 and Ultra Balls ₽900; basic balls remain ₽200. From three badges onward, catches pay half the wild win reward. Active and idle expedition results use the same rates. Gifts respect stock and reserved capacity and are once per UTC day without missed-day stacking. Existing inventory is preserved. Existing XP, catch probability, trainer payouts, and shiny rules are unchanged.

## Validation

596 full engine/API tests passed, including asset and audio audits. Three new browser checks and eight existing expedition/progression checks passed. Coverage includes mutual-friend access, battle messaging, lost-response retries, unread clearing, escaped text, account deletion, phone layouts, notification settings, healing scheduling and once-only foreground alerts. No native compilation was performed.

The social browser suite requires a disposable backend with its Vite proxy pointing to the same server. Set RIVALS_TEST_URL, RIVALS_SOCIAL_TEST_API (ending in /api/), and RIVALS_SOCIAL_TEST_DB (SQLite file); run npx playwright test tests/social-economy.spec.js --output=/private/tmp/rivals-social-results. It skips unless the disposable API and database are supplied.

Before-change files, SHA-256 manifest, source patch, logs, and screenshots are under work/social-economy-20261120/.
