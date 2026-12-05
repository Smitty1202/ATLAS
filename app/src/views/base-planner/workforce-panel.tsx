import { useEffect, useMemo, useState } from "react";
import { useAppState } from "../../state";
import { invoke } from "../../lib/tauri";
import type { NamedEntry, PassiveEntry } from "../../lib/types";
import { BIBLE_PRESETS, type EmpirePlan } from "../../lib/base-templates";
import { readPresets, type PassivePreset } from "../../lib/passive-presets";
import { analyzeWorkforce, instanceKey, readReservations } from "../../lib/base-workforce";
import { scopedIntelPals } from "../pal-intelligence/selectors";
import { soleCarrierReasons,toggleCarrierReservation } from "../../lib/trait-protection";
import { buildSolverHandoff } from "../../lib/tool-handoff";
import { PalIcon } from "../../components/primitives";
import ProcurementPanel from "./procurement-panel";

const btn="rounded-md border border-line px-2 py-1 text-xs text-ink-dim hover:border-amber/60 hover:text-amber disabled:opacity-40";
const field="rounded-md border border-line bg-abyss px-2 py-1 text-sm text-ink";
const label={ready:"Traits ready",improve:"Needs traits",missing:"Missing available copy",unconfigured:"Set target traits",unverified:"Unverified target",flexible:"Flexible slot"};
const colors={ready:"text-good",improve:"text-amber",missing:"text-bad",unconfigured:"text-ink-dim",unverified:"text-amber",flexible:"text-ink-faint"};
const textError=(e:unknown)=>e instanceof Error?e.message:String(e);
function initReservations(){try{return {ids:readReservations(),error:""};}catch(e){return {ids:[],error:textError(e)};}}

