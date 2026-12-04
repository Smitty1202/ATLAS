import type { EmpirePlan, WorkerTarget } from "./base-templates";
import { resolvePassiveName, type PassivePreset } from "./passive-presets";
import type { NamedEntry, OwnedPal, PassiveEntry } from "./types";
import { hexGuid } from "../components/palbox/selectors";

export type WorkerStatus = "ready" | "improve" | "missing" | "unconfigured" | "unverified" | "flexible";
export interface WorkforceSlot {
  base: string;
  target: WorkerTarget;
  speciesId?: string;
  required: string[] | null;
  pal?: OwnedPal;
  missingTraits: string[];
  status: WorkerStatus;
}
export interface WorkforceResult {
  slots: WorkforceSlot[];
  protectedCount: number;
  partyExcluded: number;
}
export const instanceKey = (p: OwnedPal) => hexGuid(p.instance_id);
export const RESERVATIONS_KEY = "atlas.basePlanner.reservations.v1";
type StorageLike=Pick<Storage,"getItem"|"setItem">;
export function readReservations(storage:StorageLike=localStorage):string[] {
  const raw=storage.getItem(RESERVATIONS_KEY);
  if(raw===null)return [];
  const value:unknown=JSON.parse(raw);
  if(!Array.isArray(value)||!value.every(v=>typeof v==="string"&&/^[0-9a-f]{32}$/.test(v)))throw Error("Invalid worker reservations.");
  return [...new Set(value)];
}
export function writeReservations(ids:readonly string[],storage:StorageLike=localStorage) {
  if(!ids.every(v=>/^[0-9a-f]{32}$/.test(v)))throw Error("Invalid worker ID.");
  storage.setItem(RESERVATIONS_KEY,JSON.stringify([...new Set(ids)]));
}

/** Explicit custom presets take precedence over Bible defaults. BR/SUP and
 * blank references remain unconfigured unless the user defines a preset. */
export function analyzeWorkforce(plan:EmpirePlan,owned:readonly OwnedPal[],species:readonly NamedEntry[],passives:readonly PassiveEntry[],presets:readonly PassivePreset[],protectedIds:ReadonlySet<string>,includeParty=false):WorkforceResult {
  const speciesIds=new Map(species.map(s=>[s.name,s.id]));
  const passiveIds=new Map(passives.filter(p=>p.pal_facing).map(p=>[p.name,p.id]));
  const availableNames=new Set(passiveIds.keys());
  const presetByName=new Map(presets.map(p=>[p.name.trim().toLowerCase(),p.passives.map(n=>resolvePassiveName(n,availableNames)??n)]));
  const distinct=new Map<string,OwnedPal>();
  for(const p of owned)if(!p.is_human&&!distinct.has(instanceKey(p)))distinct.set(instanceKey(p),p);
  const protectedCount=[...distinct.keys()].filter(id=>protectedIds.has(id)).length;
  const partyExcluded=[...distinct.values()].filter(p=>!protectedIds.has(instanceKey(p))&&!includeParty&&p.container_kind==="Party").length;
  const candidates=[...distinct.values()].filter(p=>!protectedIds.has(instanceKey(p))&&(includeParty||p.container_kind!=="Party")).sort((a,b)=>b.rank-a.rank||b.level-a.level||instanceKey(a).localeCompare(instanceKey(b)));
  const slots:WorkforceSlot[]=[];
  for(const [baseIndex,base] of plan.bases.entries())for(const target of base.workers) {
    const speciesId=speciesIds.get(target.species);
    const required=presetByName.get(target.preset.trim().toLowerCase())??null;
    for(let i=0;i<target.quantity;i++)slots.push({base:(baseIndex+1)+". "+base.name,target,speciesId,required,missingTraits:[],status:target.flexible?"flexible":!speciesId||required?.some(n=>!passiveIds.has(n))?"unverified":required===null?"unconfigured":"missing"});
  }
  const missing=(s:WorkforceSlot,p:OwnedPal)=> (s.required??[]).filter(n=>!p.passives.includes(passiveIds.get(n)!));
  // Maximum-cardinality matching of fully qualified workers first. This avoids
  // consuming a versatile Pal on a loose target when a stricter target needs it.
  const assigned=new Map<string,number>();
  const readyEdges=slots.map(s=>s.status==="missing"?candidates.filter(p=>p.character_id===s.speciesId&&missing(s,p).length===0):[]);
  function match(slot:number,visited:Set<string>):boolean {
    for(const p of readyEdges[slot]){
      const id=instanceKey(p);
      if(visited.has(id))continue;
      visited.add(id);
      const previous=assigned.get(id);
      if(previous===undefined||match(previous,visited)){
        assigned.set(id,slot);
        return true;
      }
    }
    return false;
  }
  for(let i=0;i<slots.length;i++)if(readyEdges[i].length)match(i,new Set());
  const used=new Set(assigned.keys());
  for(const [id,i] of assigned){
    slots[i].pal=distinct.get(id);
    slots[i].status="ready";
  }
  // Then fill incomplete and contextual targets with unique best candidates.
  // Ready maximization is exact; partial matches are deterministic heuristics.
  const remaining=slots.map((s,i)=>({s,i})).filter(({s})=>s.status==="missing"||s.status==="unconfigured").sort((a,b)=>Number(a.s.status==="unconfigured")-Number(b.s.status==="unconfigured")||a.i-b.i);
  for(const {s} of remaining){
    const options=candidates.filter(p=>p.character_id===s.speciesId&&!used.has(instanceKey(p))).sort((a,b)=>missing(s,a).length-missing(s,b).length||b.rank-a.rank||b.level-a.level||instanceKey(a).localeCompare(instanceKey(b)));
    const p=options[0];
    if(!p){s.status="missing";continue;}
    used.add(instanceKey(p));s.pal=p;s.missingTraits=missing(s,p);
    if(s.status!=="unconfigured")s.status="improve";
  }
  return {slots,protectedCount,partyExcluded};
}
