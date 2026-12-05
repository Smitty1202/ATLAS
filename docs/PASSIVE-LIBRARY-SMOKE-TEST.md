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
