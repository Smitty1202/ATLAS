// Source: Palworld Base Building & Breeding Bible v1.0.3 Rev1,
// research cutoff 2026-09-05, pp. 4–11, 22, 26–30.
// Recommendations, not game data or measured production rates.
import type { PassivePreset } from "./passive-presets";
import { suggestedLogistics, type BaseLogistics } from "./base-logistics";

export const BIBLE_SOURCE = "Base Building & Breeding Bible v1.0.3 Rev1 · 2026-09-05";
export const BIBLE_PRESETS: PassivePreset[] = [
  {name:"WT-W24",passives:["Demon's Hand","Remarkable Craftsmanship","Artisan","Insomnia"]},
  {name:"WT-WN",passives:["Demon's Hand","Remarkable Craftsmanship","Artisan","Work Slave"]},
  {name:"NW-W24",passives:["Remarkable Craftsmanship","Artisan","Work Slave","Insomnia"]},
  {name:"NW-WN",passives:["Remarkable Craftsmanship","Artisan","Work Slave","Serious"]},
  {name:"WT-R24",passives:["Ranch Master","Demon's Hand","Remarkable Craftsmanship","Insomnia"]},
  {name:"NW-R24",passives:["Ranch Master","Remarkable Craftsmanship","Artisan","Insomnia"]},
  {name:"TR-WT",passives:["Dimensional Leap","Swift","Runner","Insomnia"]},
  {name:"TR-NW",passives:["Legend","Swift","Runner","Insomnia"]},
];

