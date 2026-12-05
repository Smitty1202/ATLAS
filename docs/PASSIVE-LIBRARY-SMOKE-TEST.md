# Passive Library smoke test

Use the Windows installer and a backed-up save. ATLAS only reads game saves.
- Open Passive Library, verify current catalog count and the active player scope.
- Compare an acquired trait's carrier list against Pal-dex; select a missing trait and verify the current and historical labels.
- Load another save; confirm separate discovery counts. Switch between All and named players; guild workers count in member scopes.
- Reload the original save, close/reopen ATLAS, and confirm observed traits and first-observed dates persist.
- In a disposable save, remove the last carrier in-game, save, and reload ATLAS. The current count falls, lifetime count stays, and the trait appears in Previously acquired. Reacquire it to confirm the status returns to Acquired with its original first-observed date.
- Confirm a preset containing a previously acquired trait without a current carrier still reports missing coverage.
- Confirm Inspect Pal and Open Solver carry the correct instance or selected offspring species and trait.
- Verify at a 1024x640 window and at normal resolution.

History begins at successful loads on this version. It is local per desktop installation, keyed by source path/sentinel and player scope, not a globally unique world ID. A renamed/moved directory or changed server connection may need a separate history; a different world replacing the same directory can reuse the old source history. Browser/fixture history is disabled because folder labels are not stable identity. Parser warnings may mean incomplete current counts. No automatic sync, import/export, historical reconstruction, or save writes.

## Trait protection
- Protect a carrier in Passive Library; switch to Base Planner and verify its manual reservation, then open Condensation Intelligence for that species and verify the protected reason. Remove the manual reservation from either view and recheck.
- Verify a sole carrier of any catalog trait, including negative ones, is protected in condensation even when location filters hide other peers. Acquiring a second distinct carrier removes the automatic sole-carrier reason but not a manual reservation.
- Toggle optional single-carrier workforce reservation; it must exclude sole carriers only while enabled, leaving manual reservations unchanged.
- Confirm Solver still sees manually protected stock. Protection is advisory and does not lock in-game Pals. Multiple individually safe or likely candidates may still create losses when removed together; review batch actions in-game.

## Acquisition intelligence
- Add a trait to the wishlist, then add the currently missing traits of a preset. Confirm deduplication, filter, acquired/missing counts, and persistence after restart. Acquired entries stay until manually removed.
- With a selected player scope, confirm guild-only workers are shown in the collection but cannot be pinned; direct-owned carriers can be pinned. Choose a different offspring species, pin a carrier, and open Solver. Verify the exact instance appears in PinPicker, and no solve runs automatically. Clear the pin and repeat.
- Check that loss of the selected carrier before handoff requires explicit clearing or another choice. Acquisition hints distinguish special tiers but are not exact source or probability tables.

## Integrated checks
- On a narrow window, select a trait near the end of the list; its details must be brought into view without scrolling past the entire catalog. Select the same trait again without losing the configured target or pin.
- With a live Solver pin, switch player scope or reload a save without the carrier. Solve and Add current target must be disabled until unavailable pins are explicitly cleared. Existing queued requests are unchanged and still validated by the backend.
- Run the full Base Planner confirmation smoke checklist as a regression check before public release.
