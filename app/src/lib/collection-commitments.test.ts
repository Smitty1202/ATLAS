import {expect,test} from "bun:test";
import {analyzeCommitments,readCommitmentInputs,saveStationSnapshot,readStationSnapshot,clearStationSnapshot,type CommitmentInputs} from "./collection-commitments";
import {auditCollection} from "./collection-audit";
import {hexGuid} from "../components/palbox/selectors";
import {buildFirepowerRoster} from "./expedition-firepower";
import {allocateStations,validateStation,newStation} from "./expedition-stations";
import type {OwnedPal,SpeciesEntry,SaveSummary,PassiveEntry} from "./types";
import speciesData from "../dev-fixtures/paldex-species.json";
import passiveData from "../dev-fixtures/list-passives.json";
import saveData from "../dev-fixtures/save-summary.json";
const species=speciesData as unknown as SpeciesEntry[],passives=passiveData as unknown as PassiveEntry[],save=saveData as unknown as SaveSummary;
const first=save.pals.find(p=>!p.is_human&&p.owner_player_uid&&species.some(s=>s.id===p.character_id))!,owner=hexGuid(first.owner_player_uid!),name=species.find(s=>s.id===first.character_id)!.name;
const pal=(n:number,patch:Partial<OwnedPal>={}):OwnedPal=>({...first,instance_id:[n,...Array(15).fill(0)],is_human:false,is_boss:false,is_lucky:false,nickname:null,rank:0,level:10,container_kind:"Palbox",gender:"Male",ivs:{hp:10,attack:10,defense:10},passives:[],active_skills:[],...patch});
const id=(n:number)=>hexGuid(pal(n).instance_id);
const world={...save,pals:[pal(1,{rank:2,level:60,ivs:{hp:100,attack:100,defense:100}}),pal(2,{gender:"Female",level:60,ivs:{hp:100,attack:100,defense:100}}),pal(3),pal(4),pal(5)],warnings:[]};
const empty=():CommitmentInputs=>({plan:{name:"Test",source:"Custom",bases:[],reserves:[]},presets:[],savedPlans:[],queue:[],station:null,errors:[]});
const saved=(n:number,saveDir="world")=>({name:"Test plan",saveDir,request:{},response:{plans:[{root:{source:{Owned:{instance_id:pal(n).instance_id}},children:[]}}]},activePlan:0});
const run=(i:CommitmentInputs,decision:"use"|"ignore"|"pending"="ignore")=>analyzeCommitments(world,"world",owner,species,passives,new Set(),i,decision);
test("saved exact dependencies and current queue pins protected; other source ignored",()=>{
 const i=empty();i.savedPlans=[saved(3),saved(4,"other")];i.queue=[{spec:{target_species:name,pinned_parents:[pal(5).instance_id,pal(99).instance_id]}}];
 const r=run(i);expect([...r.byId.keys()].sort()).toEqual([id(3),id(5)].sort());expect(r.blocked).toBe(false);
 const a=auditCollection(world,owner,species,passives,{expeditionReserve:0,reserved:new Set(),commitments:r});
 expect(a.rows.find(x=>x.id===id(3))?.status).toBe("keep");expect(a.rows.find(x=>x.id===id(4))?.status).toBe("duplicate");
});
test("legacy, missing and malformed source dependencies pause duplicate review",()=>{
 const i=empty();i.savedPlans=[saved(99),{name:"Legacy",saveDir:"world",request:{},response:{plans:[{root:{source:{Owned:{location:"Palbox"}},children:[]}}]},activePlan:0}];
 const r=run(i);expect(r.blocked).toBe(true);expect(r.missing).toEqual([id(99)]);
 expect(auditCollection(world,owner,species,passives,{expeditionReserve:0,reserved:new Set(),commitments:r}).rows.filter(x=>x.status==="duplicate")).toHaveLength(0);
});
test("workforce and reserve slots match distinct instances after exact holds, require explicit scope confirmation",()=>{
 const i=empty();i.savedPlans=[saved(1)];
 const target={species:name,role:"Worker",preset:"",quantity:1,flexible:false};
 i.plan.bases=[{name:"Base",capacity:1,workers:[target],notes:"",checklist:[]}];i.plan.reserves=[target];
 expect(run(i,"pending").blocked).toBe(true);
 const r=run(i,"use");expect(r.workforce.matched).toBe(2);expect(r.byId.get(id(1))?.map(x=>x.role)).toEqual(["breeding"]);
 expect([...r.byId.values()].filter(x=>x.some(c=>c.role==="worker"))).toHaveLength(2);
 expect(run(i,"ignore").workforce.slots).toBe(0);
});
test("station snapshot stores only successful exact allocations and isolates owner and save",()=>{
 const mem=new Map<string,string>();const storage={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);}};
 const rows=buildFirepowerRoster(world,owner,species).map(r=>({...r,power:1000000}));
 const req=validateStation(newStation("a","grass"))!,hard=validateStation({...newStation("b","grass"),target:"99999999"})!;
 const plan=allocateStations(rows,[req,hard],"priority");
 expect(plan.ready).toBe(1);const snapshot=saveStationSnapshot("world",owner,plan,storage,1);
 expect(snapshot.stations).toHaveLength(1);expect(readStationSnapshot("other",owner,storage)).toBeNull();
 const i=readCommitmentInputs("world",owner,storage);const r=run(i);expect(r.stationCount).toBe(1);expect(r.byId.size).toBe(plan.assigned.length);
 clearStationSnapshot("world",owner,storage);expect(readStationSnapshot("world",owner,storage)).toBeNull();
});
test("invalid storage is reported instead of being silently treated as empty",()=>{
 const mem=new Map([["atlas.savedPlans","not json"]]);const storage={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);}};
 const i=readCommitmentInputs("world",owner,storage);expect(i.errors).toHaveLength(1);expect(run(i).blocked).toBe(true);
});
