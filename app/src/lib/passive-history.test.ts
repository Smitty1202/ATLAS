import {expect,test} from "bun:test";
import {decodeHistory,discoveryStatus,historyKey,observeHistory,recordPassiveHistory,PASSIVE_HISTORY_KEY} from "./passive-history";
import {buildPassiveLibrary} from "./passive-library";
import type {OwnedPal,PassiveEntry,SaveSummary} from "./types";
const guid=(n:number)=>[n,...Array(15).fill(0)];
const hex=(n:number)=>n.toString(16).padStart(2,"0")+"00".repeat(15);
function pal(n:number,passives:string[],patch:Partial<OwnedPal>={}):OwnedPal{return {instance_id:guid(n),character_id:"Anubis",is_human:false,is_boss:false,is_lucky:false,gender:"Male",level:10,rank:0,passives,active_skills:[],ivs:{hp:0,attack:0,defense:0},nickname:null,owner_player_uid:guid(1),container_id:null,slot_index:null,container_kind:"Palbox",...patch};}
function summary(pals:OwnedPal[]):SaveSummary{return {world_name:"test",players:[1,2].map(n=>({uid:hex(n),name:"Player "+n,pal_capture_counts:[],paldeck_unlocked:[]})),pals,bases:[{container_id:hex(5),guild_id:hex(6),guild_name:"Guild",member_uids:[hex(1)]}],warnings:[]};}
const path="C:/Saves/World1";
const catalog:PassiveEntry[]=["a","b","c"].map(id=>({id,name:id,rank:1,pal_facing:true,effects:[],description:null}));
test("separate player and guild observations; humans excluded",()=>{
 const h=observeHistory({},path,summary([pal(1,["a","a"]),pal(2,["b"],{owner_player_uid:guid(2)}),pal(3,["c"],{owner_player_uid:null,container_kind:"Base",container_id:guid(5)}),pal(4,["human"],{is_human:true})]),100);
 expect(h[historyKey(path,"all")].map(x=>x.id)).toEqual(["a","b","c"]);
 expect(h[historyKey(path,hex(1))].map(x=>x.id)).toEqual(["a","c"]);
 expect(h[historyKey(path,hex(2))].map(x=>x.id)).toEqual(["b"]);
});
test("last carrier loss retains first sighting and distinguishes never observed",()=>{
 let h=observeHistory({},path,summary([pal(1,["a"])]),100);
 h=observeHistory(h,path,summary([pal(1,["a","b"])]),200);
 h=observeHistory(h,path,summary([pal(1,["b"])]),300);
 const map=new Map(h[historyKey(path,"all")].map(x=>[x.id,x.firstObserved]));
 expect([...map]).toEqual([["a",100],["b",200]]);
 const rows=buildPassiveLibrary(catalog,summary([pal(1,["b"])]),"all").rows;
 expect(rows.map(r=>discoveryStatus(r,map))).toEqual(["previous","owned","unobserved"]);
 expect(discoveryStatus(rows[0],null)).toBe("unknown");
});
test("world source isolation and path canonicalization",()=>{
 const h=observeHistory({},path,summary([pal(1,["a"])]),100);
 expect(h[historyKey("c:\\SAVES\\WORLD1\\","all")]).toEqual([{id:"a",firstObserved:100}]);
 expect(h[historyKey("C:/Saves/World2","all")]).toBeUndefined();
 expect(historyKey("sftp://user@host:22#/World","all")===historyKey("sftp://user@host:22#/world","all")).toBe(false);
});
test("empty snapshots, no repeated writes, and round trip",()=>{
 let value:string|null=null,writes=0;
 const storage={getItem:()=>value,setItem:(key:string,v:string)=>{expect(key).toBe(PASSIVE_HISTORY_KEY);value=v;writes++;}};
 const first=recordPassiveHistory(path,summary([]),100,storage);
 expect(first[historyKey(path,"all")]).toEqual([]);
 recordPassiveHistory(path,summary([]),200,storage);
 expect(writes).toBe(1);expect(decodeHistory(value)).toEqual(first);
});
test("invalid history is not overwritten; storage failures surface",()=>{
 let writes=0;
 expect(()=>recordPassiveHistory(path,summary([]),100,{getItem:()=>"{bad",setItem:()=>{writes++;}})).toThrow();
 expect(writes).toBe(0);
 expect(()=>recordPassiveHistory(path,summary([]),100,{getItem:()=>null,setItem:()=>{throw Error("quota");}})).toThrow();
});
