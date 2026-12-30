/** Read-only proximity affordance eligibility; Rust still validates commands.
 * The caller passes the nearest raw POI (same selection order as Rust),
 * never chooses a farther POI for the generic `interact` command. */
import {groundActionBlock,gatherBlock,type MenuState} from "./combat-loot-ui.js";
import {isWalkSeamAnchor,type Manifest} from "./chunk-stream.js";
export type InteractionPoi={id:string;kind:string;x:number;y:number;target_world?:string|null;target_spawn?:[number,number]|null};
export type InteractionState=MenuState&{world_id:string;resource_timers:Record<string,number>;exterior?:unknown};
export function poiActionAvailable(s:InteractionState,p:InteractionPoi,indoors:boolean,manifest:Manifest|undefined):boolean{
  if(groundActionBlock(s)||Math.hypot(s.player.x-p.x,s.player.y-p.y)>34)return false;
  if(p.kind==="herb"||p.kind==="ore")return !Object.prototype.hasOwnProperty.call(s.resource_timers,p.id)&&!gatherBlock(s,p.kind);
  if(p.kind==="rest")return indoors;
  if(["gate","door","stairs_up","stairs_down"].includes(p.kind)){
    if(!p.target_world||p.target_world===s.world_id||!p.target_spawn)return false;
    if(s.exterior&&isWalkSeamAnchor(manifest,s.world_id,p.id))return false;
    return !!manifest?.zones.some(z=>z.zone_id===p.target_world);
  }
  return ["altar","apothecary","blacksmith","trader"].includes(p.kind);
}

/** Only authoritative capacity rejection for a live nearby resource. This is
 * informational; the generic interact selection remains unchanged. */
export function resourceCapacityBlock(s:InteractionState,p:InteractionPoi):string{
  if(groundActionBlock(s)||Math.hypot(s.player.x-p.x,s.player.y-p.y)>34||
    (p.kind!=="herb"&&p.kind!=="ore")||Object.prototype.hasOwnProperty.call(s.resource_timers,p.id))return "";
  const reason=gatherBlock(s,p.kind);
  return ["Hết ô hành trang và vượt cân nặng.","Hết ô hành trang.","Hành trang vượt cân nặng."].includes(reason)?reason:"";
}
