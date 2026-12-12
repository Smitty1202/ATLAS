import {expect,test} from "bun:test";
import {auditCollection} from "./collection-audit";
import {allocateCollectionReserves,validReserveTargets} from "./collection-reserves";
import {buildCleanupProject,cleanupRecipients,reviewCandidate} from "./collection-cleanup";
import {expeditionElements} from "./expedition-firepower";
import {hexGuid} from "../components/palbox/selectors";
import type {OwnedPal,SpeciesEntry,SaveSummary,PassiveEntry} from "./types";
import speciesData from "../dev-fixtures/paldex-species.json";
import passiveData from "../dev-fixtures/list-passives.json";
import saveData from "../dev-fixtures/save-summary.json";
const species=speciesData as unknown as SpeciesEntry[],passives=passiveData as unknown as PassiveEntry[],save=saveData as unknown as SaveSummary;
const first=save.pals.find(p=>!p.is_human&&p.owner_player_uid&&species.some(s=>s.id===p.character_id&&s.elements.length>0))!,owner=hexGuid(first.owner_player_uid!),entry=species.find(s=>s.id===first.character_id)!;
const pal=(n:number,patch:Partial<OwnedPal>={}):OwnedPal=>({...first,instance_id:[n,...Array(15).fill(0)],is_human:false,is_boss:false,is_lucky:false,nickname:null,rank:0,level:10,container_kind:"Palbox",gender:"Male",ivs:{hp:10,attack:10,defense:10},passives:[],active_skills:[],...patch});
const id=(n:number)=>hexGuid(pal(n).instance_id);
const core=[pal(1,{rank:2,level:60,ivs:{hp:100,attack:100,defense:100}}),pal(2,{gender:"Female",level:60,ivs:{hp:100,attack:100,defense:100}})];
const pals=[...core,...Array.from({length:8},(_,i)=>pal(i+3))];
const audit=(ps:OwnedPal[]=pals,reserved:string[]=[],warnings:string[]=[])=>auditCollection({...save,pals:ps,warnings},owner,species,passives,{expeditionReserve:0,reserved:new Set(reserved)});
test("explicit species and element reserve budgets do not double-count, then generic reserve fills",()=>{
 const targets=[{kind:"element" as const,value:expeditionElements(entry.elements)[0],count:3},{kind:"species" as const,value:entry.id,count:3}];
 const a=auditCollection({...save,pals,warnings:[]},owner,species,passives,{expeditionReserve:1,reserved:new Set(),reserveTargets:targets});
 expect(a.reserveAllocations[0].target.kind).toBe("species");
 expect(new Set(a.reserveAllocations.flatMap(r=>r.ids)).size).toBe(6);
 expect(a.rows.filter(r=>r.roles.includes("expedition"))).toHaveLength(7);
 expect(a.reserveAllocations.every(x=>x.missing===0)).toBe(true);
 expect(validReserveTargets([...targets,targets[0]],species)).toBe(false);
});
test("reserve shortfall and scope exclusion",()=>{
 const a=audit(pals);
 const r=allocateCollectionReserves(a.rows,[{kind:"species",value:entry.id,count:100}],species);
 expect(r.allocations[0].missing).toBe(90);
});
test("explicit recipient only, reviewed material and storage transfer never double count",()=>{
 const a=audit();const r=a.rows.find(r=>r.id===id(3))!,t=a.rows.find(r=>r.id===id(4))!;
 expect(cleanupRecipients(a).some(r=>r.id===id(1))).toBe(true);
 expect(buildCleanupProject(a,"",4,2,[]).copies).toBeNull();
 const p=buildCleanupProject(a,id(1),4,2,[reviewCandidate(r,"condense"),reviewCandidate(t,"transfer")]);
 expect(p.copies).toBe(36);expect(p.missingCopies).toBe(35);expect(p.estimatedRecovery).toBe(2);expect(p.invalid).toHaveLength(0);
 const both=buildCleanupProject(a,id(1),4,2,[reviewCandidate(r,"condense"),reviewCandidate(r,"transfer")]);
 expect(both.invalid).toHaveLength(2);expect(both.estimatedRecovery).toBe(0);
});
test("changed/moved/protected candidates invalidate exact reviews without substitution",()=>{
 const a=audit(),r=a.rows.find(r=>r.id===id(3))!,review=reviewCandidate(r,"condense");
 for(const changed of [audit(pals.map(p=>hexGuid(p.instance_id)===id(3)?{...p,level:11}:p)),audit(pals,[id(3)]),audit(pals.filter(p=>hexGuid(p.instance_id)!==id(3))),audit(pals.map(p=>hexGuid(p.instance_id)===id(3)?{...p,container_kind:"DimensionalPalStorage"}:p)),audit(pals,[],["partial save"])]){
  const project=buildCleanupProject(changed,id(1),4,5,[review]);expect(project.invalid).toHaveLength(1);expect(project.estimatedRecovery).toBe(0);
 }
});
test("manual storage free-slot and rank budget guardrails",()=>{
 const a=audit(),r=a.rows.find(r=>r.id===id(3))!,t=a.rows.find(r=>r.id===id(4))!;
 expect(buildCleanupProject(a,id(1),4,null,[reviewCandidate(r,"transfer")]).invalid).toHaveLength(1);
 expect(buildCleanupProject(a,id(1),4,1,[reviewCandidate(r,"transfer"),reviewCandidate(t,"transfer")]).estimatedRecovery).toBe(0);
 expect(buildCleanupProject(a,id(1),2,1,[reviewCandidate(r,"condense")]).invalid).toHaveLength(1);
});
