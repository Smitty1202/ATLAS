import { useEffect, useMemo, useState } from "react";
import { useAppState } from "../state";
import { invoke } from "../lib/tauri";
import {
  isAlpha,
  type ContainerKind,
  type NamedEntry,
  type OwnedPal,
  type PassiveEntry,
} from "../lib/types";
import { containerLabel, genderView, ivBand, QUALITY_TEXT } from "../lib/ui";
import { PalIcon, Tag } from "../components/primitives";
import {
  CondenseBadge,
  IntelPassiveStrip,
  RecommendationSummary,
} from "./pal-intelligence/instance-intel";
import { SpeciesRoleSummary } from "./pal-intelligence/species-role-summary";
import { CondensationSummaryPanel } from "./pal-intelligence/condensation-summary";
import { RosterIntelligencePanel } from "./pal-intelligence/roster-intelligence-panel";
import { hexGuid } from "../components/palbox/selectors";
import { collectionProtections } from "../lib/trait-protection";
import { readReservations } from "../lib/base-workforce";
import { buildIvLabHandoff, buildSolverHandoff } from "../lib/tool-handoff";
import {
  applyIntelInstanceFilters,
  buildIntelGroups,
  filterIntelGroups,
  scopedIntelPals,
  sortIntelGroups,
  sortIntelInstances,
  type IntelInstanceSortKey,
  type IntelLocationFilter,
  type IntelSortKey,
  type IntelSpecialFilter,
  type IntelSpeciesGroup,
} from "./pal-intelligence/selectors";

const LOCATION_OPTIONS: Array<[IntelLocationFilter, string]> = [
  ["all", "All locations"],
  ["Party", "Party"],
  ["Palbox", "Palbox"],
  ["Base", "Base"],
  ["ViewingCage", "Viewing cage"],
  ["GlobalPalStorage", "Global storage"],
  ["DimensionalPalStorage", "Dimensional storage"],
  ["Unknown", "Unknown"],
];

const SPECIAL_OPTIONS: Array<[IntelSpecialFilter, string]> = [
  ["all", "All Pals"],
  ["alpha", "Alpha / rare"],
  ["lucky", "Lucky / rare"],
  ["boss", "Field-boss origin"],
];

const SORT_OPTIONS: Array<[IntelSortKey, string]> = [
  ["count", "Most duplicates"],
  ["name", "Species name"],
  ["level", "Highest level"],
  ["iv", "Best IV average"],
];

const INSTANCE_SORT_OPTIONS: Array<[IntelInstanceSortKey, string]> = [
  ["iv", "Best IV"],
  ["level", "Highest level"],
  ["location", "Location"],
  ["rank", "Highest rank"],
  ["alpha", "Alpha first"],
];

const PASSIVE_PREVIEW_COUNT = 12;

function ivAverage(pal: OwnedPal): number {
  return Math.round((pal.ivs.hp + pal.ivs.attack + pal.ivs.defense) / 3);
}

function Range({ label, range }: { label: string; range: [number, number] }) {
  const topBand = ivBand(range[1]);
  return (
    <div className="rounded-md border border-line bg-raised/50 px-3 py-2">
      <div className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">{label}</div>
      <div className={`mt-1 font-mono text-sm font-semibold tabular-nums ${QUALITY_TEXT[topBand]}`}>
        {range[0] === range[1] ? range[0] : `${range[0]}–${range[1]}`}
      </div>
    </div>
  );
}

function ownerLabelForPal(
  pal: OwnedPal,
  playerNames: ReadonlyMap<string, string>,
  baseNames: ReadonlyMap<string, string>,
): string {
  if (pal.owner_player_uid) {
    const uid = hexGuid(pal.owner_player_uid);
    return playerNames.get(uid) ?? uid.slice(0, 8);
  }
  if (pal.container_kind === "Base" && pal.container_id) {
    const id = hexGuid(pal.container_id);
    return baseNames.get(id) ?? "Guild base";
  }
  return "Unassigned";
}

