# Online battle response performance, November 22, 2026

Report: signed-in play on Wi-Fi waits 2–3 seconds after a move tap, before narration or animation. Battle starts also feel slow.

Read-only live checks from the development Mac: five health requests returned HTTP 200 in 33–55 ms. Host load was 0.33/0.22/0.19 with about 2.75 GB available RAM and no swap used. These measurements do not establish the phone's latency or authenticated battle response time. Docker inspection requires interactive sudo; deployed code could not be read through this SSH account. No live accounts or battles were modified, and no backend was deployed/restarted.

Local isolated-account measurements found large uncompressed responses: six Pokémon ~35 KB per move; 100 ~438 KB; 500 ~2.15 MB; 1,000 ~4.29 MB. Three turns per collection size took ~4–72 ms on the development Mac, including fetch and JSON decode. These synthetic fixtures duplicate the starter with distinct IDs, so compression ratios and CPU time are not measurements of a real player's collection or the live host.

The backend now negotiates compression on authenticated game API responses using pinned Express compression middleware. Fast gzip and Brotli quality 1 limit compression work. Clients retain the complete authoritative JSON structure and standard HTTP decoding, including the installed iOS app. Identity-only clients remain supported. Authentication/token responses, public health and OTA routes remain outside compression; authenticated responses retain no-store and vary on Accept-Encoding. No battle mechanics, animation delays, client settings or artificial narration changed.

Regression evidence: a 100-Pokémon response was 433,401 bytes uncompressed, 10,164 gzip and 4,457 Brotli. Its move response was 10,980 gzip bytes. Decoded state matched identity responses except the expected observation timestamp; the compressed move advanced the authoritative turn and included move events/full collection. Invalid sessions remained unauthorized.

Deployment is still required for any live improvement. This source change requires installing the updated production dependencies from package-lock.json and restarting the game backend through the existing manual deployment procedure. It does not require a new IPA. Preserve persistent data and existing server environment. Actual phone improvement and the precise cause of the reported 2–3-second pause remain unverified until deployed and retested.

Validation complete: all 684 Node tests passed, production Vite build passed and git diff check passed. Existing pending UI changes remain included in the checkout. No native build, GitHub push, OTA publication or backend deployment occurred.
