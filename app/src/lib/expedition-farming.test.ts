import {expect,test} from "bun:test";
import {rewardMultiplier,estimateYield,compareFarming,validFarmingSettings} from "./expedition-farming";
import {EXPEDITIONS,type ExpeditionRoute} from "./expedition-catalog";
import type {FirepowerRow} from "./expedition-firepower";
import type {SaveSummary} from "./types";
import saveData from "../dev-fixtures/save-summary.json";
const pal=(saveData as unknown as SaveSummary).pals[0];
const settings={limit:100,rewardBonus:0,timeReduction:0};
const route:ExpeditionRoute={...EXPEDITIONS[0],id:"test",firepower:100,minutes:60,element:null,count:0,rewards:[{item:"Oil",min:10,max:20,chance:50}]};
function row(id:string,power:number):FirepowerRow{return {id,pal:{...pal,is_human:false},name:id,elements:["Fire"],baseline:null,estimate:power,power,source:"estimated",staleObservation:false};}
test("sampled reward curve and cap",()=>{
 expect(rewardMultiplier(50,100)).toBe(0.5);expect(rewardMultiplier(100,100)).toBe(1);
 expect(rewardMultiplier(500,100)).toBe(4);expect(rewardMultiplier(1000,100)).toBe(10);expect(rewardMultiplier(2000,100)).toBe(10);
 expect(rewardMultiplier(0,0)).toBeNull();expect(rewardMultiplier(-1,100)).toBeNull();
 expect(Math.abs(rewardMultiplier(250,100)!-1.84)<0.00001).toBe(true);
});
test("yield proxy uses midpoint and chance, with manual effective research factors",()=>{
 expect(estimateYield(route,route.rewards[0],500,settings)).toEqual({multiplier:4,minutes:60,perRun:30,perHour:30});
 expect(estimateYield(route,route.rewards[0],500,{...settings,rewardBonus:20,timeReduction:20})).toEqual({multiplier:4.8,minutes:48,perRun:36,perHour:45});
 expect(estimateYield(route,{...route.rewards[0],chance:null},500,settings)?.perHour).toBeNull();
 expect(validFarmingSettings({...settings,timeReduction:36})).toBe(false);
});
test("cap-efficient squad uses only enough Pals for modeled maximum reward",()=>{
 const result=compareFarming([route],[row("a",800),row("b",200),row("c",100)],"Oil",new Set(["test"]),settings)[0];
 expect(result.squad.members.map(r=>r.id)).toEqual(["a","b"]);expect(result.target).toBe(1000);expect(result.rankable).toBe(true);
});
test("confirmed and modeled-ready quantifiable routes rank first by hourly proxy",()=>{
 const fast={...route,id:"fast",minutes:30};
 const unconfirmed={...route,id:"locked",minutes:10};
 const grouped={...route,id:"grouped",rewards:[{...route.rewards[0],chance:null}]};
 const impossible={...route,id:"impossible",element:"Water",count:1};
 const results=compareFarming([route,fast,unconfirmed,grouped,impossible],[row("a",1000)],"Oil",new Set(["test","fast","grouped","impossible"]),settings);
 expect(results.slice(0,2).map(x=>x.route.id)).toEqual(["fast","test"]);
 expect(results.find(x=>x.route.id==="locked")?.rankable).toBe(false);
 expect(results.find(x=>x.route.id==="grouped")?.rankable).toBe(false);
 expect(results.find(x=>x.route.id==="impossible")?.yield).toBeNull();
});
test("alternatives do not imply concurrent allocation or include other items",()=>{
 const routes=[route,{...route,id:"two"},{...route,id:"not-oil",rewards:[]}],rows=[row("a",1000)];
 const options=compareFarming(routes,rows,"Oil",new Set(["test","two"]),settings);
 expect(options).toHaveLength(2);expect(options.every(x=>x.squad.members[0].id==="a")).toBe(true);
 expect(compareFarming(routes,rows,"missing",new Set(),settings)).toEqual([]);
});
test("actual catalog selects oil and excludes grouped World Tree rates",()=>{
 const options=compareFarming(EXPEDITIONS,[],"Crude Oil",new Set(),settings);
 expect(options.map(x=>x.route.id)).toEqual(["sakura","feybreak","sakura-hard"]);
 expect(options.every(x=>!x.rankable)).toBe(true);
});
