import {expect,test} from "bun:test";
import {auditCollection} from "./collection-audit";
import {reviewCandidate,cleanupFingerprint} from "./collection-cleanup";
import {createChecklist,storeChecklist,readChecklist,clearChecklist,reconcileChecklist,exportChecklist,CHECKLIST_KEY} from "./collection-checklist";
import {hexGuid} from "../components/palbox/selectors";
import type {OwnedPal,SpeciesEntry,SaveSummary,PassiveEntry} from "./types";
import speciesData from "../dev-fixtures/paldex-species.json";
import passiveData from "../dev-fixtures/list-passives.json";
import saveData from "../dev-fixtures/save-summary.json";
const species=speciesData as unknown as SpeciesEntry[],passives=passiveData as unknown as PassiveEntry[],save=saveData as unknown as SaveSummary;
const first=save.pals.find(p=>!p.is_human&&p.owner_player_uid&&species.some(s=>s.id===p.character_id))!,owner=hexGuid(first.owner_player_uid!);
const pal=(n:number,patch:Partial<OwnedPal>={}):OwnedPal=>({...first,instance_id:[n,...Array(15).fill(0)],is_human:false,is_boss:false,is_lucky:false,nickname:null,rank:0,level:10,container_kind:"Palbox",slot_index:n,gender:"Male",ivs:{hp:10,attack:10,defense:10},passives:[],active_skills:[],...patch});
const id=(n:number)=>hexGuid(pal(n).instance_id);
const core=[pal(1,{rank:2,level:60,ivs:{hp:100,attack:100,defense:100}}),pal(2,{gender:"Female",level:60,ivs:{hp:100,attack:100,defense:100}})];
const pals=[...core,pal(3),pal(4),pal(5),pal(6),pal(7)];
const audit=(ps:OwnedPal[]=pals,reserved:string[]=[],warnings:string[]=[])=>auditCollection({...save,pals:ps,warnings},owner,species,passives,{expeditionReserve:0,reserved:new Set(reserved)});
const a=audit(),row=(n:number)=>a.rows.find(r=>r.id===id(n))!;
const make=()=>createChecklist(a,"world",7,id(1),cleanupFingerprint(row(1)),4,3,[reviewCandidate(row(3),"condense"),reviewCandidate(row(4),"transfer"),reviewCandidate(row(5),"transfer"),reviewCandidate(row(6),"transfer")],1);
test("frozen exact reviews persist separately by source and owner",()=>{
 const mem=new Map<string,string>();const storage={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);}};
 const c=make();storeChecklist(c,storage);storeChecklist({...c,source:"other"},storage);
 expect(readChecklist("world",owner,storage)).toEqual(c);expect(readChecklist("other",owner,storage)?.source).toBe("other");
 expect(readChecklist("world","ff".repeat(16),storage)).toBeNull();
 clearChecklist("world",owner,storage);expect(readChecklist("world",owner,storage)).toBeNull();expect(readChecklist("other",owner,storage)?.source).toBe("other");
});
test("reconcile distinguishes disappearance, changed slot, moved container and new protection",()=>{
 const c=make(),next=pals.filter(p=>hexGuid(p.instance_id)!==id(3)).map(p=>hexGuid(p.instance_id)===id(4)?{...p,container_kind:"DimensionalPalStorage" as const}:hexGuid(p.instance_id)===id(5)?{...p,slot_index:20}:p);
 const r=reconcileChecklist(c,audit(next,[id(6)]),"world",5);
 expect(r.items.map(i=>i.status)).toEqual(["missing","moved","changed","protected"]);expect(r.ready).toBe(0);expect(r.occupancyDelta).toBe(-2);
 const out=exportChecklist(c,r);expect(out.includes("Cause unknown")).toBe(true);expect(out.includes("not attributed")).toBe(true);
});
test("same evidence still matches, changed recipient blocks only material reviews",()=>{
 const c=make();expect(reconcileChecklist(c,a,"world",7).ready).toBe(4);
 const changed=pals.map(p=>hexGuid(p.instance_id)===id(1)?{...p,level:61}:p);
 const r=reconcileChecklist(c,audit(changed),"world",7);
 expect(r.recipientChanged).toBe(true);expect(r.items[0].status).toBe("blocked");expect(r.ready).toBe(3);
});
test("source mismatch and parser warnings block reconciliation; no stale review capture",()=>{
 const c=make();expect(reconcileChecklist(c,a,"other",7).blocked).toBe(4);
 const bad=audit(pals,[],["partial"]);expect(reconcileChecklist(c,bad,"world",7).blocked).toBe(4);
 expect(()=>createChecklist(a,"world",7,id(1),"stale",4,3,[reviewCandidate(row(3),"condense")])).toThrow();
 expect(()=>createChecklist(a,"world",7,id(1),cleanupFingerprint(row(1)),4,0,[reviewCandidate(row(4),"transfer")])).toThrow();
});
test("corrupt saved records are not overwritten",()=>{
 const mem=new Map([[CHECKLIST_KEY,"not json"]]);const storage={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);}};
 expect(()=>readChecklist("world",owner,storage)).toThrow();expect(()=>storeChecklist(make(),storage)).toThrow();expect(mem.get(CHECKLIST_KEY)).toBe("not json");
});

test("a changed or reset reserve policy blocks otherwise unchanged checklist reviews",()=>{
 const c=make(),modified={...a,reservePolicy:JSON.stringify([20,[]])};
 const r=reconcileChecklist(c,modified,"world",7);
 expect(r.policyChanged).toBe(true);expect(r.blocked).toBe(4);expect(r.ready).toBe(0);
 expect(reconcileChecklist(c,a,"world",7).policyChanged).toBe(false);
});
test("fresh cross-system commitment after review protects exact material without substitution",()=>{
 const c=make(),changed=auditCollection({...save,pals,warnings:[]},owner,species,passives,{expeditionReserve:0,reserved:new Set(),commitments:{byId:new Map([[id(3),[{role:"breeding",reason:"New pinned parent"}]]]),warnings:[],blocked:false,missing:[],workforce:{slots:0,matched:0,ready:0},savedPlans:1,stationCount:0}});
 const r=reconcileChecklist(c,changed,"world",7);
 expect(r.items[0].status).toBe("protected");expect(r.ready).toBe(3);expect(r.items.map(i=>i.item.id)).toEqual(c.items.map(i=>i.id));
});
test("a failed refresh represented as incomplete audit blocks all checklist actions",()=>{
 const c=make(),bad=audit(pals,[],["Current save refresh failed"]);
 expect(reconcileChecklist(c,bad,"world",7).blocked).toBe(c.items.length);
 expect(()=>createChecklist(bad,"world",7,id(1),cleanupFingerprint(row(1)),4,3,[reviewCandidate(row(3),"condense")])).toThrow();
});
