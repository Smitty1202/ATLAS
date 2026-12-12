import {expect,test} from "bun:test";
import {EXPEDITIONS,EXPEDITION_ITEMS,filterExpeditions,EXPEDITION_REFERENCE} from "./expedition-catalog";
const all={query:"",mode:"all",element:"all",item:"",sort:"progression"} as const;
test("catalog has 18 distinct routes, 211 distinct within-route reward entries and valid gates",()=>{
 expect(EXPEDITION_REFERENCE.schema).toBe(1);
 expect(EXPEDITIONS).toHaveLength(18);
 expect(new Set(EXPEDITIONS.map(r=>r.id)).size).toBe(18);
 expect(EXPEDITIONS.filter(r=>r.mode==="normal")).toHaveLength(9);
 expect(EXPEDITIONS.flatMap(r=>r.rewards)).toHaveLength(211);
 for(const r of EXPEDITIONS){
  expect(Number.isInteger(r.firepower)&&r.firepower>0&&r.minutes>0).toBe(true);
  expect(Number.isInteger(r.count)&&r.count>=0&&r.count<=100&&(r.element===null||r.count>0)).toBe(true);
  expect(new Set(r.rewards.map(x=>x.item)).size).toBe(r.rewards.length);
  for(const x of r.rewards)expect(Number.isInteger(x.min)&&Number.isInteger(x.max)&&x.min>0&&x.max>=x.min&&(x.chance===null||x.chance>0&&x.chance<=100)).toBe(true);
 }
 expect(EXPEDITION_ITEMS.includes("World Tree Holy Water")).toBe(true);
});
test("cross-checked early and endgame gates",()=>{
 expect(EXPEDITIONS.find(r=>r.id==="grass")?.firepower).toBe(25000);
 expect(EXPEDITIONS.find(r=>r.id==="forest")?.count).toBe(15);
 expect(EXPEDITIONS.filter(r=>r.id.startsWith("worldtree")).every(r=>r.element===null&&r.count===20)).toBe(true);
 expect(EXPEDITIONS.find(r=>r.id==="grass")?.count).toBe(0);
 expect(EXPEDITIONsHard()).toBe(true);
 function EXPEDITIONsHard(){return EXPEDITIONS.filter(r=>r.mode==="hard").every(r=>r.minutes===120&&r.firepower===(r.id==="worldtree-hard"?2100000:1600000));}
});
test("search and filters combine with reward lookup and do not change catalog order",()=>{
 expect(filterExpeditions(EXPEDITIONS,{...all,item:"Crude Oil"}).map(r=>r.id)).toEqual(["sakura","feybreak","sakura-hard"]);
 expect(filterExpeditions(EXPEDITIONS,{...all,item:"World Tree Holy Water",mode:"hard"}).map(r=>r.id)).toEqual(["worldtree-hard"]);
 expect(filterExpeditions(EXPEDITIONS,{...all,element:"Dragon"}).map(r=>r.id)).toEqual(["sunreach","sunreach-hard"]);
 expect(filterExpeditions(EXPEDITIONS,{...all,query:"  eternal pyre  ",mode:"hard"}).map(r=>r.id)).toEqual(["volcano-hard"]);
 expect(filterExpeditions(EXPEDITIONS,{...all,element:"none"})).toHaveLength(3);
 expect(filterExpeditions(EXPEDITIONS,{...all,sort:"name"})[0].id).toBe("feybreak-hard");
 expect(EXPEDITIONS[0].id).toBe("grass");
});
test("repeated World Tree rolls are not falsely assigned independent chances",()=>{
 for(const r of EXPEDITIONS.filter(r=>r.id.startsWith("worldtree")))for(const x of r.rewards.filter(x=>/Radiant Gem|Ancient Relic/.test(x.item)))expect(x.chance).toBeNull();
});
