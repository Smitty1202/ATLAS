import {expect,test} from "bun:test";
import {buildPassiveLibrary,presetCoverage,traitTier} from "./passive-library";
import type {OwnedPal,PassiveEntry,SaveSummary} from "./types";
const catalog:PassiveEntry[]=[
 {id:"a",name:"Artisan",rank:3,effects:[],description:null,pal_facing:true},
 {id:"d",name:"Demon’s Hand",rank:5,tier:"worldtree",effects:[],description:null,pal_facing:true},
 {id:"n",name:"Slacker",rank:-1,effects:[],description:null,pal_facing:true},
 {id:"npc",name:"NPC",rank:1,effects:[],description:null,pal_facing:false},
];
const guid=(n:number)=>[n,...Array(15).fill(0)];
const hex=(n:number)=>n.toString(16).padStart(2,"0")+"00".repeat(15);
function pal(n:number,passives:string[],patch:Partial<OwnedPal>={}):OwnedPal{return {instance_id:guid(n),character_id:"Anubis",is_human:false,is_boss:false,is_lucky:false,gender:"Male",level:10,rank:0,passives,active_skills:[],ivs:{hp:0,attack:0,defense:0},nickname:null,owner_player_uid:guid(1),container_id:null,slot_index:null,container_kind:"Palbox",...patch};}
function summary(pals:OwnedPal[]):SaveSummary{return {world_name:"test",players:[],pals,bases:[{container_id:hex(5),guild_id:hex(6),guild_name:"Guild",member_uids:[hex(1)]}],warnings:[]};}
test("no save is unknown, not zero collected",()=>{
 const r=buildPassiveLibrary(catalog,null,"all");
 expect(r.total).toBe(3);expect(r.acquired).toBeNull();expect(r.missing).toBeNull();expect(r.rows.every(x=>x.status==="unknown")).toBe(true);
});
test("counts unique carriers, excludes non-Pal catalog entries and human records",()=>{
 const a=pal(1,["a","a","future-id"]),b=pal(2,["d"],{is_human:true});
 const r=buildPassiveLibrary(catalog,summary([a,a,b]),"all");
 expect(r.acquired).toBe(1);expect(r.missing).toBe(2);expect(r.unique).toBe(1);
 expect(r.rows.find(x=>x.passive.id==="a")?.carriers).toHaveLength(1);
 expect(r.unknownIds).toEqual(["future-id"]);
});
test("scoped library includes guild workers but not other players' private stock",()=>{
 const a=pal(1,["a"]),b=pal(2,["d"],{owner_player_uid:guid(2)}),c=pal(3,["n"],{owner_player_uid:null,container_kind:"Base",container_id:guid(5)});
 const s=summary([a,b,c]);
 expect(buildPassiveLibrary(catalog,s,hex(1)).rows.find(r=>r.passive.id==="d")?.status).toBe("missing");
 expect(buildPassiveLibrary(catalog,s,hex(1)).acquired).toBe(2);
 expect(buildPassiveLibrary(catalog,s,"all").acquired).toBe(3);
});
test("save refresh recomputes collection after last carrier disappears",()=>{
 expect(buildPassiveLibrary(catalog,summary([pal(1,["d"])]),"all").acquired).toBe(1);
 expect(buildPassiveLibrary(catalog,summary([]),"all").acquired).toBe(0);
});
test("preset coverage uses canonical apostrophes, missing vs unverified and special tiers",()=>{
 const r=buildPassiveLibrary(catalog,summary([pal(1,["d"])]),"all");
 expect(presetCoverage({name:"WT",passives:["Demon's Hand","Artisan","New Trait"]},r.rows).map(x=>x.status)).toEqual(["owned","missing","unknown"]);
 expect(traitTier(catalog[1])).toBe("worldtree");expect(traitTier(catalog[2])).toBe("negative");
});
