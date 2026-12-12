import type {CollectionAudit,CollectionRow} from "./collection-audit";
import {buildCleanupProject,cleanupFingerprint,type ReviewedCandidate} from "./collection-cleanup";
import type {ContainerKind} from "./types";

export const CHECKLIST_KEY="atlas.collection.cleanupChecklist.v1";
export interface ChecklistItem extends ReviewedCandidate {name:string;species:string;slot:number|null;reasons:string[];}
export interface CleanupChecklist {version:1;source:string;owner:string;created:number;occupancy:number;reservePolicy:string;recipient:{id:string;fingerprint:string;name:string}|null;targetRank:number;storageSlots:number|null;items:ChecklistItem[];}
export type ReconcileStatus="ready"|"changed"|"moved"|"missing"|"protected"|"blocked";
export interface ReconciledItem {item:ChecklistItem;row:CollectionRow|null;status:ReconcileStatus;reason:string;}
export interface ChecklistReport {items:ReconciledItem[];ready:number;missing:number;moved:number;changed:number;protected:number;blocked:number;observedOccupancy:number;occupancyDelta:number;recipientChanged:boolean;policyChanged:boolean;}
type StorageLike=Pick<Storage,"getItem"|"setItem">;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{32}$/.test(v);
const nonneg=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const validFingerprint=(v:unknown):v is string=>{if(typeof v!=="string")return false;try{const p:unknown=JSON.parse(v);return obj(p)&&typeof p.character_id==="string"&&typeof p.container_kind==="string";}catch{return false;}};
const key=(source:string,owner:string)=>JSON.stringify([source,owner]);
function validChecklist(v:unknown):v is CleanupChecklist{
 if(!obj(v)||v.version!==1||typeof v.source!=="string"||!v.source||!id(v.owner)||!nonneg(v.created)||v.created>8640000000000000||!nonneg(v.occupancy)||typeof v.reservePolicy!=="string"||!nonneg(v.targetRank)||v.targetRank<1||v.targetRank>4||!(v.storageSlots===null||nonneg(v.storageSlots))||!Array.isArray(v.items)||!v.items.length||v.items.length>10000)return false;
 if(v.recipient!==null&&(!obj(v.recipient)||!id(v.recipient.id)||!validFingerprint(v.recipient.fingerprint)||typeof v.recipient.name!=="string"))return false;
 if(!v.items.every(i=>obj(i)&&id(i.id)&&validFingerprint(i.fingerprint)&&(i.action==="condense"||i.action==="transfer")&&typeof i.name==="string"&&typeof i.species==="string"&&(i.slot===null||nonneg(i.slot))&&Array.isArray(i.reasons)&&i.reasons.every(r=>typeof r==="string")))return false;
 const items=v.items as ChecklistItem[];
 return new Set(items.map(i=>i.id)).size===items.length&&(!v.recipient||items.every(i=>i.id!==(v.recipient as {id:string}).id))&&(!items.some(i=>i.action==="condense")||v.recipient!==null)&&items.filter(i=>i.action==="transfer").length<=(typeof v.storageSlots==="number"?v.storageSlots:0);
}
function readAll(storage:StorageLike):CleanupChecklist[]{
 const raw=storage.getItem(CHECKLIST_KEY);if(raw===null)return [];
 const data:unknown=JSON.parse(raw);
 if(!Array.isArray(data)||!data.every(validChecklist)||new Set(data.map(c=>key(c.source,c.owner))).size!==data.length)throw Error("Invalid saved cleanup checklist storage.");
 return data;
}
export function readChecklist(source:string,owner:string,storage:StorageLike=localStorage):CleanupChecklist|null{return readAll(storage).find(c=>c.source===source&&c.owner===owner)??null;}
export function storeChecklist(c:CleanupChecklist,storage:StorageLike=localStorage):void{
 if(!validChecklist(c))throw Error("Invalid cleanup checklist.");
 const others=readAll(storage).filter(x=>key(x.source,x.owner)!==key(c.source,c.owner));
 storage.setItem(CHECKLIST_KEY,JSON.stringify([...others,c]));
}
export function clearChecklist(source:string,owner:string,storage:StorageLike=localStorage):void{storage.setItem(CHECKLIST_KEY,JSON.stringify(readAll(storage).filter(c=>key(c.source,c.owner)!==key(source,owner))));}
/** Freeze a fully validated set of exact reviewed instances. No implicit
 * candidates or stale reviewed rows may enter a checklist. */
