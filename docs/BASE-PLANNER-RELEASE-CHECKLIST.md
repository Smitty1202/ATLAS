# Base Planner v0.7 release readiness

The four Bible templates are editable planning recommendations for Palworld v1.0.3
(research cutoff September 5, 2026). ATLAS is read-only with respect to game saves.

## Automated gate

- Frontend unit tests and production build.
- Catalog fixture integration test: every named Bible species and fixed preset
  resolves; round-trip all templates, generate workforce deficits and canonical
  Solver queue seeds, verify Cake supply links.
- The bundled fixtures were captured from game-data commands; they are not a
  substitute for the installed desktop's current data pack.

## Desktop smoke test (manual; not yet performed for this milestone)

1. Open Base Planner without a save; load each 6/10-base template; confirm 60/100
   active slots, eight flexible breeding slots, and separate rotation reserves.
2. Edit base, worker, and capacity; check capacity warning, construction checklist,
   resource tags and manual counts; distinguish blank (unknown) from zero.
3. Export plan JSON, reload ATLAS, confirm persistence; import into another
   installation and confirm the same edited plan. On Windows, verify the native
   confirmation appears when replacing templates, importing, starting a blank
   plan, removing a base, changing suggested resource tags, and replacing the
   Solver queue. Cancel must preserve the prior data; accept must apply once.
   Neither response may produce a background-task failure toast.
4. Install Bible preset pack; open Solver and apply WT-W24. Verify Demon’s Hand
   appears using catalog spelling. Import a straight-apostrophe version of the
   same preset; confirm it does not create a duplicate or overwrite custom traits.
5. Load a real save, select player scope, inspect proposed unique worker candidates,
   protect/unprotect one, toggle party inclusion, and filter by base. Confirm
   trait readiness is independent of condensation rank; restart and recheck protection.
6. Open a missing worker in Solver and inspect species and full required traits.
   Select grouped projects, confirm queue replacement, review desired quantities,
   solve one representative recipe and verify the result. Existing Pal-dex queue
   still auto-solves. Check actual save refresh updates procurement.
7. Confirm Ranch and Breeding Farm warnings respond to recorded counts. Verify
   removing a Cake supplier updates the breeding-base dependency.
8. Check navigation and layout at normal desktop and reduced window widths.

## Known scope boundaries

One global locally saved empire, manual infrastructure and resource tags; no
physical designer, save-detected structures, reserve-pool allocation, individual
Handbook/Soul verification, or batch breeding effort estimates. Proposed staffing
does not deploy Pals. Trait readiness does not certify job suitability or full
finishing upgrades. Solver quantities are metadata only. Protected Pals are
excluded from planner allocation, not from breeding eligibility. Manual desktop
smoke and release security gate must precede publication. Do not bypass Defender
detections. See docs/UPDATER.md for the signed draft-release workflow.
