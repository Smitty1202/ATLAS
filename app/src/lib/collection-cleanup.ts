import {isAlpha} from "./types";
import type {CollectionAudit,CollectionRow} from "./collection-audit";
import {condensationCopies} from "./expedition-army";
import {hexGuid} from "../components/palbox/selectors";
export type CleanupAction="condense"|"transfer";
export interface ReviewedCandidate {id:string;fingerprint:string;action:CleanupAction;}
export interface CleanupProject {recipient:CollectionRow|null;targetRank:number;copies:number|null;materials:CollectionRow[];transfers:CollectionRow[];reviewed:ReviewedCandidate[];invalid:ReviewedCandidate[];reviewedMaterials:CollectionRow[];reviewedTransfers:CollectionRow[];missingCopies:number|null;storageSlots:number|null;estimatedRecovery:number;}
/** Fingerprint the entire observed Pal record, including slot/location, so a
 * save refresh cannot silently re-use review decisions for changed records. */
export function cleanupFingerprint(row:CollectionRow):string{return JSON.stringify(row.pal);}
export function reviewCandidate(row:CollectionRow,action:CleanupAction):ReviewedCandidate{return {id:row.id,fingerprint:cleanupFingerprint(row),action};}
const direct=(r:CollectionRow,owner:string)=>!r.pal.is_human&&!!r.pal.owner_player_uid&&hexGuid(r.pal.owner_player_uid)===owner;
export function cleanupRecipients(audit:CollectionAudit):CollectionRow[]{
 if(audit.reviewBlocked)return [];
 return audit.rows.filter(r=>direct(r,audit.owner)&&r.status==="keep"&&r.pal.container_kind==="Palbox"&&r.pal.rank>=0&&r.pal.rank<4&&Number.isInteger(r.pal.rank)&&r.power!==null)
  .sort((a,b)=>a.name.localeCompare(b.name)||b.pal.rank-a.pal.rank||b.power!-a.power!||a.id.localeCompare(b.id));
}
/** One explicit recipient; all material candidates come from the simultaneous
 * collection duplicate budget. No automatic consumption, no replacement of
 * reviewed IDs on refresh. Transfer space is user-confirmed free slots, not
 * an inferred capacity or guarantee of transfer eligibility. */
export function buildCleanupProject(audit:CollectionAudit,recipientId:string,targetRank:number,storageSlots:number|null,reviews:readonly ReviewedCandidate[]):CleanupProject{
 const recipient=cleanupRecipients(audit).find(r=>r.id===recipientId)??null;
 const copies=recipient?condensationCopies(recipient.pal.rank,targetRank):null;
 const validCopies=copies!==null&&copies>0?copies:null;
 const validStorage=storageSlots!==null&&Number.isSafeInteger(storageSlots)&&storageSlots>=0?storageSlots:null;
 const duplicates=audit.reviewBlocked?[]:[...new Map(audit.rows.filter(r=>direct(r,audit.owner)&&r.status==="duplicate"&&!r.roles.length&&r.pal.container_kind==="Palbox"&&r.pal.rank===0&&!isAlpha(r.pal)&&!r.pal.nickname?.trim()&&r.power!==null&&r.id!==recipientId).map(r=>[r.id,r])).values()].sort((a,b)=>a.power!-b.power!||a.id.localeCompare(b.id));
 const materials=recipient&&validCopies!==null?duplicates.filter(r=>r.pal.character_id===recipient.pal.character_id):[];
 // All candidate material copies remain available for review; only explicitly
 // reviewed copies occupy material budget. Transfers exclude reviewed material.
 const materialMap=new Map(materials.map(r=>[r.id,r])),duplicateMap=new Map(duplicates.map(r=>[r.id,r]));
 const counts=new Map<string,number>();for(const r of reviews)counts.set(r.id,(counts.get(r.id)??0)+1);
 const reviewed:ReviewedCandidate[]=[],invalid:ReviewedCandidate[]=[],reviewedMaterials:CollectionRow[]=[],reviewedTransfers:CollectionRow[]=[];
 for(const r of reviews){
  const row=(r.action==="condense"?materialMap:duplicateMap).get(r.id);
  const room=r.action==="condense"?validCopies!==null&&reviewedMaterials.length<validCopies:r.action==="transfer"&&validStorage!==null&&reviewedTransfers.length<validStorage;
  if(counts.get(r.id)!==1||!row||!room||r.fingerprint!==cleanupFingerprint(row)){invalid.push(r);continue;}
  reviewed.push(r);(r.action==="condense"?reviewedMaterials:reviewedTransfers).push(row);
 }
 const transferIds=new Set(reviewedMaterials.map(r=>r.id));
 return {recipient,targetRank,copies:validCopies,materials,transfers:duplicates.filter(r=>!transferIds.has(r.id)),reviewed,invalid,reviewedMaterials,reviewedTransfers,missingCopies:validCopies===null?null:validCopies-reviewedMaterials.length,storageSlots:validStorage,estimatedRecovery:invalid.length?0:reviewedMaterials.length+reviewedTransfers.length};
}
