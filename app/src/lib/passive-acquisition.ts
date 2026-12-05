import type {Guid,OwnedPal,PassiveEntry} from "./types";
import {hexGuid} from "../components/palbox/selectors";
import type {TraitRecord} from "./passive-library";
import {resolvePassiveName,type PassivePreset} from "./passive-presets";

export const WISHLIST_KEY="atlas.passiveWishlist.v1";
type StorageLike=Pick<Storage,"getItem"|"setItem">;
export function readWishlist(storage:StorageLike=localStorage):string[]{
 const raw=storage.getItem(WISHLIST_KEY);
 if(raw===null)return [];
 const data:unknown=JSON.parse(raw);
 if(!Array.isArray(data)||!data.every(x=>typeof x==="string"&&x.trim()===x&&x.length>0))throw Error("Invalid trait wishlist.");
 return [...new Set(data)];
}
export function editWishlist(ids:readonly string[],mode:"add"|"remove"|"toggle",storage:StorageLike=localStorage):string[]{
 const old=readWishlist(storage),next=new Set(old);
 for(const id of new Set(ids)){
  if(!id||id.trim()!==id)throw Error("Invalid trait ID.");
  if(mode==="remove"||(mode==="toggle"&&next.has(id)))next.delete(id);else next.add(id);
 }
 const result=[...next];
 storage.setItem(WISHLIST_KEY,JSON.stringify(result));return result;
}
export function missingPresetIds(preset:PassivePreset,rows:readonly TraitRecord[]):string[]{
 const names=new Set(rows.map(r=>r.passive.name));
 return [...new Set(preset.passives.flatMap(name=>{
  const canonical=resolvePassiveName(name,names);
  const matches=rows.filter(r=>r.passive.name===canonical);
  return matches.length===1&&matches[0].status==="missing"?[matches[0].passive.id]:[];
 }))];
}
/** Match the actual Solver player scope, not the wider collection scope.
 * Guild workers visible to the Library may have no direct owner. */
export function eligibleSolverCarrier(pal:OwnedPal,scope:string):boolean{
 return !pal.is_human&&(scope==="all"||!!pal.owner_player_uid&&hexGuid(pal.owner_player_uid)===scope);
}
export function resolveCarrierPin(id:string,pals:readonly OwnedPal[],scope:string,traitId?:string):Guid|null{
 const pal=pals.find(p=>hexGuid(p.instance_id)===id&&eligibleSolverCarrier(p,scope)&&(!traitId||p.passives.includes(traitId)));
 return pal?pal.instance_id:null;
}
/** Active pins can become invalid after a watcher reload or player switch. */
export function unavailablePins(pins:readonly Guid[],pals:readonly OwnedPal[],scope:string):Guid[]{
 return pins.filter(pin=>!resolveCarrierPin(hexGuid(pin),pals,scope));
}
export function acquisitionHint(passive:PassiveEntry,eligibleCount:number):string{
 if(eligibleCount>0)return "A current carrier is available in the Solver's ownership scope. Choose an offspring species and review a breeding route; inheritance is not guaranteed.";
 if(passive.tier==="worldtree")return "World Tree tier. No eligible carrier is currently recorded. Acquire a World Tree source first; the catalog does not establish the exact reward source or odds.";
 if(passive.tier==="rainbow")return "Rainbow tier (mutation pool). No eligible carrier is currently recorded. Review mutation opportunities; exact passive outcome odds are not known to ATLAS.";
 return "No eligible carrier is currently recorded. Check other owned Pals, acquisition routes, or eligible surgery-table options in Solver. This catalog does not establish a specific capture source, implant eligibility, or roll probability.";
}
