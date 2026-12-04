import type { EmpirePlan, WorkerTarget } from "./base-templates";
import { validLogistics } from "./base-logistics";
export const BASE_PLAN_KEY = "atlas.basePlanner.v1";

export function blankPlan():EmpirePlan { return {name:"Custom empire",source:"Custom plan",bases:[],reserves:[]}; }
export const sumWorkers=(workers:readonly WorkerTarget[])=>workers.reduce((n,w)=>n+w.quantity,0);

export function procurement(plan:EmpirePlan) {
  const active = plan.bases.flatMap(b=>b.workers);
  const rows = new Map<string,{species:string;active:number;reserve:number}>();
  for(const [workers,field] of [[active,"active"],[plan.reserves,"reserve"]] as const) {
    for(const w of workers) {
      if(w.flexible) continue;
      const row=rows.get(w.species)??{species:w.species,active:0,reserve:0};
      row[field]+=w.quantity;
      rows.set(w.species,row);
    }
  }
  return {
    capacity:plan.bases.reduce((n,b)=>n+b.capacity,0),
    active:sumWorkers(active),
    flexible:sumWorkers(active.filter(w=>w.flexible)),
    reserves:sumWorkers(plan.reserves),
    rows:[...rows.values()].sort((a,b)=>b.active-a.active||a.species.localeCompare(b.species)),
  };
}

function record(value:unknown): value is Record<string,unknown> {
  return !!value && typeof value==="object" && !Array.isArray(value);
}
function validWorker(w:unknown):w is WorkerTarget {
  return record(w) && typeof w.species==="string" && typeof w.role==="string" && typeof w.preset==="string" &&
    typeof w.flexible==="boolean" && (w.flexible || !!w.species.trim()) &&
    typeof w.quantity==="number" && Number.isInteger(w.quantity) && w.quantity>=1 && w.quantity<=50;
}
export function decodePlan(raw:string):EmpirePlan {
  const value:unknown=JSON.parse(raw);
  if(!record(value)||value.version!==1||!record(value.plan)) throw Error("Invalid base plan format.");
  const p=value.plan;
  if(typeof p.name!=="string"||typeof p.source!=="string"||!Array.isArray(p.bases)||p.bases.length>10||
    !Array.isArray(p.reserves)||!p.reserves.every(validWorker)) throw Error("Invalid base plan.");
  for(const b of p.bases) {
    if(!record(b)||typeof b.name!=="string"||typeof b.notes!=="string"||
      (b.logistics!==undefined&&!validLogistics(b.logistics))||
      typeof b.capacity!=="number"||!Number.isInteger(b.capacity)||b.capacity<1||b.capacity>50||
      !Array.isArray(b.workers)||!b.workers.every(validWorker)||!Array.isArray(b.checklist)||
      !b.checklist.every(c=>record(c)&&typeof c.label==="string"&&typeof c.done==="boolean")) throw Error("Invalid base entry.");
  }
  return p as unknown as EmpirePlan;
}
export function encodePlan(plan:EmpirePlan):string {return JSON.stringify({version:1,plan},null,2);}
type StorageLike=Pick<Storage,"getItem"|"setItem">;
export function readPlan(storage:StorageLike=localStorage):EmpirePlan {
  const raw=storage.getItem(BASE_PLAN_KEY);
  return raw===null?blankPlan():decodePlan(raw);
}
export function writePlan(plan:EmpirePlan,storage:StorageLike=localStorage) {
  const raw=encodePlan(plan);
  decodePlan(raw);
  storage.setItem(BASE_PLAN_KEY,raw);
}
