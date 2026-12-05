import {expect,test} from "bun:test";
import passiveFixture from "../dev-fixtures/list-passives.json";
import saveFixture from "../dev-fixtures/save-summary.json";
import {buildPassiveLibrary,presetCoverage} from "./passive-library";
import {observeHistory,historyKey,discoveryStatus} from "./passive-history";
import {missingPresetIds,resolveCarrierPin,unavailablePins} from "./passive-acquisition";
import {soleCarrierReasons} from "./trait-protection";
import {BIBLE_PRESETS} from "./base-templates";
import {scopedIntelPals} from "../views/pal-intelligence/selectors";
import {hexGuid} from "../components/palbox/selectors";
import type {PassiveEntry,SaveSummary} from "./types";
const catalog=passiveFixture as unknown as PassiveEntry[];
const save=saveFixture as unknown as SaveSummary;
const metadata=new Map(catalog.map(p=>[p.id,p]));
test("bundled catalog and save produce matching library, protection and discovery counts",()=>{
 const result=buildPassiveLibrary(catalog,save,"all");
 expect(result.total).toBe(114);expect(result.acquired).toBe(43);expect(result.unique).toBe(29);
 const protectedIds=soleCarrierReasons(scopedIntelPals(save,"all"),metadata);
 for(const row of result.rows.filter(r=>r.carriers.length===1))expect(protectedIds.has(hexGuid(row.carriers[0].instance_id))).toBe(true);
 const h=observeHistory({},"C:/fixture",save,100);
 const history=new Map(h[historyKey("C:/fixture","all")].map(r=>[r.id,r.firstObserved]));
 expect(result.rows.filter(r=>history.has(r.passive.id))).toHaveLength(43);
 const empty=buildPassiveLibrary(catalog,{...save,pals:[]},"all");
 expect(empty.rows.filter(r=>discoveryStatus(r,history)==="previous")).toHaveLength(43);
});
test("each Bible preset's missing wishlist IDs agree with verified coverage",()=>{
 for(const scope of ["all",...save.players.map(p=>p.uid)]){
  const result=buildPassiveLibrary(catalog,save,scope);
  for(const preset of BIBLE_PRESETS){
   const coverage=presetCoverage(preset,result.rows);
   expect(coverage.every(c=>c.status!=="unknown")).toBe(true);
   expect(missingPresetIds(preset,result.rows)).toHaveLength(coverage.filter(c=>c.status==="missing").length);
  }
 }
});
test("pinned carrier remains exact, and a save refresh or player scope switch invalidates it",()=>{
 const carrier=save.pals.find(p=>!p.is_human&&p.owner_player_uid)!;
 const id=hexGuid(carrier.instance_id),scope=hexGuid(carrier.owner_player_uid!);
 expect(resolveCarrierPin(id,save.pals,scope)).toEqual(carrier.instance_id);
 expect(unavailablePins([carrier.instance_id],save.pals,scope)).toEqual([]);
 expect(unavailablePins([carrier.instance_id],save.pals.filter(p=>hexGuid(p.instance_id)!==id),scope)).toEqual([carrier.instance_id]);
 expect(unavailablePins([carrier.instance_id],save.pals,"different-player")).toEqual([carrier.instance_id]);
});
