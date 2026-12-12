import {expect,test} from "bun:test";
import {auditCollection,filterCollection,validCollectionReserve} from "./collection-audit";
import {hexGuid} from "../components/palbox/selectors";
import type {OwnedPal,SpeciesEntry,SaveSummary,PassiveEntry} from "./types";
import speciesData from "../dev-fixtures/paldex-species.json";
import passiveData from "../dev-fixtures/list-passives.json";
import saveData from "../dev-fixtures/save-summary.json";
const species=speciesData as unknown as SpeciesEntry[],passives=passiveData as unknown as PassiveEntry[],save=saveData as unknown as SaveSummary;
const first=save.pals.find(p=>!p.is_human&&p.owner_player_uid&&species.some(s=>s.id===p.character_id))!;
const owner=hexGuid(first.owner_player_uid!);
const pal=(n:number,patch:Partial<OwnedPal>={}):OwnedPal=>({...first,instance_id:[n,...Array(15).fill(0)],is_human:false,is_boss:false,is_lucky:false,nickname:null,rank:0,level:10,container_kind:"Palbox",gender:"Male",ivs:{hp:10,attack:10,defense:10},passives:[],active_skills:[],...patch});
const id=(n:number)=>hexGuid(pal(n).instance_id);
const audit=(pals:OwnedPal[],reserve=0,reserved:string[]=[],warnings:string[]=[])=>auditCollection({...save,pals,warnings},owner,species,passives,{expeditionReserve:reserve,reserved:new Set(reserved)});
const core=[pal(1,{rank:2,level:60,ivs:{hp:100,attack:100,defense:100}}),pal(2,{gender:"Female",level:60,ivs:{hp:100,attack:100,defense:100}})];
test("owner-only inventory deduplicates exact instances, separates human slots and excludes other owners",()=>{
 const a=audit([...core,pal(3),pal(3),pal(4,{owner_player_uid:[255,...Array(15).fill(0)]}),pal(5,{is_human:true}),pal(6,{owner_player_uid:null})]);
 expect(a.rows).toHaveLength(3);expect(a.locations.Palbox).toBe(3);expect(a.palboxHumans).toBe(1);expect(a.unknownOwnerCount).toBe(1);
 expect(a.rows.find(r=>r.id===id(3))?.status).toBe("duplicate");
});
test("protects reserved, special, deployed, invested and deliberately named copies",()=>{
 const a=audit([...core,pal(3),pal(4,{is_lucky:true}),pal(5,{container_kind:"Base"}),pal(6,{rank:1}),pal(7,{nickname:"Keeper"}),pal(8,{container_kind:"DimensionalPalStorage"}),pal(9)],0,[id(3)]);
 for(const n of [1,2,3,4,5,6,7,8])expect(a.rows.find(r=>r.id===id(n))?.status).toBe("keep");
 expect(a.rows.find(r=>r.id===id(9))?.status).toBe("duplicate");
 expect(a.rows.find(r=>r.id===id(5))?.roles.includes("worker")).toBe(true);
});
test("reviewable duplicate set retains all recorded traits and equipped moves together",()=>{
 const negative=passives.find(p=>p.pal_facing&&p.rank<0)!;
 const a=audit([...core,pal(3,{passives:[negative.id]}),pal(4,{passives:[negative.id]}),pal(5,{passives:["unknown-trait"]}),pal(6,{active_skills:["unique-skill"]}),pal(7)]);
 expect(a.rows.find(r=>r.id===id(5))?.status).toBe("unverified");
 expect(a.rows.filter(r=>[id(3),id(4),id(6)].includes(r.id)&&r.status==="duplicate")).toHaveLength(0);
 expect(a.rows.find(r=>r.id===id(7))?.status).toBe("duplicate");
 const retained=a.rows.filter(r=>r.status!=="duplicate");
 for(const r of a.rows.filter(r=>r.status==="duplicate")){expect(r.pal.passives.every(t=>retained.some(k=>k.pal.passives.includes(t)))).toBe(true);expect(r.pal.active_skills.every(t=>retained.some(k=>k.pal.active_skills.includes(t)))).toBe(true);}
});
test("expedition reserve is deterministic and does not imply actual deployment",()=>{
 const a=audit([...core,pal(3),pal(4)],3),b=audit([pal(4),pal(3),...core],3);
 expect(a.rows.filter(r=>r.roles.includes("expedition")).map(r=>r.id)).toEqual(b.rows.filter(r=>r.roles.includes("expedition")).map(r=>r.id));
 expect(a.rows.filter(r=>r.roles.includes("expedition"))).toHaveLength(3);
 expect(a.rows.filter(r=>r.roles.includes("deployed"))).toHaveLength(0);
 expect(a.rows.filter(r=>r.status==="duplicate")).toHaveLength(1);
 expect(validCollectionReserve(101)).toBe(false);
});
test("parser warnings, conflicting records and unavailable catalog fail closed",()=>{
 expect(audit([...core,pal(3)],0,[],["incomplete roster"]).rows.filter(r=>r.status==="duplicate")).toHaveLength(0);
 expect(audit([...core,pal(3),pal(3,{level:20})]).reviewBlocked).toBe(true);
 expect(auditCollection({...save,pals:[...core,pal(3)],warnings:[]},owner,species,[],{expeditionReserve:0,reserved:new Set()}).reviewBlocked).toBe(true);
});
test("fixture audit: each directly owned nonhuman instance once, role overlap and exhaustive status counts",()=>{
 const a=auditCollection(save,owner,species,passives,{expeditionReserve:20,reserved:new Set()});
 expect(a.rows.length).toBe(new Set(save.pals.filter(p=>!p.is_human&&p.owner_player_uid&&hexGuid(p.owner_player_uid)===owner).map(p=>hexGuid(p.instance_id))).size);
 expect(a.rows.filter(r=>r.roles.includes("collection"))).toHaveLength(a.speciesCount);
 expect(a.rows.filter(r=>r.status==="duplicate").every(r=>r.roles.length===0&&r.pal.container_kind==="Palbox")).toBe(true);
 expect(filterCollection(a.rows,"","duplicate","all","Palbox",new Map()).length).toBe(a.rows.filter(r=>r.status==="duplicate").length);
});
