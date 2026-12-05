import { useEffect, useState } from "react";
import { confirmAction } from "../lib/confirm-action";
import WorkforcePanel from "./base-planner/workforce-panel";
import { BaseLogisticsPanel, EmpireLogisticsPanel } from "./base-planner/logistics-panel";
import { invoke } from "../lib/tauri";
import type { NamedEntry, PassiveEntry } from "../lib/types";
import { BIBLE_PRESETS, BIBLE_SOURCE, TEMPLATE_OPTIONS, createTemplate, emptyBase, type EmpirePlan, type TemplateId, type WorkerTarget } from "../lib/base-templates";
import { blankPlan, decodePlan, encodePlan, procurement, readPlan, sumWorkers, writePlan } from "../lib/base-planner";
import { mergePresets, readPresets, validatePresetTraits, writePresets } from "../lib/passive-presets";

const input="min-w-0 rounded-md border border-line bg-abyss px-2 py-1.5 text-sm text-ink";
const button="rounded-md border border-line px-3 py-1.5 text-xs text-ink-dim hover:border-amber/60 hover:text-amber disabled:opacity-40";
const panel="rounded-lg border border-line bg-panel p-4";
const message=(e:unknown)=>e instanceof Error?e.message:String(e);
function initial() {
  try{return {plan:readPlan(),error:""};}catch(e){return {plan:blankPlan(),error:"Saved plan could not be read: "+message(e)};}
}
const newWorker=():WorkerTarget=>({species:"",quantity:1,role:"",preset:"",flexible:true});
function WorkerRows({rows,onChange,catalog,presetNames}:{rows:WorkerTarget[];onChange:(rows:WorkerTarget[])=>void;catalog:Set<string>|null;presetNames:string[]}) {
  function edit(i:number,patch:Partial<WorkerTarget>){onChange(rows.map((w,j)=>i===j?{...w,...patch}:w));}
  return <div className="space-y-2">
    {rows.map((w,i)=><div key={i} className="rounded-md border border-line p-2">
      <div className="grid grid-cols-[minmax(0,2fr)_70px_minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
        <input className={input} aria-label="Species" list="base-species" placeholder="Flexible slot" value={w.species} onChange={e=>{const species=e.currentTarget.value;edit(i,{species,flexible:!species.trim()});}}/>
        <input className={input} aria-label="Quantity" type="number" min={1} max={50} value={w.quantity} onChange={e=>edit(i,{quantity:Math.max(1,Math.min(50,Math.trunc(Number(e.currentTarget.value)||1)))})}/>
        <input className={input} aria-label="Role" placeholder="Job / role" value={w.role} onChange={e=>edit(i,{role:e.currentTarget.value})}/>
        <input className={input} aria-label="Passive preset" list="base-preset-names" placeholder="Preset" value={w.preset} onChange={e=>edit(i,{preset:e.currentTarget.value})}/>
        <button className={button} aria-label="Remove worker row" onClick={()=>onChange(rows.filter((_,j)=>i!==j))}>Remove</button>
      </div>
      {!w.flexible&&catalog&&!catalog.has(w.species)&&<p className="mt-1 text-xs text-amber">Species not recognized by current data pack; verify spelling.</p>}
      {w.preset&&!presetNames.includes(w.preset)&&<p className="mt-1 text-xs text-amber">Custom/unavailable preset reference; verify before breeding.</p>}
      {w.flexible&&<p className="mt-1 text-xs text-ink-faint">Flexible slots: choose a species later.</p>}
    </div>)}
    <button className={button} onClick={()=>onChange([...rows,newWorker()])}>+ Worker target</button>
  </div>;
}

