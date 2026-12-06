import {expect,test} from "bun:test";
import {groupProjects,acquisitionInfo,projectSeed} from "./base-procurement";
import type {WorkforceSlot} from "./base-workforce";
import type {OwnedPal,ReversePair} from "./types";
function slot(required:string[],status:WorkforceSlot["status"]="missing",preset="A"):WorkforceSlot{
 return {base:"1. Base",speciesId:"X",required,status,missingTraits:[],target:{species:"X",quantity:1,role:"Mining",preset,flexible:false}};
}
test("groups equal trait sets across presets, not distinct builds; counts only deficits",()=>{
 const groups=groupProjects([slot(["A","B"]),{...slot(["B","A"],"improve","B"),base:"2. Other"},slot(["A"]),slot(["A","B"],"ready"),slot(["A"],"unverified"),slot(["A"],"flexible")]);
 expect(groups).toHaveLength(2);expect(groups[0].quantity).toBe(2);
 expect(groups[0].missing).toBe(1);expect(groups[0].improve).toBe(1);expect(groups[0].bases).toEqual(["1. Base","2. Other"]);
 expect(groups[0].presets).toEqual(["A","B"]);
});
test("quantity is metadata on a single representative recipe",()=>{
 const p=groupProjects([slot(["A"]),slot(["A"])])[0];
 expect(projectSeed(p,true)).toEqual({target_species:"X",required_passives:["A"],max_steps:5,max_irrelevant:1,include_wild:true,catching:"breeding_only",require_new_pal:true,plannedQuantity:2});
 const improve=groupProjects([slot(["A"],"improve")])[0];
 expect(projectSeed(improve,false).require_new_pal).toBeUndefined();
});
const pair:ReversePair={parent1:"X",parent2:"X",kind:"rank",parent1_gender:null,parent2_gender:null};
function pal(n:number,gender:OwnedPal["gender"]):OwnedPal{return {instance_id:[n,...Array(15).fill(0)],character_id:"X",gender,is_human:false,is_boss:false,is_lucky:false,level:1,rank:0,passives:[],active_skills:[],ivs:{hp:0,attack:0,defense:0},nickname:null,owner_player_uid:null,container_id:null,slot_index:null,container_kind:"Palbox"};}
test("acquisition warnings distinguish missing data, no pairs, self only and cross",()=>{
 const a=pal(1,"Male"),b=pal(2,"Female");
 expect(acquisitionInfo("X",undefined,[a]).state).toBe("unknown");
 expect(acquisitionInfo("X",[],[a]).state).toBe("no-pairs");
 expect(acquisitionInfo("X",[pair],[a,a]).state).toBe("self-short");
 expect(acquisitionInfo("X",[pair],[a,pal(3,"Male")]).state).toBe("self-gender");
 expect(acquisitionInfo("X",[pair],[a,b]).state).toBe("self-ready");
 expect(acquisitionInfo("X",[{...pair,parent2:"Y"}],[]).state).toBe("cross");
});
