import {useEffect,useMemo,useState} from "react";
import {useAppState} from "../../state";
import {invoke} from "../../lib/tauri";
import type {SpeciesEntry} from "../../lib/types";
import {buildFirepowerRoster,makeObservation,type FirepowerObservations} from "../../lib/expedition-firepower";
import {PalIcon} from "../../components/primitives";
import {containerLabel} from "../../lib/ui";
import SquadPanel from "./squad-panel";
import {newStation,type StationDraft,type StationStrategy} from "../../lib/expedition-stations";
const field="rounded-md border border-line bg-abyss px-3 py-2 text-sm text-ink";
const btn="rounded-md border border-line px-3 py-1.5 text-xs text-ink-dim hover:border-amber/60 hover:text-amber disabled:opacity-40";
const fmt=(n:number|null)=>n===null?"—":n.toLocaleString();
export default function FirepowerPanel({mode,routeId,openStations}:{mode:"library"|"firepower"|"squad"|"stations"|"farming"|"army";routeId:string;openStations:()=>void}){
 const {saveSummary,saveDir,playerScope,requestDex}=useAppState();
 const [species,setSpecies]=useState<SpeciesEntry[]|null>(null);
 const [error,setError]=useState("");
 const [retry,setRetry]=useState(0);
 const [observed,setObserved]=useState<FirepowerObservations>({});
 const [held,setHeld]=useState<string[]>([]);
 const [drafts,setDrafts]=useState<StationDraft[]>(()=>[newStation("1",routeId,"Station 1")]);
 const [strategy,setStrategy]=useState<StationStrategy>("priority");
 const [query,setQuery]=useState("");
 const [element,setElement]=useState("all");
 const [location,setLocation]=useState("all");
 const [page,setPage]=useState(0);
 const [selected,setSelected]=useState("");
 const [input,setInput]=useState("");
 const [inputError,setInputError]=useState("");
 useEffect(()=>{let live=true;setError("");invoke<SpeciesEntry[]>("paldex_species").then(x=>{if(live)setSpecies(x);}).catch(e=>{if(live)setError(String(e));});return()=>{live=false;};},[retry]);
 // World changes clear all manual observations rather than leaking a value to
 // another source. Scope changes do not alter exact instance observations.
 useEffect(()=>{setObserved({});setHeld([]);setDrafts([newStation("1",routeId,"Station 1")]);setStrategy("priority");setSelected("");setInput("");setInputError("");},[saveDir]);
 const roster=useMemo(()=>buildFirepowerRoster(saveSummary,playerScope,species??[],observed),[saveSummary,playerScope,species,observed]);
 const rows=roster.filter(r=>(element==="all"||r.elements.includes(element))&&(location==="all"||r.pal.container_kind===location)&&[r.name,r.pal.nickname??"",r.id].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const maxPage=Math.max(0,Math.ceil(rows.length/40)-1),activePage=Math.min(page,maxPage);
 const detail=roster.find(r=>r.id===selected);
 const counted=roster.filter(r=>r.power!==null),manual=roster.filter(r=>r.source==="observed").length;
 const best100=counted.slice(0,100).reduce((n,r)=>n+(r.power??0),0);
 function apply(){if(!detail)return;try{if(!/^\d+$/.test(input.trim()))throw Error("Enter the whole-number value shown in-game.");const entry=makeObservation(detail.pal,Number(input));setObserved(o=>({...o,[detail.id]:entry}));setInputError("");}catch(e){setInputError(e instanceof Error?e.message:String(e));}}
 if(mode==="library")return null;
 if(mode==="squad"||mode==="stations"||mode==="farming"||mode==="army")return <><div className="space-y-2">{error&&<p role="alert" className="text-bad text-sm">Species catalog unavailable: {error} <button className={btn} onClick={()=>setRetry(x=>x+1)}>Retry</button></p>}</div><SquadPanel key={saveDir} roster={roster} routeId={routeId} held={held} setHeld={setHeld} multi={mode==="stations"} farming={mode==="farming"} army={mode==="army"} species={species??[]} openStations={openStations} drafts={drafts} setDrafts={setDrafts} strategy={strategy} setStrategy={setStrategy} rosterReady={species!==null}/></>;
 if(!saveSummary)return <section className="rounded-lg border border-line bg-panel p-4"><h2 className="font-display font-semibold">Firepower Intelligence</h2><p className="text-sm text-ink-dim">Load a save to rank your Pals.</p></section>;
 return <section className="rounded-lg border border-line bg-panel p-4 space-y-3"><h2 className="font-display font-semibold">Firepower Intelligence</h2><p className="text-sm text-ink-dim">Baseline estimates use level, potential, condensation, species and an approximate Alpha HP bonus. Souls, Trust and Awakening are not read. Passives do not count. Enter the individual expedition firepower displayed by the game to replace an estimate for this session.</p><p className="text-xs text-amber">Roster strength is not deployable strength: includes party, workers and protected stock. Active expedition assignments are not detected. A 100-Pal total ignores element quotas and availability; use Squad Optimizer for a constrained recommendation.</p>{saveSummary.warnings.length>0&&<p className="text-xs text-amber">Save parser warnings may affect coverage.</p>}
 {error&&<p role="alert" className="text-bad text-sm">Species catalog unavailable: {error} <button className={btn} onClick={()=>setRetry(x=>x+1)}>Retry</button></p>}{species===null&&!error&&<p className="text-sm text-ink-faint">Loading species stats…</p>}
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{[["Scoped Pals",roster.length],["Estimated",roster.filter(r=>r.source==="estimated").length],["Observed / unknown",manual+" / "+(roster.length-counted.length)],["Top 100 known (mixed)",fmt(counted.length?best100:null)]].map(([k,v])=><div key={k} className="rounded border border-line bg-abyss p-3"><div className="text-xs text-ink-faint">{k}</div><strong className="text-xl text-amber">{v}</strong></div>)}</div>
 <div className="flex flex-wrap gap-2"><input aria-label="Search roster" className={field+" flex-1 min-w-40"} placeholder="Search Pal or nickname…" value={query} onChange={e=>{setQuery(e.currentTarget.value);setPage(0);}}/><select aria-label="Roster element" className={field} value={element} onChange={e=>{setElement(e.currentTarget.value);setPage(0);}}><option value="all">All elements</option>{[...new Set(roster.flatMap(r=>r.elements))].sort().map(e=><option key={e}>{e}</option>)}</select><select aria-label="Roster location" className={field} value={location} onChange={e=>{setLocation(e.currentTarget.value);setPage(0);}}><option value="all">All locations</option>{[...new Set(roster.map(r=>r.pal.container_kind))].sort().map(k=><option key={k} value={k}>{containerLabel(k)}</option>)}</select></div>
 {detail&&<div className="rounded border border-line bg-abyss p-3 space-y-2"><div className="flex items-center gap-2"><PalIcon id={detail.pal.character_id} name={detail.name} size={36}/><div className="flex-1"><strong>{detail.pal.nickname||detail.name}</strong><p className="text-xs text-ink-dim">Lv {detail.pal.level} · {detail.pal.rank}★ · {detail.id.slice(-6)} · {detail.elements.join(" / ")||"Unknown element"}</p></div><button className={btn} onClick={()=>requestDex(detail.pal.character_id,detail.id)}>Inspect Pal</button><button className={btn} onClick={()=>setSelected("")}>Close</button></div><p className="text-sm">Baseline HP {fmt(detail.baseline?.hp??null)} · ATK {fmt(detail.baseline?.attack??null)} · DEF {fmt(detail.baseline?.defense??null)} · Power {fmt(detail.estimate)}</p>{detail.staleObservation&&<p className="text-xs text-amber">Previous observation no longer matches known stats; refresh it.</p>}<div className="flex flex-wrap items-center gap-2"><input className={field} aria-label="Observed expedition firepower" inputMode="numeric" placeholder="In-game expedition firepower" value={input} onChange={e=>setInput(e.currentTarget.value)}/><button className={btn} onClick={apply}>Use observed power</button><button className={btn} onClick={()=>{setObserved(o=>{const next={...o};delete next[detail.id];return next;});setInput("");setInputError("");}}>Clear observation</button></div>{inputError&&<p role="alert" className="text-bad text-xs">{inputError}</p>}<p className="text-xs text-ink-faint">Observed values are session-only, and may become stale after hidden enhancement changes. Known level, IV, rank or Alpha changes invalidate them automatically. Recheck in-game after upgrades.</p></div>}
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-ink-faint"><tr><th className="p-2">Pal</th><th>Element</th><th>Location</th><th className="text-right">Firepower</th><th className="pl-3">Basis</th></tr></thead><tbody>{rows.slice(activePage*40,activePage*40+40).map(r=><tr key={r.id} className="border-t border-line"><td className="py-1.5"><button className="flex items-center gap-2 text-left hover:text-amber" aria-pressed={selected===r.id} onClick={()=>{setSelected(r.id);setInput(observed[r.id]?String(observed[r.id].power):"");setInputError("");}}><PalIcon id={r.pal.character_id} name={r.name} size={32}/><div><strong>{r.pal.nickname||r.name}</strong><div className="text-xs text-ink-faint">Lv {r.pal.level} · {r.pal.rank}★ · {r.id.slice(-6)}</div></div></button></td><td>{r.elements.join(" / ")||"—"}</td><td>{containerLabel(r.pal.container_kind)}</td><td className="text-right tabular-nums">{fmt(r.power)}</td><td className={"pl-3 text-xs "+(r.source==="observed"?"text-good":"text-ink-dim")}>{r.source==="observed"?"Observed":r.source==="estimated"?"Estimate":"Unknown"}{r.staleObservation?" · stale":""}</td></tr>)}</tbody></table></div>{!rows.length&&<p className="text-sm text-ink-faint">No matching Pals.</p>}<div className="flex justify-between items-center gap-2 text-xs"><button className={btn} disabled={activePage===0} onClick={()=>setPage(activePage-1)}>Previous</button><span>{rows.length} matching · Page {activePage+1} / {maxPage+1}</span><button className={btn} disabled={activePage===maxPage} onClick={()=>setPage(activePage+1)}>Next</button></div>
 </section>;
}
