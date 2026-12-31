# Public source snapshot — Main 5.11.0 (build 642)

Public-safe game source for the verified privately distributed iOS version. Main and Beta channels remain separate.

- App, server, shared rules, tests, project configuration and publicly reviewed static image assets are synchronized from the release source. Private server origin and feedback email are configurable through environment variables rather than embedded here.
- The public copy uses example addresses and synthetic test names. Configure VITE_API_URL and VITE_FEEDBACK_EMAIL for your own deployment.
- Owner-only provisioning/export options, administrative/deployment scripts, signed IPAs, local saves, SQLite databases, codes, credentials, and build output are excluded. Configure your own signing team, private infrastructure and environment before building.
- Existing media remain subject to their rights holders. This clean repository excludes audio recordings and signed installation artifacts. Historical release screenshots that could not be cleared for privacy are omitted; current release gallery screenshots are synthetic and available in the documentation.
- The signed, private app and its shared server are verified in the owner's release workflow; the public snapshot is not a reproduction of provisioning profiles or a deployable private installation package.
- [Current release information](../docs/CURRENT_RELEASE.md) · [Changelog](../CHANGELOG.md).

Current screened game source excludes any unverified captures, private host/configuration, signed app and all recordings. The release notes distinguish live Main and Beta features.

Main 5.9.0 promotes the previously screened Beta 5.8.6 code, plus consolidated release-tour metadata and native version settings. This source update is code and documentation only: no new media, installers, private configuration or deployment artifacts. The shared server remains 5.8.5 (632), while web now matches Main 5.9.0.

Main 5.10.0 promotes the previously screened Beta 5.9.1 code, plus consolidated release-tour metadata and native version settings. This release is code and documentation only: no new media, installers, private configuration or deployment artifacts. Shared server remains 5.8.5 (632); web matches Main 5.10.0.

Main 5.11.0 promotes the previously screened Beta 5.10.2 code, plus consolidated release-tour metadata and native version settings. This release is code and documentation only: no new media, installers, private configuration or deployment artifacts. Shared server remains 5.10.2 (640); web matches Main 5.11.0.
