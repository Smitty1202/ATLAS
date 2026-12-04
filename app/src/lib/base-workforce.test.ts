import { expect,test } from "bun:test";
import { analyzeWorkforce,instanceKey,readReservations,writeReservations } from "./base-workforce";
import { emptyBase,type EmpirePlan,type WorkerTarget } from "./base-templates";
import type { OwnedPal, PassiveEntry } from "./types";
const traits:PassiveEntry[]=["A","B"].map(n=>({id:n.toLowerCase(),name:n,rank:1,effects:[],description:null,pal_facing:true}));
const species=[{id:"anubis",name:"Anubis"}];
const presets=[{name:"loose",passives:["A"]},{name:"strict",passives:["A","B"]},{name:"stale",passives:["Z"]}];
function pal(id:number,passives:string[],rank=0):OwnedPal{return {instance_id:[id,...Array(15).fill(0)],character_id:"anubis",is_boss:false,is_lucky:false,is_human:false,gender:"Male",level:10,rank,passives,active_skills:[],ivs:{hp:0,attack:0,defense:0},nickname:null,owner_player_uid:null,container_id:null,slot_index:null,container_kind:"Palbox"};}
const target=(preset:string,quantity=1):WorkerTarget=>({species:"Anubis",quantity,role:"Handiwork",preset,flexible:false});
function plan(...workers:WorkerTarget[]):EmpirePlan{return {name:"test",source:"test",bases:workers.map((w,i)=>({...emptyBase("base "+i),workers:[w]})),reserves:[target("strict")]};}
const analyze=(p:EmpirePlan,owned:OwnedPal[],protectedIds=new Set<string>(),includeParty=false)=>analyzeWorkforce(p,owned,species,traits,presets,protectedIds,includeParty);
test("maximum ready matching avoids consuming the only strict match on a loose slot",()=>{
 const flexible=pal(1,["a","b"],4),loose=pal(2,["a"]);
 const r=analyze(plan(target("loose"),target("strict")),[flexible,loose]);
 expect(r.slots.map(s=>s.status)).toEqual(["ready","ready"]);
 expect(r.slots.map(s=>s.pal&&instanceKey(s.pal))).toEqual([instanceKey(loose),instanceKey(flexible)]);
});
test("duplicate IDs and reservations do not inflate staffing; reserve targets are separate",()=>{
 const a=pal(1,["a","b"]),b=pal(2,["a"]);
 const r=analyze(plan(target("strict",3)),[a,a,b],new Set([instanceKey(b)]));
 expect(r.slots.map(s=>s.status)).toEqual(["ready","missing","missing"]);
 expect(r.protectedCount).toBe(1);
});
test("partial candidates use passive IDs and report missing target names",()=>{
 const r=analyze(plan(target("strict")),[pal(1,["a"])]);
 expect(r.slots[0].status).toBe("improve");
 expect(r.slots[0].missingTraits).toEqual(["B"]);
});
test("contextual and unknown targets are not reported ready; flexible remains open",()=>{
 const r=analyze(plan(target("SUP"),target("stale"),{...target("loose"),species:"",flexible:true}),[pal(1,["a","b"])]);
 expect(r.slots.map(s=>s.status)).toEqual(["unconfigured","unverified","flexible"]);
});
test("party excluded by default and human records excluded always",()=>{
 const a={...pal(1,["a"]),container_kind:"Party" as const},b={...pal(2,["a"]),is_human:true};
 expect(analyze(plan(target("loose")),[a,b]).slots[0].status).toBe("missing");
 expect(analyze(plan(target("loose")),[a,b],new Set(),true).slots[0].status).toBe("ready");
});
test("reservations persist and reject malformed IDs",()=>{
 const map=new Map<string,string>();
 const store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};
 const id=instanceKey(pal(1,[]));
 writeReservations([id,id],store);expect(readReservations(store)).toEqual([id]);
 expect(()=>writeReservations(["bad"],store)).toThrow();
});
