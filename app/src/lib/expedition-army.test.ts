import {expect,test} from "bun:test";
import {condensationCopies,armyMaterialPool,planArmyUpgrade} from "./expedition-army";
import {buildFirepowerRoster} from "./expedition-firepower";
import {hexGuid} from "../components/palbox/selectors";
import type {OwnedPal,SpeciesEntry,SaveSummary,PassiveEntry} from "./types";
import speciesData from "../dev-fixtures/paldex-species.json";
import saveData from "../dev-fixtures/save-summary.json";
const species=speciesData as unknown as SpeciesEntry[],save=saveData as unknown as SaveSummary;
const first=save.pals.find(p=>!p.is_human&&p.owner_player_uid&&species.some(s=>s.id===p.character_id))!;
const entry=species.find(s=>s.id===first.character_id)!;
const owner=hexGuid(first.owner_player_uid!);
const pal=(n:number,patch:Partial<OwnedPal>={}):OwnedPal=>({...first,instance_id:[n,...Array(15).fill(0)],is_human:false,is_boss:false,is_lucky:false,rank:0,level:10,container_kind:"Palbox",gender:"Male",ivs:{hp:10,attack:10,defense:10},passives:[],active_skills:[],...patch});
const roster=(pals:OwnedPal[])=>buildFirepowerRoster({...save,pals},owner,species);
const empty=new Map<string,PassiveEntry>();
test("1.0 ladder uses 48 fresh material copies, not 116",()=>{
 expect(condensationCopies(0,4)).toBe(48);expect(condensationCopies(2,4)).toBe(36);expect(condensationCopies(3,4)).toBe(24);expect(condensationCopies(0,1)).toBe(4);expect(condensationCopies(4,4)).toBe(0);expect(condensationCopies(4,2)).toBeNull();
});
test("baseline gain and copy deficits count consumed existing material power",()=>{
 const rows=roster([pal(1,{rank:2,level:60}),pal(2),pal(3)]),target=rows.find(r=>r.id===hexGuid(pal(1).instance_id))!;
 const project=planArmyUpgrade(target,entry,4,rows)!;
 expect(project.copies).toBe(36);expect(project.materials).toHaveLength(2);expect(project.missing).toBe(34);
 expect(project.grossGain).toBe(project.futureBaseline-project.currentBaseline);
 expect(project.netOwnedGain).toBe(project.grossGain-project.materialBaseline);
});
test("cannot count recipient, special or ranked copies, wrong species or duplicate IDs",()=>{
 const rows=roster([pal(1,{level:50}),pal(2),pal(3,{rank:1}),pal(4,{is_lucky:true}),pal(5,{container_kind:"Party"})]);
 const target=rows.find(r=>r.id===hexGuid(pal(1).instance_id))!,material=rows.find(r=>r.id===hexGuid(pal(2).instance_id))!;
 const project=planArmyUpgrade(target,entry,1,[...rows,material,{...material,id:"other",pal:{...material.pal,character_id:"wrong"}}])!;
 expect(project.materials.map(r=>r.id)).toEqual([material.id]);expect(project.missing).toBe(3);
});
test("keeper-core and explicit protections filter material copies, including shared trait coverage",()=>{
 const rows=roster([pal(1,{rank:2,level:60,ivs:{hp:100,attack:100,defense:100}}),pal(2,{gender:"Female",level:60,ivs:{hp:100,attack:100,defense:100}}),pal(3),pal(4),pal(5,{rank:1}),pal(6,{passives:["unique-unknown"]}),pal(7,{container_kind:"Base"}),pal(8,{is_boss:true})]);
 const id=(n:number)=>hexGuid(pal(n).instance_id),allowed=new Set(rows.map(r=>r.id));
 const pool=armyMaterialPool(rows,id(1),allowed,empty,new Set([id(4)]));
 expect(pool.some(r=>r.id===id(3))).toBe(true);
 expect(pool.every(r=>![1,2,4,5,6,7,8].map(id).includes(r.id))).toBe(true);
});
test("multiple negative or unknown traits and equipped moves are not lost together",()=>{
 const rows=roster([pal(1,{rank:2,level:60,ivs:{hp:100,attack:100,defense:100}}),pal(2,{gender:"Female",level:60,ivs:{hp:100,attack:100,defense:100}}),pal(3,{passives:["negative"]}),pal(4,{passives:["negative"]}),pal(5)]);
 const id=(n:number)=>hexGuid(pal(n).instance_id);
 const catalog=new Map([["negative",{id:"negative",rank:-1,name:"Negative",pal_facing:true} as PassiveEntry]]);
 const pool=armyMaterialPool(rows,id(1),new Set(rows.map(r=>r.id)),catalog,new Set());
 expect(pool.some(r=>r.id===id(5))).toBe(true);expect(pool.filter(r=>[id(3),id(4)].includes(r.id))).toHaveLength(0);
});

test("stale observed values remain excluded from material budgets",()=>{
 const rows=roster([pal(1,{rank:2,level:60}),pal(2)]),target=rows.find(r=>r.id===hexGuid(pal(1).instance_id))!,material=rows.find(r=>r.id===hexGuid(pal(2).instance_id))!;
 const project=planArmyUpgrade(target,entry,4,[{...material,staleObservation:true}])!;
 expect(project.materials).toHaveLength(0);expect(project.missing).toBe(36);
});
