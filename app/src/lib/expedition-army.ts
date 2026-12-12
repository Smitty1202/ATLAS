import type {FirepowerRow} from "./expedition-firepower";
import {baselineStats,expeditionPower} from "./expedition-firepower";
import {isAlpha,type PassiveEntry,type SpeciesEntry} from "./types";
import {hexGuid} from "../components/palbox/selectors";
import {buildCondensationSummary} from "../views/pal-intelligence/condensation";
export const CONDENSATION_COSTS=[4,8,12,24] as const;
export function condensationCopies(from:number,to:number):number|null{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to>4||from>to)return null;
 return CONDENSATION_COSTS.slice(from,to).reduce<number>((n,c)=>n+c,0);
}
export interface ArmyProject {recipient:FirepowerRow;targetRank:number;copies:number;materials:FirepowerRow[];missing:number;currentBaseline:number;futureBaseline:number;grossGain:number;materialBaseline:number;netOwnedGain:number;}
/** A conservative single-project material budget. Only current owner's same
 * species, unranked ordinary Palbox copies already classified safe by the
 * keeper-core model. Preserve every trait (even negative/unknown) and equipped
 * move across simultaneous consumption, by checking retained non-material
 * copies rather than relying on a per-Pal sole-carrier test alone. */
export function armyMaterialPool(peers:readonly FirepowerRow[],recipientId:string,allowed:ReadonlySet<string>,catalog:ReadonlyMap<string,PassiveEntry>,protectedIds:ReadonlySet<string>):FirepowerRow[]{
 const unique=[...new Map(peers.filter(r=>!r.pal.is_human).map(r=>[r.id,r])).values()];
 const recipient=unique.find(r=>r.id===recipientId);
 if(!recipient||!recipient.pal.owner_player_uid)return [];
 const owner=hexGuid(recipient.pal.owner_player_uid);
 const same=unique.filter(r=>r.pal.character_id===recipient.pal.character_id&&r.pal.owner_player_uid&&hexGuid(r.pal.owner_player_uid)===owner);
 const reasons=new Map(same.filter(r=>protectedIds.has(r.id)||r.id===recipientId||!allowed.has(r.id)||r.pal.rank!==0||isAlpha(r.pal)||r.pal.container_kind!=="Palbox"||r.source==="observed"||r.staleObservation||r.estimate===null).map(r=>[r.id,["Excluded from expedition materials."]]));
 const summary=buildCondensationSummary(same.map(r=>r.pal),catalog,reasons);
 const safe=new Set(summary.safe.map(r=>hexGuid(r.pal.instance_id)));
 const possible=same.filter(r=>safe.has(r.id)&&!reasons.has(r.id));
 const possibleIds=new Set(possible.map(r=>r.id));
 const retained=same.filter(r=>!possibleIds.has(r.id));
 const traits=new Set(retained.flatMap(r=>r.pal.passives)),moves=new Set(retained.flatMap(r=>r.pal.active_skills));
 return possible.filter(r=>r.pal.passives.every(p=>traits.has(p))&&r.pal.active_skills.every(m=>moves.has(m))).sort((a,b)=>a.estimate!-b.estimate!||a.id.localeCompare(b.id));
}
export function planArmyUpgrade(recipient:FirepowerRow,species:SpeciesEntry,targetRank:number,pool:readonly FirepowerRow[]):ArmyProject|null{
 const copies=condensationCopies(recipient.pal.rank,targetRank);
 if(copies===null||copies===0||recipient.pal.character_id!==species.id||!recipient.pal.owner_player_uid)return null;
 const base=baselineStats(recipient.pal,species.stats),future=baselineStats({...recipient.pal,rank:targetRank},species.stats);
 if(!base||!future)return null;
 const currentBaseline=expeditionPower(base,recipient.pal.rank),futureBaseline=expeditionPower(future,targetRank);
 if(currentBaseline===null||futureBaseline===null)return null;
 const owner=hexGuid(recipient.pal.owner_player_uid);
 const materials=[...new Map(pool.filter(r=>r.id!==recipient.id&&r.pal.character_id===species.id&&r.pal.owner_player_uid&&hexGuid(r.pal.owner_player_uid)===owner&&r.pal.rank===0&&!isAlpha(r.pal)&&r.pal.container_kind==="Palbox"&&!r.pal.is_human&&r.source!=="observed"&&!r.staleObservation&&r.estimate!==null&&Number.isSafeInteger(r.estimate)&&r.estimate>=0).map(r=>[r.id,r])).values()].sort((a,b)=>a.estimate!-b.estimate!||a.id.localeCompare(b.id)).slice(0,copies);
 const materialBaseline=materials.reduce((n,r)=>n+r.estimate!,0),grossGain=futureBaseline-currentBaseline;
 return {recipient,targetRank,copies,materials,missing:copies-materials.length,currentBaseline,futureBaseline,grossGain,materialBaseline,netOwnedGain:grossGain-materialBaseline};
}
