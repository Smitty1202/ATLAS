import {expect,test} from "bun:test";
import species from "../dev-fixtures/paldex-species.json";
import passives from "../dev-fixtures/list-passives.json";
import {BIBLE_PRESETS,TEMPLATE_OPTIONS,createTemplate} from "./base-templates";
import {validatePresetTraits,makePreset,mergePresets,resolvePassiveName} from "./passive-presets";
import {analyzeWorkforce} from "./base-workforce";
import {groupProjects,projectSeed} from "./base-procurement";
import {decodePlan,encodePlan,procurement} from "./base-planner";
import {resourceNeeds} from "./base-logistics";
import type {PassiveEntry} from "./types";

const catalog=passives as unknown as PassiveEntry[];
const available=new Set(catalog.filter(p=>p.pal_facing).map(p=>p.name));
const names=new Set(species.map(s=>s.name));

test("all Bible template species and fixed passive targets resolve in bundled catalog fixtures",()=>{
 for(const {id} of TEMPLATE_OPTIONS){
   const p=createTemplate(id);
   for(const w of [...p.bases.flatMap(b=>b.workers),...p.reserves])if(!w.flexible)expect(names.has(w.species)).toBe(true);
 }
 for(const p of BIBLE_PRESETS)expect(validatePresetTraits(p,available).passives.every(n=>available.has(n))).toBe(true);
});
test("typographic apostrophes resolve against game names without overwriting old presets",()=>{
 const original=makePreset("WT-W24",["Demon's Hand","Remarkable Craftsmanship","Artisan","Insomnia"]);
 const canonical=validatePresetTraits(original,available);
 expect(canonical.passives[0]).toBe("Demon’s Hand");
 expect(original.passives[0]).toBe("Demon's Hand");
 expect(mergePresets([original],[canonical])).toEqual([original]);
 expect(()=>makePreset("Invalid",["Demon's Hand","Demon’s Hand"])).toThrow();
 expect(resolvePassiveName("Demon Hand",available)).toBeUndefined();
 expect(resolvePassiveName("A’B",new Set(["A'B","A‘B"]))).toBeUndefined();
});
test("all templates round-trip and produce canonical grouped queue targets using actual catalog fixtures",()=>{
 for(const {id} of TEMPLATE_OPTIONS){
   const p=decodePlan(encodePlan(createTemplate(id)));
   const result=analyzeWorkforce(p,[],species,catalog,BIBLE_PRESETS,new Set());
   expect(result.slots).toHaveLength(procurement(p).active);
   expect(result.slots.some(s=>s.status==="unverified")).toBe(false);
   const projects=groupProjects(result.slots);
   expect(projects.length).toBeGreaterThan(0);
   for(const project of projects){
     const seed=projectSeed(project,false);
     expect(names.has(seed.target_species)).toBe(true);
     expect(seed.required_passives.every(n=>available.has(n))).toBe(true);
     expect(seed.plannedQuantity).toBe(project.quantity);
   }
   expect(resourceNeeds(p).some(n=>n.resource==="Cake"&&n.suppliers.length>0)).toBe(true);
 }
});
