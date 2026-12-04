import { expect, test } from "bun:test";
import {
  decodePresets, encodePresets, makePreset, mergePresets, putPreset,
  readPresets, removePreset, sameTraits, validatePresetTraits, writePresets,
} from "./passive-presets";

const worker = makePreset("WT-W24", ["Demon's Hand", "Remarkable Craftsmanship", "Artisan", "Insomnia"]);

test("named four-trait build survives persistence and export without sharing arrays", () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
  expect(readPresets(storage)).toEqual([]);
  writePresets([worker], storage);
  const loaded = readPresets(storage);
  expect(loaded).toEqual([worker]);
  loaded[0].passives.pop();
  expect(readPresets(storage)).toEqual([worker]);
  expect(decodePresets(encodePresets([worker]))).toEqual([worker]);
});

test("names are trimmed and conflicts are case-insensitive; update and rename explicit", () => {
  expect(makePreset(" Test ", ["Artisan"]).name).toBe("Test");
  expect(() => putPreset([worker], makePreset("wt-w24", ["Artisan"]))).toThrow();
  const updated = putPreset([worker], makePreset("WT-W24", ["Artisan"]), worker.name);
  const renamed = putPreset(updated, makePreset("Worker", updated[0].passives), worker.name);
  expect(renamed).toEqual([{ name: "Worker", passives: ["Artisan"] }]);
  const copy = putPreset(renamed, makePreset("Copy", renamed[0].passives));
  expect(removePreset(copy, "Worker")).toEqual([{ name: "Copy", passives: ["Artisan"] }]);
  expect(worker.passives).toHaveLength(4);
});

test("rejects empty, duplicate, and excessive traits", () => {
  expect(() => makePreset(" ", ["Artisan"])).toThrow();
  expect(() => makePreset("Test", [])).toThrow();
  expect(() => makePreset("Test", ["Artisan", "Artisan"])).toThrow();
  expect(() => makePreset("Test", [...worker.passives, "Lucky"])).toThrow();
});

test("validates against the current pal-facing catalog; never strips missing traits", () => {
  validatePresetTraits(worker, new Set(worker.passives));
  expect(() => validatePresetTraits(worker, new Set(["Artisan"]))).toThrow();
  expect(worker.passives).toHaveLength(4);
  expect(sameTraits(worker.passives, [...worker.passives].reverse())).toBe(true);
  expect(sameTraits(worker.passives, ["Artisan"])).toBe(false);
  expect(sameTraits(["Artisan", "Insomnia"], ["Artisan", "Artisan"])).toBe(false);
});

test("import is atomic, accepts identical presets and rejects conflicting names", () => {
  const current = [worker];
  const another = makePreset("Combat", ["Lucky"]);
  expect(mergePresets(current, [another, worker])).toEqual([worker, another]);
  expect(() => mergePresets(current, [another, makePreset("wt-w24", ["Lucky"])] )).toThrow();
  expect(current).toEqual([worker]);
  expect(() => decodePresets("not json")).toThrow();
  expect(() => decodePresets('{"version":2,"presets":[]}')).toThrow();
  expect(() => decodePresets('{"version":1,"presets":[{"name":"bad","passives":[1]}]}')).toThrow();
});

test("failed writes surface instead of claiming persistence", () => {
  expect(() => writePresets([worker], {
    getItem: () => null,
    setItem: () => { throw new Error("Storage full"); },
  })).toThrow();
});