function SpeciesRow({
  group,
  selected,
  passiveNames,
  onSelect,
}: {
  group: IntelSpeciesGroup;
  selected: boolean;
  passiveNames: ReadonlyMap<string, string>;
  onSelect: () => void;
}) {
  const topPassives = group.passives.slice(0, 3);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full border-b border-line-soft px-4 py-3 text-left transition-colors ${
        selected ? "border-l-2 border-l-amber bg-hover" : "border-l-2 border-l-transparent hover:bg-panel/70"
      }`}
    >
      <div className="flex items-center gap-3">
        <PalIcon id={group.species_id} name={group.name} size={42} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate font-medium text-ink">{group.name}</span>
            {group.alpha_count > 0 && <Tag tone="boss">{group.alpha_count} Alpha</Tag>}
            {group.boss_count > 0 && <Tag>{group.boss_count} Boss</Tag>}
            {group.lucky_count > 0 && <Tag>{group.lucky_count} Lucky</Tag>}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-ink-faint">
            <span>{group.count} owned</span>
            <span>Lv {group.level_min === group.level_max ? group.level_max : `${group.level_min}–${group.level_max}`}</span>
            <span>best IV {group.best_iv_average}</span>
            {group.rank_max > 0 && <span className="text-amber">{"★".repeat(group.rank_max)}</span>}
          </div>
          {topPassives.length > 0 && (
            <div className="mt-1.5 flex min-w-0 gap-1 overflow-hidden">
              {topPassives.map((passive) => (
                <span
                  key={passive.id}
                  className="truncate rounded bg-raised px-1.5 py-0.5 text-[10px] text-ink-dim"
                  title={`${passiveNames.get(passive.id) ?? passive.id} × ${passive.count}`}
                >
                  {passiveNames.get(passive.id) ?? passive.id} ×{passive.count}
                </span>
              ))}
            </div>
          )}
        </div>
        <span className="font-display text-2xl font-bold tabular-nums text-amber">{group.count}</span>
      </div>
    </button>
  );
}

function InstanceRow({
  pal,
  peers,
  passiveRows,
  ownerLabel,
  onOpenDex,
  onOpenIvLab,
}: {
  pal: OwnedPal;
  peers: OwnedPal[];
  passiveRows: ReadonlyMap<string, PassiveEntry>;
  ownerLabel: string;
  onOpenDex: () => void;
  onOpenIvLab: () => void;
}) {
  const gender = genderView(pal.gender);
  const avg = ivAverage(pal);
  return (
    <div className="border-b border-line-soft px-4 py-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-ink">
              {pal.nickname ? <>“{pal.nickname}” <span className="text-ink-faint">— Lv {pal.level}</span></> : `Level ${pal.level}`}
            </span>
            <span className={gender.className} title={gender.label}>{gender.glyph}</span>
            {isAlpha(pal) && <Tag tone="boss">Alpha</Tag>}
            {pal.is_lucky && <Tag>Lucky</Tag>}
            {pal.is_boss && <Tag>Field boss</Tag>}
            {pal.rank > 0 && <span className="font-mono text-[11px] text-amber">{"★".repeat(pal.rank)}</span>}
          </div>
          <RecommendationSummary pal={pal} peers={peers} passiveRows={passiveRows} />
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-ink-faint">
            <CondenseBadge rank={pal.rank} />
            <span>IV avg <span className={QUALITY_TEXT[ivBand(avg)]}>{avg}</span></span>
            <span>HP <span className={QUALITY_TEXT[ivBand(pal.ivs.hp)]}>{pal.ivs.hp}</span></span>
            <span>ATK <span className={QUALITY_TEXT[ivBand(pal.ivs.attack)]}>{pal.ivs.attack}</span></span>
            <span>DEF <span className={QUALITY_TEXT[ivBand(pal.ivs.defense)]}>{pal.ivs.defense}</span></span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Tag>{containerLabel(pal.container_kind)}</Tag>
            <span className="text-[11px] text-ink-faint">{ownerLabel}</span>
          </div>
          {pal.passives.length > 0 && (
            <div className="mt-2 grid gap-1 sm:grid-cols-2 xl:grid-cols-3">
              {pal.passives.map((passive, index) => (
                <IntelPassiveStrip
                  key={`${passive}-${index}`}
                  id={passive}
                  passiveRows={passiveRows}
                />
              ))}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <button
            type="button"
            onClick={onOpenIvLab}
            className="rounded-md border border-amber/35 bg-amber/5 px-2.5 py-1.5 text-[11px] font-medium text-amber transition-colors hover:bg-amber/10"
          >
            IV Lab
          </button>
          <button
            type="button"
            onClick={onOpenDex}
            className="rounded-md border border-line bg-raised px-2.5 py-1.5 text-[11px] font-medium text-ink-dim transition-colors hover:border-amber/40 hover:text-ink"
          >
            Pal-dex
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PalIntelligence() {
  const { saveSummary, saveLoading, saveError, playerScope, requestDex, requestToolHandoff } = useAppState();
  const [speciesNames, setSpeciesNames] = useState<Map<string, string>>(new Map());
  const [passiveNames, setPassiveNames] = useState<Map<string, string>>(new Map());
  const [passiveRows, setPassiveRows] = useState<Map<string, PassiveEntry>>(new Map());
  const [reservations]=useState(()=>{try{return {ids:new Set(readReservations()),error:""};}catch(e){return {ids:new Set<string>(),error:"Breeding stock protection could not be read: "+String(e)};}});
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState<IntelLocationFilter>("all");
  const [special, setSpecial] = useState<IntelSpecialFilter>("all");
  const [sortKey, setSortKey] = useState<IntelSortKey>("count");
  const [instanceSortKey, setInstanceSortKey] = useState<IntelInstanceSortKey>("iv");
  const [selectedSpecies, setSelectedSpecies] = useState<string | null>(null);
  const [showAllPassives, setShowAllPassives] = useState(false);
  const [mode, setMode] = useState<"inventory" | "roster">("inventory");

  useEffect(() => {
    invoke<NamedEntry[]>("list_species")
      .then((rows) => setSpeciesNames(new Map(rows.map((row) => [row.id, row.name]))))
      .catch(() => {});
    invoke<PassiveEntry[]>("list_passives")
      .then((rows) => {
        setPassiveNames(new Map(rows.map((row) => [row.id, row.name])));
        setPassiveRows(new Map(rows.map((row) => [row.id, row])));
      })
      .catch(() => {});
  }, []);

  const scoped = useMemo(
    () => (saveSummary ? scopedIntelPals(saveSummary, playerScope) : []),
    [saveSummary, playerScope],
  );

  const protection=useMemo(()=>collectionProtections(scoped,passiveRows,reservations.ids),[scoped,passiveRows,reservations]);
  const groups = useMemo(() => {
    const filteredInstances = applyIntelInstanceFilters(scoped, { location, special });
    const grouped = buildIntelGroups(filteredInstances, speciesNames);
    const searched = filterIntelGroups(grouped, search, passiveNames);
    return sortIntelGroups(searched, sortKey);
  }, [scoped, location, special, speciesNames, search, passiveNames, sortKey]);

  const visibleInstances = useMemo(
    () => groups.reduce((sum, group) => sum + group.count, 0),
    [groups],
  );

  useEffect(() => {
    if (groups.length === 0) {
      setSelectedSpecies(null);
      return;
    }
    if (!selectedSpecies || !groups.some((group) => group.species_id === selectedSpecies)) {
      setSelectedSpecies(groups[0].species_id);
    }
  }, [groups, selectedSpecies]);

  useEffect(() => {
    setShowAllPassives(false);
  }, [selectedSpecies]);

  const selected = groups.find((group) => group.species_id === selectedSpecies) ?? null;
  const condensationPeers=useMemo(()=>{
    const distinct=new Map<string,OwnedPal>();
    for(const p of scoped)if(p.character_id===selectedSpecies&&!distinct.has(hexGuid(p.instance_id)))distinct.set(hexGuid(p.instance_id),p);
    return [...distinct.values()];
  },[scoped,selectedSpecies]);

  const playerNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const player of saveSummary?.players ?? []) map.set(player.uid, player.name || player.uid.slice(0, 8));
    return map;
  }, [saveSummary]);

  const baseNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const base of saveSummary?.bases ?? []) {
      map.set(base.container_id, base.guild_name ? `${base.guild_name} base` : "Guild base");
    }
    return map;
  }, [saveSummary]);

  const selectedInstances = useMemo(
    () => (selected ? sortIntelInstances(selected.instances, instanceSortKey) : []),
    [selected, instanceSortKey],
  );

  function handoffSubject(group: IntelSpeciesGroup, pal?: OwnedPal) {
    return {
      speciesId: group.species_id,
      speciesName: group.name,
      ...(pal
        ? {
            instanceId: hexGuid(pal.instance_id),
            instanceLabel: pal.nickname ? `“${pal.nickname}”` : `Level ${pal.level}`,
          }
        : {}),
    };
  }

  function openSolver(
    group: IntelSpeciesGroup,
    requiredPassives: string[] = [],
    reason = "Selected species from Pal Intelligence.",
    pal?: OwnedPal,
  ) {
    const handoff = buildSolverHandoff(handoffSubject(group, pal), {
      requiredPassives,
      reason,
    });
    if (handoff) requestToolHandoff(handoff);
  }

  function openIvLab(group: IntelSpeciesGroup, pal?: OwnedPal) {
    const handoff = buildIvLabHandoff(handoffSubject(group, pal), {
      suggestedIvs: {
        hp: group.iv_ranges.hp[1],
        attack: group.iv_ranges.attack[1],
        defense: group.iv_ranges.defense[1],
      },
      reason: pal
        ? "Opened from this owned instance. Species-best owned IV floors are available as an explicit suggestion."
        : "Opened for this species. Species-best owned IV floors are available as an explicit suggestion.",
    });
    if (handoff) requestToolHandoff(handoff);
  }

  const ownerDistribution = useMemo(() => {
    if (!selected) return [];
    const counts = new Map<string, number>();
    for (const pal of selected.instances) {
      const label = ownerLabelForPal(pal, playerNames, baseNames);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [selected, playerNames, baseNames]);

  if (saveLoading && !saveSummary) {
    return <div className="flex h-full items-center justify-center text-sm text-ink-faint">Reading Pal population…</div>;
  }

  if (!saveSummary) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <div className="max-w-md rounded-lg border border-line bg-panel p-6 text-center">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-amber">Pal Intelligence</div>
          <h1 className="mt-1 font-display text-xl font-bold text-ink">Load a save to inspect your Pal population</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-faint">ATLAS groups the real owned-Pal records from your save. Nothing is modified.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden bg-abyss">
      <header className="shrink-0 border-b border-line px-6 py-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-amber">Pal Intelligence</div>
            <h1 className="mt-0.5 font-display text-xl font-bold tracking-wide text-ink">
              {mode === "roster" ? "Roster Intelligence" : "Owned Pal Inventory"}
            </h1>
            <p className="mt-1 text-[12px] text-ink-faint">
              {mode === "roster"
                ? "Best owned options across your active roster, with every recommendation backed by visible role evidence."
                : "Species-first inventory with every aggregate traceable to the exact save records."}
            </p>
          </div>
          <div className="text-right font-mono text-[10px] uppercase tracking-wider text-ink-faint">
            {mode === "roster" ? (
              <>
                <div><span className="text-amber">4</span> roster roles</div>
                <div><span className="text-ink-dim">{scoped.length}</span> scoped Pals</div>
              </>
            ) : (
              <>
                <div><span className="text-amber">{groups.length}</span> species shown</div>
                <div><span className="text-ink-dim">{visibleInstances}</span> / {scoped.length} Pals</div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex shrink-0 gap-2 border-b border-line bg-panel/30 px-6 py-2.5">
        <button
          type="button"
          onClick={() => setMode("inventory")}
          className={`rounded-md border px-3 py-1.5 text-[11px] font-medium transition-colors ${
            mode === "inventory"
              ? "border-amber/40 bg-amber/10 text-amber"
              : "border-line bg-raised text-ink-faint hover:border-amber/30 hover:text-ink"
          }`}
        >
          Inventory
        </button>
        <button
          type="button"
          onClick={() => setMode("roster")}
          className={`rounded-md border px-3 py-1.5 text-[11px] font-medium transition-colors ${
            mode === "roster"
              ? "border-amber/40 bg-amber/10 text-amber"
              : "border-line bg-raised text-ink-faint hover:border-amber/30 hover:text-ink"
          }`}
        >
          Roster Intelligence
        </button>
      </div>

      <div className={`${mode === "roster" ? "hidden " : ""}grid shrink-0 grid-cols-[minmax(240px,1.5fr)_repeat(3,minmax(145px,0.6fr))] gap-2 border-b border-line bg-panel/40 px-6 py-3`}>
        <input
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          placeholder="Search species, nickname, or passive…"
          className="min-w-0 rounded-md border border-line bg-raised px-3 py-2 text-[13px] text-ink outline-none placeholder:text-ink-faint focus:border-amber/50"
        />
        <select value={location} onChange={(event) => setLocation(event.currentTarget.value as IntelLocationFilter)} className="rounded-md border border-line bg-raised px-2.5 py-2 text-[12px] text-ink-dim outline-none focus:border-amber/50">
          {LOCATION_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select value={special} onChange={(event) => setSpecial(event.currentTarget.value as IntelSpecialFilter)} className="rounded-md border border-line bg-raised px-2.5 py-2 text-[12px] text-ink-dim outline-none focus:border-amber/50">
          {SPECIAL_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select value={sortKey} onChange={(event) => setSortKey(event.currentTarget.value as IntelSortKey)} className="rounded-md border border-line bg-raised px-2.5 py-2 text-[12px] text-ink-dim outline-none focus:border-amber/50">
          {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {saveError && <div className="shrink-0 border-b border-bad/30 bg-bad/10 px-6 py-2 text-[11px] text-bad">{saveError}</div>}

      {mode === "roster" && (
        <RosterIntelligencePanel
          pals={scoped}
          passiveRows={passiveRows}
          onInspectSpecies={(speciesId) => {
            setSearch("");
            setLocation("all");
            setSpecial("all");
            setSelectedSpecies(speciesId);
            setMode("inventory");
          }}
        />
      )}

      <div className={`${mode === "roster" ? "hidden " : ""}grid min-h-0 flex-1 grid-cols-[minmax(330px,0.9fr)_minmax(0,1.55fr)]`}>
        <section className="min-h-0 overflow-y-auto border-r border-line">
          {groups.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-faint">No owned Pals match these filters.</div>
          ) : (
            groups.map((group) => (
              <SpeciesRow
                key={group.species_id}
                group={group}
                selected={group.species_id === selectedSpecies}
                passiveNames={passiveNames}
                onSelect={() => setSelectedSpecies(group.species_id)}
              />
            ))
          )}
        </section>

        <section className="min-h-0 overflow-y-auto">
          {selected ? (
            <>
              <div className="sticky top-0 z-10 border-b border-l-2 border-l-amber border-line bg-panel/95 px-5 py-4 backdrop-blur">
                <div className="flex items-center gap-4">
                  <PalIcon id={selected.species_id} name={selected.name} size={56} />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber">{selected.count} owned</div>
                    <h2 className="truncate font-display text-xl font-bold text-ink">{selected.name}</h2>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-faint">
                      <span>{selected.male_count} male</span>
                      <span>{selected.female_count} female</span>
                      {selected.unknown_gender_count > 0 && <span>{selected.unknown_gender_count} unknown</span>}
                      {selected.alpha_count > 0 && <span className="text-amber">{selected.alpha_count} Alpha total</span>}
                      {selected.boss_count > 0 && <span>{selected.boss_count} field boss</span>}
                      {selected.lucky_count > 0 && <span>{selected.lucky_count} Lucky / rare</span>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openSolver(selected)}
                      className="rounded-md border border-amber/35 bg-amber/5 px-3 py-2 text-[12px] font-medium text-amber transition-colors hover:bg-amber/10"
                    >
                      Solver
                    </button>
                    <button
                      type="button"
                      onClick={() => openIvLab(selected)}
                      className="rounded-md border border-amber/35 bg-amber/5 px-3 py-2 text-[12px] font-medium text-amber transition-colors hover:bg-amber/10"
                    >
                      IV Lab
                    </button>
                    <button type="button" onClick={() => requestDex(selected.species_id)} className="rounded-md border border-line bg-raised px-3 py-2 text-[12px] font-medium text-ink-dim transition-colors hover:border-amber/40 hover:text-ink">Pal-dex</button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-b border-line px-5 py-4 xl:grid-cols-4">
                <Range label="HP IV range" range={selected.iv_ranges.hp} />
                <Range label="ATK IV range" range={selected.iv_ranges.attack} />
                <Range label="DEF IV range" range={selected.iv_ranges.defense} />
                <div className="rounded-md border border-line bg-raised/50 px-3 py-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-ink-faint">Best IV average</div>
                  <div className={`mt-1 font-mono text-sm font-semibold ${QUALITY_TEXT[ivBand(selected.best_iv_average)]}`}>{selected.best_iv_average}</div>
                </div>
              </div>

              <div className="grid gap-0 border-b border-line lg:grid-cols-2">
                <div className="border-b border-line px-5 py-4 lg:border-b-0 lg:border-r">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">Passive distribution</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selected.passives.length > 0 ? (
                      <>
                        {(showAllPassives ? selected.passives : selected.passives.slice(0, PASSIVE_PREVIEW_COUNT)).map((passive) => (
                          <span key={passive.id} className="rounded-md border border-line bg-raised px-2 py-1 text-[11px] text-ink-dim" title={passive.id}>
                            {passiveNames.get(passive.id) ?? passive.id} <span className="font-mono text-amber">×{passive.count}</span>
                          </span>
                        ))}
                        {selected.passives.length > PASSIVE_PREVIEW_COUNT && (
                          <button
                            type="button"
                            onClick={() => setShowAllPassives((value) => !value)}
                            className="rounded-md border border-amber/30 bg-amber/5 px-2 py-1 text-[11px] font-medium text-amber transition-colors hover:bg-amber/10"
                          >
                            {showAllPassives ? "Show less" : `+${selected.passives.length - PASSIVE_PREVIEW_COUNT} more`}
                          </button>
                        )}
                      </>
                    ) : <span className="text-[12px] text-ink-faint">No passives recorded.</span>}
                  </div>
                </div>
                <div className="px-5 py-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">Location distribution</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selected.locations.map((row) => (
                      <span key={row.kind} className="rounded-md border border-line bg-raised px-2 py-1 text-[11px] text-ink-dim">
                        {containerLabel(row.kind as ContainerKind)} <span className="font-mono text-amber">×{row.count}</span>
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">Owner / base context</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ownerDistribution.map((row) => (
                      <span key={row.label} className="rounded-md border border-line bg-raised px-2 py-1 text-[11px] text-ink-dim">
                        {row.label} <span className="font-mono text-amber">×{row.count}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <SpeciesRoleSummary
                peers={selected.instances}
                passiveRows={passiveRows}
                onOpenPal={(pal) => requestDex(selected.species_id, hexGuid(pal.instance_id))}
                onImproveRole={(role, pick, targetPassives) =>
                  openSolver(
                    selected,
                    targetPassives,
                    targetPassives.length > 0
                      ? `Improve the visible best ${role} copy using only its role-relevant passives.`
                      : `Open Solver for the visible best ${role} copy; no role-specific passive target was inferred.`,
                    pick.pal,
                  )
                }
              />
              <CondensationSummaryPanel
                peers={condensationPeers}
                passiveRows={passiveRows}
                protection={protection}
                protectionError={reservations.error||(!passiveRows.size?"Waiting for the passive catalog.":"")}
                onOpenPal={(pal) => requestDex(selected.species_id, hexGuid(pal.instance_id))}
              />
              <div className="flex items-center justify-between gap-3 border-b border-line bg-raised/30 px-5 py-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">Individual instances</span>
                <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-ink-faint">
                  Sort
                  <select
                    value={instanceSortKey}
                    onChange={(event) => setInstanceSortKey(event.currentTarget.value as IntelInstanceSortKey)}
                    className="rounded-md border border-line bg-raised px-2 py-1.5 text-[11px] normal-case tracking-normal text-ink-dim outline-none focus:border-amber/50"
                  >
                    {INSTANCE_SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </div>
              <div>
                {selectedInstances.map((pal) => (
                  <InstanceRow
                    key={hexGuid(pal.instance_id)}
                    pal={pal}
                    peers={selected.instances}
                    passiveRows={passiveRows}
                    ownerLabel={ownerLabelForPal(pal, playerNames, baseNames)}
                    onOpenDex={() => requestDex(selected.species_id, hexGuid(pal.instance_id))}
                    onOpenIvLab={() => openIvLab(selected, pal)}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-8 text-sm text-ink-faint">Choose a species to inspect its owned instances.</div>
          )}
        </section>
      </div>
    </div>
  );
}
