import {isAlpha,type OwnedPal,type SpeciesEntry,type PassiveEntry,type SaveSummary,type ContainerKind} from "./types";
import {hexGuid} from "../components/palbox/selectors";
import {buildSpeciesRoleSummary} from "../views/pal-intelligence/species-roles";
import {buildCondensationSummary} from "../views/pal-intelligence/condensation";
import {baselineStats,expeditionPower,expeditionElements} from "./expedition-firepower";
import type {CommitmentReport} from "./collection-commitments";
import {allocateCollectionReserves,validReserveTargets,type ReserveTarget,type ReserveAllocation} from "./collection-reserves";

export type CollectionRole="collection"|"combat"|"worker"|"breeding"|"expedition"|"deployed"|"protected";
export type CollectionStatus="keep"|"review"|"duplicate"|"unverified";
export interface CollectionRow {id:string;pal:OwnedPal;name:string;roles:CollectionRole[];status:CollectionStatus;reasons:string[];power:number|null;}
export interface CollectionAudit {owner:string;rows:CollectionRow[];speciesCount:number;locations:Partial<Record<ContainerKind,number>>;palboxHumans:number;unknownOwnerCount:number;warnings:string[];reviewBlocked:boolean;reserveAllocations:ReserveAllocation[];reservePolicy:string;}
export const COLLECTION_ROLES:CollectionRole[]=["collection","combat","worker","breeding","expedition","deployed","protected"];
export const COLLECTION_STATUSES:CollectionStatus[]=["keep","review","duplicate","unverified"];
export interface CollectionOptions {expeditionReserve:number;reserved:ReadonlySet<string>;commitments?:CommitmentReport;reserveTargets?:readonly ReserveTarget[];}
const idOf=(p:OwnedPal)=>hexGuid(p.instance_id);
const own=(p:OwnedPal,owner:string)=>!!p.owner_player_uid&&hexGuid(p.owner_player_uid)===owner;
const ivValid=(p:OwnedPal)=>[p.ivs.hp,p.ivs.attack,p.ivs.defense].every(n=>Number.isInteger(n)&&n>=0&&n<=100);
export function validCollectionReserve(n:number):boolean{return Number.isInteger(n)&&n>=0&&n<=100;}
/** One direct owner, all visible storage. Never pool another player's keepers.
 * This is a simultaneous conservative evidence review, not a disposal list.
 * Only the retained keeper core may justify a reviewable duplicate.
 */
