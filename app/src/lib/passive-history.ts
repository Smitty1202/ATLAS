import type {SaveSummary} from "./types";
import {scopedIntelPals} from "../views/pal-intelligence/selectors";
import type {TraitRecord} from "./passive-library";

export const PASSIVE_HISTORY_KEY="atlas.passiveHistory.v1";
export interface TraitDiscovery {id:string;firstObserved:number;}
export type PassiveHistory=Record<string,TraitDiscovery[]>;
type StorageLike=Pick<Storage,"getItem"|"setItem">;
export function historyKey(source:string,scope:string):string{
  // Windows folder paths are case-insensitive. Preserve SFTP path case and
  // sentinel identity; these can refer to different remote save directories.
  const path=source.includes("://")?source:source.replace(/\\/g,"/").replace(/\/+$/,"").toLowerCase();
  return JSON.stringify([path,scope]);
}
export function decodeHistory(raw:string|null):PassiveHistory{
  if(raw===null)return {};
  const data:unknown=JSON.parse(raw);
  if(!data||typeof data!=="object"||Array.isArray(data))throw Error("Invalid passive discovery history.");
  const result:PassiveHistory={};
  for(const [key,value] of Object.entries(data)){
    const parts:unknown=JSON.parse(key);
    if(!Array.isArray(parts)||parts.length!==2||!parts.every(p=>typeof p==="string"&&p.length>0)||!Array.isArray(value))throw Error("Invalid passive discovery scope.");
    const seen=new Set<string>();
    for(const item of value){
      if(!item||typeof item.id!=="string"||!item.id||seen.has(item.id)||!Number.isSafeInteger(item.firstObserved)||item.firstObserved<0)throw Error("Invalid passive discovery record.");
      seen.add(item.id);
    }
    result[key]=value.map(item=>({id:item.id,firstObserved:item.firstObserved}));
  }
  return result;
}
/** Positive sightings only; absence never deletes a discovery. Keep the raw
 * observed IDs so future catalog revisions can recognize previously unknown
 * traits. Record separate all-player and per-player (incl. guild worker) scopes. */
export function observeHistory(history:PassiveHistory,source:string,summary:SaveSummary,now:number):PassiveHistory{
  if(!source.trim()||!Number.isSafeInteger(now)||now<0)throw Error("Invalid discovery observation.");
  let next=history;
  const scopes=new Set(["all",...summary.players.map(p=>p.uid).filter(Boolean)]);
  for(const scope of scopes){
    const key=historyKey(source,scope);
    const old=history[key]??[];
    const known=new Set(old.map(r=>r.id));
    const added:TraitDiscovery[]=[];
    for(const pal of scopedIntelPals(summary,scope))for(const id of pal.passives){
      if(!id||known.has(id))continue;
      known.add(id);added.push({id,firstObserved:now});
    }
    if(added.length||!Object.hasOwn(history,key)){
      if(next===history)next={...history};
      next[key]=[...old,...added.sort((a,b)=>a.id.localeCompare(b.id))];
    }
  }
  return next;
}
export function recordPassiveHistory(source:string,summary:SaveSummary,now=Date.now(),storage:StorageLike=localStorage):PassiveHistory{
  // Read/validate before writing. Corrupt or inaccessible data is never silently
  // replaced with an empty ledger. Repeated scans without new sightings do not write.
  const old=decodeHistory(storage.getItem(PASSIVE_HISTORY_KEY));
  const next=observeHistory(old,source,summary,now);
  if(next!==old)storage.setItem(PASSIVE_HISTORY_KEY,JSON.stringify(next));
  return next;
}
export type DiscoveryStatus="owned"|"previous"|"unobserved"|"unknown";
export function discoveryStatus(row:TraitRecord,history:ReadonlyMap<string,number>|null):DiscoveryStatus{
  if(row.status==="owned")return "owned";
  if(row.status==="unknown"||history===null)return "unknown";
  return history.has(row.passive.id)?"previous":"unobserved";
}
