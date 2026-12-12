import type {OwnedPal,SaveSummary,SpeciesEntry,PassiveEntry} from "./types";
import type {EmpirePlan} from "./base-templates";
import type {PassivePreset} from "./passive-presets";
import {readPlan} from "./base-planner";
import {readPresets} from "./passive-presets";
import {BIBLE_PRESETS} from "./base-templates";
import {analyzeWorkforce} from "./base-workforce";
import {hexGuid} from "../components/palbox/selectors";
import type {StationPlan} from "./expedition-stations";

export type CommitmentRole="breeding"|"worker"|"expedition";
export interface Commitment {role:CommitmentRole;reason:string;}
export interface CommitmentReport {byId:Map<string,Commitment[]>;warnings:string[];blocked:boolean;missing:string[];workforce:{slots:number;matched:number;ready:number};savedPlans:number;stationCount:number;}
export interface StationSnapshot {version:1;saveDir:string;owner:string;created:number;stations:{name:string;route:string;members:{id:string;species:string}[]}[];}
export const SNAPSHOT_KEY="atlas.collection.stationCommitments.v1";
type ReadStorage=Pick<Storage,"getItem">;
type StorageLike=Pick<Storage,"getItem"|"setItem">;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const guid=(v:unknown):v is number[]=>Array.isArray(v)&&v.length===16&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=255);
const validId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{32}$/.test(v);
const own=(p:OwnedPal,owner:string)=>!p.is_human&&!!p.owner_player_uid&&hexGuid(p.owner_player_uid)===owner;
const scopeKey=(saveDir:string,owner:string)=>JSON.stringify([saveDir,owner]);
function readArray(key:string,storage:ReadStorage):unknown[]{
 const raw=storage.getItem(key);if(raw===null)return [];
 const data:unknown=JSON.parse(raw);if(!Array.isArray(data))throw Error("Invalid "+key+" storage.");
 return data;
}
function decodeSnapshots(raw:string|null):StationSnapshot[]{
 if(raw===null)return [];
 const data:unknown=JSON.parse(raw);
 if(!Array.isArray(data)||!data.every(s=>object(s)&&s.version===1&&typeof s.saveDir==="string"&&validId(s.owner)&&Number.isSafeInteger(s.created)&&Array.isArray(s.stations)&&s.stations.every((v:unknown)=>object(v)&&typeof v.name==="string"&&typeof v.route==="string"&&Array.isArray(v.members)&&v.members.every((m:unknown)=>object(m)&&validId(m.id)&&typeof m.species==="string"))))throw Error("Invalid station commitment storage.");
 const rows=data as StationSnapshot[];
 if(new Set(rows.map(s=>scopeKey(s.saveDir,s.owner))).size!==rows.length||rows.some(s=>new Set(s.stations.flatMap(t=>t.members.map(m=>m.id))).size!==s.stations.reduce((n,t)=>n+t.members.length,0)))throw Error("Duplicate station commitments.");
 return rows;
}
export function readStationSnapshot(saveDir:string,owner:string,storage:ReadStorage=localStorage):StationSnapshot|null{
 return decodeSnapshots(storage.getItem(SNAPSHOT_KEY)).find(s=>s.saveDir===saveDir&&s.owner===owner)??null;
}
export function saveStationSnapshot(saveDir:string,owner:string,plan:StationPlan,storage:StorageLike=localStorage,now=Date.now()):StationSnapshot{
 if(!saveDir||!validId(owner))throw Error("Choose a save and owner.");
 const snapshot:StationSnapshot={version:1,saveDir,owner,created:now,stations:plan.allocations.filter(a=>a.committed).map(a=>({name:a.station.name,route:a.station.route.name,members:a.result.members.map(r=>{
  if(!own(r.pal,owner)||!validId(r.id)||r.id!==hexGuid(r.pal.instance_id))throw Error("Station member is not directly owned by selected player.");
  return {id:r.id,species:r.pal.character_id};
 })}))};
 const next=[...decodeSnapshots(storage.getItem(SNAPSHOT_KEY)).filter(s=>scopeKey(s.saveDir,s.owner)!==scopeKey(saveDir,owner)),snapshot];
 const raw=JSON.stringify(next);decodeSnapshots(raw);storage.setItem(SNAPSHOT_KEY,raw);return snapshot;
}
export function clearStationSnapshot(saveDir:string,owner:string,storage:StorageLike=localStorage):void{
 const next=decodeSnapshots(storage.getItem(SNAPSHOT_KEY)).filter(s=>scopeKey(s.saveDir,s.owner)!==scopeKey(saveDir,owner));storage.setItem(SNAPSHOT_KEY,JSON.stringify(next));
}
export interface CommitmentInputs {plan:EmpirePlan;presets:PassivePreset[];savedPlans:unknown[];queue:unknown[];station:StationSnapshot|null;errors:string[];}
export function readCommitmentInputs(saveDir:string,owner:string,storage:StorageLike=localStorage):CommitmentInputs{
 const result:CommitmentInputs={plan:{name:"Custom empire",source:"Custom plan",bases:[],reserves:[]},presets:[],savedPlans:[],queue:[],station:null,errors:[]};
 function attempt(label:string,fn:()=>void){try{fn();}catch(e){result.errors.push(label+": "+String(e));}}
 attempt("Base plan",()=>{result.plan=readPlan(storage);});
 attempt("Passive presets",()=>{result.presets=readPresets(storage);});
 attempt("Saved Solver plans",()=>{result.savedPlans=readArray("atlas.savedPlans",storage);});
 attempt("Solver queue",()=>{result.queue=readArray("atlas.solverQueue",storage);});
 attempt("Station commitments",()=>{result.station=readStationSnapshot(saveDir,owner,storage);});
 return result;
}
/** Resolve only exact recorded GUID dependencies. Legacy owned nodes without
 * an instance ID are unverifiable; never silently substitute a species peer.
 * Saved plans are source-labeled (not universal world identity). Queue pins
 * lack a source label, so only current directly owned matching IDs are held.
 * Recompute workforce matching after excluding exact breeding/station holds.
 */
