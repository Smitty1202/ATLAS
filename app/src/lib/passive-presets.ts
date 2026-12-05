// Named, global target-passive sets. The solver contract uses canonical
// passive names (not IDs), so presets deliberately use the same representation.
export const PASSIVE_PRESETS_KEY = "atlas.passivePresets";
export interface PassivePreset {
  name: string;
  passives: string[];
}

type PresetStorage = Pick<Storage, "getItem" | "setItem">;
const key = (name: string) => name.trim().toLowerCase();
// The game catalog can use typographic apostrophes while guides and user JSON
// use ASCII. Only reconcile that punctuation, never fuzzy-match other names.
const traitKey = (name: string) => name.replace(/[\u2018\u2019]/g, "\'");

export function resolvePassiveName(name: string, available: ReadonlySet<string>): string | undefined {
  if (available.has(name)) return name;
  const matches = [...available].filter(value => traitKey(value) === traitKey(name));
  return matches.length === 1 ? matches[0] : undefined;
}

export function makePreset(name: string, passives: readonly string[]): PassivePreset {
  const clean = name.trim();
  if (!clean || clean.length > 80) throw new Error("Enter a preset name (1–80 characters).");
  if (
    passives.length < 1 || passives.length > 4 ||
    passives.some((p) => typeof p !== "string" || !p.trim() || p !== p.trim()) ||
    new Set(passives.map(traitKey)).size !== passives.length
  ) {
    throw new Error("A preset must contain 1–4 distinct passive traits.");
  }
  return { name: clean, passives: [...passives] };
}

/** Resolve to the actual catalog spelling before applying or saving. */
export function validatePresetTraits(preset: PassivePreset, available: ReadonlySet<string>): PassivePreset {
  const resolved = preset.passives.map(p => resolvePassiveName(p, available));
  const missing = preset.passives.filter((_, i) => resolved[i] === undefined);
  if (missing.length) throw new Error("Unavailable or ambiguous passive traits: " + missing.join(", "));
  return makePreset(preset.name, resolved as string[]);
}

export function sameTraits(a: readonly string[], b: readonly string[]): boolean {
  const left = a.map(traitKey), right = b.map(traitKey);
  return left.length === right.length && new Set(left).size === left.length &&
    new Set(right).size === right.length && left.every(p => right.includes(p));
}

/** Save as new, or explicitly replace the named preset. Never silently overwrite. */
export function putPreset(
  presets: readonly PassivePreset[],
  preset: PassivePreset,
  replaceName?: string,
): PassivePreset[] {
  const next = makePreset(preset.name, preset.passives);
  const index = replaceName === undefined ? -1 : presets.findIndex((p) => key(p.name) === key(replaceName));
  if (replaceName !== undefined && index < 0) throw new Error("Preset no longer exists.");
  if (presets.some((p, i) => i !== index && key(p.name) === key(next.name))) {
    throw new Error("A preset with that name already exists.");
  }
  return index === -1 ? [...presets, next] : presets.map((p, i) => i === index ? next : p);
}

export function removePreset(presets: readonly PassivePreset[], name: string): PassivePreset[] {
  return presets.filter((p) => key(p.name) !== key(name));
}

export function encodePresets(presets: readonly PassivePreset[]): string {
  return JSON.stringify({ version: 1, presets }, null, 2);
}

export function decodePresets(raw: string): PassivePreset[] {
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || !("version" in value) ||
      value.version !== 1 || !("presets" in value) || !Array.isArray(value.presets)) {
    throw new Error("Invalid or unsupported passive preset format.");
  }
  let result: PassivePreset[] = [];
  for (const entry of value.presets) {
    if (!entry || typeof entry !== "object" || typeof entry.name !== "string" ||
        !Array.isArray(entry.passives)) {
      throw new Error("Invalid passive preset entry.");
    }
    result = putPreset(result, makePreset(entry.name, entry.passives));
  }
  return result;
}

/** Merge atomically; identical entries may be reimported, but conflicts fail. */
export function mergePresets(
  current: readonly PassivePreset[],
  incoming: readonly PassivePreset[],
): PassivePreset[] {
  let result = [...current];
  for (const entry of incoming) {
    const existing = result.find((p) => key(p.name) === key(entry.name));
    if (existing && sameTraits(existing.passives, entry.passives)) continue;
    result = putPreset(result, entry);
  }
  return result;
}

export function readPresets(storage: PresetStorage = localStorage): PassivePreset[] {
  const raw = storage.getItem(PASSIVE_PRESETS_KEY);
  return raw === null ? [] : decodePresets(raw);
}

/** Unlike disposable preferences, failures must be surfaced to the user. */
export function writePresets(presets: readonly PassivePreset[], storage: PresetStorage = localStorage): void {
  storage.setItem(PASSIVE_PRESETS_KEY, encodePresets(presets));
}
