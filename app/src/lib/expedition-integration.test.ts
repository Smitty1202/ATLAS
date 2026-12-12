import {expect,test} from "bun:test";
import {EXPEDITIONS,quotaLabel,quotaProgress} from "./expedition-catalog";
import {buildFirepowerRoster,makeObservation,type FirepowerRow} from "./expedition-firepower";
import {DEFAULT_SQUAD_POLICY,squadPool,optimizeSquad} from "./expedition-squad";
import {allocateStations,newStation,validateStation} from "./expedition-stations";
import {compareFarming} from "./expedition-farming";
import {armyMaterialPool,planArmyUpgrade} from "./expedition-army";
import type {OwnedPal,SpeciesEntry,SaveSummary,PassiveEntry} from "./types";
import speciesData from "../dev-fixtures/paldex-species.json";
import saveData from "../dev-fixtures/save-summary.json";
import {hexGuid} from "../components/palbox/selectors";
const species=speciesData as unknown as SpeciesEntry[],save=saveData as unknown as SaveSummary;
const seed=save.pals.find(p=>!p.is_human&&p.owner_player_uid&&species.some(s=>s.id===p.character_id))!;
const owner=hexGuid(seed.owner_player_uid!),entry=species.find(s=>s.id===seed.character_id)!;
function pal(n:number,patch:Partial<OwnedPal>={}):OwnedPal{return {...seed,instance_id:[n,...Array(15).fill(0)],container_kind:"Palbox",is_human:false,is_boss:false,is_lucky:false,level:60,rank:0,gender:"Male",ivs:{hp:100,attack:100,defense:100},passives:[],active_skills:[],...patch};}
const id=(n:number)=>hexGuid(pal(n).instance_id);
const wt=EXPEDITIONS.find(r=>r.id==="worldtree")!;
const settings={limit:100,rewardBonus:0,timeReduction:0};
test("World Tree any-element headcount enforced by all three optimizers",()=>{
 const pals=Array.from({length:21},(_,i)=>pal(i+1));
 const observations=Object.fromEntries(pals.map(p=>[hexGuid(p.instance_id),makeObservation(p,1000000,1)]));
 const rows=buildFirepowerRoster({...save,pals},owner,species,observations);
 expect(quotaLabel(wt)).toBe("20 Pals (any element)");
 expect(quotaProgress(wt,19)).toBe("19 / 20 any element");
 expect(optimizeSquad(rows.slice(0,19),wt,"minimum").status).toBe("quota-shortfall");
 expect(optimizeSquad(rows,wt,"minimum").members).toHaveLength(20);
 const requests=[validateStation(newStation("a",wt.id,"First"))!,validateStation(newStation("b",wt.id,"Second"))!];
 const plan=allocateStations(rows,requests,"priority");
 expect(plan.ready).toBe(1);expect(plan.assigned).toHaveLength(20);expect(plan.remaining).toHaveLength(1);
 expect(compareFarming([wt],rows.slice(0,19),"World Tree Holy Water",new Set([wt.id]),settings)[0].rankable).toBe(false);
 expect(compareFarming([wt],rows,"World Tree Holy Water",new Set([wt.id]),settings)[0].squad.members).toHaveLength(20);
});
test("live scope and holdouts survive model transitions without allocating other owners",()=>{
 const pals=[pal(1),pal(2),pal(3,{container_kind:"Party"}),pal(4,{owner_player_uid:[255,...Array(15).fill(0)]})];
 const obs=Object.fromEntries(pals.map(p=>[hexGuid(p.instance_id),makeObservation(p,300000,1)]));
 const rows=buildFirepowerRoster({...save,pals},"all",species,obs);
 const pool=squadPool(rows,{owner,...DEFAULT_SQUAD_POLICY},new Set([id(1)]),new Set(),new Set());
 expect(pool.eligible.map(r=>r.id)).toEqual([id(2)]);
 const req=validateStation(newStation("a","grass"))!;
 expect(allocateStations(pool.eligible,[req],"priority").assigned.map(r=>r.id)).toEqual([id(2)]);
 const refreshed=buildFirepowerRoster({...save,pals:pals.map(p=>hexGuid(p.instance_id)===id(2)?{...p,level:61}:p)},"all",species,obs);
 expect(refreshed.find(r=>r.id===id(2))?.staleObservation).toBe(true);
 const held=squadPool(refreshed,{owner,...DEFAULT_SQUAD_POLICY},new Set([id(1)]),new Set(),new Set([id(2)]));
 expect(held.eligible).toHaveLength(0);
});
test("planned station members cannot be consumed by a separate army project",()=>{
 const pals=[pal(1,{rank:2}),pal(2,{gender:"Female"}),pal(3,{level:10,ivs:{hp:0,attack:0,defense:0}}),pal(4,{level:10,ivs:{hp:0,attack:0,defense:0}})];
 const rows=buildFirepowerRoster({...save,pals},owner,species);
 const recipient=rows.find(r=>r.id===id(1))!,planned=rows.find(r=>r.id===id(3))!;
 const route={...EXPEDITIONS[0],firepower:planned.power!,count:0,element:null};
 const station=allocateStations([planned],[{id:"a",name:"A",route,mode:"minimum",target:planned.power!,limit:1}],"priority");
 expect(station.ready).toBe(1);
 const materials=armyMaterialPool(rows,recipient.id,new Set(rows.map(r=>r.id)),new Map<string,PassiveEntry>(),new Set(station.assigned.map(r=>r.id)));
 expect(materials.some(r=>r.id===id(3))).toBe(false);
 const project=planArmyUpgrade(recipient,entry,4,materials)!;
 expect(project.materials.every(r=>r.id!==id(3))).toBe(true);
});
test("single quota maximum and minimum agree with exhaustive small-roster search",()=>{
 const base=buildFirepowerRoster({...save,pals:[pal(1)]},owner,species)[0];
 const rows:FirepowerRow[]=Array.from({length:7},(_,i)=>({...base,id:String(i),power:10+i*7,elements:i%2===0?["Fire","Dark"]:["Water"]}));
 for(const count of [0,1,2,3])for(const limit of [1,2,3,4,5])for(const target of [40,80,120]){
  const route={element:count?"Fire":null,count,firepower:target};
  const subsets=Array.from({length:1<<rows.length},(_,mask)=>rows.filter((_,i)=>mask&(1<<i))).filter(s=>s.length<=limit&&s.filter(r=>!route.element||r.elements.includes(route.element)).length>=count);
  const power=(s:FirepowerRow[])=>s.reduce((sum,r)=>sum+r.power!,0);
  const max=Math.max(0,...subsets.map(power)),feasible=subsets.filter(s=>power(s)>=target);
  const result=optimizeSquad(rows,route,"maximum",target,limit);
  if(subsets.length)expect(result.power).toBe(max);
  const min=optimizeSquad(rows,route,"minimum",target,limit);
  if(feasible.length){expect(min.status).toBe("ready");expect(min.members.length).toBe(Math.min(...feasible.map(s=>s.length)));}else expect(min.status==="ready").toBe(false);
 }
});