export function auditCollection(save:SaveSummary,owner:string,species:readonly SpeciesEntry[],passives:readonly PassiveEntry[],options:CollectionOptions):CollectionAudit{
 if(!save.players.some(p=>p.uid===owner)||!validCollectionReserve(options.expeditionReserve))throw Error("Select a valid owner and expedition reserve (0–100).");
 if(!validReserveTargets(options.reserveTargets??[],species))throw Error("Invalid explicit reserve targets.");
 const bySpecies=new Map(species.map(s=>[s.id,s])),catalog=new Map(passives.map(p=>[p.id,p]));
 const unique=new Map<string,OwnedPal>(),conflicts=new Set<string>();
 for(const p of save.pals){const id=idOf(p),previous=unique.get(id);if(previous){if(JSON.stringify(previous)!==JSON.stringify(p))conflicts.add(id);}else unique.set(id,p);}
 const owned=[...unique.values()].filter(p=>own(p,owner)),pals=owned.filter(p=>!p.is_human).sort((a,b)=>idOf(a).localeCompare(idOf(b)));
 const locations:CollectionAudit["locations"]={},groups=new Map<string,CollectionRow[]>(),rows:CollectionRow[]=[];
 const reviewBlocked=!!options.commitments?.blocked||save.warnings.length>0||conflicts.size>0||!species.length||!passives.some(p=>p.pal_facing);
 const warnings=[...save.warnings,...(options.commitments?.warnings??[]),...(conflicts.size?["Conflicting instance records detected; duplicate recommendations paused."]:[]),...(!species.length||!passives.some(p=>p.pal_facing)?["Catalog data unavailable; duplicate recommendations paused."]:[])];
 const mark=(r:CollectionRow,role:CollectionRole,reason:string)=>{if(!r.roles.includes(role))r.roles.push(role);if(!r.reasons.includes(reason))r.reasons.push(reason);};
 for(const p of pals){
  const s=bySpecies.get(p.character_id),stats=s?baselineStats(p,s.stats):null;
  const r:CollectionRow={id:idOf(p),pal:p,name:s?.name??p.character_id,roles:[],status:"review",reasons:[],power:stats?expeditionPower(stats,p.rank):null};
  locations[p.container_kind]=(locations[p.container_kind]??0)+1;
  if(options.reserved.has(r.id))mark(r,"protected","Shared manual breeding-stock reservation.");
  for(const c of options.commitments?.byId.get(r.id)??[]){mark(r,c.role,c.reason);mark(r,"protected","Exact planning commitment; retain until reviewed.");}
  if(p.container_kind!=="Palbox")mark(r,"protected","Outside Palbox; no cleanup recommendation for this location.");
  if(p.container_kind==="Party"||p.container_kind==="Base")mark(r,"deployed",p.container_kind==="Party"?"Active party.":"Current base worker.");
  if(p.container_kind==="Party")mark(r,"combat","Currently in party.");
  if(p.container_kind==="Base")mark(r,"worker","Currently deployed at a base.");
  if(isAlpha(p))mark(r,"protected","Alpha / Lucky / boss status.");
  if(p.rank!==0)mark(r,"protected","Condensation investment or unrecognized rank.");
  if(p.nickname?.trim())mark(r,"protected","Custom nickname; intentional keeper assumption.");
  if(!s||!ivValid(p)||r.power===null||!p.gender||p.passives.some(t=>!catalog.get(t)?.pal_facing)){mark(r,"protected","Unknown species, stats, gender or passive metadata; manual review only.");r.status="unverified";}
  if(conflicts.has(r.id)){mark(r,"protected","Conflicting records for this instance.");r.status="unverified";}
  rows.push(r);const g=groups.get(p.character_id)??[];g.push(r);groups.set(p.character_id,g);
 }
 // Preserve each recorded trait even if negative or unknown across this owner,
 // including carriers of traits that the catalog does not recognize.
 const carriers=new Map<string,CollectionRow[]>();
 for(const r of rows)for(const t of new Set(r.pal.passives)){const list=carriers.get(t)??[];list.push(r);carriers.set(t,list);}
 for(const [t,list] of carriers)if(list.length===1)mark(list[0],"protected","Only recorded carrier for this owner: "+(catalog.get(t)?.name??t)+".");
 // Reuse the same role evidence and keeper core as Condensation Intelligence.
 for(const group of groups.values()){
  const peers=group.map(r=>r.pal),byId=new Map(group.map(r=>[r.id,r]));
  const roles=buildSpeciesRoleSummary(peers,catalog);
  for(const [role,pick] of [["combat",roles.combat],["worker",roles.worker],["breeding",roles.breeding.male],["breeding",roles.breeding.female]] as const)if(pick){const r=byId.get(idOf(pick.pal))!;mark(r,role,"Species "+role+" reference: "+pick.reasons.join(" "));}
  const representative=[...group].sort((a,b)=>Number(b.roles.length>0)-Number(a.roles.length>0)||b.pal.rank-a.pal.rank||b.pal.level-a.pal.level||(b.power??-1)-(a.power??-1)||a.id.localeCompare(b.id))[0];
  mark(representative,"collection","Retain one representative of this species ID (variants counted separately).");
 }
 // Independent configurable reserve of strongest known Palbox candidates,
 // including role-overlap. This is a count target, not a squad or quota solver.
 const available=rows.filter(r=>r.pal.container_kind==="Palbox"&&r.status!=="unverified"&&r.power!==null&&!options.reserved.has(r.id)&&!options.commitments?.byId.has(r.id));
 const explicit=allocateCollectionReserves(available,options.reserveTargets??[],species);
 const rowById=new Map(rows.map(r=>[r.id,r]));
 for(const allocation of explicit.allocations)for(const id of allocation.ids){const r=rowById.get(id)!;mark(r,"expedition","Explicit "+allocation.target.kind+" reserve: "+(bySpecies.get(allocation.target.value)?.name??allocation.target.value)+" ("+allocation.target.count+" requested). Not an assignment.");}
 const reserve=available.filter(r=>!explicit.used.has(r.id))
  .sort((a,b)=>b.power!-a.power!||a.id.localeCompare(b.id)).slice(0,options.expeditionReserve);
 for(const r of reserve){const elements=expeditionElements(bySpecies.get(r.pal.character_id)?.elements??[]);mark(r,"expedition","Top baseline Palbox reserve ("+options.expeditionReserve+" requested); "+elements.join(" / ")+". Not an active assignment.");}
 for(const group of groups.values()){
  // Seed all already identified roles as keepers before classifying remaining
  // copies. Any later protected-core additions also survive simultaneous review.
  const external=new Map(group.filter(r=>r.roles.length).map(r=>[r.id,r.reasons]));
  const summary=buildCondensationSummary(group.map(r=>r.pal),catalog,external);
  const byId=new Map(group.map(r=>[r.id,r]));
  for(const item of summary.protected){const r=byId.get(idOf(item.pal))!;if(!r.roles.length)mark(r,"protected","Additional species keeper-core evidence.");r.reasons=[...new Set([...r.reasons,...item.reasons])];if(r.status!=="unverified")r.status="keep";}
  const core=group.filter(r=>r.roles.length>0);
  const retainedTraits=new Set(core.flatMap(r=>r.pal.passives)),retainedMoves=new Set(core.flatMap(r=>r.pal.active_skills));
  for(const item of [...summary.safe,...summary.likely,...summary.review]){
   const r=byId.get(idOf(item.pal))!;if(r.roles.length||r.status==="unverified")continue;
   const traitsCovered=r.pal.passives.every(t=>retainedTraits.has(t)),movesCovered=r.pal.active_skills.every(m=>retainedMoves.has(m));
   r.reasons.push(...item.reasons.map(x=>x.replace("Safe at roster level:","Keeper-core evidence:")));
   if(!traitsCovered)r.reasons.push("At least one recorded trait is absent from the retained species core (including negative traits).");
   if(!movesCovered)r.reasons.push("At least one equipped move is absent from the retained species core.");
   if(reviewBlocked){r.status="unverified";r.reasons.push("Audit is incomplete; cleanup suggestions paused.");}
   else if(item.kind==="safe"&&traitsCovered&&movesCovered&&r.pal.container_kind==="Palbox"){r.status="duplicate";r.reasons.push("Reviewable duplicate: all recorded components remain represented in the retained core. Hidden investment and useful combinations are not verified.");}
   else{r.status="review";r.reasons.push("Review manually; not included in the duplicate budget.");}
  }
 }
 return {owner,rows,speciesCount:groups.size,locations,palboxHumans:owned.filter(p=>p.is_human&&p.container_kind==="Palbox").length,unknownOwnerCount:[...unique.values()].filter(p=>!p.owner_player_uid).length,warnings,reviewBlocked,reserveAllocations:explicit.allocations,reservePolicy:JSON.stringify([options.expeditionReserve,options.reserveTargets??[]])};
}
export function filterCollection(rows:readonly CollectionRow[],query:string,status:CollectionStatus|"all",role:CollectionRole|"all",location:ContainerKind|"all",traitNames:ReadonlyMap<string,string>):CollectionRow[]{
 const needle=query.trim().toLowerCase();
 const order:Record<CollectionStatus,number>={duplicate:0,review:1,unverified:2,keep:3};
 return rows.filter(r=>(status==="all"||r.status===status)&&(role==="all"||r.roles.includes(role))&&(location==="all"||r.pal.container_kind===location)&&[r.name,r.pal.nickname??"",r.id,r.pal.character_id,...r.pal.passives.map(t=>traitNames.get(t)??t),...r.reasons].join(" ").toLowerCase().includes(needle)).sort((a,b)=>order[a.status]-order[b.status]||a.name.localeCompare(b.name)||(a.power??-1)-(b.power??-1)||a.id.localeCompare(b.id));
}
