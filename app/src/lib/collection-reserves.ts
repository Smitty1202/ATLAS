import type {SpeciesEntry} from "./types";
import type {CollectionRow} from "./collection-audit";
import {expeditionElements} from "./expedition-firepower";
export const RESERVE_ELEMENTS=["Neutral","Fire","Water","Grass","Electric","Ice","Ground","Dark","Dragon"] as const;
export interface ReserveTarget {kind:"species"|"element";value:string;count:number;}
export interface ReserveAllocation {target:ReserveTarget;ids:string[];missing:number;}
export function validReserveTargets(targets:readonly ReserveTarget[],species:readonly SpeciesEntry[]):boolean{
 const validSpecies=new Set(species.map(s=>s.id));
 return targets.length<=20&&targets.every(t=>Number.isSafeInteger(t.count)&&t.count>=1&&t.count<=100&&(t.kind==="species"?validSpecies.has(t.value):t.kind==="element"&&(RESERVE_ELEMENTS as readonly string[]).includes(t.value)))&&new Set(targets.map(t=>JSON.stringify([t.kind,t.value]))).size===targets.length;
}
/** Each additional explicit reserve uses distinct exact Palbox IDs, ordered
 * species first (more restrictive), then entered element order. Not a
 * globally optimal multi-element allocation. Generic reserve fills afterward. */
export function allocateCollectionReserves(rows:readonly CollectionRow[],targets:readonly ReserveTarget[],species:readonly SpeciesEntry[]):{allocations:ReserveAllocation[];used:Set<string>}{
 if(!validReserveTargets(targets,species))throw Error("Invalid collection reserve targets.");
 const catalog=new Map(species.map(s=>[s.id,s])),used=new Set<string>();
 const pool=[...new Map(rows.filter(r=>r.pal.container_kind==="Palbox"&&r.status!=="unverified"&&r.power!==null&&Number.isSafeInteger(r.power)&&r.power>0).map(r=>[r.id,r])).values()].sort((a,b)=>b.power!-a.power!||a.id.localeCompare(b.id));
 const ordered=[...targets].sort((a,b)=>Number(b.kind==="species")-Number(a.kind==="species"));
 const allocations=ordered.map(target=>{
  const ids=pool.filter(r=>!used.has(r.id)&&(target.kind==="species"?r.pal.character_id===target.value:expeditionElements(catalog.get(r.pal.character_id)?.elements??[]).includes(target.value))).slice(0,target.count).map(r=>r.id);
  ids.forEach(id=>used.add(id));return {target,ids,missing:target.count-ids.length};
 });
 return {allocations,used};
}
