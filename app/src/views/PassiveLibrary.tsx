import {useEffect,useMemo,useRef,useState} from "react";
import {useAppState} from "../state";
import {invoke} from "../lib/tauri";
import type {NamedEntry,PassiveEntry} from "../lib/types";
import {buildPassiveLibrary,presetCoverage,traitTier} from "../lib/passive-library";
import {discoveryStatus,historyKey} from "../lib/passive-history";
import {caps} from "../lib/caps";
import {PassiveCard} from "../components/passive-card";
import {PalIcon} from "../components/primitives";
import {containerLabel,effectLabel,genderView} from "../lib/ui";
import {hexGuid} from "../components/palbox/selectors";
import {BIBLE_PRESETS} from "../lib/base-templates";
import {readPresets,type PassivePreset} from "../lib/passive-presets";
import {buildSolverHandoff} from "../lib/tool-handoff";
import {readReservations} from "../lib/base-workforce";
import {toggleCarrierReservation} from "../lib/trait-protection";
import {acquisitionHint,editWishlist,eligibleSolverCarrier,missingPresetIds,readWishlist,resolveCarrierPin} from "../lib/passive-acquisition";

const field="rounded-md border border-line bg-abyss px-3 py-2 text-sm text-ink";
const btn="rounded-md border border-line px-3 py-1.5 text-xs text-ink-dim hover:border-amber/60 hover:text-amber disabled:opacity-40";
const tierLabel=(tier:string)=>tier==="worldtree"?"World Tree":tier==="rainbow"?"Rainbow":tier==="negative"?"Negative":tier.replace("rank-","Rank ");
const statusLabel={owned:"Acquired",missing:"Not currently owned",unknown:"Not verified"};
const statusColor={owned:"text-good",missing:"text-amber",unknown:"text-ink-faint"};
const discoveryLabel={owned:"Acquired",previous:"Previously acquired",unobserved:"Not yet observed",unknown:"History unavailable"};
const errorText=(e:unknown)=>e instanceof Error?e.message:String(e);
export default function PassiveLibrary(){
  const {saveSummary,saveDir,playerScope,passiveHistory,passiveHistoryError,requestDex,requestToolHandoff}=useAppState();
  const [catalog,setCatalog]=useState<PassiveEntry[]|null>(null);
  const [species,setSpecies]=useState<NamedEntry[]>([]);
  const [error,setError]=useState("");
  const [speciesError,setSpeciesError]=useState("");
  const [retry,setRetry]=useState(0);
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("all");
  const [tier,setTier]=useState("all");
  const [sort,setSort]=useState("rank");
  const [selected,setSelected]=useState("");
  const detailRef=useRef<HTMLElement|null>(null);
  const detailJump=useRef(false);
  useEffect(()=>{if(detailJump.current){detailJump.current=false;detailRef.current?.scrollIntoView({block:"nearest"});}},[selected]);
  const [target,setTarget]=useState("");
  const [pinned,setPinned]=useState("");
  const [wishBoot]=useState(()=>{try{return {ids:readWishlist(),error:""};}catch(e){return {ids:[],error:errorText(e)};}});
  const [wishlist,setWishlist]=useState(wishBoot.ids);
  const [wishError,setWishError]=useState(wishBoot.error);
  const [handoffError,setHandoffError]=useState("");
  function changeWish(ids:string[],mode:"add"|"remove"|"toggle"){try{setWishlist(editWishlist(ids,mode));setWishError("");}catch(e){setWishError(errorText(e));}}
  const [presets,setPresets]=useState<PassivePreset[]>([]);
  const [presetError,setPresetError]=useState("");
  const [presetName,setPresetName]=useState("WT-W24");
  const [reservationBoot]=useState(()=>{try{return {ids:readReservations(),error:""};}catch(e){return {ids:[],error:errorText(e)};}});
  const [reserved,setReserved]=useState(reservationBoot.ids);
  const [reservationError,setReservationError]=useState(reservationBoot.error);
  function toggleProtection(id:string){try{setReserved(toggleCarrierReservation(id));setReservationError("");}catch(e){setReservationError(errorText(e));}}
  useEffect(()=>{
    let live=true;setError("");setSpeciesError("");
    invoke<PassiveEntry[]>("list_passives").then(p=>{if(live)setCatalog(p);}).catch(e=>{if(live)setError("Could not load passive catalog: "+errorText(e));});
    invoke<NamedEntry[]>("list_species").then(s=>{if(live)setSpecies(s);}).catch(e=>{if(live)setSpeciesError("Species names unavailable: "+errorText(e));});
    return()=>{live=false;};
  },[retry]);
  useEffect(()=>{
    try{const map=new Map(BIBLE_PRESETS.map(p=>[p.name.toLowerCase(),p]));for(const p of readPresets())map.set(p.name.toLowerCase(),p);setPresets([...map.values()]);}
    catch(e){setPresets(BIBLE_PRESETS);setPresetError("Custom presets unavailable; showing Bible defaults: "+errorText(e));}
  },[]);
  const collection=useMemo(()=>buildPassiveLibrary(catalog??[],saveSummary,playerScope),[catalog,saveSummary,playerScope]);
  const discoveries=useMemo(()=>{
    const records=saveSummary&&saveDir?passiveHistory?.[historyKey(saveDir,playerScope)]:undefined;
    return records===undefined?null:new Map(records.map(r=>[r.id,r.firstObserved]));
  },[saveSummary,saveDir,playerScope,passiveHistory]);
  const ever=discoveries===null?null:collection.rows.filter(r=>r.status==="owned"||discoveries.has(r.passive.id)).length;
  const previous=discoveries===null?null:collection.rows.filter(r=>discoveryStatus(r,discoveries)==="previous").length;
  const names=useMemo(()=>new Map(species.map(s=>[s.id,s.name])),[species]);
  const traitNames=useMemo(()=>new Map(catalog?.map(p=>[p.id,p.name])??[]),[catalog]);
  const tiers=[...new Set(collection.rows.map(r=>traitTier(r.passive)))];
  const wishes=new Set(wishlist);
  const wishRows=collection.rows.filter(r=>wishes.has(r.passive.id));
  const unknownWishes=wishlist.filter(id=>!collection.rows.some(r=>r.passive.id===id));
  const rows=useMemo(()=>{
    const q=query.trim().toLowerCase().replace(/[‘’]/g,"'");
    const result=collection.rows.filter(r=>(status==="all"||(status==="wishlist"?wishlist.includes(r.passive.id):status==="single"?r.carriers.length===1:status==="previous"||status==="unobserved"?discoveryStatus(r,discoveries)===status:r.status===status))&&(tier==="all"||traitTier(r.passive)===tier)&&[r.passive.name,r.passive.description??"",...r.passive.effects.map(e=>effectLabel(e.type))].join(" ").toLowerCase().replace(/[‘’]/g,"'").includes(q));
    if(sort==="name")result.sort((a,b)=>a.passive.name.localeCompare(b.passive.name));
    if(sort==="carriers")result.sort((a,b)=>b.carriers.length-a.carriers.length||a.passive.name.localeCompare(b.passive.name));
    return result;
  },[collection,query,status,tier,sort,discoveries,wishlist]);
  const detail=collection.rows.find(r=>r.passive.id===selected);
  const activePreset=presets.find(p=>p.name===presetName)??presets[0];
  const coverage=activePreset?presetCoverage(activePreset,collection.rows):[];
  const missingIds=activePreset?missingPresetIds(activePreset,collection.rows):[];
  const eligible=detail?.carriers.filter(p=>eligibleSolverCarrier(p,playerScope))??[];
  const pin=detail&&pinned?resolveCarrierPin(pinned,detail.carriers,playerScope,detail.passive.id):null;
  const scope=playerScope==="all"?"All players":saveSummary?.players.find(p=>p.uid===playerScope)?.name??"Selected player";
  function openSolver(){
    const s=species.find(p=>p.id===target);
    if(!s||!detail||!saveSummary)return;
    if(pinned&&!pin){setHandoffError("Selected carrier is no longer available in this scope. Clear the pin or choose another carrier.");return;}
    const handoff=buildSolverHandoff({speciesId:s.id,speciesName:s.name},{source:"passive-library",requiredPassives:[detail.passive.name],reason:"Passive Library target: "+detail.passive.name,...(pin?{pinnedCarrierId:hexGuid(pin)}:{})});
    if(handoff)requestToolHandoff(handoff);
  }
  return <div className="h-full overflow-y-auto p-5 text-ink"><div className="mx-auto max-w-[1440px] space-y-4">
    <header><div className="font-mono text-xs uppercase tracking-widest text-amber">Collection intelligence</div><h1 className="font-display text-2xl font-bold">Passive Library</h1><p className="text-sm text-ink-dim">All Pal-facing traits in the current catalog. Acquired means at least one current carrier in your active save scope. Discovery history records positive sightings from this version onward; it cannot recover earlier acquisitions.</p><p className="text-xs text-ink-faint">{saveSummary?saveSummary.world_name+" · "+scope:"No save loaded — collection status unknown"}</p></header>
    {(error||speciesError)&&<div role="alert" className="rounded border border-bad/50 p-3 text-sm text-bad">{[error,speciesError].filter(Boolean).join(" · ")} <button className={btn} onClick={()=>setRetry(n=>n+1)}>Retry</button></div>}
    {catalog===null?<p className="text-ink-dim">{error?"Catalog unavailable.":"Loading game catalog…"}</p>:<>
    <section className="rounded-lg border border-line bg-panel p-4 space-y-3">
      {passiveHistoryError&&<p role="alert" className="text-xs text-bad">{passiveHistoryError}. Existing stored history has not been overwritten. Reload your save to retry.</p>}
      {!caps.isTauri&&<p className="text-xs text-ink-faint">Persistent discovery history is available in the desktop app only; browser folder labels cannot safely identify individual worlds.</p>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{[["Acquired",collection.acquired],["Not currently owned",collection.missing],["Total traits",collection.total],["Single carrier",collection.unique]].map(([label,n])=><div key={label} className="rounded border border-line bg-abyss p-3"><div className="text-xs text-ink-faint">{label}</div><strong className="text-2xl text-amber">{n??"—"}</strong></div>)}</div>
      {collection.acquired!==null&&<><div className="flex justify-between text-sm"><span>Current collection coverage</span><strong>{collection.total?(100*collection.acquired/collection.total).toFixed(1):"0.0"}%</strong></div><div role="progressbar" aria-label="Current collection coverage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={collection.total?100*collection.acquired/collection.total:0} className="h-2 rounded-full bg-abyss overflow-hidden"><div className="h-full bg-amber" style={{width:(collection.total?100*collection.acquired/collection.total:0)+"%"}}/></div></>}
      {ever!==null&&<div className="rounded border border-line bg-abyss p-3 space-y-1"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>Discovered over time: {ever} / {collection.total}</strong><span className="text-amber">{previous} previously acquired · {collection.total-ever} not yet observed</span></div><div className="h-2 rounded-full bg-panel overflow-hidden"><div className="h-full bg-good" style={{width:(collection.total?100*ever/collection.total:0)+"%"}}/></div><p className="text-xs text-ink-faint">Recorded locally by save source and player scope. Moving a save or changing its connection identity creates a separate history.</p></div>}
      {collection.unknownIds.length>0&&<details className="text-xs text-amber"><summary>{collection.unknownIds.length} observed trait IDs outside the Pal-facing catalog; excluded from totals</summary><p className="break-words">{collection.unknownIds.join(" · ")}</p></details>}
      {saveSummary?.warnings.length? <p className="text-xs text-amber">Save parser reported warnings. Collection coverage may be incomplete.</p>:null}
      <div className="flex flex-wrap gap-2"><input className={field+" flex-1 min-w-40"} placeholder="Search names or effects…" aria-label="Search passive traits" value={query} onChange={e=>setQuery(e.currentTarget.value)}/><select className={field} aria-label="Collection filter" value={status} onChange={e=>setStatus(e.currentTarget.value)}><option value="all">All traits</option><option value="wishlist">Wishlist ({wishRows.length})</option><option value="owned" disabled={!saveSummary}>Acquired</option><option value="missing" disabled={!saveSummary}>Not currently owned</option><option value="single" disabled={!saveSummary}>Single carrier</option><option value="previous" disabled={discoveries===null}>Previously acquired</option><option value="unobserved" disabled={discoveries===null}>Not yet observed</option></select><select className={field} aria-label="Trait tier" value={tier} onChange={e=>setTier(e.currentTarget.value)}><option value="all">All tiers</option>{tiers.map(t=><option key={t} value={t}>{tierLabel(t)}</option>)}</select><select className={field} aria-label="Sort traits" value={sort} onChange={e=>setSort(e.currentTarget.value)}><option value="rank">Rank</option><option value="name">Name</option><option value="carriers">Most carriers</option></select><button className={btn} onClick={()=>{setQuery("");setStatus("all");setTier("all");setSort("rank");}}>Reset</button></div>
    </section>
    <section className="rounded-lg border border-line bg-panel p-4 space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display font-semibold">Passive preset coverage</h2><select className={field} aria-label="Preset coverage" value={activePreset?.name??""} onChange={e=>setPresetName(e.currentTarget.value)}>{presets.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}</select></div>{presetError&&<p className="text-xs text-amber">{presetError}</p>}<p className="text-xs text-ink-dim">{saveSummary?coverage.filter(c=>c.status==="owned").length+" / "+coverage.length+" target traits currently owned":"Load a save to check coverage"}. Traits may be distributed across different Pals; coverage does not guarantee a breeding route.</p><div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{coverage.map(c=><div key={c.name} className="rounded border border-line p-2 text-sm"><strong>{c.name}</strong><div className={"text-xs "+statusColor[c.status]}>{c.status==="owned"?c.carriers+" carrier(s)":statusLabel[c.status]}</div></div>)}</div></section>
    <section className="rounded-lg border border-line bg-panel p-4 space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display font-semibold">Acquisition wishlist</h2><button className={btn} disabled={!missingIds.length||!!wishBoot.error} onClick={()=>changeWish(missingIds,"add")}>Add missing {activePreset?.name??"preset"} traits ({missingIds.length})</button></div><p className="text-xs text-ink-dim">Saved on this installation across worlds; current ownership follows your selected scope. Acquired targets stay listed until removed.</p>{wishError&&<p role="alert" className="text-xs text-bad">{wishError}</p>}<div className="flex flex-wrap gap-2"><span className="text-sm text-good">{wishRows.filter(r=>r.status==="owned").length} acquired</span><span className="text-sm text-amber">{wishRows.filter(r=>r.status==="missing").length} missing</span><span className="text-sm text-ink-faint">{wishRows.filter(r=>r.status==="unknown").length+unknownWishes.length} unverified</span><button className={btn} onClick={()=>{setStatus("wishlist");setTier("all");setQuery("");}}>Show wishlist</button></div>{unknownWishes.length>0&&<details className="text-xs text-ink-faint"><summary>Wishlist entries absent from current catalog</summary>{unknownWishes.map(id=><div key={id} className="flex items-center gap-2"><span>{id}</span><button className={btn} disabled={!!wishBoot.error} onClick={()=>changeWish([id],"remove")}>Remove</button></div>)}</details>}</section>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="space-y-2"><h2 className="font-display font-semibold">{rows.length} of {collection.total} traits</h2>{!rows.length?<p className="text-sm text-ink-faint">No matching traits.</p>:<div className="grid grid-cols-1 md:grid-cols-2 gap-2">{rows.map(r=><div key={r.passive.id} className={"rounded-md border "+(selected===r.passive.id?"border-amber":"border-line")}><PassiveCard passive={r.passive}/><button type="button" className={"w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-hover "+statusColor[r.status]} aria-pressed={selected===r.passive.id} onClick={()=>{if(selected===r.passive.id){detailRef.current?.scrollIntoView({block:"nearest"});return;}detailJump.current=true;setSelected(r.passive.id);setTarget("");setPinned("");setHandoffError("");}}><span>{r.status==="owned"?r.carriers.length+" carrier(s)":discoveries!==null?discoveryLabel[discoveryStatus(r,discoveries)]:statusLabel[r.status]}{r.carriers.length===1?" · unique":""}</span><span>{wishes.has(r.passive.id)?"★ · ":""}Details ›</span></button></div>)}</div>}</section>
      <aside ref={detailRef} className="order-first xl:order-none self-start xl:sticky xl:top-0 xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto rounded-lg border border-line bg-panel p-4 space-y-3"><h2 className="font-display font-semibold">Trait details</h2>{!detail?<p className="text-sm text-ink-faint">Choose a trait to inspect carriers and plan breeding.</p>:<>
        <PassiveCard passive={detail.passive}/>
        <button className={btn} aria-pressed={wishes.has(detail.passive.id)} disabled={!!wishBoot.error} onClick={()=>changeWish([detail.passive.id],"toggle")}>{wishes.has(detail.passive.id)?"Remove from wishlist":"Add to wishlist"}</button>
        <p className="text-xs text-ink-dim">{saveSummary?acquisitionHint(detail.passive,eligible.length):"Load a save to check acquisition options."}</p>
        {detail.carriers.length>eligible.length&&<p className="text-xs text-amber">{detail.carriers.length-eligible.length} collection carrier(s) are outside Solver’s direct ownership scope. Review scope or transfer ownership in-game before pinning.</p>}
        <p className={"text-sm "+statusColor[detail.status]}>{detail.status==="owned"?detail.carriers.length+" current carrier(s)":discoveries!==null?discoveryLabel[discoveryStatus(detail,discoveries)]:statusLabel[detail.status]}</p>
        {discoveries?.has(detail.passive.id)&&<p className="text-xs text-ink-faint">First observed by ATLAS: {new Date(discoveries.get(detail.passive.id)!).toLocaleString()}</p>}
        {detail.carriers.length===1&&<p className="text-xs text-amber">Only one carrier in this scope. Automatically protected in Condensation Intelligence; review before selling or releasing in-game.</p>}
        {reservationError&&<p role="alert" className="text-xs text-bad">Protection unavailable: {reservationError}</p>}
        <p className="text-xs text-ink-faint">Manual protection reserves this instance in Base Planner and Condensation Intelligence. It remains usable by Solver and is not an in-game lock.</p>
        <div className="max-h-[48vh] overflow-auto space-y-2">{detail.carriers.map(p=>{const name=names.get(p.character_id)??p.character_id;return <div key={hexGuid(p.instance_id)} className="rounded border border-line p-2 text-xs"><div className="flex gap-2 items-center"><PalIcon id={p.character_id} name={name} size={36}/><div className="min-w-0 flex-1"><strong>{p.nickname||name}{p.nickname?" ("+name+")":""}</strong><div className="text-ink-faint">{genderView(p.gender).label} · Lv {p.level} · Rank {p.rank}/4 · {containerLabel(p.container_kind)} · {hexGuid(p.instance_id).slice(-6)}</div></div></div><p className="mt-1 text-ink-dim">{p.passives.map(id=>traitNames.get(id)??id).join(" · ")}</p><div className="flex flex-wrap gap-1 mt-2"><button className={btn} onClick={()=>requestDex(p.character_id,hexGuid(p.instance_id))}>Inspect Pal</button><button className={btn+(reserved.includes(hexGuid(p.instance_id))?" text-good":"")} aria-pressed={reserved.includes(hexGuid(p.instance_id))} disabled={!!reservationBoot.error} onClick={()=>toggleProtection(hexGuid(p.instance_id))}>{reserved.includes(hexGuid(p.instance_id))?"Remove protection":"Protect breeding stock"}</button><button className={btn} disabled={!names.has(p.character_id)} onClick={()=>setTarget(p.character_id)}>Use species as target</button><button className={btn} disabled={!eligibleSolverCarrier(p,playerScope)} aria-pressed={pinned===hexGuid(p.instance_id)} onClick={()=>{setPinned(pinned===hexGuid(p.instance_id)?"":hexGuid(p.instance_id));setHandoffError("");}}>{pinned===hexGuid(p.instance_id)?"Unpin parent":"Pin as parent"}</button></div></div>;})}</div>
        <div className="border-t border-line pt-3 space-y-2"><h3 className="font-semibold text-sm">Breed this trait</h3><p className="text-xs text-ink-dim">Choose the desired offspring species, not necessarily a carrier's species. Opens Solver with this trait and your optional explicit carrier pin. A pin requires that individual to appear in the returned breeding plan; no automatic solve.</p><select className={field+" w-full"} aria-label="Desired offspring species" value={target} onChange={e=>setTarget(e.currentTarget.value)}><option value="">Choose target species…</option>{[...species].sort((a,b)=>a.name.localeCompare(b.name)).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>{pinned&&<p className="text-xs text-amber">Parent pin: {pinned.slice(-6)} {pin?"":"(no longer available)"} <button className={btn} onClick={()=>{setPinned("");setHandoffError("");}}>Clear</button></p>}{handoffError&&<p role="alert" className="text-xs text-bad">{handoffError}</p>}<button className={btn} disabled={!target||!saveSummary} onClick={openSolver}>Open Solver</button></div>
      </>}</aside>
    </div></>}
  </div></div>;
}
