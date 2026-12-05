import type {OwnedPal,PassiveEntry,SaveSummary} from "./types";
import {hexGuid} from "../components/palbox/selectors";
import {scopedIntelPals} from "../views/pal-intelligence/selectors";
import {resolvePassiveName,type PassivePreset} from "./passive-presets";
export interface TraitRecord {passive:PassiveEntry;carriers:OwnedPal[];status:"owned"|"missing"|"unknown";}
export function buildPassiveLibrary(catalog:readonly PassiveEntry[],summary:SaveSummary|null,scope:string){
  const entries=[...new Map(catalog.filter(p=>p.pal_facing).map(p=>[p.id,p])).values()];
  const byId=new Map(entries.map(p=>[p.id,p]));
  const carriers=new Map<string,OwnedPal[]>();
  const unknownIds=new Set<string>();
  const seen=new Set<string>();
  for(const pal of summary?scopedIntelPals(summary,scope):[]){
    const id=hexGuid(pal.instance_id);
    if(seen.has(id))continue;
    seen.add(id);
    for(const trait of new Set(pal.passives)){
      if(!byId.has(trait)){unknownIds.add(trait);continue;}
      const list=carriers.get(trait)??[];list.push(pal);carriers.set(trait,list);
    }
  }
  const rows:TraitRecord[]=entries.map(passive=>{
    const pals=(carriers.get(passive.id)??[]).sort((a,b)=>b.rank-a.rank||b.level-a.level||hexGuid(a.instance_id).localeCompare(hexGuid(b.instance_id)));
    return {passive,carriers:pals,status:summary===null?"unknown":pals.length?"owned":"missing"};
  });
  rows.sort((a,b)=>b.passive.rank-a.passive.rank||a.passive.name.localeCompare(b.passive.name)||a.passive.id.localeCompare(b.passive.id));
  const acquired=summary===null?null:rows.filter(r=>r.status==="owned").length;
  return {rows,total:rows.length,acquired,missing:acquired===null?null:rows.length-acquired,unique:acquired===null?null:rows.filter(r=>r.carriers.length===1).length,unknownIds:[...unknownIds].sort()};
}
export function traitTier(p:PassiveEntry):string{
  return p.tier??(p.rank<0?"negative":"rank-"+p.rank);
}
export function presetCoverage(preset:PassivePreset,rows:readonly TraitRecord[]){
  const names=new Set(rows.map(r=>r.passive.name));
  return preset.passives.map(name=>{
    const canonical=resolvePassiveName(name,names);
    const matching=rows.filter(r=>r.passive.name===canonical);
    return {name:canonical??name,status:matching.length!==1?"unknown":matching[0].status,carriers:matching.length===1?matching[0].carriers.length:0} as const;
  });
}
