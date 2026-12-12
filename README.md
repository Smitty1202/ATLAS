# Smitty's ATLAS

**Advanced Tracking, Location, Analysis & Statistics.**

Smitty's ATLAS is a Palworld companion and save-analysis application. It reads
your actual Palworld save and solves optimal breeding paths from the pals you
already own - accounting for passives, IVs, cakes, boosters, and time estimates
- so you get a concrete, do-this-next plan instead of a generic breeding chart.
Around the solver it wraps a full pal-dex, a world map with fog-of-war
reconstructed from your save, a palbox inspector, and an IV lab. Your save is
opened **read-only**; ATLAS never writes Palworld save files.

| Field | Value |
|---|---|
| Product | Smitty's ATLAS |
| Expansion | Advanced Tracking, Location, Analysis & Statistics |
| Current version | 0.10.0 |
| Repository | <https://github.com/Smitty1202/ATLAS> |
| Imported baseline | Pal Lab v1.10.1 (`e21ec37f643e2ca913cbf2de4f5898bc5fef70d5`) |

ATLAS is derived from **Pal Lab** by **Wire15** and continues development under
the terms of the MIT License. The original Pal Lab MIT attribution remains in
[`LICENSE`](LICENSE). Wire15 does not endorse, maintain, support, or otherwise
take responsibility for ATLAS.

