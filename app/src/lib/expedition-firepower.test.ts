import {expect,test} from "bun:test";
import {baselineStats,expeditionPower,expeditionElements,buildFirepowerRoster,makeObservation} from "./expedition-firepower";
import type {OwnedPal,SaveSummary,SpeciesEntry} from "./types";
import speciesData from "../dev-fixtures/paldex-species.json";
import saveData from "../dev-fixtures/save-summary.json";
import {hexGuid} from "../components/palbox/selectors";
const species=speciesData as unknown as SpeciesEntry[],save=saveData as unknown as SaveSummary;
const p:OwnedPal={...save.pals[0],level:50,rank:0,ivs:{hp:100,attack:100,defense:100},is_boss:false,is_lucky:false};
test("firepower floors HP contribution and applies square rank multiplier",()=>{
 expect([0,1,2,3,4].map(rank=>expeditionPower({hp:1004,attack:400,defense:300},rank))).toEqual([900,3600,8100,14400,22500]);
 expect(expeditionPower({hp:1000,attack:10,defense:10},5)).toBeNull();
});
test("baseline includes talent, level, stat condensation and single approximate alpha bonus, not passives",()=>{
 const base={hp:100,attack:100,defense:100};
 expect(baselineStats(p,base)).toEqual({hp:4000,attack:587,defense:537});
 expect(baselineStats({...p,rank:4},base)).toEqual({hp:4800,attack:704,defense:644});
 expect(baselineStats({...p,is_boss:true,is_lucky:true},base)?.hp).toBe(4650);
 expect(baselineStats({...p,passives:["Legend","Musclehead"]},base)).toEqual(baselineStats(p,base));
 expect(baselineStats({...p,ivs:{hp:101,attack:0,defense:0}},base)).toBeNull();
});
test("element aliases match expedition catalog and preserve dual types",()=>{
 expect(expeditionElements(["Normal","Leaf","Electricity","Earth","Water","Water"])).toEqual(["Neutral","Grass","Electric","Ground","Water"]);
});
test("roster deduplicates exact instances, excludes humans, supports scope and unknown species",()=>{
 const rows=buildFirepowerRoster({...save,pals:[...save.pals,save.pals[0]]},"all",species);
 expect(new Set(rows.map(r=>r.id)).size).toBe(rows.length);
 expect(rows.every(r=>!r.pal.is_human)).toBe(true);
 expect(rows.every((r,i)=>i===0||(rows[i-1].power??-1)>=(r.power??-1))).toBe(true);
 expect(buildFirepowerRoster(null,"all",species)).toEqual([]);
 expect(buildFirepowerRoster({...save,pals:[p]},"all",[])[0].source).toBe("unknown");
 const owner=hexGuid(p.owner_player_uid!);
 expect(buildFirepowerRoster({...save,pals:[p]},owner,species)).toHaveLength(1);
 expect(buildFirepowerRoster({...save,pals:[p]},"not-an-owner",species)).toHaveLength(0);
});
test("manual observed power overrides baseline but known changes invalidate it",()=>{
 const id=hexGuid(p.instance_id),obs={[id]:makeObservation(p,12345,1)};
 const row=buildFirepowerRoster({...save,pals:[p]},"all",species,obs)[0];
 expect(row.power).toBe(12345);expect(row.source).toBe("observed");
 const changed=buildFirepowerRoster({...save,pals:[{...p,level:51}]},"all",species,obs)[0];
 expect(changed.staleObservation).toBe(true);expect(changed.source).not.toBe("observed");
 expect(()=>makeObservation(p,0)).toThrow();
});
