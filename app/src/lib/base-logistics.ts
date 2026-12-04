// Planning rules from the Base Building & Breeding Bible v1.0.3 Rev1,
// pp. 3, 5–6, 8, 14–15, 18, 22. Not save-detected infrastructure.
import type { BaseTarget, EmpirePlan } from "./base-templates";

export const STRUCTURES = {
  ranches:"Ranches", breedingFarms:"Breeding Farms", beds:"Pal Beds",
  springs:"Hot Springs", guildChests:"Guild Chests", feedBoxes:"Feed Boxes",
  generators:"Power Generators (any tier)", accumulators:"Accumulators",
  ancientGenerators:"Ancient Power Generators (included in total)",
  monitoringStands:"Monitoring Stands", coldStorage:"Cold storage",
  toolbox:"Large Toolbox", cauldron:"Flame Cauldron", fountain:"Water Fountain",
  silo:"Silo", pylon:"Electric Pylon", stump:"Stump and Axe", cart:"Mining Cart",
  flower:"Flower Bed", witch:"Witch Cauldron", snowman:"Snowman",
} as const;
export type Structure = keyof typeof STRUCTURES;
export const RESOURCES = ["Ore / minerals","Wood / fiber","Cake crops","Work-food crops","Cake","Utility Ranch materials","Crude oil"] as const;
export type Resource = typeof RESOURCES[number];
export interface BaseLogistics {
  counts?: Partial<Record<Structure,number>>;
  power?: "unknown"|"needed"|"not-needed";
  inputs?: Resource[];
  outputs?: Resource[];
}
export interface LogisticsCheck {
  id:string;
  level:"capacity"|"recommendation"|"unknown"|"note";
  message:string;
}
const jobs: Partial<Record<string,Structure>> = {
  handiwork:"toolbox",kindling:"cauldron",watering:"fountain",planting:"silo",
  electricity:"pylon",lumbering:"stump",mining:"cart",gathering:"flower",
  medicine:"witch",cooling:"snowman",
};
const helperRoles:Record<string,string> = {
  "katress ignis":"kindling booster",amione:"watering booster",petallia:"planting booster",
  puffolt:"electricity booster",ribbuny:"handiwork booster",clovee:"gathering booster",
  "eikthyrdeer terra":"lumbering booster",tetroise:"mining booster",mycora:"medicine booster",
  "smokie cryst":"cooling booster",wumpo:"transport booster",cinnamoth:"farming booster",
  braloha:"breeding support",dynamoff:"incubation support",
};
const norm=(s:string)=>s.trim().toLowerCase();
export function baseRequirements(base:BaseTarget){
  const roles=new Map<string,number>();
  for(const w of base.workers)roles.set(norm(w.role),(roles.get(norm(w.role))??0)+w.quantity);
  const count=(...names:string[])=>names.reduce((n,r)=>n+(roles.get(r)??0),0);
  const workers=base.workers.reduce((n,w)=>n+w.quantity,0);
  const ranchers=count("ranch","farming","rotating utility ranchers");
  const parents=count("breeding parent","breeding parents","rotating breeding parents");
  const industrial=count("mining","handiwork","kindling")>0;
  const efficiency=Object.entries(jobs).filter(([role])=>count(role)>0).map(([,structure])=>structure!);
  return {workers,ranchers,parents,ranches:Math.ceil(ranchers/4),breedingFarms:Math.ceil(parents/2),
    springs:workers?industrial?2:1:0,efficiency,electricity:count("electricity"),watering:count("watering"),
    cooling:count("cooling")};
}
export function analyzeLogistics(base:BaseTarget):LogisticsCheck[]{
  const r=baseRequirements(base), c=base.logistics?.counts??{};
  const result:LogisticsCheck[]=[];
  const add=(id:string,level:LogisticsCheck["level"],message:string)=>result.push({id,level,message});
  function minimum(key:Structure,n:number,level:"capacity"|"recommendation"){
    if(n===0)return;
    if(c[key]===undefined)add(key,"unknown",STRUCTURES[key]+": not recorded (target "+n+").");
    else if(c[key]!<n)add(key,level,STRUCTURES[key]+": "+c[key]+" recorded; "+n+" "+(level==="capacity"?"needed for planned slots":"recommended")+".");
  }
  if(r.workers>base.capacity)add("slots","capacity","Planned workers exceed base capacity by "+(r.workers-base.capacity)+".");
  minimum("ranches",r.ranches,"capacity");
  minimum("breedingFarms",r.breedingFarms,"capacity");
  if(r.parents%2)add("odd-parents","note","Odd number of breeding parent slots; one parent lacks a planned partner.");
  minimum("beds",r.workers,"recommendation");
  minimum("springs",r.springs,"recommendation");
  if(r.workers){minimum("guildChests",1,"recommendation");minimum("feedBoxes",1,"recommendation");minimum("monitoringStands",1,"recommendation");}
  if(r.cooling)minimum("coldStorage",1,"recommendation");
  for(const key of r.efficiency)minimum(key,1,"recommendation");
  // Duplicate efficiency structures do not stack, even when the role was removed.
  for(const key of Object.values(jobs))if(key&&(c[key]??0)>1)add("duplicate-"+key,"note",STRUCTURES[key]+": duplicate speed bonuses do not stack.");
  const power=base.logistics?.power??"unknown";
  if(power==="unknown"&&r.workers)add("power-review","unknown","Confirm whether this base has electrical loads. Electricity is base-local.");
  if(power==="needed"||(c.ancientGenerators??0)>0){
    minimum("generators",1,"capacity");
    minimum("accumulators",1,"recommendation");
    if(!r.electricity)add("power-worker","recommendation","No dedicated Electricity role recorded. Verify generator staffing.");
  }
  if(c.generators!==undefined&&c.ancientGenerators!==undefined&&c.ancientGenerators>c.generators)add("generator-count","capacity","Ancient generators must be included in the total generator count.");
  if((c.ancientGenerators??0)>0){
    if(!r.watering)add("water-support","recommendation","Ancient Power Generator needs Watering support. No dedicated Watering role recorded.");
    add("power-level","note","Verify Electricity suitability Lv 6 for Ancient Power Generators; suitability is not checked here.");
  }
  if(r.workers&&base.workers.some(w=>["wt-w24","wt-wn","wt-r24"].includes(norm(w.preset))))add("san","note","Bible World Tree presets include Demon's Hand. Review food and SAN recovery; custom preset overrides are not assessed.");
  const helpers=new Map<string,number>();
  for(const w of base.workers){
    const name=norm(w.species);
    if(helperRoles[name]===norm(w.role))helpers.set(name,(helpers.get(name)??0)+w.quantity);
  }
  for(const [name,n] of helpers)if(n>1)add("helper-"+name,"note",name+": duplicate support bonuses do not stack; extra Pals may still perform other jobs.");
  return result;
}

