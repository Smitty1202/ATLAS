import type {ExpeditionRoute,ExpeditionReward} from "./expedition-catalog";
import type {FirepowerRow} from "./expedition-firepower";
import {optimizeSquad,type SquadResult} from "./expedition-squad";
// Published sampled curve, NOT native game interpolation. Piecewise linear
// between reported points; capped before manual research effects.
export const REWARD_CURVE:readonly (readonly [number,number])[]=[[0,0],[1,1],[1.5,1.22],[2,1.49],[3,2.19],[4,3.06],[5,4],[6,5.08],[8,7.9],[10,10]];
export function rewardMultiplier(power:number,recommended:number):number|null{
 if(!Number.isFinite(power)||power<0||!Number.isFinite(recommended)||recommended<=0)return null;
 const ratio=Math.min(10,power/recommended);
 for(let i=1;i<REWARD_CURVE.length;i++){
  const [x,y]=REWARD_CURVE[i], [prevX,prevY]=REWARD_CURVE[i-1];
  if(ratio<=x)return prevY+(y-prevY)*(ratio-prevX)/(x-prevX);
 }
 return 10;
}
export interface FarmingSettings {limit:number;rewardBonus:number;timeReduction:number;}
export function validFarmingSettings(s:FarmingSettings):boolean{
 return Number.isSafeInteger(s.limit)&&s.limit>=1&&s.limit<=100&&Number.isFinite(s.rewardBonus)&&s.rewardBonus>=0&&s.rewardBonus<=35&&Number.isFinite(s.timeReduction)&&s.timeReduction>=0&&s.timeReduction<=35;
}
export interface YieldEstimate {multiplier:number;minutes:number;perRun:number|null;perHour:number|null;}
/** Continuous midpoint proxy; no claim of exact game EV, rounding, minimum
 * stacks, grouped rolls, success chance or collection/relaunch overhead. */
export function estimateYield(route:ExpeditionRoute,reward:ExpeditionReward,power:number,settings:FarmingSettings):YieldEstimate|null{
 if(!validFarmingSettings(settings)||!Number.isFinite(route.minutes)||route.minutes<=0)return null;
 const base=rewardMultiplier(power,route.firepower);
 if(base===null)return null;
 const multiplier=base*(1+settings.rewardBonus/100),minutes=route.minutes*(1-settings.timeReduction/100);
 const chance=reward.chance;
 const perRun=chance===null||!Number.isFinite(chance)||chance<0||chance>100?null:(reward.min+reward.max)/2*(chance/100)*multiplier;
 return {multiplier,minutes,perRun,perHour:perRun===null?null:perRun*60/minutes};
}
export interface FarmingOption {route:ExpeditionRoute;reward:ExpeditionReward;confirmed:boolean;squad:SquadResult;target:number;yield:YieldEstimate|null;rankable:boolean;}
/** Independent alternatives from one protected pool. At or above cap,
 * trim to smallest feasible squad reaching cap; never assign simultaneously.
 * Only manually confirmed, modeled-ready routes with quantifiable loot rank. */
export function compareFarming(routes:readonly ExpeditionRoute[],rows:readonly FirepowerRow[],item:string,confirmed:ReadonlySet<string>,settings:FarmingSettings):FarmingOption[]{
 if(!validFarmingSettings(settings))return [];
 const options:FarmingOption[]=[];
 for(const route of routes){
  const reward=route.rewards.find(x=>x.item===item);
  if(!reward)continue;
  const maximum=optimizeSquad(rows,route,"maximum",route.firepower,settings.limit);
  const target=Math.min(route.firepower*10,Math.max(route.firepower,maximum.power));
  const squad=maximum.status==="ready"?optimizeSquad(rows,route,"minimum",target,settings.limit):maximum;
  const estimate=squad.status==="ready"?estimateYield(route,reward,squad.power,settings):null;
  const unlocked=confirmed.has(route.id),rankable=unlocked&&estimate!==null&&estimate.perHour!==null;
  options.push({route,reward,confirmed:unlocked,squad,target,yield:estimate,rankable});
 }
 return options.sort((a,b)=>Number(b.rankable)-Number(a.rankable)||(a.rankable&&b.rankable?(b.yield!.perHour!-a.yield!.perHour!):0)||a.route.firepower-b.route.firepower||a.route.id.localeCompare(b.route.id));
}
