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

## Phase 3 — single-station squad optimization
- Exact single-quota selection for supplied scores: select the strongest quota members first, then fill descending power. Minimum mode stops at the first feasible prefix reaching the requested target; maximum fills the chosen limit (up to 100). Infeasible outcomes are diagnostics, not valid squads. No modeled reward cap or rate yet.
- Require an explicit directly owned player inventory in multi-player scope. Default exclude party, base workers, other storage, shared breeding reservations and sole scoped trait carriers. Enabled protection data must be loaded before recommendations. Guild-only stock is never deployable. Unknown power/element excluded.
- Observations and manual holdouts are shared across Planner tabs for the mounted session; clear on save change. Busy expedition assignment is not detected. Hold out a proposed member to recompute. Verify real deployability and route unlock in-game.
- Smoke: pick a route, compare minimum and maximum modes, check quota and cap, hold out a member, confirm protection exclusions, try impossible quota and high target, change owner, verify observations survive tab toggles.

## Phase 4 — concurrent station planning
- Configure up to ten named station drafts (UI limit, not a world/game limit), one intended station per base, each with route, target, mode and 1–100 Pals. All share a chosen owner, safeguards, observations and manual holdouts. No actual station count, base identity or availability is inferred.
- Listed priority and scarce-element-first sequential strategies. Scarcity uses initial eligible matching count divided by quota, with unconstrained stations last and priority ties. Ready modeled allocations are disjoint by instance GUID; failed diagnostic candidates reserve nothing and may overlap other plans. No globally optimal assignment guarantee or actual game assignment.
- Station drafts and strategy survive Planner tab changes in the mounted session, reset on source change or exit. Safeguards/owner remain shared between squad and station tabs, but reset to defaults when leaving these tabs; no permanent saved station configuration yet.
- Smoke: configure repeated routes at two bases, check distinct ready members, compare both orders, change priority, test impossible quota and target, hold out a member globally, check shared protections and stale scores, switch tabs/source, and verify no save edits.

## Phase 5 — resource farming comparison
- Published sampled reward curve: https://palpedia.com/guides/expeditions (checked December 11, 2026); linear interpolation between sampled points, 10x cap before research. Not native curve extraction. Compare continuous reward midpoint × listed chance × interpolated multiplier per modeled hour. Effective research inputs manually entered, 0–35% each; no automatic research detection. Default 0%. No stack rounding, minimum-drop, grouped-roll, or downtime simulation.
- Compare independent single-station alternatives, cap-efficient minimum squad for best modeled multiplier. Only manually confirmed unlocked routes with modeled-ready squads and known reward chances rank by hourly proxy. Unknown aggregate World Tree chances remain unquantified. No claim of exact expected yield, global multi-station resource optimum, or game availability. Verify World Tree headcount in game: Palpedia reports any 20, while PalDB lists no required type; catalog currently models no element quota.
- Confirmations scoped to owner in the mounted shared squad/stations/farming panel; reset on source change or exit from shared panel. Add an eligible ranked alternative as a station draft with target and cap; recompute on transition to stations, not a fixed allocation. Other stations can change feasibility. Does not persist inputs or confirmations.
- Smoke: confirm known Crude Oil routes; verify order and research inputs, compare a capped squad against an underpowered one, ensure locked and grouped entries never rank, switch owner, transfer to station planner, and review duplicate-free allocation. Compare against in-game output before trusting estimates.

## Phase 6 — Expedition Army Builder
- Current 1.0 fresh-copy condensation costs 4, 8, 12, 24 (48 total), per https://palworld.sbs/guides/pal-condensation/ and https://www.palworld.tools/upgrades (1.0.5 references checked December 11, 2026). Old 116-copy ladder is obsolete. Partial progress and ranked material credit are not read or modeled.
- Filter by element and species, choose an eligible directly-owned Palbox recipient and higher rank; compare baseline before/after, required fresh copies, conservative existing material candidates and additional copies. Net owned baseline gain subtracts existing materials' baseline power only. No projected squad headcount or quota guarantee; hidden enhancements remain unknown.
- Army always uses default roster safeguards regardless of other Planner settings. Fodder requires existing condensation keeper-core safe classification, same species/direct owner, unranked non-Alpha Palbox location, no shared reservation, sole-carrier status, holdout, observed power or unknown estimate. All traits (including negative and unknown) and equipped moves on proposed material candidates must survive in non-material peers. This is conservative guidance, not a guarantee of no loss. One hypothetical project; proposals may overlap across independent projects. Review actual condenser preview and hidden upgrades before irreversible consumption.
- Missing fresh-copy budget opens one representative Solver species recipe with no required passives, switching to selected owner when necessary. No automatic solving, mass-production queue, save write or batch cost estimate.
- Smoke: select rank 2 to 4 (36 copies), check material exclusions and exact instance links, compare baseline net gain, change owner/element/species, inspect Solver handoff and no required passives. Validate against in-game condenser before use.