export function createChecklist(audit:CollectionAudit,source:string,occupancy:number,recipientId:string,recipientFingerprint:string,targetRank:number,storageSlots:number|null,reviews:readonly ReviewedCandidate[],now=Date.now()):CleanupChecklist{
 if(audit.reviewBlocked||!reviews.length||!source||!nonneg(occupancy))throw Error("A complete audit and at least one current reviewed candidate are required.");
 const project=buildCleanupProject(audit,recipientId,targetRank,storageSlots,reviews);
 const needsRecipient=reviews.some(r=>r.action==="condense");
 if(project.invalid.length||project.reviewed.length!==reviews.length||(needsRecipient&&(!project.recipient||cleanupFingerprint(project.recipient)!==recipientFingerprint)))throw Error("Re-review stale or over-budget candidates and the exact recipient.");
 const rows=new Map(audit.rows.map(r=>[r.id,r]));
 const c:CleanupChecklist={version:1,source,owner:audit.owner,created:now,occupancy,reservePolicy:audit.reservePolicy,recipient:needsRecipient&&project.recipient?{id:project.recipient.id,fingerprint:cleanupFingerprint(project.recipient),name:project.recipient.name}:null,targetRank,storageSlots:project.storageSlots,items:project.reviewed.map(r=>{const row=rows.get(r.id)!;return {...r,name:row.name,species:row.pal.character_id,slot:row.pal.slot_index,reasons:[...row.reasons]};})};
 if(!validChecklist(c))throw Error("Could not validate reviewed checklist.");
 return c;
}
/** Compare a frozen checklist to current recorded evidence. Missing is not
 * consumed; moved is not verified transfer success. Current duplicate budget
 * and exact recipient must both still pass for a ready item. */
export function reconcileChecklist(c:CleanupChecklist,audit:CollectionAudit,source:string,occupancy:number):ChecklistReport{
 const scope=c.source===source&&c.owner===audit.owner,rows=new Map(audit.rows.map(r=>[r.id,r]));
 const recipient=c.recipient?rows.get(c.recipient.id):null;
 const recipientChanged=!!c.recipient&&(!recipient||cleanupFingerprint(recipient)!==c.recipient.fingerprint||recipient.status!=="keep");
 const policyChanged=c.reservePolicy!==audit.reservePolicy;
 const candidates=c.items.filter(i=>{const r=rows.get(i.id);return r&&cleanupFingerprint(r)===i.fingerprint&&r.status==="duplicate";});
 const project=buildCleanupProject(audit,recipientChanged?"":c.recipient?.id??"",c.targetRank,c.storageSlots,candidates);
 const valid=new Set(project.reviewed.map(r=>r.id));
 const items:ReconciledItem[]=c.items.map(item=>{
  const row=scope?rows.get(item.id)??null:null;
  const result=(status:ReconcileStatus,reason:string):ReconciledItem=>({item,row,status,reason});
  if(!scope||audit.reviewBlocked)return result("blocked","Current source, owner or audit is not verified.");
  if(!row)return result("missing","Instance no longer appears in this owner's recorded roster. Cause unknown.");
  if(row.pal.character_id!==item.species)return result("changed","Instance species differs; check the save source.");
  const original=JSON.parse(item.fingerprint) as {container_kind:ContainerKind;container_id:unknown;slot_index:number|null};
  if(row.pal.container_kind!==original.container_kind||JSON.stringify(row.pal.container_id)!==JSON.stringify(original.container_id))return result("moved","Recorded container changed to "+row.pal.container_kind+". Not proof of completed transfer.");
  if(cleanupFingerprint(row)!==item.fingerprint)return result("changed","Recorded attributes or raw slot changed; re-review required.");
  if(row.status!=="duplicate")return result("protected","Current keeper evidence or review classification no longer permits duplicate planning.");
  if(policyChanged)return result("blocked","Reserve policy differs from the saved review. Restore the original targets or create a newly reviewed checklist.");
  if(item.action==="condense"&&recipientChanged)return result("blocked","Exact condensation recipient changed or is unavailable.");
  if(!valid.has(item.id))return result("blocked","Current project budget or recipient eligibility no longer permits this review.");
  return result("ready","Recorded evidence still matches; independently verify actual game state before acting.");
 });
 const count=(s:ReconcileStatus)=>items.filter(i=>i.status===s).length;
 return {items,ready:count("ready"),missing:count("missing"),moved:count("moved"),changed:count("changed"),protected:count("protected"),blocked:count("blocked"),observedOccupancy:occupancy,occupancyDelta:occupancy-c.occupancy,recipientChanged,policyChanged};
}
export function exportChecklist(c:CleanupChecklist,report:ChecklistReport):string{
 const lines=["ATLAS — cleanup review checklist (advisory only)","Source: "+c.source,"Owner: "+c.owner,"Created: "+new Date(c.created).toISOString(),"Recorded Palbox occupancy at review: "+c.occupancy,"Current recorded occupancy: "+report.observedOccupancy,"Observed net occupancy change: "+report.occupancyDelta+" (not attributed to this checklist)","Recipient: "+(c.recipient?c.recipient.name+" / "+c.recipient.id+" / target "+c.targetRank+" stars":"None"),"Original manually entered storage slots: "+(c.storageSlots??"not entered"),"Original reserve policy: "+c.reservePolicy,"Current reserve policy differs: "+(report.policyChanged?"yes — restore or re-review":"no"),"Recheck actual free slots, hidden upgrades, exact instances, and current game rules. Missing does not prove consumption. Moved does not prove completion.",""];
 for(const x of report.items){lines.push("[ ] "+x.item.action.toUpperCase()+" | "+x.item.name+" | "+x.item.id+" | original raw slot "+(x.item.slot??"unknown")+" | "+x.status.toUpperCase(),x.reason,...x.item.reasons.map(r=>"  "+r),"");}
 return lines.join("\n");
}
