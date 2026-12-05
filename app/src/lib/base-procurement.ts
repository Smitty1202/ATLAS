import type { WorkforceSlot } from "./base-workforce";
import { instanceKey } from "./base-workforce";
import type { OwnedPal, ReversePair } from "./types";
import type { QueueSeedSpec } from "../components/queue-panel";

export interface WorkerProject {
  key:string;
  speciesId:string;
  speciesName:string;
  required:string[];
  quantity:number;
  missing:number;
  improve:number;
  bases:string[];
  presets:string[];
}
/** One project per exact species + required trait set, not per preset label.
 * Counts are additional trait-ready deployment targets, not guaranteed eggs. */
export function groupProjects(slots:readonly WorkforceSlot[]):WorkerProject[]{
  const groups=new Map<string,WorkerProject>();
  for(const s of slots){
    if((s.status!=="missing"&&s.status!=="improve")||!s.speciesId||!s.required||s.target.flexible)continue;
    const required=[...new Set(s.required)].sort();
    if(!required.length||required.length>4)continue;
    const key=JSON.stringify([s.speciesId,required]);
    const p=groups.get(key)??{key,speciesId:s.speciesId,speciesName:s.target.species,required,quantity:0,missing:0,improve:0,bases:[],presets:[]};
    p.quantity++;
    if(s.status==="missing")p.missing++;else p.improve++;
    if(!p.bases.includes(s.base))p.bases.push(s.base);
    if(!p.presets.includes(s.target.preset))p.presets.push(s.target.preset);
    groups.set(key,p);
  }
  return [...groups.values()].sort((a,b)=>b.quantity-a.quantity||a.speciesName.localeCompare(b.speciesName)||a.key.localeCompare(b.key));
}

export type AcquisitionState="unknown"|"no-pairs"|"self-short"|"self-gender"|"self-ready"|"cross";
export interface AcquisitionInfo {state:AcquisitionState;copies:number;male:number;female:number;}
/** Report only what the current reverse-pair catalog and scoped save support.
 * Protected/party Pals can be parents; workforce reservations are not solver exclusions. */
export function acquisitionInfo(id:string,pairs:readonly ReversePair[]|undefined,owned:readonly OwnedPal[]):AcquisitionInfo{
  const copies=[...new Map(owned.filter(p=>!p.is_human&&p.character_id===id).map(p=>[instanceKey(p),p])).values()];
  const male=copies.filter(p=>p.gender==="Male").length,female=copies.filter(p=>p.gender==="Female").length;
  const state:AcquisitionState=pairs===undefined?"unknown":pairs.length===0?"no-pairs":
    pairs.some(p=>p.parent1!==id||p.parent2!==id)?"cross":copies.length<2?"self-short":male&&female?"self-ready":"self-gender";
  return {state,copies:copies.length,male,female};
}

/** Queue one representative recipe per project. Quantity is UI metadata only,
 * stripped before any solver request; the current backend cannot model batches. */
export function projectSeed(project:WorkerProject,includeWild:boolean):QueueSeedSpec{
  return {target_species:project.speciesName,required_passives:[...project.required],max_steps:5,max_irrelevant:1,include_wild:includeWild,catching:"breeding_only",...(project.missing>0?{require_new_pal:true}:{}),plannedQuantity:project.quantity};
}
