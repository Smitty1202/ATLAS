import {isAlpha,type OwnedPal,type SpeciesEntry,type SpeciesStats,type SaveSummary} from "./types";
import {hexGuid} from "../components/palbox/selectors";
import {scopedIntelPals} from "../views/pal-intelligence/selectors";
export interface ExpeditionStats {hp:number;attack:number;defense:number;}
export interface FirepowerObservation {power:number;fingerprint:string;observedAt:number;}
export type FirepowerObservations=Record<string,FirepowerObservation>;
export interface FirepowerRow {id:string;pal:OwnedPal;name:string;elements:string[];baseline:ExpeditionStats|null;estimate:number|null;power:number|null;source:"estimated"|"observed"|"unknown";staleObservation:boolean;}
const integer=(n:number,min:number,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function expeditionPower(stats:ExpeditionStats,rank:number):number|null{
 if(!integer(rank,0,4)||![stats.hp,stats.attack,stats.defense].every(n=>integer(n,0)))return null;
 const power=(Math.floor(stats.hp/5)+stats.attack+stats.defense)*(rank+1)**2;
 return integer(power,0)?power:null;
}
/** Baseline only: zero Souls/Trust/Awakening; approximate alpha HP base
 * multiplier. Exclude passive, partner, food and other temporary bonuses.
 * Keep separate rounding stages explicit for comparison with game observations. */
export function baselineStats(pal:OwnedPal,base:Pick<SpeciesStats,"hp"|"attack"|"defense">):ExpeditionStats|null{
 const {level:l,rank:r,ivs}=pal;
 if(!integer(l,1,1000)||!integer(r,0,4)||![ivs.hp,ivs.attack,ivs.defense].every(n=>integer(n,0,100))||![base.hp,base.attack,base.defense].every(n=>Number.isFinite(n)&&n>0))return null;
 const growth=(iv:number)=>1+iv*0.003,condense=1+r*0.05;
 // Alpha/Lucky use one approximate +20% species HP coefficient, never twice.
 const hpBase=base.hp*(isAlpha(pal)?1.2:1);
 const stat=(n:number)=>Math.floor(Math.floor(n)*condense+1e-9);
 return {hp:stat(500+5*l+hpBase*0.5*l*growth(ivs.hp)),attack:stat(100+base.attack*0.075*l*growth(ivs.attack)),defense:stat(50+base.defense*0.075*l*growth(ivs.defense))};
}
export function firepowerFingerprint(p:OwnedPal):string{
 return JSON.stringify([p.character_id,p.level,p.rank,p.ivs.hp,p.ivs.attack,p.ivs.defense,isAlpha(p)]);
}
export function makeObservation(pal:OwnedPal,power:number,now=Date.now()):FirepowerObservation{
 if(!integer(power,1)||!integer(now,0))throw Error("Enter a positive whole-number firepower value from the game.");
 return {power,fingerprint:firepowerFingerprint(pal),observedAt:now};
}
const elementNames:Record<string,string>={Normal:"Neutral",Leaf:"Grass",Electricity:"Electric",Earth:"Ground"};
export function expeditionElements(elements:readonly string[]):string[]{
 return [...new Set(elements.map(e=>elementNames[e]??e))];
}
export function buildFirepowerRoster(summary:SaveSummary|null,scope:string,species:readonly SpeciesEntry[],observations:FirepowerObservations={}):FirepowerRow[]{
 if(!summary)return [];
 const catalog=new Map(species.map(s=>[s.id,s]));
 const seen=new Set<string>(),rows:FirepowerRow[]=[];
 for(const pal of scopedIntelPals(summary,scope)){
  const id=hexGuid(pal.instance_id);if(seen.has(id))continue;seen.add(id);
  const s=catalog.get(pal.character_id),baseline=s?baselineStats(pal,s.stats):null;
  const estimate=baseline?expeditionPower(baseline,pal.rank):null;
  const observed=observations[id],valid=!!observed&&observed.fingerprint===firepowerFingerprint(pal)&&integer(observed.power,1);
  rows.push({id,pal,name:s?.name??pal.character_id,elements:expeditionElements(s?.elements??[]),baseline,estimate,power:valid?observed.power:estimate,source:valid?"observed":estimate!==null?"estimated":"unknown",staleObservation:!!observed&&!valid});
 }
 return rows.sort((a,b)=>(b.power??-1)-(a.power??-1)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
