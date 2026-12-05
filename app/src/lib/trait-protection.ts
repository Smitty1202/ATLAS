import type {OwnedPal,PassiveEntry} from "./types";
import {hexGuid} from "../components/palbox/selectors";
import {readReservations,writeReservations} from "./base-workforce";

/** Preserve last examples even of negative traits, counting distinct Pals
 * across the active scope rather than the visible inventory filter. */
export function soleCarrierReasons(pals:readonly OwnedPal[],catalog:ReadonlyMap<string,PassiveEntry>):Map<string,string[]>{
  const carriers=new Map<string,Set<string>>();
  for(const p of pals){
    if(p.is_human)continue;
    const id=hexGuid(p.instance_id);
    for(const trait of new Set(p.passives)){
      if(!catalog.get(trait)?.pal_facing)continue;
      const set=carriers.get(trait)??new Set<string>();set.add(id);carriers.set(trait,set);
    }
  }
  const reasons=new Map<string,string[]>();
  for(const [trait,ids] of carriers){
    if(ids.size!==1)continue;
    const id=[...ids][0];
    const list=reasons.get(id)??[];
    list.push("Last current carrier in this scope: "+catalog.get(trait)!.name+".");
    reasons.set(id,list);
  }
  return reasons;
}
export function collectionProtections(pals:readonly OwnedPal[],catalog:ReadonlyMap<string,PassiveEntry>,reserved:ReadonlySet<string>):Map<string,string[]>{
  const result=soleCarrierReasons(pals,catalog);
  for(const id of reserved)result.set(id,[...(result.get(id)??[]),"Manually protected breeding stock."]);
  return result;
}
type StorageLike=Pick<Storage,"getItem"|"setItem">;
/** Share Base Planner reservations; re-read before editing. */
export function toggleCarrierReservation(id:string,storage:StorageLike=localStorage):string[]{
  const current=readReservations(storage);
  const next=current.includes(id)?current.filter(x=>x!==id):[...current,id];
  writeReservations(next,storage);
  return next;
}
