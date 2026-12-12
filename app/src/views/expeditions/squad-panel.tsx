import {useEffect,useMemo,useState} from "react";
import {useAppState} from "../../state";
import {invoke} from "../../lib/tauri";
import {EXPEDITIONS,quotaLabel,quotaProgress} from "../../lib/expedition-catalog";
import {DEFAULT_SQUAD_POLICY,optimizeSquad,squadPool,type SquadMode} from "../../lib/expedition-squad";
import type {FirepowerRow} from "../../lib/expedition-firepower";
import type {PassiveEntry,SpeciesEntry} from "../../lib/types";
import {readReservations} from "../../lib/base-workforce";
import {soleCarrierReasons} from "../../lib/trait-protection";
import {scopedIntelPals} from "../pal-intelligence/selectors";
import {PalIcon} from "../../components/primitives";
import {containerLabel} from "../../lib/ui";
import StationsPanel from "./stations-panel";
import FarmingPanel from "./farming-panel";
import ArmyPanel from "./army-panel";
import {allocateStations,validateStation,type StationDraft,type StationStrategy,type StationRequest} from "../../lib/expedition-stations";
const field="rounded-md border border-line bg-abyss px-3 py-2 text-sm text-ink";
const btn="rounded-md border border-line px-3 py-1.5 text-xs text-ink-dim hover:border-amber/60 hover:text-amber disabled:opacity-40";
const fmt=(n:number)=>n.toLocaleString();
export default function SquadPanel({roster,routeId,held,setHeld,multi,drafts,setDrafts,strategy,setStrategy,rosterReady,farming,openStations,army,species}:{roster:FirepowerRow[];routeId:string;held:string[];setHeld:(ids:string[])=>void;multi:boolean;drafts:StationDraft[];setDrafts:(d:StationDraft[])=>void;strategy:StationStrategy;setStrategy:(s:StationStrategy)=>void;rosterReady:boolean;farming:boolean;openStations:()=>void;army:boolean;species:SpeciesEntry[]}){
 const {saveSummary,playerScope,requestDex}=useAppState();
 const [destination,setDestination]=useState(routeId);
 const route=EXPEDITIONS.find(r=>r.id===destination)??EXPEDITIONS[0];
 const [ownerPick,setOwnerPick]=useState("");
 const [confirmations,setConfirmations]=useState<Record<string,string[]>>({});
 const owners=saveSummary?.players??[];
 const owner=playerScope!=="all"?playerScope:owners.length===1?owners[0].uid:ownerPick;
 const [policy,setPolicy]=useState(DEFAULT_SQUAD_POLICY);
 const [mode,setMode]=useState<SquadMode>("minimum");
 const [targetInput,setTargetInput]=useState("");
 const [limitInput,setLimitInput]=useState("100");
 const [passives,setPassives]=useState<PassiveEntry[]|null>(null);
 const [reserved,setReserved]=useState<string[]|null>(null);
 const [catalogError,setCatalogError]=useState("");
 const [reservationError,setReservationError]=useState("");
 const [retry,setRetry]=useState(0);
 const [showExcluded,setShowExcluded]=useState(false);
 const [query,setQuery]=useState("");
 useEffect(()=>{let live=true;setCatalogError("");setReservationError("");setPassives(null);setReserved(null);
  try{setReserved(readReservations());}catch(e){setReservationError(String(e));}
  invoke<PassiveEntry[]>("list_passives").then(x=>{if(live)setPassives(x);}).catch(e=>{if(live)setCatalogError(String(e));});
  return()=>{live=false;};
 },[retry]);
 const ownerValid=owners.some(p=>p.uid===owner);
 const sole=useMemo(()=>new Set(saveSummary&&passives&&ownerValid?soleCarrierReasons(scopedIntelPals(saveSummary,owner),new Map(passives.map(p=>[p.id,p]))).keys():[]),[saveSummary,passives,owner,ownerValid]);
 const pool=useMemo(()=>squadPool(roster,{owner:ownerValid?owner:"",...policy},new Set(reserved??[]),sole,new Set(held)),[roster,owner,ownerValid,policy,reserved,sole,held]);
 const target=targetInput.trim()===""?route.firepower:Number(targetInput),limit=Number(limitInput);
 const valid=Number.isSafeInteger(target)&&target>=route.firepower&&Number.isSafeInteger(limit)&&limit>=1&&limit<=100;
 const protectionBlocked=!rosterReady||!ownerValid||(policy.excludeReserved&&reserved===null)||(policy.excludeSole&&passives===null);
 const blocked=protectionBlocked||!valid||multi||farming||army;
 const armyProtected=useMemo(()=>new Set([...(reserved??[]),...sole,...held]),[reserved,sole,held]);
 const armyPool=useMemo(()=>squadPool(roster,{owner:ownerValid?owner:"",...DEFAULT_SQUAD_POLICY},new Set(reserved??[]),sole,new Set(held)),[roster,owner,ownerValid,reserved,sole,held]);
 const plannedMaterialHolds=useMemo(()=>{
  if(!army||protectionBlocked||reserved===null||passives===null)return new Set<string>();
  const requests=drafts.map(validateStation);
  if(requests.some(r=>r===null))return new Set<string>();
  return new Set(allocateStations(pool.eligible,requests.filter((r):r is StationRequest=>r!==null),strategy).assigned.map(r=>r.id));
 },[army,protectionBlocked,reserved,passives,drafts,pool.eligible,strategy]);
 const result=useMemo(()=>blocked?null:optimizeSquad(pool.eligible,route,mode,target,limit),[blocked,pool,route,mode,target,limit]);
 const heldRows=roster.filter(r=>held.includes(r.id));
 const exclusions=pool.excluded.filter(r=>[r.row.name,r.row.pal.nickname??"",r.row.id,...r.reasons].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 if(!saveSummary)return <section className="rounded border border-line bg-panel p-4"><h2 className="font-display font-semibold">Squad Optimizer</h2><p className="text-sm text-ink-dim">Load a save first.</p></section>;
 return <section className="rounded-lg border border-line bg-panel p-4 space-y-4"><header><h2 className="font-display text-xl font-semibold">{army?"Expedition Army Builder":farming?"Resource Farming Optimizer":multi?"Multi-Station Planner":"Squad Optimizer"}</h2><p className="text-sm text-ink-dim">{army?"Develop high-firepower expedition stock with conservative material budgets.":farming?"Compare resource yield across available destinations.":multi?"Coordinate concurrent stations using one protected roster.":"Choose one destination and a player. Maximize known firepower or use the fewest Pals to reach your target."} Plans are advisory; verify unlocked routes, actual game power and deployability before sending.</p></header>
 <div className="grid gap-2 md:grid-cols-2">{!multi&&!farming&&!army&&<label className="text-sm space-y-1"><span>Destination</span><select className={field+" w-full"} value={route.id} onChange={e=>{setDestination(e.currentTarget.value);setTargetInput("");}}>{EXPEDITIONS.map(r=><option value={r.id} key={r.id}>{r.name} ({r.mode})</option>)}</select></label>}<label className="text-sm space-y-1"><span>Expedition owner</span><select className={field+" w-full"} disabled={playerScope!=="all"} value={owner} onChange={e=>setOwnerPick(e.currentTarget.value)}><option value="">Select a player…</option>{owners.filter(p=>playerScope==="all"||p.uid===playerScope).map(p=><option value={p.uid} key={p.uid}>{p.name}</option>)}</select></label>{!multi&&!farming&&!army&&<><label className="text-sm space-y-1"><span>Optimization mode</span><select className={field+" w-full"} value={mode} onChange={e=>setMode(e.currentTarget.value as SquadMode)}><option value="minimum">Minimum deployment</option><option value="maximum">Maximum firepower</option></select></label><label className="text-sm space-y-1"><span>Firepower target (at least recommended)</span><input className={field+" w-full"} inputMode="numeric" value={targetInput} placeholder={String(route.firepower)} onChange={e=>setTargetInput(e.currentTarget.value)}/></label><label className="text-sm space-y-1"><span>Maximum squad size (1–100)</span><input className={field+" w-full"} inputMode="numeric" value={limitInput} onChange={e=>setLimitInput(e.currentTarget.value)}/></label></>}</div>
 {!multi&&!farming&&!army&&<><p className="text-sm text-ink-dim">Recommended: {fmt(route.firepower)} · {quotaLabel(route)} · {route.minutes} min base duration. Target power is not a calculated reward multiplier.</p>{!valid&&<p role="alert" className="text-xs text-bad">Use whole numbers; target must be at least recommended and squad size 1–100.</p>}</>}
 <div className="rounded border border-line bg-abyss p-3 space-y-2"><h3 className="font-semibold">Roster safeguards</h3><div className="grid gap-2 md:grid-cols-2">{([["excludeParty","Exclude active party"],["excludeWorkers","Exclude base workers"],["excludeOtherStorage","Exclude non-Palbox storage (except separately enabled party/base)"],["excludeReserved","Exclude manually protected breeding stock"],["excludeSole","Exclude sole passive carriers"]] as const).map(([key,label])=><label key={key} className="flex gap-2 items-start text-sm"><input type="checkbox" disabled={army} checked={army?true:policy[key]} onChange={e=>setPolicy(old=>({...old,[key]:e.currentTarget.checked}))}/>{label}</label>)}</div><p className="text-xs text-ink-faint">Only directly owned Pals of the chosen player are considered. Guild-only workers and other players are not available. Sole traits are counted against the owner's full scoped roster, including visible guild workers. Other storage and busy Pals may require in-game transfers.</p>{!army&&(!policy.excludeParty||!policy.excludeWorkers||!policy.excludeReserved||!policy.excludeSole||!policy.excludeOtherStorage)&&<p className="text-xs text-amber">One or more safeguards disabled. Review each proposed Pal before deploying.</p>}{(catalogError||reservationError)&&<p role="alert" className="text-xs text-bad">{[catalogError,reservationError].filter(Boolean).join(" · ")} <button className={btn} onClick={()=>setRetry(n=>n+1)}>Retry protections</button></p>}<p className="text-xs text-amber">Current expedition assignments are not read. Hold out busy Pals manually from the proposed squad; holdouts apply to this view session and save only.</p><div className="flex flex-wrap items-center gap-2"><span className="text-xs">{held.length} held out</span>{held.length>0&&<button className={btn} onClick={()=>setHeld([])}>Clear holdouts</button>}</div>{heldRows.length>0&&<div className="flex flex-wrap gap-1">{heldRows.map(r=><button key={r.id} className={btn} onClick={()=>setHeld(held.filter(id=>id!==r.id))}>{r.pal.nickname||r.name} · {r.id.slice(-6)} ×</button>)}</div>}</div>
 {!ownerValid&&<p className="text-sm text-amber">Select a valid player. ATLAS will not combine different players’ Pals.</p>}{ownerValid&&protectionBlocked&&<p className="text-sm text-amber">Waiting for species or protection data; no recommendation while enabled safeguards are unverified.</p>}
 {army&&<ArmyPanel key={owner} roster={roster} eligible={armyPool.eligible} species={species} passives={passives??[]} protectedIds={armyProtected} plannedMaterialHolds={plannedMaterialHolds} owner={owner} blocked={!rosterReady||!ownerValid||reserved===null||passives===null}/>}
 {farming&&<FarmingPanel key={owner} eligible={pool.eligible} blocked={protectionBlocked} drafts={drafts} setDrafts={setDrafts} confirmed={confirmations[owner]??[]} setConfirmed={ids=>setConfirmations(old=>({...old,[owner]:ids}))} openStations={openStations}/>}
 {multi&&<StationsPanel key={owner} owner={owner} eligible={pool.eligible} blocked={protectionBlocked} drafts={drafts} setDrafts={setDrafts} strategy={strategy} setStrategy={setStrategy} hold={id=>setHeld([...new Set([...held,id])])}/>}
 {result&&<><div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{[["Eligible / excluded",pool.eligible.length+" / "+pool.excluded.length],["Squad size",result.members.length+" / "+limit],["Calculated firepower",fmt(result.power)],["Element quota",quotaProgress(route,result.matching)]].map(([k,v])=><div key={k} className="rounded border border-line bg-abyss p-3"><div className="text-xs text-ink-faint">{k}</div><strong className="text-xl text-amber">{v}</strong></div>)}</div>
 <div role="status" className={"rounded border p-3 space-y-1 "+(result.status==="ready"?"border-good/50":"border-amber/50")}><strong className={result.status==="ready"?"text-good":"text-amber"}>{result.status==="ready"?"Meets modeled constraints":result.status==="quota-shortfall"?"Headcount / element quota cannot be met":result.status==="empty"?"No eligible candidates":"Target firepower not reached"}</strong><p className="text-sm">{fmt(result.power)} / {fmt(target)} target · {result.observed} observed, {result.estimated} estimated. {result.status!=="ready"?"Diagnostic roster only; not a deployable recommendation.":""}</p><p className="text-xs text-ink-faint">Exact selection for one quota and the supplied power values. Estimates are not guaranteed game values. No reward or completion prediction.</p></div>
 <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-ink-faint"><tr><th className="p-2">Pal</th><th>Element</th><th>Location</th><th className="text-right">Power</th><th>Basis</th><th>Action</th></tr></thead><tbody>{result.members.map(r=><tr key={r.id} className="border-t border-line"><td className="py-1.5"><button className="flex items-center gap-2 text-left hover:text-amber" onClick={()=>requestDex(r.pal.character_id,r.id)}><PalIcon id={r.pal.character_id} name={r.name} size={32}/><div><strong>{r.pal.nickname||r.name}</strong><div className="text-xs text-ink-faint">Lv {r.pal.level} · {r.pal.rank}★ · {r.id.slice(-6)}</div></div></button></td><td className={route.element&&r.elements.includes(route.element)?"text-good":""}>{r.elements.join(" / ")}</td><td>{containerLabel(r.pal.container_kind)}</td><td className="text-right tabular-nums">{fmt(r.power!)}</td><td className="text-xs">{r.source}</td><td><button className={btn} onClick={()=>setHeld([...new Set([...held,r.id])])}>Hold out</button></td></tr>)}</tbody></table></div>
 <button className={btn} aria-expanded={showExcluded} onClick={()=>setShowExcluded(v=>!v)}>{showExcluded?"Hide":"Review"} {pool.excluded.length} excluded Pals</button>{showExcluded&&<div className="space-y-2"><input className={field+" w-full"} placeholder="Search excluded Pals or reasons…" aria-label="Search exclusions" value={query} onChange={e=>setQuery(e.currentTarget.value)}/><div className="max-h-72 overflow-auto">{exclusions.map(({row,reasons})=><div key={row.id} className="border-t border-line p-2 text-xs"><strong>{row.pal.nickname||row.name} · {row.id.slice(-6)}</strong><p className="text-ink-dim">{reasons.join(" · ")}</p></div>)}</div></div>}</>}
 </section>;
}
