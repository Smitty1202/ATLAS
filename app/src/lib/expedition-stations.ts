import type {FirepowerRow} from "./expedition-firepower";
import type {ExpeditionRoute} from "./expedition-catalog";
import {EXPEDITIONS} from "./expedition-catalog";
import {optimizeSquad,type SquadMode,type SquadResult} from "./expedition-squad";
export const STATION_LIMIT=10; // Planner limit, not a game rule.
export type StationStrategy="priority"|"scarcity";
export interface StationDraft {id:string;name:string;routeId:string;mode:SquadMode;target:string;limit:string;}
export interface StationRequest {id:string;name:string;route:ExpeditionRoute;mode:SquadMode;target:number;limit:number;}
export interface StationAllocation {station:StationRequest;result:SquadResult;order:number;committed:boolean;}
export interface StationPlan {allocations:StationAllocation[];assigned:FirepowerRow[];remaining:FirepowerRow[];ready:number;}
export function newStation(id:string,routeId:string,name="Station"):StationDraft{
 return {id,name,routeId:EXPEDITIONS.some(r=>r.id===routeId)?routeId:EXPEDITIONS[0].id,mode:"minimum",target:"",limit:"100"};
}
export function validateStation(draft:StationDraft):StationRequest|null{
 const route=EXPEDITIONS.find(r=>r.id===draft.routeId);
 if(!route||!draft.id||!draft.name.trim()||!["minimum","maximum"].includes(draft.mode)||!/^\d*$/.test(draft.target.trim())||!/^\d+$/.test(draft.limit.trim()))return null;
 const target=draft.target.trim()?Number(draft.target):route.firepower,limit=Number(draft.limit);
 if(!Number.isSafeInteger(target)||target<route.firepower||!Number.isSafeInteger(limit)||limit<1||limit>100)return null;
 return {id:draft.id,name:draft.name.trim(),route,mode:draft.mode,target,limit};
}
/** Deterministic sequential allocation. Scarcity strategy prioritizes the
 * smallest eligible element-supply/required ratio, then original order.
 * Failed proposals are diagnostics only and reserve no instances. Neither
 * order is a global optimum across stations. All input rows must already
 * pass the shared owner and protection policy. */
export function allocateStations(rows:readonly FirepowerRow[],requests:readonly StationRequest[],strategy:StationStrategy):StationPlan{
 if(requests.length>STATION_LIMIT||new Set(requests.map(s=>s.id)).size!==requests.length)throw Error("Invalid station list.");
 const unique=[...new Map(rows.map(r=>[r.id,r])).values()];
 const supply=(s:StationRequest)=>s.route.count>0?(s.route.element?unique.filter(r=>r.elements.includes(s.route.element!)).length:unique.length)/s.route.count:Infinity;
 const ordered=requests.map((station,index)=>({station,index,scarcity:supply(station)}));
 if(strategy==="scarcity")ordered.sort((a,b)=>a.scarcity-b.scarcity||a.index-b.index);
 let remaining=unique;
 const assigned:FirepowerRow[]=[],allocations:StationAllocation[]=[];
 for(const {station} of ordered){
  const result=optimizeSquad(remaining,station.route,station.mode,station.target,station.limit);
  const committed=result.status==="ready";
  allocations.push({station,result,order:allocations.length+1,committed});
  if(committed){
   const used=new Set(result.members.map(r=>r.id));
   assigned.push(...result.members);remaining=remaining.filter(r=>!used.has(r.id));
  }
 }
 return {allocations,assigned,remaining,ready:allocations.filter(a=>a.committed).length};
}
