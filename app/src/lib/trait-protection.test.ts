import {expect,test} from "bun:test";
import {collectionProtections,soleCarrierReasons,toggleCarrierReservation} from "./trait-protection";
import {hexGuid} from "../components/palbox/selectors";
import {readReservations,writeReservations} from "./base-workforce";
import type {OwnedPal,PassiveEntry} from "./types";
const guid=(n:number)=>[n,...Array(15).fill(0)];
function pal(n:number,passives:string[],patch:Partial<OwnedPal>={}):OwnedPal{return {instance_id:guid(n),character_id:"Anubis",is_human:false,is_boss:false,is_lucky:false,gender:"Male",level:10,rank:0,passives,active_skills:[],ivs:{hp:0,attack:0,defense:0},nickname:null,owner_player_uid:guid(1),container_id:null,slot_index:null,container_kind:"Palbox",...patch};}
const catalog=new Map<string,PassiveEntry>(["a","n","npc"].map(id=>[id,{id,name:id,rank:id==="n"?-1:1,effects:[],description:null,pal_facing:id!=="npc"}]));
test("single carrier across all species, duplicate records and humans ignored",()=>{
 const a=pal(1,["a","n","n","npc","unknown"]),b=pal(2,["a"],{character_id:"Other"}),h=pal(3,["n"],{is_human:true});
 expect([...soleCarrierReasons([a,a,b,h],catalog)]).toEqual([[hexGuid(a.instance_id),["Last current carrier in this scope: n."]]]);
});
test("automatic protection disappears when a second carrier arrives; manual reservation remains",()=>{
 const a=pal(1,["a"]),b=pal(2,["a"]),id=hexGuid(a.instance_id);
 expect(collectionProtections([a],catalog,new Set([id])).get(id)).toHaveLength(2);
 expect(collectionProtections([a,b],catalog,new Set([id])).get(id)).toEqual(["Manually protected breeding stock."]);
 expect(soleCarrierReasons([a,b],catalog).size).toBe(0);
});
test("shared reservations preserve existing base protection and toggle only selected ID",()=>{
 let raw:string|null=null;
 const store={getItem:()=>raw,setItem:(_key:string,value:string)=>{raw=value;}};
 const a=hexGuid(guid(1)),b=hexGuid(guid(2));
 writeReservations([a],store);
 expect(toggleCarrierReservation(b,store)).toEqual([a,b]);
 expect(readReservations(store)).toEqual([a,b]);
 expect(toggleCarrierReservation(a,store)).toEqual([b]);
});
