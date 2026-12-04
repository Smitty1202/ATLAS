import { useEffect, useState } from "react";
import { invoke } from "../lib/tauri";
import type { PassiveEntry } from "../lib/types";
import {
  decodePresets, encodePresets, makePreset, mergePresets, putPreset,
  readPresets, removePreset, sameTraits, validatePresetTraits, writePresets,
  type PassivePreset,
} from "../lib/passive-presets";

const fieldClass = "w-full min-w-0 rounded-md border border-line bg-abyss px-2.5 py-1.5 text-[13px] text-ink focus:border-amber/60";
const buttonClass = "rounded-md border border-line px-2 py-1 text-[11px] text-ink-dim hover:border-amber/60 hover:text-amber disabled:cursor-not-allowed disabled:opacity-40";

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function loadInitial(): { presets: PassivePreset[]; error: string } {
  try {
    return { presets: readPresets(), error: "" };
  } catch (error) {
    return { presets: [], error: "Could not read saved presets. Existing storage has been left untouched: " + errorText(error) };
  }
}

export function PassivePresets({
  selected,
  onApply,
}: {
  selected: string[];
  onApply: (passives: string[]) => void;
}) {
  const [initial] = useState(loadInitial);
  const [presets, setPresets] = useState(initial.presets);
  const [chosen, setChosen] = useState("");
  const [name, setName] = useState("");
  const [available, setAvailable] = useState<Set<string> | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [transfer, setTransfer] = useState("");

  useEffect(() => {
    let live = true;
    invoke<PassiveEntry[]>("list_passives").then((entries) => {
      if (live) setAvailable(new Set(entries.filter((p) => p.pal_facing).map((p) => p.name)));
    }).catch(() => {
      if (live) setCatalogError("Could not load passive catalog. Reopen the planner to retry.");
    });
    return () => { live = false; };
  }, []);

  const active = presets.find((p) => p.name === chosen);
  const dirty = !!active && !sameTraits(active.passives, selected);
  const canSave = !initial.error && available !== null && selected.length >= 1 && selected.length <= 4;

  function attempt(action: () => void) {
    setError("");
    setMessage("");
    try { action(); } catch (cause) { setError(errorText(cause)); }
  }

  function checked(preset: PassivePreset) {
    if (!available) throw new Error("Passive catalog is not ready.");
    validatePresetTraits(preset, available);
    return preset;
  }

  function persist(next: PassivePreset[]) {
    if (initial.error) throw new Error("Saved preset storage could not be read; no changes were made.");
    writePresets(next);
    setPresets(next);
  }

  function apply(preset: PassivePreset) {
    onApply([...checked(preset).passives]);
    setMessage("Applied " + preset.name + ".");
  }

  function choose(value: string) {
    setChosen(value);
    setName(value);
    setConfirmDelete(false);
    attempt(() => {
      const preset = presets.find((p) => p.name === value);
      if (preset) apply(preset);
    });
  }

  function saveAs() {
    attempt(() => {
      const preset = checked(makePreset(name, selected));
      persist(putPreset(presets, preset));
      setChosen(preset.name);
      setName(preset.name);
      setConfirmDelete(false);
      setMessage("Saved " + preset.name + ".");
    });
  }

  function update() {
    if (!active) return;
    attempt(() => {
      const preset = checked(makePreset(active.name, selected));
      persist(putPreset(presets, preset, active.name));
      setConfirmDelete(false);
      setMessage("Updated " + preset.name + ".");
    });
  }

  function rename() {
    if (!active) return;
    attempt(() => {
      const preset = makePreset(name, active.passives);
      persist(putPreset(presets, preset, active.name));
      setChosen(preset.name);
      setName(preset.name);
      setConfirmDelete(false);
      setMessage("Renamed preset to " + preset.name + ".");
    });
  }

  function duplicate() {
    if (!active) return;
    attempt(() => {
      const preset = makePreset(name, active.passives);
      persist(putPreset(presets, preset));
      setChosen(preset.name);
      setName(preset.name);
      setConfirmDelete(false);
      setMessage("Duplicated preset as " + preset.name + ".");
    });
  }

  function erase() {
    if (!active) return;
    attempt(() => {
      persist(removePreset(presets, active.name));
      setChosen("");
      setName("");
      setConfirmDelete(false);
      setMessage("Deleted " + active.name + ". Current target traits were kept.");
    });
  }

  function importAll() {
    attempt(() => {
      const incoming = decodePresets(transfer);
      incoming.forEach(checked);
      persist(mergePresets(presets, incoming));
      setMessage("Presets imported. Existing presets were preserved.");
    });
  }

  return (
    <section className="flex flex-col gap-2 rounded-md border border-line p-2.5" aria-label="Passive trait presets">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-faint">Passive trait presets</span>
        <span className="text-[10px] text-ink-faint">{presets.length} saved</span>
      </div>
      <div className="flex gap-1.5">
        <select className={fieldClass + " flex-1"} aria-label="Saved passive preset" value={chosen}
          onChange={(e) => choose(e.currentTarget.value)}>
          <option value="">Choose a preset…</option>
          {presets.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
        </select>
        <button type="button" className={buttonClass} disabled={!active || !available}
          onClick={() => active && attempt(() => apply(active))}>Apply</button>
      </div>
      {active && (
        <div className="text-[11px] leading-relaxed text-ink-dim">
          {active.passives.join(" · ")}
          {dirty && <span className="block text-amber">Current target differs from this preset.</span>}
        </div>
      )}
      <input className={fieldClass} aria-label="Preset name" placeholder="Preset name (e.g. WT-W24)"
        maxLength={80} value={name} onChange={(e) => setName(e.currentTarget.value)} />
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={buttonClass} disabled={!canSave || !name.trim()} onClick={saveAs}>Save as new</button>
        <button type="button" className={buttonClass} disabled={!canSave || !dirty} onClick={update}>Update traits</button>
        <button type="button" className={buttonClass} disabled={!!initial.error || !active || !name.trim() || name.trim() === chosen} onClick={rename}>Rename</button>
        <button type="button" className={buttonClass} disabled={!!initial.error || !active || !name.trim() || name.trim() === chosen} onClick={duplicate}>Duplicate</button>
        <button type="button" className={buttonClass} disabled={!!initial.error || !active}
          onClick={() => setConfirmDelete(true)}>Delete</button>
      </div>
      {confirmDelete && active && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-dim">
          Delete {active.name}?
          <button type="button" className={buttonClass} onClick={erase}>Confirm delete</button>
          <button type="button" className={buttonClass} onClick={() => setConfirmDelete(false)}>Cancel</button>
        </div>
      )}
      <details className="text-[11px] text-ink-dim">
        <summary className="cursor-pointer">Import / export presets</summary>
        <p className="my-1">Export and copy the JSON to another ATLAS installation, then paste and import. Conflicting names are not overwritten.</p>
        <textarea className={fieldClass + " font-mono"} aria-label="Passive preset transfer JSON" rows={4}
          value={transfer} onChange={(e) => setTransfer(e.currentTarget.value)} />
        <div className="mt-1 flex gap-1.5">
          <button type="button" className={buttonClass} disabled={!!initial.error} onClick={() => setTransfer(encodePresets(presets))}>Export</button>
          <button type="button" className={buttonClass} disabled={!!initial.error || !available || !transfer.trim()} onClick={importAll}>Import</button>
        </div>
      </details>
      {(initial.error || catalogError || error) && <p role="alert" className="text-[11px] text-bad">{[initial.error, catalogError, error].filter(Boolean).join(" ")}</p>}
      {message && <p role="status" className="text-[11px] text-ink-dim">{message}</p>}
      {!available && !catalogError && <p className="text-[11px] text-ink-faint">Loading passive catalog…</p>}
      {selected.length > 4 && <p className="text-[11px] text-ink-faint">Select at most four traits to save a preset.</p>}
    </section>
  );
}
