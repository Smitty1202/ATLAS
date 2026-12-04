import { expect,test } from "bun:test";
import { BIBLE_PRESETS, TEMPLATE_OPTIONS,createTemplate,emptyBase } from "./base-templates";
import { blankPlan,decodePlan,encodePlan,procurement,readPlan,writePlan } from "./base-planner";
import {makePreset,mergePresets,validatePresetTraits} from "./passive-presets";

import passives from "../dev-fixtures/list-passives.json";

test("all Bible templates account for exactly ten slots per base",()=>{
  for(const {id} of TEMPLATE_OPTIONS){
    const p=createTemplate(id), t=procurement(p);
    const bases=id.startsWith("10")?10:6;
    expect(p.bases).toHaveLength(bases);
    expect(t.active).toBe(bases*10);
    expect(t.capacity).toBe(bases*10);
    expect(p.bases.every(b=>b.workers.reduce((n,w)=>n+w.quantity,0)===10)).toBe(true);
  }
});
test("matches the source appendix named and flexible counts",()=>{
  for(const [id,flex,reserves] of [["10-wt",8,5],["10-nw",8,5],["6-wt",8,6],["6-nw",12,10]] as const){
    const t=procurement(createTemplate(id));
    expect(t.flexible).toBe(flex);
    expect(t.reserves).toBe(reserves);
    expect(t.rows.reduce((n,r)=>n+r.active,0)).toBe(t.active-flex);
  }
  const t=procurement(createTemplate("10-wt"));
  expect(t.rows.find(r=>r.species==="Knocklem")?.active).toBe(15);
  expect(t.rows.find(r=>r.species==="Solenne")?.active).toBe(12);
});
test("templates are independently editable and procurement is derived",()=>{
  const p=createTemplate("6-wt");
  p.bases[0].workers[0].quantity++;
  expect(procurement(p).active).toBe(61);
  expect(procurement(createTemplate("6-wt")).active).toBe(60);
});
test("plan round trips, persists manual checklists, and rejects invalid capacity",()=>{
  const map=new Map<string,string>();
  const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};
  expect(readPlan(storage)).toEqual(blankPlan());
  const p=createTemplate("6-nw");
  p.bases[0].checklist[0].done=true;
  writePlan(p,storage);
  expect(readPlan(storage)).toEqual(p);
  expect(decodePlan(encodePlan(p))).toEqual(p);
  p.bases[0].capacity=0;
  expect(()=>writePlan(p,storage)).toThrow();
  expect(readPlan(storage).bases[0].capacity).toBe(10);
  expect(()=>decodePlan('{"version":2}')).toThrow();
});
test("custom bases and eight fixed presets use existing preset validation",()=>{
  const p=blankPlan();p.bases.push(emptyBase());
  expect(procurement(p).capacity).toBe(10);
  expect(BIBLE_PRESETS).toHaveLength(8);
  for(const preset of BIBLE_PRESETS)expect(makePreset(preset.name,preset.passives)).toEqual(preset);
  expect(mergePresets(BIBLE_PRESETS,BIBLE_PRESETS)).toHaveLength(8);
  expect(()=>mergePresets([makePreset("WT-W24",["Artisan"])],BIBLE_PRESETS)).toThrow();
});

test("all Bible presets install against the pal-facing catalog",()=>{
  const catalog=new Set(passives.filter(p=>p.pal_facing).map(p=>p.name));
  for(const preset of BIBLE_PRESETS)validatePresetTraits(preset,catalog);
  const installed=mergePresets([makePreset("My Worker",["Artisan"])],BIBLE_PRESETS);
  expect(installed).toHaveLength(9);
  expect(installed.find(p=>p.name==="WT-W24")?.passives).toContain("Demon’s Hand");
});
