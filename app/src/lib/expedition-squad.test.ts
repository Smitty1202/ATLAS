import {expect,test} from "bun:test";
import {DEFAULT_SQUAD_POLICY,squadPool,optimizeSquad} from "./expedition-squad";
import type {FirepowerRow} from "./expedition-firepower";
import type {OwnedPal,SaveSummary} from "./types";
import saveData from "../dev-fixtures/save-summary.json";
import {hexGuid} from "../components/palbox/selectors";
const p=(saveData as unknown as SaveSummary).pals[0];
const owner=hexGuid(p.owner_player_uid!);
function row(id:string,power:number|null,elements=["Fire"],patch:Partial<OwnedPal>={}):FirepowerRow{return {id,pal:{...p,container_kind:"Palbox",is_human:false,...patch},name:id,elements,baseline:null,estimate:power,power,source:power===null?"unknown":"estimated",staleObservation:false};}
const fire={element:"Fire",count:2,firepower:100};
test("maximum includes required weak element carriers before highest remaining power",()=>{
 const rows=[row("a",100,["Water"]),row("b",90,["Water"]),row("c",30,["Fire","Dark"]),row("d",20),row("e",10)];
 const result=optimizeSquad(rows,fire,"maximum",100,3);
 expect(result.members.map(r=>r.id)).toEqual(["c","d","a"]);expect(result.power).toBe(150);expect(result.matching).toBe(2);expect(result.status).toBe("ready");
});
test("minimum deployment reaches custom target with shortest feasible prefix",()=>{
 const rows=[row("a",100,["Water"]),row("b",90,["Water"]),row("c",30),row("d",20),row("e",10)];
 expect(optimizeSquad(rows,fire,"minimum",100).members.map(r=>r.id)).toEqual(["c","d","a"]);
 expect(optimizeSquad(rows,fire,"minimum",200).members.map(r=>r.id)).toEqual(["c","d","a","b"]);
});
test("quota and power shortfalls remain separate from valid recommendation",()=>{
 expect(optimizeSquad([row("a",200,["Water"]),row("b",20)],fire,"maximum").status).toBe("quota-shortfall");
 expect(optimizeSquad([row("a",20),row("b",30)],fire,"minimum").status).toBe("shortfall");
 expect(optimizeSquad([],fire,"maximum").status).toBe("empty");
 expect(()=>optimizeSquad([],fire,"maximum",100,101)).toThrow();
});
test("one Pal once, cap 100, dual element counts once, unknown excluded",()=>{
 const rows=Array.from({length:105},(_,i)=>row(String(i),i+1,["Fire","Fire"]));
 const result=optimizeSquad([...rows,rows[104],row("unknown",null)],fire,"maximum");
 expect(result.members).toHaveLength(100);expect(result.matching).toBe(100);
 expect(new Set(result.members.map(r=>r.id)).size).toBe(100);
});
test("defaults protect stock and only allow direct-owner Palbox candidates",()=>{
 const rows=[row("ok",100),row("party",100,["Fire"],{container_kind:"Party"}),row("base",100,["Fire"],{container_kind:"Base"}),row("stored",100,["Fire"],{container_kind:"GlobalPalStorage"}),row("reserved",100),row("sole",100),row("held",100),row("other",100,["Fire"],{owner_player_uid:null}),row("unknown",null),row("human",100,["Fire"],{is_human:true})];
 const pool=squadPool(rows,{owner,...DEFAULT_SQUAD_POLICY},new Set(["reserved"]),new Set(["sole"]),new Set(["held"]));
 expect(pool.eligible.map(r=>r.id)).toEqual(["ok"]);expect(pool.excluded).toHaveLength(8);
 expect(pool.excluded.find(r=>r.row.id==="sole")?.reasons).toEqual(["Sole trait carrier"]);
 expect(squadPool(rows,{owner:"",...DEFAULT_SQUAD_POLICY},new Set(),new Set(),new Set()).eligible).toHaveLength(0);
});
test("no quota mode, user limit, and manual safeguards",()=>{
 const rows=[row("a",70,["Water"]),row("b",40),row("c",10)];
 expect(optimizeSquad(rows,{element:null,count:0,firepower:100},"minimum").members.map(r=>r.id)).toEqual(["a","b"]);
 expect(optimizeSquad(rows,{element:null,count:0,firepower:100},"maximum",100,1).status).toBe("shortfall");
 expect(squadPool([row("a",100,["Fire"],{container_kind:"Party"})],{owner,...DEFAULT_SQUAD_POLICY,excludeParty:false},new Set(),new Set(),new Set()).eligible).toHaveLength(1);
});