Run ATLAS as a **Windows desktop app** with a live save watcher, or build the
same UI as a browser app. The web deployment target for ATLAS is
[`atlas.pages.dev`](https://atlas.pages.dev).

## Screenshots

| Solver | Palbox |
|---|---|
| ![Breeding solver](docs/screenshots/solver.png) | ![Palbox inspector](docs/screenshots/palbox.png) |

| World map | Pal-dex |
|---|---|
| ![World map](docs/screenshots/map.png) | ![Pal-dex](docs/screenshots/dex.png) |

## Features

**Collection Manager**
- Direct-owner recorded Palbox occupancy, optional manual capacity, searchable
  exact instances, species/variant coverage and overlapping role evidence.
- Conservative keeper core protects recorded traits, moves, IV/gender coverage,
  named/special/invested copies, deployed Pals and shared manual reservations.
- Protect exact saved and live breeding dependencies, queue pins, proposed
  workforce/reserve matches and explicitly saved successful station allocations.
- Additional distinct species/element reserves and a general baseline power
  reserve; report shortages without implying live assignments.
- Review exact same-species condensation materials and dimensional-storage
  transfers with no double counting, one recipient at a time, manual free space.
- Save local guided checklists, re-evaluate current evidence, export review text
  and report observed occupancy changes without inferring action completion.
- No automatic removal or save writes. Failed/partial audits pause review;
  verify real capacity, active assignments, hidden upgrades and game rules.
  See [Collection Manager and Windows smoke gate](docs/COLLECTION-MANAGER.md).

**Expedition Planner**
- Offline, versioned reference library: 18 destinations, 76 reward items,
  searchable boss gates, firepower, durations, elemental and headcount requirements.
- Save-aware firepower rankings with baseline level, IV, species, condensation
  and approximate Alpha effects; session-only manual observed-power overrides.
- Minimum deployment and maximum firepower squads from a single owner's
  protected roster, with exact instance selection, quotas and explicit shortfalls.
- Concurrent planning for up to ten named stations, adjustable priority and
  scarce-element-first ordering; successful modeled squads never reuse a Pal.
- Resource farming comparisons for manually confirmed routes, using sampled
  reward multipliers, manual research adjustments and estimated hourly yields;
  forward a chosen route to Multi-Station Planner for fresh allocation.
- Army Builder: current 1.0 fresh-copy condensation budgets, conservative
  material candidates, projected net baseline power, and a representative
  missing-copy breeding recipe handoff to Solver.
- Plans are advisory, session-local, and read-only. Hidden enhancements,
  live expedition assignment and unlock detection, exact loot rounding and
  persistent station drafts are not implemented; explicit successful station
  snapshots can be saved for Collection Manager protection. Multi-station allocation is
  heuristic, not a global optimum. Verify against the game before deployment
  or irreversible condensation. See [reference and smoke gate](docs/EXPEDITION-PLANNER.md).

**Passive Library**
- Browse the Pal-facing trait catalog by name, effect, rank, special tier,
  current ownership and single-carrier status.
- Inspect exact carriers in the active save/player/guild scope, including
  locations and other passives; open individual Pals in Pal-dex.
- Track current collection coverage and desktop discovery history, including
  previously acquired traits and first-observed dates from this version onward.
- Check named and Bible preset coverage, build a persistent acquisition wishlist,
  and add a preset's missing traits in one click.
- Open Solver with a selected offspring species and trait, optionally pinning
  a directly eligible carrier. Unavailable active pins require review.
- Preserve sole trait carriers in Condensation Intelligence and share manual
  breeding stock reservations with Base Planner. Optional sole-carrier exclusion
  for workforce planning is off by default.
- History is local per installation and save source/player scope, not a universal
  world identity or synchronized account. Collection/protection recommendations
  are advisory, not game locks. See the
  [Passive Library smoke checklist](docs/PASSIVE-LIBRARY-SMOKE-TEST.md).

**Base Planner**
- Four customizable empire templates from the Base Building & Breeding Bible
  v1.0.3 Rev1, plus custom plans. Edit worker targets, capacity, reserve pools,
  construction checklists and resource dependencies; persist locally or transfer
  as JSON between installations.
- Save-aware workforce matching assigns each owned Pal at most once across the
  planned active roster. Protect breeding stock, review missing traits, and
  filter by base. Proposed assignments never change the save.
- Group workforce deficits into procurement projects and prepare Solver queues
  with requested quantities. Recipe estimates do not include mass-production costs.
- Manual logistics diagnostics for Ranches, Breeding Farms, local power, welfare,
  and efficiency structures. No automatic building or inventory detection.
- Eight optional Bible passive presets; named custom presets remain reusable in
  Solver. See the [Base Planner release checklist](docs/BASE-PLANNER-RELEASE-CHECKLIST.md).

**Breeding solver**
- Optimal breeding paths from the pals you own, factoring passives, IVs, cakes,
  boosters, and time estimates. Probability model validated against palcalc's
  numeric test oracles.
- **Plan graph** (pannable/zoomable breeding-bracket flowchart) or **list**
  view, with rich per-step hover cards (odds, expected eggs, time, IV gates).
- **Multi-target queue** - plan several goals at once; later targets reuse the
  bred pals from earlier plans.
- Share and revisit: **PNG export**, copyable **plan codes**, and a **history**
  drawer of past solves.
- **No-path diagnostics** - when a target is unreachable, it tells you why
  instead of failing silently.
- **Surgery-table + gender-reverser cost options** - let the solver relax
  gender constraints via terminal implants; special lottery-tier passives
  (World-Tree, Rainbow) are correctly refused, and exact plans still win ties.
- **Honest mutations card** - mutations are ~1%/egg (code-verified), but the
  outcome pools are not publicly decoded, so ATLAS says so rather than
  inventing odds.

**Save Inspector** - party, palbox, dimensional storage, global storage, and
cages, scoped per player.

**IV Lab** - inspect and compare individual values across your pals, and breed
for stat thresholds with best-donor rankings, cake floors, and the same no-path
diagnostics and session persistence as the solver.

**Pal-dex**
- Full species reference with **reverse breeding** (which parents produce a
  given child), drops, moves, active/partner skills, and deep filters.
- **Partner-skills tab** - all 299 partner skills with per-rank values.
- **Collection mode** - annotates each species as owned, breedable-in-k-steps
  (BFS min-steps reachability), or catch-only, with a **"breed missing"** queue.

**World Map** - fast-travel points, effigies, alphas, bounties, towers, and
bases, plus **spawn search**; fog-of-war is reconstructed from your save.

**Plan tracking (desktop)** - saved plans auto-check their steps as you breed
in-game: node status badges, progress %, and stale-parent warnings driven by the
live save watcher.

**Breeding setup** - boosters (auto-detected at your real condensation rank),
cakes, lab research (incubation acceleration), and egg-hatch time scanned from
your world options, all composing into the solver's effort math.

## Desktop vs Web

Both run the same Rust solver - the desktop app natively, the web app compiled
to WebAssembly and driven through a Web Worker. The differences:

| | Desktop (Windows) | Web ([atlas.pages.dev](https://atlas.pages.dev)) |
|---|---|---|
| Install | Installer from [GitHub Releases](https://github.com/Smitty1202/ATLAS/releases) when published | None - open the link |
| Save loading | Auto-detect, or point at your save folder | Drag-drop or folder picker |
| **Live save watcher** | Supported: auto-refresh + plan tracking | Not available |
| Privacy | Local app | Parsed 100% client-side - your save never leaves your device |
| Save remembrance | Recent-saves profiles | Restore on revisit in all browsers (live folder handle on Chromium, plus a universal IndexedDB byte snapshot) |

On the web, Chromium blocks folder pickers inside `AppData` - use drag-drop or
the classic-dialog escape hatch instead. ATLAS offers both and remembers your
picker location.

## Getting Started

### Web

Open **[atlas.pages.dev](https://atlas.pages.dev)** once the ATLAS web
deployment is available and drop your world save folder onto the page (see the
save-location note below). Nothing is uploaded; your save is parsed in the
browser. Revisit later and click **Restore** to reload the last save.

### Desktop

1. Download the latest **installer** or **portable ZIP** from the
   [ATLAS Releases](https://github.com/Smitty1202/ATLAS/releases) page once a
   release is published.
2. Launch Smitty's ATLAS and point it at your Palworld save, or let it
   auto-detect the save.

**Windows security note:** Community installers may lack Windows Authenticode
signing; Tauri updater signatures are a separate verification mechanism. Download
only from the official repository, verify the published SHA-256 digest, scan
with Microsoft Defender and review any security warnings before installing.
Do not bypass malware detections. See [updater documentation](docs/UPDATER.md).

### Where is my save?

Palworld world saves live in a folder like:

```text
%LOCALAPPDATA%\Pal\Saved\SaveGames\<steam-id>\<world-id>\
```

Point the desktop app at it, or drop that world folder onto the web app.

### Supported saves

| Save type | Status |
|---|---|
| Steam (local co-op) | Supported |
| Dedicated server (local files) | Supported |
| Dedicated server (remote, SFTP) | Built in - live over SSH (desktop) |
| Xbox / Game Pass (PC) | Built in - no conversion needed |

**Xbox / Game Pass:** desktop app -> **Xbox / Game Pass** button on the load
screen - it finds the Game Pass save store on your PC and reads it directly
(read-only, nothing is written). On the web app, drop the store folder itself:

```text
%LOCALAPPDATA%\Packages\PocketpairInc.Palworld_ad4psfrxyesvt\SystemAppData\wgs
```

Chunked (CNK) saves are decoded natively. Xbox **console** saves must still
reach your PC first by opening the world once in the PC Game Pass app so it
syncs.

**Dedicated servers over SFTP:** desktop app -> **Dedicated server (SFTP)**
button on the load screen. ATLAS connects over SSH, scans for worlds, and loads
yours live - then polls for changes every 60s so the roster stays current while
you play. Read-only: nothing is ever written to the server. Password or key-file
auth; the host fingerprint is pinned on first connect and passwords are never
stored unless you explicitly opt into the OS credential vault.

## What's New

ATLAS **0.10.0** introduces Collection Manager: recorded inventory audit,
cross-system keeper protection, configurable reserve targets, exact cleanup
projects, and persistent guided checklists that reconcile against refreshed
save evidence. See the [Collection Manager documentation](docs/COLLECTION-MANAGER.md)
for limitations and the Windows smoke gate.

Older entries in [`CHANGELOG.md`](CHANGELOG.md) are inherited Pal Lab release
history from the imported upstream baseline and remain historically accurate.

## Building From Source

Prerequisites: **Rust (stable)** and **[Bun](https://bun.sh)**.

```sh
# Rust workspace tests (solver, save parser, data model)
cargo test

# Frontend tests and production bundle
cd app
bun install
bun test
bun run build

# Build the desktop app
bun run tauri build
```

## License

- Smitty's ATLAS is distributed under the **MIT License** - see
  [`LICENSE`](LICENSE).
- ATLAS is derived from Pal Lab by Wire15. The inherited MIT notice, including
  `Copyright (c) 2026 Wire15`, remains intact and covers inherited Pal Lab code.
- The **`pal-data`** and **`pal-solver`** crates each also carry their own MIT
  `LICENSE` for standalone reuse. Full third-party attribution is in
  [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).

## Credits

- **[Wire15/Pal Lab](https://github.com/Wire15/pal-lab)** - original upstream
  application imported as the ATLAS baseline under the MIT License.
- **[tylercamp/palcalc](https://github.com/tylercamp/palcalc)** - pioneered the
  save-aware Palworld breeding-planner niche, and provides the MIT-licensed
  breeding data files and probability test oracles ATLAS builds on.
- **[oozextract](https://github.com/lvlvllvlvllvlvl/oozextract)** - the
  MIT-licensed pure-Rust Oodle Kraken decompressor that reads compressed save
  payloads.
- **[cheahjs/palworld-save-tools](https://github.com/cheahjs/palworld-save-tools)**
  - the reference documentation for the GVAS / `Level.sav` binary format.
- **[Pocketpair, Inc.](https://www.pocketpair.jp/)** - for Palworld.

See [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) for full attribution and
license texts.

## Disclaimer

Unofficial fan tool. Palworld is © Pocketpair, Inc. Not affiliated with or
endorsed by Pocketpair.

## Support

If ATLAS is useful, **star the repo** and file bugs or requests via
[GitHub Issues](https://github.com/Smitty1202/ATLAS/issues).
