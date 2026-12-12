import type {FirepowerRow} from "./expedition-firepower";
import type {ExpeditionRoute} from "./expedition-catalog";
import {hexGuid} from "../components/palbox/selectors";
export interface SquadPolicy {
 owner:string;
 excludeParty:boolean;
 excludeWorkers:boolean;
 excludeOtherStorage:boolean;
 excludeReserved:boolean;
 excludeSole:boolean;
}
export const DEFAULT_SQUAD_POLICY:Omit<SquadPolicy,"owner">={excludeParty:true,excludeWorkers:true,excludeOtherStorage:true,excludeReserved:true,excludeSole:true};
export type ExclusionReason="Other owner or unowned"|"Active party"|"Base worker"|"Other storage"|"Protected breeding stock"|"Sole trait carrier"|"Held out"|"Unknown power or element";
export interface SquadPool {eligible:FirepowerRow[];excluded:{row:FirepowerRow;reasons:ExclusionReason[]}[];}
export function squadPool(rows:readonly FirepowerRow[],policy:SquadPolicy,reserved:ReadonlySet<string>,sole:ReadonlySet<string>,held:ReadonlySet<string>):SquadPool{
 const eligible:FirepowerRow[]=[],excluded:SquadPool["excluded"]=[],seen=new Set<string>();
 for(const row of rows){
  if(row.pal.is_human||seen.has(row.id))continue;
  seen.add(row.id);
  const reasons:ExclusionReason[]=[];
  if(!policy.owner||!row.pal.owner_player_uid||hexGuid(row.pal.owner_player_uid)!==policy.owner)reasons.push("Other owner or unowned");
  if(policy.excludeParty&&row.pal.container_kind==="Party")reasons.push("Active party");
  if(policy.excludeWorkers&&row.pal.container_kind==="Base")reasons.push("Base worker");
  if(policy.excludeOtherStorage&&!["Party","Base","Palbox"].includes(row.pal.container_kind))reasons.push("Other storage");
  if(policy.excludeReserved&&reserved.has(row.id))reasons.push("Protected breeding stock");
  if(policy.excludeSole&&sole.has(row.id))reasons.push("Sole trait carrier");
  if(held.has(row.id))reasons.push("Held out");
  if(row.power===null||!Number.isSafeInteger(row.power)||row.power<=0||row.power>Math.floor(Number.MAX_SAFE_INTEGER/100)||row.elements.length===0)reasons.push("Unknown power or element");
  if(reasons.length)excluded.push({row,reasons});else eligible.push(row);
 }
 return {eligible,excluded};
}
export type SquadMode="maximum"|"minimum";
export interface SquadResult {members:FirepowerRow[];power:number;matching:number;availableMatching:number;target:number;limit:number;quotaMet:boolean;targetMet:boolean;status:"ready"|"shortfall"|"quota-shortfall"|"empty";estimated:number;observed:number;}
/** For a single required element, choose the strongest quota members first.
 * The remaining sorted prefix maximizes power at every feasible squad size;
 * the first prefix reaching target therefore uses the minimum number of Pals.
 * Exact for the supplied scores, not for unobserved in-game enhancements. */
export function optimizeSquad(rows:readonly FirepowerRow[],route:Pick<ExpeditionRoute,"element"|"count"|"firepower">,mode:SquadMode,target=route.firepower,limit=100):SquadResult{
 if(!Number.isSafeInteger(limit)||limit<1||limit>100||!Number.isSafeInteger(target)||target<route.firepower||target<1||!Number.isSafeInteger(route.count)||route.count<0||route.count>100||(route.element!==null&&route.count===0))throw Error("Invalid squad requirements.");
 const sorted=[...new Map(rows.filter(r=>!r.pal.is_human&&r.elements.length>0&&r.power!==null&&Number.isSafeInteger(r.power)&&r.power>0&&r.power<=Math.floor(Number.MAX_SAFE_INTEGER/100)).map(r=>[r.id,r])).values()].sort((a,b)=>b.power!-a.power!||a.id.localeCompare(b.id));
 const required=route.count;
 const matching=route.element?sorted.filter(r=>r.elements.includes(route.element!)):required>0?sorted:[];
 const chosen=matching.slice(0,Math.min(required,limit));
 const seen=new Set(chosen.map(r=>r.id));
 let power=chosen.reduce((n,r)=>n+r.power!,0);
 const quotaPossible=required<=limit&&matching.length>=required;
 for(const r of sorted){
  if(chosen.length>=limit||mode==="minimum"&&quotaPossible&&power>=target)break;
  if(seen.has(r.id))continue;
  chosen.push(r);seen.add(r.id);power+=r.power!;
 }
 const matchCount=route.element?chosen.filter(r=>r.elements.includes(route.element!)).length:required>0?chosen.length:0;
 const quotaMet=matchCount>=required,targetMet=power>=target;
 return {members:chosen,power,matching:matchCount,availableMatching:matching.length,target,limit,quotaMet,targetMet,status:!chosen.length?"empty":!quotaMet?"quota-shortfall":!targetMet?"shortfall":"ready",estimated:chosen.filter(r=>r.source==="estimated").length,observed:chosen.filter(r=>r.source==="observed").length};
}