export default function WorkforcePanel({plan,presetRevision}:{plan:EmpirePlan;presetRevision:string}){
  const {saveSummary,playerScope,requestToolHandoff,requestQueueSolve}=useAppState();
  const [catalog,setCatalog]=useState<{species:NamedEntry[];passives:PassiveEntry[]}|null>(null);
  const [custom,setCustom]=useState<PassivePreset[]>([]);
  const [boot]=useState(initReservations);
  const [reserved,setReserved]=useState(boot.ids);
  const [includeParty,setIncludeParty]=useState(false);
  const [excludeSole,setExcludeSole]=useState(false);
  const [filter,setFilter]=useState("all");
  const [baseFilter,setBaseFilter]=useState("all");
  const [search,setSearch]=useState("");
  const [error,setError]=useState("");
  const [presetError,setPresetError]=useState("");
  const [catalogError,setCatalogError]=useState("");
  useEffect(()=>{
    let live=true;
    Promise.all([invoke<NamedEntry[]>("list_species"),invoke<PassiveEntry[]>("list_passives")]).then(([species,passives])=>{if(live)setCatalog({species,passives});}).catch(e=>{if(live)setCatalogError("Catalog unavailable: "+textError(e));});
    return()=>{live=false;};
  },[]);
  useEffect(()=>{
    try{setCustom(readPresets());setPresetError("");}catch(e){setPresetError("Preset storage unreadable: "+textError(e));}
  },[presetRevision]);
  const owned=useMemo(()=>saveSummary?scopedIntelPals(saveSummary,playerScope):[],[saveSummary,playerScope]);
  const presets=useMemo(()=>[...BIBLE_PRESETS,...custom],[custom]);
  const manualIds=useMemo(()=>new Set(reserved),[reserved]);
  const sole=useMemo(()=>soleCarrierReasons(owned,new Map(catalog?.passives.map(p=>[p.id,p])??[])),[owned,catalog]);
  const protectedIds=useMemo(()=>new Set([...manualIds,...(excludeSole?sole.keys():[])]),[manualIds,excludeSole,sole]);
  const result=useMemo(()=>saveSummary&&catalog&&!boot.error&&!presetError?analyzeWorkforce(plan,owned,catalog.species,catalog.passives,presets,protectedIds,includeParty):null,[saveSummary,catalog,boot.error,presetError,plan,owned,presets,protectedIds,includeParty]);
  const names=useMemo(()=>new Map(catalog?.species.map(s=>[s.id,s.name])??[]),[catalog]);
  const passiveNames=useMemo(()=>new Map(catalog?.passives.map(p=>[p.id,p.name])??[]),[catalog]);
  function reserve(id:string){
    if(boot.error)return;
    try{setReserved(toggleCarrierReservation(id));setError("");}catch(e){setError(textError(e));}
  }
  const visible=result?.slots.filter(s=>(filter==="all"||s.status===filter)&&(baseFilter==="all"||!result?.slots.some(x=>x.base===baseFilter)||s.base===baseFilter))??[];
  const bases=[...new Set(result?.slots.map(s=>s.base)??[])];
  const traitReady=result?.slots.filter(s=>s.status==="ready")??[];
  const condenseReady=traitReady.filter(s=>(s.pal?.rank??0)>=4).length;
  const condenseRemaining=traitReady.length-condenseReady;
  const pool=owned.filter(p=>!p.is_human&&(names.get(p.character_id)??p.character_id).toLowerCase().includes(search.trim().toLowerCase())||!p.is_human&&!!p.nickname?.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="rounded-lg border border-line bg-panel p-4 space-y-3">
    <h2 className="font-display text-lg font-semibold">Workforce Intelligence</h2>
    <p className="text-xs text-ink-dim">Matches actual owned Pals in the active player scope to named active targets. Each individual is used at most once. Proposed allocations may include currently deployed workers; they do not change actual assignments. Traits ready means all requested passives are present, not fully upgraded. Rank is shown separately. Reserve pool targets and flexible slots are not automatically staffed.</p>
    {(boot.error||error||presetError||catalogError)&&<p role="alert" className="text-sm text-bad">{[boot.error,error,presetError,catalogError].filter(Boolean).join(" · ")}</p>}
    {!saveSummary?<p className="text-sm text-ink-faint">Load a Palworld save to analyze your workforce.</p>:!catalog?<p className="text-sm text-ink-faint">Loading game catalog…</p>:null}
    {result&&<>
      <div className="grid grid-cols-3 xl:grid-cols-6 gap-2">{Object.entries(label).map(([status,title])=><button key={status} className={"rounded border p-2 text-left "+(filter===status?"border-amber":"border-line")} onClick={()=>setFilter(filter===status?"all":status)}><div className="text-xs text-ink-faint">{title}</div><div className="text-xl font-semibold">{result.slots.filter(s=>s.status===status).length}</div></button>)}</div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-dim"><label><input type="checkbox" checked={includeParty} onChange={e=>setIncludeParty(e.currentTarget.checked)}/> Include active party</label><label><input type="checkbox" checked={excludeSole} onChange={e=>setExcludeSole(e.currentTarget.checked)}/> Reserve single-trait carriers ({sole.size})</label><span>{result.protectedCount} protected · {result.partyExcluded} party excluded</span><label>Base <select className={field} value={bases.includes(baseFilter)?baseFilter:"all"} onChange={e=>setBaseFilter(e.currentTarget.value)}><option value="all">All bases</option>{bases.map(b=><option key={b} value={b}>{b}</option>)}</select></label><button className={btn} onClick={()=>{setFilter("all");setBaseFilter("all");}}>All targets</button></div>
      <p className="text-xs text-ink-dim">Finishing review (all trait-ready candidates): {condenseReady} at maximum condensation · {condenseRemaining} below rank 4. Handbooks, Souls, and other upgrades are not verified by the save summary.</p>
      <div className="max-h-[32rem] overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-panel text-left text-ink-faint"><tr><th>Base / role</th><th>Target</th><th>Candidate</th><th>Status</th><th>Actions</th></tr></thead><tbody>{visible.map((s,i)=><tr key={i} className="border-t border-line align-top">
        <td className="py-2 pr-2">{s.base}<div className="text-ink-faint">{s.target.role}</div></td>
        <td className="py-2 pr-2">{s.target.species||"Flexible"}<div className="text-amber">{s.target.preset||"No preset"}</div></td>
        <td className="py-2 pr-2">{s.pal?<><div className="flex items-center gap-1"><PalIcon id={s.pal.character_id} name={s.target.species} size={22}/>{s.pal.nickname||s.target.species}</div><div className="text-ink-faint">Lv {s.pal.level} · Rank {s.pal.rank}/4 · {s.pal.container_kind} · {instanceKey(s.pal).slice(-6)}</div></>:"—"}</td>
        <td className="py-2 pr-2"><div className={colors[s.status]}>{label[s.status]}</div>{s.missingTraits.length>0&&<div className="text-ink-faint">{s.missingTraits.join(", ")}</div>}</td>
        <td className="py-2"><div className="flex flex-wrap gap-1">{s.pal&&<button className={btn} onClick={()=>reserve(instanceKey(s.pal!))}>Protect</button>}
          {(s.status==="missing"||s.status==="improve")&&s.speciesId&&s.required&&<button className={btn} onClick={()=>{const handoff=buildSolverHandoff({speciesId:s.speciesId!,speciesName:s.target.species},{source:"base-planner",requiredPassives:s.required!,reason:"Worker target: "+s.base+" · "+s.target.role+" · "+s.target.preset});if(handoff)requestToolHandoff(handoff);}}>Open Solver</button>}</div></td>
      </tr>)}</tbody></table></div>
      <ProcurementPanel slots={result.slots} owned={owned} onQueue={requestQueueSolve}/>
      <details><summary className="cursor-pointer text-sm font-semibold">Protect breeding stock / other Pals</summary><p className="text-xs text-ink-dim my-2">Protection is local to this installation and follows the Pal instance ID. Manual protection excludes workers from this planner and fodder from Condensation Intelligence, not from Solver or the game. Automatic single-carrier reservation is optional for base work and applies only to this view.</p>
        <input className={field} placeholder="Search species or nickname" value={search} onChange={e=>setSearch(e.currentTarget.value)}/>
        <div className="max-h-72 overflow-auto mt-2">{pool.map((p,i)=><label key={instanceKey(p)+i} className="flex items-center gap-2 border-t border-line py-1.5 text-xs"><input type="checkbox" checked={manualIds.has(instanceKey(p))} onChange={()=>reserve(instanceKey(p))}/><PalIcon id={p.character_id} name={names.get(p.character_id)??p.character_id} size={24}/><div>{p.nickname||names.get(p.character_id)||p.character_id} · Lv {p.level} · Rank {p.rank} · {p.container_kind} · {instanceKey(p).slice(-6)}<div className="text-ink-faint">{p.passives.map(id=>passiveNames.get(id)??id).join(" · ")}</div>{sole.has(instanceKey(p))&&<div className="text-amber">{sole.get(instanceKey(p))?.join(" ")}</div>}</div></label>)}</div>
      </details>
    </>}
  </section>;
}
