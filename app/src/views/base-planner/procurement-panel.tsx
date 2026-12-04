import {useEffect,useMemo,useState} from "react";
import {confirmAction} from "../../lib/confirm-action";
import {invoke} from "../../lib/tauri";
import type {OwnedPal,ReversePair} from "../../lib/types";
import type {WorkforceSlot} from "../../lib/base-workforce";
import {acquisitionInfo,groupProjects,projectSeed} from "../../lib/base-procurement";
import type {QueueSeedSpec} from "../../components/queue-panel";

const btn="rounded-md border border-line px-2.5 py-1.5 text-xs text-ink-dim hover:border-amber/60 hover:text-amber disabled:opacity-40";
const stateLabel={unknown:"Breeding pairs not verified",cross:"Cross-species pairs listed", "no-pairs":"No breeding pairs listed — review acquisition","self-short":"Self-only pairs listed — acquire more copies","self-gender":"Self-only pairs listed — check gender / Reverser","self-ready":"Self-only pairs listed — opposite genders owned"};
export default function ProcurementPanel({slots,owned,onQueue}:{slots:WorkforceSlot[];owned:OwnedPal[];onQueue:(items:QueueSeedSpec[])=>void}){
  const projects=useMemo(()=>groupProjects(slots),[slots]);
  const [excluded,setExcluded]=useState<string[]>([]);
  const [pairs,setPairs]=useState<Record<string,ReversePair[]>>({});
  const [failed,setFailed]=useState<string[]>([]);
  const [loading,setLoading]=useState(false);
  const [includeWild,setIncludeWild]=useState(false);
  const [actionError,setActionError]=useState("");
  const idsKey=JSON.stringify([...new Set(projects.map(p=>p.speciesId))].sort());
  useEffect(()=>{
    let live=true;
    const ids=JSON.parse(idsKey) as string[];
    setPairs({});setFailed([]);setLoading(ids.length>0);
    // Sequential requests avoid flooding the desktop bridge / web worker.
    void (async()=>{
      for(const species of ids){
        if(!live)return;
        try{const data=await invoke<ReversePair[]>("reverse_breeding",{species});if(live)setPairs(prev=>({...prev,[species]:data}));}
        catch{if(live)setFailed(prev=>[...prev,species]);}
      }
      if(live)setLoading(false);
    })();
    return()=>{live=false;};
  },[idsKey]);
  const chosen=projects.filter(p=>!excluded.includes(p.key)&&pairs[p.speciesId]?.length!==0);
  const quantity=chosen.reduce((n,p)=>n+p.quantity,0);
  return <div className="rounded-md border border-line bg-abyss/40 p-3 space-y-2">
    <h3 className="font-display font-semibold">Procurement &amp; Breeding Projects</h3>
    <p className="text-xs text-ink-dim">Grouped deficits across all bases. A project represents one breeding recipe and its desired number of trait-ready workers. The Solver estimates a representative recipe only; quantity is not included in its egg or time estimates. Partial candidates may be repairable instead of requiring new births. Unconfigured, unverified and flexible targets are excluded.</p>
    {actionError&&<p role="alert" className="text-xs text-bad">{actionError}</p>}
    {loading&&<p className="text-xs text-ink-faint">Checking current breeding pairs…</p>}
    {failed.length>0&&<p className="text-xs text-amber">{failed.length} species could not be checked; routes remain unverified.</p>}
    {projects.length===0?<p className="text-sm text-ink-faint">No configured worker deficits.</p>:<>
      <div className="max-h-80 overflow-auto">
        <table className="w-full text-xs"><thead className="sticky top-0 bg-panel text-left text-ink-faint"><tr><th>Queue</th><th>Project / target traits</th><th>Copies needed</th><th>Acquisition check</th></tr></thead><tbody>{projects.map(p=>{
          const a=acquisitionInfo(p.speciesId,pairs[p.speciesId],owned);
          const blocked=a.state==="no-pairs";
          return <tr key={p.key} className="border-t border-line align-top">
            <td className="py-2 pr-2"><input aria-label={"Include "+p.speciesName+" "+p.presets.join("/")} type="checkbox" disabled={blocked} checked={!blocked&&!excluded.includes(p.key)} onChange={e=>{const checked=e.currentTarget.checked;setExcluded(prev=>checked?prev.filter(k=>k!==p.key):[...prev,p.key]);}}/></td>
            <td className="py-2 pr-2"><strong>{p.speciesName}</strong> <span className="text-amber">{p.presets.join(" / ")}</span><div className="text-ink-dim">{p.required.join(" · ")}</div><div className="text-ink-faint">{p.bases.join(" · ")}</div></td>
            <td className="py-2 pr-2"><strong className="text-amber">{p.quantity}</strong><div className="text-ink-faint">{p.missing} missing · {p.improve} incomplete</div></td>
            <td className="py-2"><div className={a.state==="cross"||a.state==="self-ready"?"text-ink-dim":"text-amber"}>{stateLabel[a.state]}</div><div className="text-ink-faint">{a.copies} owned · {a.male} M / {a.female} F (planner scope)</div></td>
          </tr>;
        })}</tbody></table>
      </div>
      <label className="block text-xs text-ink-dim"><input type="checkbox" checked={includeWild} onChange={e=>setIncludeWild(e.currentTarget.checked)}/> Allow wild-catch assistance in queued recipes</label>
      <button className={btn} disabled={!chosen.length||loading} onClick={()=>{setActionError("");void confirmAction("Replace the current Solver queue with "+chosen.length+" worker projects? Review the recipes before solving.",()=>onQueue(chosen.map(p=>projectSeed(p,includeWild))),setActionError);}}>Prepare Solver queue · {chosen.length} projects / {quantity} workers</button>
      <p className="text-xs text-ink-faint">Self-only warnings describe currently listed pairs; they do not prove passive inheritance or catch availability. Review the Solver result before committing to a route.</p>
    </>}
  </div>;
}
