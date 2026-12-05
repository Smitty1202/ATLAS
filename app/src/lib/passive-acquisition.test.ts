import {expect,test} from "bun:test";
import {acquisitionHint,editWishlist,eligibleSolverCarrier,missingPresetIds,readWishlist,resolveCarrierPin,WISHLIST_KEY} from "./passive-acquisition";
import type {OwnedPal,PassiveEntry} from "./types";
import type {TraitRecord} from "./passive-library";
import {hexGuid} from "../components/palbox/selectors";
const guid=(n:number)=>[n,...Array(15).fill(0)];
function pal(n:number,patch:Partial<OwnedPal>={}):OwnedPal{return {instance_id:guid(n),character_id:"Anubis",is_human:false,is_boss:false,is_lucky:false,gender:"Male",level:10,rank:0,passives:["a"],active_skills:[],ivs:{hp:0,attack:0,defense:0},nickname:null,owner_player_uid:guid(1),container_id:null,slot_index:null,container_kind:"Palbox",...patch};}
const trait=(id:string,name=id,tier:PassiveEntry["tier"]=null):PassiveEntry=>({id,name,rank:1,tier,pal_facing:true,effects:[],description:null});
test("wishlist is additive and deduplicated, explicit removal preserves other entries",()=>{
 let raw:string|null=null;
 const s={getItem:()=>raw,setItem:(key:string,value:string)=>{expect(key).toBe(WISHLIST_KEY);raw=value;}};
 expect(editWishlist(["a","a","b"],"add",s)).toEqual(["a","b"]);
 expect(editWishlist(["a"],"toggle",s)).toEqual(["b"]);
 expect(editWishlist(["b","c"],"add",s)).toEqual(["b","c"]);
 expect(readWishlist(s)).toEqual(["b","c"]);
});
test("corrupt wishlist is never overwritten",()=>{
 let writes=0;expect(()=>editWishlist(["a"],"add",{getItem:()=>"{bad",setItem:()=>{writes++;}})).toThrow();expect(writes).toBe(0);
});
test("only verified missing preset IDs are added; canonical punctuation supported",()=>{
 const rows:TraitRecord[]=[{passive:trait("d","Demon’s Hand"),carriers:[],status:"missing"},{passive:trait("a","Artisan"),carriers:[pal(1)],status:"owned"},{passive:trait("x","Unknown"),carriers:[],status:"unknown"}];
 expect(missingPresetIds({name:"WT",passives:["Demon's Hand","Artisan","Unknown","Future"]},rows)).toEqual(["d"]);
});
test("parent eligibility follows direct Solver ownership, not guild visibility",()=>{
 const own=pal(1),guild=pal(2,{owner_player_uid:null,container_kind:"Base"}),other=pal(3,{owner_player_uid:guid(3)}),human=pal(4,{is_human:true});
 const scope=hexGuid(guid(1));const all=[own,guild,other,human];
 expect(all.map(p=>eligibleSolverCarrier(p,scope))).toEqual([true,false,false,false]);
 expect(resolveCarrierPin(hexGuid(guild.instance_id),all,scope)).toBeNull();
 expect(resolveCarrierPin(hexGuid(guild.instance_id),all,"all")).toEqual(guild.instance_id);
 expect(resolveCarrierPin(hexGuid(own.instance_id),all,scope,"absent")).toBeNull();
 expect(resolveCarrierPin(hexGuid(own.instance_id),[],scope)).toBeNull();
});
test("acquisition guidance distinguishes special tiers without invented odds",()=>{
 expect(acquisitionHint(trait("d","Demon","worldtree"),0)).toContain("World Tree tier");
 expect(acquisitionHint(trait("r","Rainbow","rainbow"),0)).toContain("mutation pool");
 expect(acquisitionHint(trait("a"),1)).toContain("current carrier");
});
