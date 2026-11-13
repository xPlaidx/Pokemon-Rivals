# Rivals online accounts and friends: proposed setup

Status: proposal, no external resources or deployments created. Email/password first is selected for the simplest initial setup; online work is explicitly the last focus. Apple sign-in does not replace hosting for game state or multiplayer.

## Recommended services

Use Supabase for authenticated identity, recovery and durable Postgres data, and Render for the existing Node/Express Gen III battle engine. Start with one authoritative battle service. Email/password with recovery is the recommendation; Apple can be added to the same identity layer. The user has no hosting set up yet.

Official references checked November 4, 2026:
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/auth/social-sign-in/auth-apple
- https://render.com/docs/deploy-node-express-app
- https://render.com/docs/websocket

## What needs to be configured

1. Create the Supabase project in the user's account. Enable the chosen sign-in providers, confirmed email, and production email delivery for signup/recovery. Configure the app's callback links and password-reset route. Apple sign-in also needs Apple provider configuration and native entitlement/capability work.
2. Store accounts by immutable authenticated user ID. Keep a separate unique public trainer username for friend discovery. Preserve Guest and Simulated saves locally, with no silent account merging.
3. Move account game saves to Postgres. Store friendship requests and accepted friendships by user ID, with explicit acceptance and removal. Keep emails private; friends search by trainer username.
4. Deploy the existing battle engine as a Node web service over HTTPS. Verify auth tokens server-side; never trust client inventories, teams, PP, turn results, reward prices or counts. Serialize room/battle state durably so a restart does not erase a match. Every turn must check both membership and version to avoid duplicate rewards/choices.
5. Begin with the existing room/challenge flow adapted to accepted friends. Add reconnect/resume and a clear pending-turn state. Use authenticated polling first if it keeps the implementation smaller; WebSockets can improve latency without changing battle authority.
6. Configure CORS for the actual browser/app origins. Build the native app with the real HTTPS VITE_API_URL and public auth configuration. Keep service/admin keys on the server. Validate recovery links on an actual iPhone.
7. Test two separate physical devices over separate networks: signup, recovery, friend request/acceptance, challenge, both turns, switching, disconnect/resume, forfeit and once-only rewards.

## Existing implementation and limits

The current server uses salted scrypt trainer-name/password accounts, SQLite, in-memory sessions and in-memory rooms. There is no email recovery. It supports authoritative two-client battles locally, but local testing is not internet deployment. The current native bundle has no hosted API URL. A native signup attempt now explains that online accounts are not connected rather than failing to decode a non-JSON response.

This update does not claim online signup, recovery or friend adding is live. The first online implementation will follow the user's sign-in choice. A concrete service configuration and any costs should be reviewed before resources are created. No backend has been deployed.

## Cost-first pilot, verified November 4

Start with Supabase Free and Render Free for a friends-only pilot. Render Free sleeps after 15 minutes without inbound traffic and can take about a minute to wake; local filesystem writes are ephemeral, so account/battle state must be in Postgres before deployment. Supabase Free has a 500 MB database allowance and pauses after a week of inactivity. Signup/recovery emails to friends need configured SMTP; the built-in sender is limited to project-team addresses and two messages per hour. These are pilot constraints, not a claim of an always-on production service at zero cost.

Sources: https://render.com/docs/free ; https://supabase.com/pricing ; https://supabase.com/docs/guides/auth/auth-smtp . No paid resources, external account creation or deployment authorized/performed yet. User requested setup help, but then explicitly moved login/online work to last.

## Paused by user

November 4: The user explicitly paused login work and will say when to move forward. Do not create/connect providers, implement auth migration or deploy hosting until that instruction is lifted. This proposal is saved for later; current work remains gameplay/UI/Home.
