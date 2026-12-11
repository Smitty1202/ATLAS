# Expedition Planner — reference catalog

Phase 1: offline reference and filtering. No version bump, save reader changes,
unlock inference, firepower estimate, squad allocation, or reward optimization.

## Data provenance

Reference checked December 11, 2026:
- https://paldb.cc/en/Pal_Expedition_Station (station requirements, route gates,
  raw reward tables).
- https://paldb.gg/expeditions/ (18 routes, September 15 extracted gate data).
- https://palworldcenter.com/game/expeditions (1.0.8 reported reward summary).

The catalog is a separately versioned factual transcription, not a claim that
ATLAS has extracted or validated the user's installed patch. Route IDs are
ATLAS-local stable keys. Normal/hard refer to boss unlock modes, not risk.
Verdant Hollow uses 25,000 (both PalDB references), not the conflicting 20,000
from Palworld Center. World Tree gem/relic repeats are collapsed to unique item
entries with reported per-listed-roll ranges; chance is null intentionally.
Other displayed chances are source-listed values, not independent roll models.
The 211 item-route entries are not 211 independent rolls. No reward rates,
research effects, maximum reward caps or probability simulations in Phase 1.

## Smoke check
- Open Expedition Planner without a save in desktop and browser.
- Verify 18 destinations, nine standard and nine hard boss routes.
- Search Crude Oil: Sakura, Feybreak, and hard Moonflower.
- Select World Tree Holy Water: two routes. Hard filter: one.
- Verify Dragon quota on Sunreach and its hard counterpart; no quota on World Tree.
- Try unmatched filters, reset, sort, and select different routes.
- Compare amounts and requirements in-game before using later allocation logic.
- No game save edits; no claims that a boss or expedition is unlocked.

## Next phases
1. Firepower intelligence with explicit unknown enhancements and manual observed
   firepower calibration; investigate native save fields before extending schema.
2. Element-constrained squad allocation, excluding active party, workers and
   reserved/sole trait carriers by default.
3. Multiple stations and unique allocation across planned squads.
4. Army builder, resource efficiency, integration and signed release.

## Phase 2 — firepower estimates
- Formula reference: https://paldb.cc/en/Firepower; baseline growth constants: https://palcodex.com/stat-calculator; enhancement caveats: https://palworld.wiki.gg/wiki/Pal_Stats. Sources are fan references, not an in-game validation.
- Use passive-free baseline stats, 5% stat increase per condensation star, and square rank multiplier; Alpha HP is approximated by a 20% increase to species HP coefficient. Actual alpha coefficients and rounding may differ. Soul, Trust, Awakening fields are not read; no claim of exactness or lower bound.
- Manual in-game individual expedition power overrides estimates for the current mounted view/session, survives tab toggles, and is cleared when save source changes or leaving Expedition Planner. Known stat fingerprint changes invalidate observations; unseen upgrades require manual recheck.
- Test scope, known and unknown species, filter/paging, exact instance links, one observed value, known rank/level changes, and switching save source. Compare baseline values against unenhanced Pals in-game before treating estimates as calibrated.
- Roster totals include all scoped stock, including base and party. No deployability, allocation, exact native enhancements, or reward estimates yet.
