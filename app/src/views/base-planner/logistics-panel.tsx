import {useState} from "react";
import {confirmAction} from "../../lib/confirm-action";
import type {BaseTarget,EmpirePlan} from "../../lib/base-templates";
import {analyzeLogistics,baseRequirements,resourceNeeds,suggestedLogistics,RESOURCES,STRUCTURES,type BaseLogistics,type Resource,type Structure} from "../../lib/base-logistics";

const input="rounded border border-line bg-abyss px-2 py-1 text-sm text-ink";
const tones={capacity:"text-bad",recommendation:"text-amber",unknown:"text-ink-faint",note:"text-ink-dim"};
const labels={capacity:"Capacity",recommendation:"Review",unknown:"Not recorded",note:"Note"};

export function BaseLogisticsPanel({base,onChange}:{base:BaseTarget;onChange:(next:BaseLogistics)=>void}){
  const data=base.logistics??{},counts=data.counts??{}, req=baseRequirements(base),checks=analyzeLogistics(base);
  const [actionError,setActionError]=useState("");
  const main:Structure[]=["ranches","breedingFarms","beds","springs","guildChests","feedBoxes","generators","ancientGenerators","accumulators","monitoringStands","coldStorage"];
  function changeCount(key:Structure,value:string){
    const next={...counts};
    if(value==="")delete next[key];else next[key]=Math.max(0,Math.min(500,Math.trunc(Number(value)||0)));
    onChange({...data,counts:next});
  }
  function countField(key:Structure){
    return <label key={key} className="flex items-center justify-between gap-2 text-xs text-ink-dim"><span>{STRUCTURES[key]}</span><input type="number" min={0} max={500} className={input+" w-20"} placeholder="?" aria-label={STRUCTURES[key]} value={counts[key]??""} onChange={e=>changeCount(key,e.currentTarget.value)}/></label>;
  }
  function toggle(field:"inputs"|"outputs",resource:Resource,checked:boolean){
    const old=data[field]??[];
    onChange({...data,[field]:checked?[...new Set([...old,resource])]:old.filter(r=>r!==resource)});
  }
  return <details open className="rounded-md border border-line p-3 space-y-3">
    <summary className="cursor-pointer font-semibold">Logistics &amp; Infrastructure</summary>
    {actionError&&<p role="alert" className="text-xs text-bad">{actionError}</p>}
    <p className="text-xs text-ink-dim">Manual counts, not save-detected buildings. Blank means unknown; enter 0 to record absence. Targets use planned job roles and Bible v1.0.3 recommendations, not measured throughput.</p>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">{[["Ranchers",req.ranchers],["Ranches needed",req.ranches],["Breeding parents",req.parents],["Farms needed",req.breedingFarms]].map(([name,n])=><div key={name} className="rounded border border-line bg-abyss p-2"><div className="text-ink-faint">{name}</div><strong className="text-lg text-amber">{n}</strong></div>)}</div>
    <label className="flex items-center gap-2 text-xs text-ink-dim">Local electrical load <select className={input} value={data.power??"unknown"} onChange={e=>onChange({...data,power:e.currentTarget.value as BaseLogistics["power"]})}><option value="unknown">Not assessed</option><option value="needed">Power needed</option><option value="not-needed">No power needed</option></select></label>
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">{main.map(countField)}</div>
    <details><summary className="cursor-pointer text-xs font-semibold">Job-specific efficiency structures</summary><div className="mt-2 grid grid-cols-1 xl:grid-cols-2 gap-2">{(Object.keys(STRUCTURES) as Structure[]).filter(k=>!main.includes(k)).map(countField)}</div></details>
    <div className="space-y-1"><h4 className="text-sm font-semibold">Infrastructure review</h4>
      {checks.length===0?<p className="text-xs text-ink-dim">No issues in recorded checks. This is not a complete base audit.</p>:checks.map(c=><div key={c.id} className={"text-xs "+tones[c.level]}><strong>{labels[c.level]}:</strong> {c.message}</div>)}
    </div>
    <details><summary className="cursor-pointer text-sm font-semibold">Resource inputs &amp; outputs</summary><p className="text-xs text-ink-dim my-2">Declare planned material flows; Guild Chest stock is shared, electricity is not. These tags do not measure stock or delivery.</p><button type="button" className="mb-2 rounded border border-line px-2 py-1 text-xs text-ink-dim hover:text-amber" onClick={()=>{const suggested=suggestedLogistics(base.name);setActionError("");void confirmAction("Replace resource tags with suggestions based on the current base name? Structure counts and electrical settings will stay unchanged.",()=>onChange({...data,inputs:suggested.inputs,outputs:suggested.outputs}),setActionError);}}>Use suggested resource tags</button><div className="grid grid-cols-2 gap-2">{(["inputs","outputs"] as const).map(field=><div key={field}><h4 className="text-xs font-semibold capitalize">{field}</h4>{RESOURCES.map(r=><label key={r} className="flex items-center gap-2 py-1 text-xs"><input type="checkbox" checked={(data[field]??[]).includes(r)} onChange={e=>toggle(field,r,e.currentTarget.checked)}/>{r}</label>)}</div>)}</div></details>
  </details>;
}
export function EmpireLogisticsPanel({plan}:{plan:EmpirePlan}){
  const needs=resourceNeeds(plan);
  const baseName=(i:number)=>(i+1)+". "+plan.bases[i].name;
  return <section className="rounded-lg border border-line bg-panel p-4 space-y-3">
    <h2 className="font-display text-lg font-semibold">Empire Logistics</h2>
    <p className="text-xs text-ink-dim">Planned resource links based on declared inputs and outputs. A supplier is not proof of sufficient production. External/manual sourcing is valid; power never transfers between bases.</p>
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 text-xs">{[["Ranches needed",plan.bases.reduce((n,b)=>n+baseRequirements(b).ranches,0)],["Breeding Farms needed",plan.bases.reduce((n,b)=>n+baseRequirements(b).breedingFarms,0)],["Capacity checks",plan.bases.flatMap(analyzeLogistics).filter(c=>c.level==="capacity").length],["Inputs without planned source",needs.filter(n=>!n.local&&!n.suppliers.length).length]].map(([label,n])=><div key={label} className="rounded border border-line bg-abyss p-2"><div className="text-ink-faint">{label}</div><strong className="text-xl text-amber">{n}</strong></div>)}</div>
    <div className="space-y-1">{plan.bases.map((b,i)=>{const checks=analyzeLogistics(b);return <div key={i} className="flex flex-wrap items-center gap-2 border-t border-line py-1 text-xs"><strong>{baseName(i)}</strong><span className="text-bad">{checks.filter(c=>c.level==="capacity").length} capacity</span><span className="text-amber">{checks.filter(c=>c.level==="recommendation").length} review</span><span className="text-ink-faint">{checks.filter(c=>c.level==="unknown").length} unknown</span></div>;})}</div>
    <h3 className="font-semibold">Resource dependencies</h3>
    {!needs.length?<p className="text-xs text-ink-faint">No inputs declared. Edit resource tags on any base.</p>:<div className="max-h-72 overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-panel text-left text-ink-faint"><tr><th>Consumer</th><th>Resource</th><th>Planned sources</th></tr></thead><tbody>{needs.map(n=><tr key={n.baseIndex+":"+n.resource} className="border-t border-line align-top"><td className="py-2 pr-2">{baseName(n.baseIndex)}</td><td className="py-2 pr-2">{n.resource}</td><td className="py-2">{n.local||n.suppliers.length?[...(n.local?["Local production"]:[]),...n.suppliers.map(baseName)].join(" · "):<span className="text-amber">No planned source — verify external supply</span>}</td></tr>)}</tbody></table></div>}
  </section>;
}