export default function BasePlanner(){
  const [boot]=useState(initial);
  const [plan,setPlan]=useState(boot.plan);
  const [template,setTemplate]=useState<TemplateId>("6-nw");
  const [index,setIndex]=useState(0);
  const [catalog,setCatalog]=useState<Set<string>|null>(null);
  const [passives,setPassives]=useState<Set<string>|null>(null);
  const [customPresets,setCustomPresets]=useState<string[]>([]);
  const [error,setError]=useState(boot.error);
  const [notice,setNotice]=useState("");
  const [transfer,setTransfer]=useState("");
  const [catalogWarning,setCatalogWarning]=useState("");
  useEffect(()=>{
    let live=true;
    invoke<NamedEntry[]>("list_species").then(list=>{if(live)setCatalog(new Set(list.map(s=>s.name)));}).catch(()=>{if(live)setCatalogWarning("Species catalog unavailable; names cannot be verified.");});
    invoke<PassiveEntry[]>("list_passives").then(list=>{if(live)setPassives(new Set(list.filter(p=>p.pal_facing).map(p=>p.name)));}).catch(()=>{if(live)setCatalogWarning(prev=>prev+" Passive catalog unavailable.");});
    try{setCustomPresets(readPresets().map(p=>p.name));}catch(e){setCatalogWarning(prev=>prev+" Preset storage unavailable: "+message(e));}
    return()=>{live=false;};
  },[]);
  const presetNames=[...new Set([...BIBLE_PRESETS.map(p=>p.name),"BR","SUP",...customPresets])];
  const total=procurement(plan);
  const selected=plan.bases[index];
  function save(next:EmpirePlan){
    setNotice("");
    try{
      if(boot.error)throw Error("Existing saved plan is unreadable; storage has been preserved.");
      writePlan(next);setPlan(next);setError("");
    }catch(e){setError(message(e));}
  }
  function updateBase(patch:Partial<NonNullable<typeof selected>>){
    save({...plan,bases:plan.bases.map((b,i)=>i===index?{...b,...patch}:b)});
  }
  function loadTemplate(){
    void confirmAction(plan.bases.length||plan.reserves.length ? "Replace the current plan? Export it first to keep a copy." : null,()=>{save(createTemplate(template));setIndex(0);},setError);
  }
  function installPresets(){
    try{
      if(!passives)throw Error("Passive catalog is not ready.");
      const incoming=BIBLE_PRESETS.map(p=>validatePresetTraits(p,passives));
      const next=mergePresets(readPresets(),incoming);
      writePresets(next);setCustomPresets(next.map(p=>p.name));setError("");setNotice("Bible preset pack installed in the Breeding Planner. Existing presets preserved.");
    }catch(e){setError(message(e));}
  }
  function importPlan(){
    try{
      const next=decodePlan(transfer);
      void confirmAction(plan.bases.length||plan.reserves.length ? "Replace current plan with imported plan?" : null,()=>{save(next);setIndex(0);},setError);
    }catch(e){setError(message(e));}
  }
  return <div className="h-full overflow-y-auto p-5 text-ink">
    <div className="mx-auto max-w-6xl space-y-4">
      <header><div className="font-mono text-xs uppercase tracking-widest text-amber">Empire management</div><h1 className="font-display text-2xl font-bold">Base Planner</h1><p className="text-sm text-ink-dim">Plan your desired workforce and compare it with your loaded save. Construction is tracked manually; ATLAS never changes game assignments.</p></header>
      {error&&<p role="alert" className="rounded border border-bad/50 p-2 text-sm text-bad">{error}</p>}
      {notice&&<p role="status" className="text-sm text-ink-dim">{notice}</p>}
      {catalogWarning&&<p className="text-xs text-amber">{catalogWarning}</p>}
      <datalist id="base-species">{catalog&&[...catalog].sort().map(s=><option key={s} value={s}/>)}</datalist>
      <datalist id="base-preset-names">{presetNames.map(s=><option key={s} value={s}/>)}</datalist>
      <section className={panel+" space-y-3"}>
        <div className="flex flex-wrap gap-2 items-center">
          <label className="text-sm text-ink-dim">Empire name <input className={input} value={plan.name} onChange={e=>save({...plan,name:e.currentTarget.value})}/></label>
          <select className={input} aria-label="Bible template" value={template} onChange={e=>setTemplate(e.currentTarget.value as TemplateId)}>{TEMPLATE_OPTIONS.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select>
          <button className={button} onClick={loadTemplate}>Load template</button>
          <button className={button} onClick={()=>{void confirmAction("Start a blank empire? Export the current one first if needed.",()=>{save(blankPlan());setIndex(0);},setError);}}>New custom plan</button>
        </div>
        <p className="text-xs text-ink-faint">{plan.source}. Recommendations are editable; capacity changes do not automatically rebalance staffing.</p>
        <div className="grid grid-cols-4 gap-2">{[["Bases",plan.bases.length],["Planned active",total.active],["Capacity",total.capacity],["Flexible active",total.flexible]].map(([label,value])=><div key={label} className="rounded-md border border-line bg-abyss p-3"><div className="text-xs text-ink-faint">{label}</div><div className="text-2xl font-bold text-amber">{value}</div></div>)}</div>
      </section>
      <div className="grid grid-cols-[minmax(190px,1fr)_minmax(0,3fr)] gap-4">
        <aside className={panel+" space-y-2"}>
          <h2 className="font-display font-semibold">Bases</h2>
          {plan.bases.map((b,i)=><button key={i} className={"block w-full rounded border p-2 text-left "+(i===index?"border-amber/60 bg-abyss":"border-line")} onClick={()=>setIndex(i)}>
            <div className="text-sm">{i+1}. {b.name||"Unnamed"}</div><div className={"text-xs "+(sumWorkers(b.workers)>b.capacity?"text-bad":"text-ink-faint")}>{sumWorkers(b.workers)} / {b.capacity} planned</div>
          </button>)}
          <button className={button} disabled={plan.bases.length>=10} onClick={()=>{save({...plan,bases:[...plan.bases,emptyBase()]});setIndex(plan.bases.length);}}>+ Add base</button>
        </aside>
        <section className={panel+" space-y-3"}>
          {selected?<><div className="flex flex-wrap items-center gap-2">
            <input aria-label="Base name" className={input+" flex-1"} value={selected.name} onChange={e=>updateBase({name:e.currentTarget.value})}/>
            <label className="text-xs">Slots <input className={input+" w-20"} type="number" min={1} max={50} value={selected.capacity} onChange={e=>updateBase({capacity:Math.max(1,Math.min(50,Math.trunc(Number(e.currentTarget.value)||1)))})}/></label>
            <button className={button} onClick={()=>{void confirmAction("Remove this base and its target workers?",()=>{save({...plan,bases:plan.bases.filter((_,i)=>i!==index)});setIndex(Math.max(0,index-1));},setError);}}>Remove base</button>
          </div>
          {sumWorkers(selected.workers)>selected.capacity&&<p role="alert" className="text-sm text-bad">Over capacity: remove workers or increase planned slots.</p>}
          <div className="text-xs uppercase tracking-wider text-ink-faint">Species / quantity / role / preset</div>
          <WorkerRows rows={selected.workers} onChange={workers=>updateBase({workers})} catalog={catalog} presetNames={presetNames}/>
          <label className="block text-xs text-ink-dim">Structures and operating notes<textarea className={input+" mt-1 block w-full"} rows={3} value={selected.notes} onChange={e=>updateBase({notes:e.currentTarget.value})}/></label>
          <BaseLogisticsPanel key={index} base={selected} onChange={logistics=>updateBase({logistics})}/>
          <h3 className="font-semibold">Commissioning checklist (manual)</h3>
          <div className="grid grid-cols-2 gap-2">{selected.checklist.map((c,i)=><label key={i} className="flex gap-2 text-xs text-ink-dim"><input type="checkbox" checked={c.done} onChange={e=>updateBase({checklist:selected.checklist.map((x,j)=>j===i?{...x,done:e.currentTarget.checked}:x)})}/>{c.label}</label>)}</div>
          </>:<p className="text-sm text-ink-dim">Load a Bible template or add your first base.</p>}
        </section>
      </div>
      <EmpireLogisticsPanel plan={plan}/>
      <WorkforcePanel plan={plan} presetRevision={customPresets.join("\n")} />
      <section className={panel+" space-y-2"}><h2 className="font-display font-semibold">Rotation / reserve pool</h2><p className="text-xs text-ink-dim">Named reserve/pool bodies: {total.reserves}. Flexible active slots may draw from these bodies; do not add both counts blindly.</p><WorkerRows rows={plan.reserves} onChange={reserves=>save({...plan,reserves})} catalog={catalog} presetNames={presetNames}/></section>
      <section className={panel+" space-y-2"}><h2 className="font-display font-semibold">Procurement targets</h2><p className="text-xs text-ink-dim">Totals by species, not save ownership or finished-passive counts. Flexible slots are separate. No condensation fodder included.</p>
        <table className="w-full text-sm"><thead className="text-left text-xs text-ink-faint"><tr><th>Species</th><th>Named active</th><th>Reserve / pool</th></tr></thead><tbody>{total.rows.map(r=><tr key={r.species} className="border-t border-line"><td className="py-1.5">{r.species}</td><td>{r.active}</td><td>{r.reserve}</td></tr>)}</tbody></table>
      </section>
      <section className={panel+" space-y-2"}><h2 className="font-display font-semibold">Bible passive preset pack</h2><p className="text-xs text-ink-dim">{BIBLE_SOURCE}. BR (breeding) and SUP (support) are contextual labels, not fixed four-trait builds. Install the eight fixed presets to use in Solver; conflicts never overwrite your own presets.</p>
        <div className="grid grid-cols-2 gap-2">{BIBLE_PRESETS.map(p=><div key={p.name} className="rounded border border-line p-2 text-xs"><strong className="text-amber">{p.name}</strong><div className="text-ink-dim">{p.passives.join(" · ")}</div></div>)}</div>
        <button className={button} disabled={!passives} onClick={installPresets}>Install Bible presets</button>
      </section>
      <section className={panel+" space-y-2"}><h2 className="font-display font-semibold">Plan import / export</h2><p className="text-xs text-ink-dim">Your current plan is saved on this installation. Copy JSON to move it to another PC or keep multiple plans as backups.</p><textarea aria-label="Plan JSON" className={input+" block w-full font-mono"} rows={4} value={transfer} onChange={e=>setTransfer(e.currentTarget.value)}/><div className="flex gap-2"><button className={button} onClick={()=>setTransfer(encodePlan(plan))}>Export JSON</button><button className={button} disabled={!transfer.trim()} onClick={importPlan}>Import JSON</button></div></section>
    </div>
  </div>;
}