export function analyzeCommitments(save:SaveSummary,saveDir:string,owner:string,species:readonly SpeciesEntry[],passives:readonly PassiveEntry[],reserved:ReadonlySet<string>,inputs:CommitmentInputs,baseDecision:"use"|"ignore"|"pending",sessions:readonly {name:string;plan:unknown}[]=[]):CommitmentReport{
 const result:CommitmentReport={byId:new Map(),warnings:[...inputs.errors],blocked:inputs.errors.length>0,missing:[],workforce:{slots:0,matched:0,ready:0},savedPlans:0,stationCount:0};
 const all=new Map(save.pals.map(p=>[hexGuid(p.instance_id),p])),owned=[...all.values()].filter(p=>own(p,owner));
 function warn(message:string,block=false){if(!result.warnings.includes(message))result.warnings.push(message);if(block)result.blocked=true;}
 function hold(id:string,role:CommitmentRole,reason:string,expectedSpecies?:string,sourceBound=true){
  const p=all.get(id);
  if(!p){if(sourceBound&&!result.missing.includes(id))result.missing.push(id);return;}
  if(!own(p,owner)){if(expectedSpecies!==undefined)warn("Station member no longer belongs to the selected owner: "+id.slice(-6),true);return;}
  if(expectedSpecies!==undefined&&p.character_id!==expectedSpecies){warn("Station instance species mismatch: "+id.slice(-6),true);return;}
  const list=result.byId.get(id)??[];if(!list.some(c=>c.role===role&&c.reason===reason))list.push({role,reason});result.byId.set(id,list);
 }
 function pins(request:unknown,label:string,sourceBound:boolean){
  if(!object(request)){warn(label+": invalid request.",true);return;}
  if(request.pinned_parents===undefined)return;
  if(!Array.isArray(request.pinned_parents)||!request.pinned_parents.every(guid)){warn(label+": invalid parent pins.",true);return;}
  for(const pin of request.pinned_parents)hold(hexGuid(pin),"breeding",label+" — pinned parent",undefined,sourceBound);
 }
 function plan(raw:unknown,label:string){
  if(!object(raw)||typeof raw.saveDir!=="string"){warn(label+": missing plan source.",true);return;}
  if(raw.saveDir!==saveDir)return;
  if(!object(raw.request)||!object(raw.response)||!Array.isArray(raw.response.plans)||!Number.isSafeInteger(raw.activePlan)){warn(label+": invalid saved plan.",true);return;}
  // Explicit named-player requests for another owner are not applicable.
  if(raw.request.player_uid!==undefined){if(!guid(raw.request.player_uid)){warn(label+": invalid player scope.",true);return;}if(hexGuid(raw.request.player_uid)!==owner)return;}
  pins(raw.request,label,true);
  if(raw.response.plans.length===0)return;
  const active=raw.response.plans[Number(raw.activePlan)]??raw.response.plans[0];
  if(!object(active)||!object(active.root)){warn(label+": missing active plan root.",true);return;}
  const stack:unknown[]=[active.root];let count=0;
  while(stack.length){
   const node=stack.pop();if(++count>10000||!object(node)||!Array.isArray(node.children)){warn(label+": malformed plan tree.",true);break;}
   const source=node.source;
   if(object(source)&&"Owned" in source){if(!object(source.Owned)||!guid(source.Owned.instance_id))warn(label+": legacy owned node without exact instance ID; review or re-solve.",true);else hold(hexGuid(source.Owned.instance_id),"breeding",label+" — owned dependency");}
   else if(source!=="Bred"&&!(object(source)&&"Wild" in source))warn(label+": unknown node source.",true);
   stack.push(...node.children);
  }
 }
 for(const raw of inputs.savedPlans){
  if(!object(raw)||typeof raw.name!=="string"){warn("Malformed saved Solver plan.",true);continue;}
  if(raw.saveDir===saveDir)result.savedPlans++;
  plan(raw,"Saved Solver: "+raw.name);
 }
 for(const s of sessions)plan(s.plan,s.name);
 for(const raw of inputs.queue){if(!object(raw)||!object(raw.spec)){warn("Malformed Solver queue entry.",true);continue;}pins(raw.spec,"Solver queue: "+String(raw.spec.target_species??"target"),false);}
 if(inputs.station){
  if(inputs.station.saveDir!==saveDir||inputs.station.owner!==owner)warn("Station snapshot scope mismatch.",true);
  else {result.stationCount=inputs.station.stations.length;for(const s of inputs.station.stations)for(const m of s.members)hold(m.id,"expedition","Saved station: "+s.name+" · "+s.route,m.species);}
 }
 const hasPlan=inputs.plan.bases.length>0||inputs.plan.reserves.length>0;
 if(hasPlan&&baseDecision==="pending")warn("Confirm whether the installation-wide Base Planner plan applies to this owner.",true);
 if(hasPlan&&baseDecision==="use"){
  // Include named reserve slots in the same matching pass to avoid double use.
  // Existing deployment is not inferred from proposed assignments.
  const reserveBase={name:"Reserve pool",capacity:1,notes:"",workers:inputs.plan.reserves,checklist:[]};
  const combined={...inputs.plan,bases:[...inputs.plan.bases,...(inputs.plan.reserves.length?[reserveBase]:[])]};
  const protectedIds=new Set([...reserved,...result.byId.keys()]);
  const candidates=owned.filter(p=>p.container_kind==="Palbox"||p.container_kind==="Base");
  const work=analyzeWorkforce(combined,candidates,species,passives,[...BIBLE_PRESETS,...inputs.presets],protectedIds);
  result.workforce={slots:work.slots.filter(s=>!s.target.flexible).length,matched:work.slots.filter(s=>!!s.pal).length,ready:work.slots.filter(s=>s.status==="ready").length};
  for(const s of work.slots){if(s.status==="unverified")warn("Unverified workforce target: "+s.target.species+" / "+s.target.preset,true);
   if(s.pal)hold(hexGuid(s.pal.instance_id),"worker","Proposed workforce: "+s.base+" · "+s.target.role+" ("+s.status+")");
  }
 }
 for(const [id,items] of result.byId)if(new Set(items.map(c=>c.role)).size>1)warn("Overlapping exact commitments for "+id.slice(-6)+"; review before assigning.");
 if(result.missing.length)warn(result.missing.length+" exact dependency ID(s) absent from this save; review stale plans. No substitutions made.",true);
 return result;
}