export interface WorkerTarget {
  species: string;
  quantity: number;
  role: string;
  preset: string;
  // Flexible slots are deliberately not attributed to a species.
  flexible: boolean;
}
export interface BaseTarget {
  name: string;
  capacity: number;
  workers: WorkerTarget[];
  notes: string;
  logistics?: BaseLogistics;
  checklist: {label: string; done: boolean}[];
}
export interface EmpirePlan {
  name: string;
  source: string;
  bases: BaseTarget[];
  reserves: WorkerTarget[];
}
export type TemplateId = "6-wt" | "6-nw" | "10-wt" | "10-nw";
export const TEMPLATE_OPTIONS: {id: TemplateId; label: string}[] = [
  {id:"6-nw",label:"6 bases · No World Tree"},
  {id:"6-wt",label:"6 bases · World Tree"},
  {id:"10-nw",label:"10 bases · No World Tree"},
  {id:"10-wt",label:"10 bases · World Tree"},
];
export const CHECKLIST = ["Clear Palbox spawn and paths","Guild Chest and local output storage","Feed Box and suitable food","Beds and hot springs","Monitoring Stand and fixed assignments","Job efficiency structures","Local power if needed","Production sites and close storage","Verify booster benefit","Review bottlenecks"];
export function emptyBase(name = "New base"): BaseTarget {
  return {name, capacity:10, workers:[], notes:"", checklist:CHECKLIST.map(label=>({label,done:false}))};
}
type Row = [string,number,string,string];
function target([species,quantity,role,preset]: Row): WorkerTarget {
  return {species,quantity,role,preset,flexible:species === ""};
}
function base(name:string, notes:string, rows: Row[]): BaseTarget {
  return {...emptyBase(name), notes, workers:rows.map(target), logistics:suggestedLogistics(name)};
}
export function createTemplate(id: TemplateId): EmpirePlan {
  const wt=id.endsWith("-wt"), ten=id.startsWith("10");
  const w=wt?"WT-W24":"NW-W24", n=wt?"WT-WN":"NW-WN", r=wt?"WT-R24":"NW-R24", t=wt?"TR-WT":"TR-NW";
  const craft=wt?"Solenne":"Anubis", heat=wt?"Renjishi":"Jormuntide Ignis", water=wt?"Shaolong":"Jormuntide";
  const power=wt?"Orserk":"Dynamoff", mine=wt?"Aegidron":"Astegon", wood=wt?"Celesdir Noct":"Celesdir";
  const plant=wt?"Dandilord":"Lyleen", cool=wt?"Bastigor":"Frostallion", med=wt?"Silvance":"Lyleen Noct";
  const cp=wt?n:w, mp=wt?w:n, wp=wt?n:w, pp=wt?n:w, dp=wt?w:n;
  const C=(q:number):Row=>[craft,q,"Handiwork",cp];
  const H=(q:number):Row=>[heat,q,"Kindling",w];
  const W=(q:number):Row=>[water,q,"Watering",w];
  const P=(q:number):Row=>[power,q,"Electricity",w];
  const T=(q:number):Row=>["Knocklem",q,"Transporting",t];
  const M=(q:number):Row=>[mine,q,"Mining",mp];
  const L=(q:number):Row=>[wood,q,"Lumbering",wp];
  const D=(q:number):Row=>[med,q,"Medicine",dp];
  const S=(s:string,role:string):Row=>[s,1,role,"SUP"];
  const R=(s:string,q=1):Row=>[s,q,"Ranch",r];
  const crops=base(ten?"Crops / Food / Skillfruit":"Agriculture / Work Food","Food and Cake crops; cold storage; Silo, Water Fountain, Flower Bed; consider Skillfruit Orchard.",[
    [plant,2,"Planting",pp],W(2),["Jetragon",1,"Gathering",w],S("Petallia","Planting booster"),S("Amione","Watering booster"),S("Lullu","Crop growth"),[cool,1,"Cooling",w],T(1)]);
  const cake=base("Cake Ranch / Kitchen","Two Ranches; mill, kitchen and refrigerator; keep Cake for breeding.",[
    R("Chikipi",2),R("Mozzarina",2),R("Beegarde",2),S("Cinnamoth","Farming booster"),H(1),[cool,1,"Cooling",w],wt?["Eidrolon Ignis",1,"Transporting",t]:T(1)]);
  const breed=base("Breeding / Incubation","Four Breeding Farms; incubators; Cake arrives via Guild Chest. BR is project-specific.",[
    ["",8,"Rotating breeding parents","BR"],S("Braloha","Breeding support"),S("Dynamoff","Incubation support")]);
  const core=[R("Dumud Gild",2),R("Kelpsea"),R("Surfent")];
  const utility=base("Utility Ranch","Two Ranches; rotate reserve workers as needed.",[
    ...core,R("Kelpsea Ignis"),R("Sparkit"),R("Sibelyx Primo"),R("Shroomer"),S("Cinnamoth","Farming booster"),wt?["Eidrolon Ignis",1,"Transporting",t]:T(1)]);
  let bases:BaseTarget[];
  if(ten) {
    bases=[
      base("HQ / Manufacturing","Assembly lines, Guild Chest, local generator/Accumulator, Large Toolbox, retrieval and medicine.",wt?[C(3),S("Ribbuny","Handiwork booster"),D(1),P(1),W(1),H(1),T(2)]:[C(4),S("Ribbuny","Handiwork booster"),P(1),W(1),H(1),T(2)]),
      base("Metallurgy / Thermal","Furnaces and kitchens, Flame Cauldron, local generator and Accumulator.",[H(3),S("Katress Ignis","Kindling booster"),P(1),W(1),C(2),T(2)]),
      base("Mining / Bulk Ore","Mining structures, Mining Cart, nearby filtered output chests.",[M(4),S("Tetroise","Mining booster"),T(4),C(1)]),
      base("Lumber / Hardwood / Fiber","Logging Site II, Stump and Axe, crusher/mill.",[L(5),S("Eikthyrdeer Terra","Lumbering booster"),T(2),W(1),C(1)]),
      crops,cake,utility,breed,
      base("Medicine / Research / Consumables","Medicine bench, research lab until complete, Witch Cauldron, local power.",[D(4),S("Mycora","Medicine booster"),C(2),P(1),W(1),T(1)]),
      base("Oil / High-Power / Overflow","Oil nodes, local generator and Accumulator; electricity does not export.",[P(2),S("Puffolt","Electricity booster"),W(1),T(3),C(3)]),
    ];
  } else {
    bases=[
      base("HQ / Manufacturing / Medicine","Manufacturing, medicine, local power and shared-item access.",wt?[C(3),S("Ribbuny","Handiwork booster"),D(1),P(1),W(1),H(1),T(2)]:[C(4),S("Ribbuny","Handiwork booster"),D(1),P(1),W(1),H(1),T(1)]),
      base("Mining + Lumber","Mines and Logging Site II; swap booster if wood is the bottleneck.",[M(3),L(2),S("Tetroise","Mining booster"),T(2),W(1),C(1)]),
      crops,cake,breed,
      base("Utility Ranch + Oil / Power","One Ranch with rotating workers; local power only.",wt?[...core,S("Cinnamoth","Farming booster"),P(1),W(1),T(2),C(1)]:[["",4,"Rotating utility Ranchers","NW-R24"],S("Cinnamoth","Farming booster"),P(2),W(1),T(2)]),
    ];
  }
  const alternateNames=ten?["Foxcicle","Vixy","Sootseer","Vaelet","Woolipop Terra"]:["Sparkit","Foxcicle","Sibelyx Primo","Shroomer","Kelpsea Ignis","Vixy"];
  // The compact no-Tree plan specifies a four-slot variable pool. Its appendix
  // suggests these four initial workers plus six alternates. Keep the starting
  // pool in reserves and identify the four active slots as flexible; procurement
  // counts avoid adding those four twice.
  const reserves=[...(!ten&&!wt?core:[]),...alternateNames.map(s=>R(s))].map(target);
  return {name:TEMPLATE_OPTIONS.find(x=>x.id===id)!.label,source:BIBLE_SOURCE,bases,reserves};
}
