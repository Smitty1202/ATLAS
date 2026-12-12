import data from "./expedition-catalog.json";
export type ExpeditionMode="normal"|"hard";
export interface ExpeditionReward {item:string;min:number;max:number;chance:number|null;}
export interface ExpeditionRoute {id:string;name:string;region:string;boss:string;mode:ExpeditionMode;minutes:number;firepower:number;element:string|null;count:number;rewards:ExpeditionReward[];}
export const EXPEDITION_REFERENCE={schema:data.schema,version:data.referenceVersion,checked:data.checked};
export const EXPEDITIONS:readonly ExpeditionRoute[]=data.routes as ExpeditionRoute[];
export const EXPEDITION_ITEMS=[...new Set(EXPEDITIONS.flatMap(r=>r.rewards.map(x=>x.item)))].sort((a,b)=>a.localeCompare(b));
export interface ExpeditionFilter {query:string;mode:"all"|ExpeditionMode;element:string;item:string;sort:"progression"|"duration"|"firepower"|"name";}
export function filterExpeditions(routes:readonly ExpeditionRoute[],f:ExpeditionFilter):ExpeditionRoute[]{
 const q=f.query.trim().toLowerCase().replace(/[‘’]/g,"'");
 const result=routes.filter(r=>(f.mode==="all"||r.mode===f.mode)&&(f.element==="all"||f.element===(r.element??"none"))&&(!f.item||r.rewards.some(x=>x.item===f.item))&&[r.name,r.region,r.boss,r.element??(r.count?"any element":"no quota"),...r.rewards.map(x=>x.item)].join(" ").toLowerCase().replace(/[‘’]/g,"'").includes(q));
 if(f.sort==="duration")result.sort((a,b)=>a.minutes-b.minutes||a.firepower-b.firepower);
 if(f.sort==="firepower")result.sort((a,b)=>a.firepower-b.firepower||a.name.localeCompare(b.name));
 if(f.sort==="name")result.sort((a,b)=>a.name.localeCompare(b.name));
 return result;
}

/** A null element denotes any element; positive count still requires that many Pals. */
export function quotaLabel(route:Pick<ExpeditionRoute,"element"|"count">):string{return route.count===0?"No minimum headcount":route.element?route.count+" × "+route.element:route.count+" Pals (any element)";}
export function quotaProgress(route:Pick<ExpeditionRoute,"element"|"count">,matching:number):string{return route.count===0?"None":matching+" / "+route.count+" "+(route.element??"any element");}
