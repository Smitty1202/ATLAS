import {expect,test} from "bun:test";
import {allocateStations,newStation,validateStation,type StationRequest,STATION_LIMIT} from "./expedition-stations";
import {EXPEDITIONS} from "./expedition-catalog";
import type {FirepowerRow} from "./expedition-firepower";
import type {SaveSummary} from "./types";
import saveData from "../dev-fixtures/save-summary.json";
const pal=(saveData as unknown as SaveSummary).pals[0];
function row(id:string,power:number,elements:string[]):FirepowerRow{return {id,pal:{...pal,is_human:false},name:id,elements,baseline:null,estimate:power,power,source:"estimated",staleObservation:false};}
function station(id:string,element:string|null,count:number,target:number,limit=100):StationRequest{return {id,name:id,route:{...EXPEDITIONS[0],element,count,firepower:target},mode:"minimum",target,limit};}
test("ready stations use exact unique instances, even on identical routes",()=>{
 const rows=[row("a",100,["Fire"]),row("b",90,["Fire"]),row("c",80,["Fire"]),row("d",20,["Fire"])];
 const result=allocateStations([...rows,rows[0]],[station("one","Fire",1,90),station("two","Fire",1,90)],"priority");
 expect(result.ready).toBe(2);expect(result.assigned.map(r=>r.id)).toEqual(["a","b"]);expect(result.remaining.map(r=>r.id)).toEqual(["c","d"]);
});
test("scarcity-first can preserve constrained element members for later stations",()=>{
 const rows=[row("dual",100,["Fire","Water"]),row("fire",90,["Fire"])];
 const stations=[station("general",null,0,90,1),station("water","Water",1,100,1)];
 expect(allocateStations(rows,stations,"priority").ready).toBe(1);
 const plan=allocateStations(rows,stations,"scarcity");
 expect(plan.ready).toBe(2);expect(plan.allocations.map(a=>a.station.id)).toEqual(["water","general"]);expect(plan.assigned.map(r=>r.id)).toEqual(["dual","fire"]);
});
test("failed attempts never reserve diagnostic members",()=>{
 const rows=[row("a",100,["Fire"]),row("b",80,["Fire"])];
 const plan=allocateStations(rows,[station("impossible","Water",1,50),station("fire","Fire",1,100)],"priority");
 expect(plan.allocations[0].committed).toBe(false);expect(plan.allocations[0].result.status).toBe("quota-shortfall");
 expect(plan.allocations[1].committed).toBe(true);expect(plan.assigned.map(r=>r.id)).toEqual(["a"]);expect(plan.remaining.map(r=>r.id)).toEqual(["b"]);
});
test("maximum and minimum station modes honor local limits",()=>{
 const rows=Array.from({length:150},(_,i)=>row(String(i),100,["Fire"]));
 const first={...station("max",null,0,100,100),mode:"maximum" as const};
 const plan=allocateStations(rows,[first,station("min","Fire",2,200)],"priority");
 expect(plan.allocations[0].result.members).toHaveLength(100);expect(plan.allocations[1].result.members).toHaveLength(2);expect(new Set(plan.assigned.map(r=>r.id)).size).toBe(102);
});
test("validate draft and reject duplicate IDs and excess stations",()=>{
 const d=newStation("one","grass","Mining base");
 expect(validateStation(d)?.target).toBe(EXPEDITIONS[0].firepower);
 expect(validateStation({...d,name:" "})).toBeNull();
 expect(validateStation({...d,target:"12"})).toBeNull();
 expect(validateStation({...d,limit:"101"})).toBeNull();
 expect(validateStation({...d,routeId:"missing"})).toBeNull();
 expect(()=>allocateStations([],[station("same",null,0,1),station("same",null,0,1)],"priority")).toThrow();
 expect(()=>allocateStations([],Array.from({length:STATION_LIMIT+1},(_,i)=>station(String(i),null,0,1)),"priority")).toThrow();
});
test("priority order changes allocation and can be inspected without mutating inputs",()=>{
 const rows=[row("a",100,["Fire"]),row("b",90,["Fire"])];
 const requests=[station("one",null,0,100),station("two",null,0,100)];
 const p=allocateStations(rows,[...requests].reverse(),"priority");
 expect(p.allocations[0].station.id).toBe("two");expect(p.ready).toBe(1);
 expect(requests[0].id).toBe("one");expect(rows).toHaveLength(2);
});
