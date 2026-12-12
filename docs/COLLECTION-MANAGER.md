# Collection Manager — v0.10.0 roadmap

## Phase 1 — inventory audit and keeper evidence (implemented)
- Explicit direct owner; deduplicated instance IDs across all recorded locations. Captured humans separately counted for Palbox occupancy, not classified. Guild-only/unowned/other-owner Pals cannot justify cleanup. Conflicting duplicate IDs and save warnings pause duplicate suggestions.
- Manual optional Palbox capacity; recorded occupancy is not authoritative game capacity. Location and species counts, one status per Pal, overlapping roles, exact instance drilldown and shared manual reservation.
- Seed the existing species role and condensation keeper-core logic with deployed, manually protected, named, invested, special, unknown and collection representatives, sole trait carriers (including negative or unknown), and a configurable strongest-baseline Palbox reserve (default 20, range 0–100).
- Only ordinary unranked Palbox copies classified safe by the existing keeper-core algorithm and whose recorded traits and equipped moves remain covered by retained same-species peers qualify as reviewable duplicates. This is not permission to consume, sell or butcher. Preserve gender and IV ceilings via the core. Hidden upgrades and useful combinations may not be known.
- Exact item evidence, role/status/location/trait search and pagination; inventory classification recalculates on save refresh and reservation changes. No save writes. Session inputs reset when source or selected global player scope changes.

## Phase 2 — cross-system commitments
Read actual Base Planner plan and presets, derive workforce assignments without reusing instances across roles; inspect Solver saved-plan dependency data and expedition draft state. Expose missing/stale/unavailable commitments. Do not assume those plans are currently deployed. Add explicit reserve budgets by element, species and intended purpose. Persist owner/source-scoped commitments without conflating installations or worlds.

## Phase 3 — cleanup projects
Build reviewable same-species condensation budgets using current game rules and one recipient at a time; account for planned material allocations and keeper constraints. Offer storage-transfer review for duplicates and explicit hold/keep decisions; track manual capacity inputs and estimated slot recovery only after reviewed actions. No destructive save writes.

## Phase 4 — guided review and reconciliation
Step through exact candidate lists, show why every Pal is retained or flagged. Export a checklist; re-evaluate on save reload, distinguish disappeared, moved and changed instances; never infer an action merely from disappearance. Preserve plan dependencies and re-check all candidates before any irreversible game action.

## Phase 5 — integration, Windows smoke gate, and release
Regression coverage for simultaneous keeper coverage, direct ownership, cross-system conflicts, stale records, storage capacity, fail-closed errors, export/reload and existing feature compatibility. Test on real Windows save before signed draft publication.

## Phase 1 smoke
Load one real owner; compare recorded Palbox count to game, enter actual capacity. Check role overlap, species/variant representative, exact instance and location. Search a rare trait and inspect protected reasons. Toggle shared reservation and verify new keeper classification. Change source/owner, check fresh audit. Confirm warnings pause duplicate recommendations. Do not remove a Pal just to test this feature.
