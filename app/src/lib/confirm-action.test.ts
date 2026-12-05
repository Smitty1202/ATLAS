import {expect,test} from "bun:test";
import {confirmAction} from "./confirm-action";

test("a pending confirmation does not authorize replacing a saved plan or Solver queue",async()=>{
 let resolve!: (value:boolean)=>void;
 const pending=new Promise<boolean>(done=>{resolve=done;});
 let actions=0;
 const errors:string[]=[];
 const result=confirmAction("Replace?",()=>{actions++;},e=>errors.push(e),()=>pending);
 expect(actions).toBe(0);
 resolve(true);await result;
 expect(actions).toBe(1);expect(errors).toEqual([]);
});
test("cancel leaves existing data unchanged",async()=>{
 let actions=0;
 const errors:string[]=[];
 await confirmAction("Replace?",()=>{actions++;},e=>errors.push(e),async()=>false);
 expect(actions).toBe(0);expect(errors).toEqual([]);
});
test("rejected desktop confirmation fails closed and reports the actual error",async()=>{
 let actions=0;
 const errors:string[]=[];
 await confirmAction("Replace?",()=>{actions++;},e=>errors.push(e),async()=>{throw Error("dialog failed");});
 expect(actions).toBe(0);expect(errors).toEqual(["Action could not be completed: dialog failed"]);
});
test("first template load needs no dialog; action errors still surface",async()=>{
 let actions=0, prompts=0;
 const errors:string[]=[];
 await confirmAction(null,()=>{actions++;},e=>errors.push(e),()=>{prompts++;return false;});
 expect(actions).toBe(1);expect(prompts).toBe(0);
 await confirmAction(null,()=>{throw Error("storage failed");},e=>errors.push(e));
 expect(errors).toEqual(["Action could not be completed: storage failed"]);
});
