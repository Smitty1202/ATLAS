import {expect,test} from "bun:test";
import {analyzeLogistics,baseRequirements,resourceNeeds,validLogistics} from "./base-logistics";
import {createTemplate,emptyBase} from "./base-templates";
import {decodePlan,encodePlan} from "./base-planner";
test("Bible Ranch and breeding capacity is per base, including variable worker slots",()=>{
 for(const id of ["6-wt","6-nw","10-wt","10-nw"] as const){
   const p=createTemplate(id);
   const cake=p.bases.find(b=>b.name.startsWith("Cake Ranch"))!;
   const breed=p.bases.find(b=>b.name.startsWith("Breeding"))!;
   const utility=p.bases.find(b=>b.name.startsWith("Utility Ranch"))!;
   expect(baseRequirements(cake).ranches).toBe(2);
   expect(baseRequirements(breed).breedingFarms).toBe(4);
   expect(baseRequirements(utility).ranches).toBe(id.startsWith("6")?1:2);
 }
});
test("unknown counts are not treated as missing, explicit zero is",()=>{
 const b=createTemplate("6-wt").bases[3];
 expect(analyzeLogistics(b).find(c=>c.id==="ranches")?.level).toBe("unknown");
 b.logistics={counts:{ranches:1}};
 expect(analyzeLogistics(b).find(c=>c.id==="ranches")?.level).toBe("capacity");
 b.logistics.counts!.ranches=2;
 expect(analyzeLogistics(b).find(c=>c.id==="ranches")).toBeUndefined();
});
test("checks local power and ancient support without assuming capacity from other bases",()=>{
 const b=emptyBase();
 b.logistics={power:"needed",counts:{generators:0,ancientGenerators:1,accumulators:0}};
 const checks=analyzeLogistics(b);
 expect(checks.find(c=>c.id==="generators")?.level).toBe("capacity");
 expect(checks.find(c=>c.id==="water-support")?.level).toBe("recommendation");
 expect(checks.find(c=>c.id==="generator-count")?.level).toBe("capacity");
});
test("efficiency structures and duplicate helpers use role labels; Lullu is not a duplicate warning",()=>{
 const b=emptyBase();
 b.workers=[{species:"Anubis",quantity:3,role:"Handiwork",preset:"NW-W24",flexible:false},{species:"Ribbuny",quantity:2,role:"Handiwork booster",preset:"SUP",flexible:false},{species:"Lullu",quantity:2,role:"Crop growth",preset:"SUP",flexible:false}];
 b.logistics={counts:{toolbox:2}};
 const c=analyzeLogistics(b);
 expect(c.some(x=>x.id==="duplicate-toolbox")).toBe(true);
 expect(c.some(x=>x.id==="helper-ribbuny")).toBe(true);
 expect(c.some(x=>x.id==="helper-lullu")).toBe(false);
});
test("resource links are derived after editing, removing and renaming bases",()=>{
 const p=createTemplate("6-nw");
 const cake=p.bases.findIndex(b=>b.name.startsWith("Cake Ranch"));
 const breed=p.bases.findIndex(b=>b.name.startsWith("Breeding"));
 expect(resourceNeeds(p).find(n=>n.baseIndex===breed&&n.resource==="Cake")?.suppliers).toEqual([cake]);
 p.bases[cake].logistics!.outputs=[];
 expect(resourceNeeds(p).find(n=>n.baseIndex===breed&&n.resource==="Cake")?.suppliers).toEqual([]);
 p.bases[breed].logistics!.outputs=["Cake"];
 expect(resourceNeeds(p).find(n=>n.baseIndex===breed&&n.resource==="Cake")?.local).toBe(true);
});
test("ten-base defaults follow the mining-to-oil and empire utility supply recommendations",()=>{
 const p=createTemplate("10-wt");
 const mine=p.bases.findIndex(b=>b.name.startsWith("Mining"));
 const oil=p.bases.findIndex(b=>b.name.startsWith("Oil"));
 const utility=p.bases.findIndex(b=>b.name.startsWith("Utility Ranch"));
 expect(resourceNeeds(p).find(n=>n.baseIndex===oil&&n.resource==="Ore / minerals")?.suppliers).toEqual([mine]);
 expect(resourceNeeds(p).find(n=>n.baseIndex===oil&&n.resource==="Utility Ranch materials")?.suppliers).toEqual([utility]);
});
test("optional infrastructure data is backward compatible and validated on import",()=>{
 const p=createTemplate("6-wt");
 delete p.bases[0].logistics;
 expect(decodePlan(encodePlan(p))).toEqual(p);
 p.bases[0].logistics={counts:{beds:0},power:"unknown",inputs:["Cake"]};
 expect(decodePlan(encodePlan(p))).toEqual(p);
 expect(validLogistics({counts:{beds:-1}})).toBe(false);
 expect(validLogistics({counts:{beds:1.5}})).toBe(false);
 expect(validLogistics({inputs:["Electricity"]})).toBe(false);
 expect(validLogistics({outputs:["Cake","Cake"]})).toBe(false);
});
