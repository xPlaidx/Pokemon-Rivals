# Post-build-8 refinement

Implements the latest user list. Login/recovery/hosting remains paused; no new IPA is authorized by this list.

Core changes: 450ms native/Web Audio exit fade; persisted text/notification preferences; interruptible button press springs plus glass materials/palette battle commands; cleared move/party selection; first-touch Collection drag; explicit water/cave/rock/sand/indoor battle backgrounds and persisted method/location metadata; zero rewards on flee/forfeit, deferring entry bonuses to catch/defeat once; swipe-dismissable newest-first notices with independent oldest-first expiry and sprite level events; detailed mandatory reward dialogs and backdrop dismissal; dedicated single-tap Shiny Chain screen and diamond title; no Dex gender; grouped Home Bag.

Approved Settings: Slow/Normal/Fast/Instant, Normal default; notification 4.5/7.5/11-second duration and General/Level toggles; errors/unlocks/reward popups cannot be filtered out. Player-facing odds remain hidden. Idle chain protection is unchanged.

Verification underway: 71 unit/API tests pass and six new production touch flows pass. See BUILD-STATUS.md for final native/evidence state. No live account service restart/deployment.

## Final state

Completed. 71 unit/API tests, 18 production touch cases in one regression run plus two existing capture/landscape cases pass. Final native build and 1,114-file match pass; actual native music fade request is logged. See the post-build-8 BUILD-STATUS entry for detailed implementation, native QA and limits. No new IPA or hosted/account deployment.