export function validLogistics(value:unknown):value is BaseLogistics {
  const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
  if(!obj(value))return false;
  const {counts,power,inputs,outputs}=value;
  if(counts!==undefined&&(!obj(counts)||Object.entries(counts).some(([k,v])=>!Object.hasOwn(STRUCTURES,k)||typeof v!=="number"||!Number.isInteger(v)||v<0||v>500)))return false;
  if(power!==undefined&&power!=="unknown"&&power!=="needed"&&power!=="not-needed")return false;
  const validResources=(v:unknown)=>v===undefined||(Array.isArray(v)&&v.every(x=>RESOURCES.includes(x))&&new Set(v).size===v.length);
  return validResources(inputs)&&validResources(outputs);
}
export interface ResourceNeed {baseIndex:number;resource:Resource;local:boolean;suppliers:number[];}
export function resourceNeeds(plan:EmpirePlan):ResourceNeed[]{
  return plan.bases.flatMap((base,baseIndex)=>(base.logistics?.inputs??[]).map(resource=>({
    baseIndex,resource,local:(base.logistics?.outputs??[]).includes(resource),
    suppliers:plan.bases.flatMap((other,i)=>i!==baseIndex&&(other.logistics?.outputs??[]).includes(resource)?[i]:[]),
  })));
}

/** Suggested template links, never physical stock/throughput. Compact
 * combinations follow the same source resource roles; users can edit all tags. */
export function suggestedLogistics(name:string):BaseLogistics{
  const inputs:Resource[]=[], outputs:Resource[]=[];
  let power:BaseLogistics["power"]="unknown";
  if(name.startsWith("HQ")||name.startsWith("Metallurgy")||name.startsWith("Medicine")){
    inputs.push("Ore / minerals","Wood / fiber","Crude oil");power="needed";
  }
  if(name.startsWith("Mining"))outputs.push("Ore / minerals");
  if(name.startsWith("Lumber")||name.includes("+ Lumber"))outputs.push("Wood / fiber");
  if(name.startsWith("Crops")||name.startsWith("Agriculture"))outputs.push("Cake crops","Work-food crops");
  if(name.startsWith("Cake Ranch")){inputs.push("Cake crops");outputs.push("Cake");}
  if(name.startsWith("Breeding"))inputs.push("Cake");
  if(name.includes("Utility Ranch"))outputs.push("Utility Ranch materials");
  if(name.includes("Oil /")){inputs.push("Ore / minerals");outputs.push("Crude oil");power="needed";}
  // The Bible describes crop and utility Ranch supplies as empire-wide.
  // Tags are suggested dependencies, not requirements for actual machines.
  const templateNames=["HQ /","Metallurgy /","Mining","Lumber /","Crops /","Agriculture /","Cake Ranch /","Breeding /","Medicine /","Utility Ranch","Oil /"];
  if(templateNames.some(prefix=>name.startsWith(prefix))) {
    if(!outputs.includes("Work-food crops"))inputs.push("Work-food crops");
    if(!outputs.includes("Utility Ranch materials"))inputs.push("Utility Ranch materials");
  }
  return {inputs,outputs,power};
}
