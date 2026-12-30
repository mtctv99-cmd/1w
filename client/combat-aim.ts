/** One aiming intent per gesture. Rust owns eligible targets, hits, costs,
 * cooldowns and collision. Nothing here advances simulation or spends resources. */
export type CastSlot = "strike"|"kick"|"q"|"e"|"r"|"x";
export const castSlots:CastSlot[]=["strike","kick","q","e","r","x"];
export const isCastSlot=(slot:string):slot is CastSlot=>castSlots.includes(slot as CastSlot);
export type Aim =
  {mode:"pointer";x:number;y:number} |
  {mode:"direction";dx:number;dy:number} |
  {mode:"auto";target_id?:string};
export type Point={x:number;y:number};
export type AimMetadata={
  range:number;cast_shape?:"cone"|"circle"|"self";arc_cos?:number|null;
  hit_padding?:number;omni_radius?:number;cast_style?:"instant";allows_movement?:boolean;
};
type Eligible=Partial<Record<CastSlot,string[]>>;
type Target={id:string;x:number;y:number;hp:number};
type Box={left:number;top:number;right:number;bottom:number};

export function eligibleIds(list:Eligible|undefined,slot?:CastSlot):Set<string>{
  return new Set(slot?(list?.[slot]??[]):Object.values(list??{}).flatMap(v=>v??[]));
}
export function nearestSelectable<T extends Target>(
  localPoint:Point,targets:T[],eligible:Eligible|undefined,hitRadius=20,
):T|undefined{
  const legal=eligibleIds(eligible);
  return targets.filter(t=>t.hp>0&&legal.has(t.id))
    .map(t=>({t,d:Math.hypot(t.x-localPoint.x,t.y-localPoint.y)}))
    .filter(x=>x.d<=hitRadius).sort((a,b)=>a.d-b.d||a.t.id.localeCompare(b.t.id))[0]?.t;
}
export function autoAim(slot:CastSlot,lock:string|null,eligible:Eligible|undefined):Aim{
  return lock&&eligibleIds(eligible,slot).has(lock)?{mode:"auto",target_id:lock}:{mode:"auto"};
}
/** Locks are preferences only for explicit auto modes. Manual pointer/drag
 * and hold-to-release keyboard aiming never redirect to a lock. */
export function castAimMode(slot:CastSlot,source:"auto"|"pointer"|"keyboard",keyboardAuto:boolean,pointer:Point,lock:string|null,eligible:Eligible|undefined):Aim{
  return source==="auto"||(source==="keyboard"&&keyboardAuto)
    ?autoAim(slot,lock,eligible):{mode:"pointer",x:pointer.x,y:pointer.y};
}
export function direction(dx:number,dy:number,fallback:Point={x:0,y:1}):Aim{
  const n=Math.hypot(dx,dy);
  if(!Number.isFinite(n)||n<.0001)return direction(fallback.x,fallback.y,{x:0,y:1});
  return {mode:"direction",dx:dx/n,dy:dy/n};
}
export function inBox(x:number,y:number,box:Box|undefined):boolean{
  return !!box&&x>=box.left&&x<=box.right&&y>=box.top&&y<=box.bottom;
}

type Gesture={pointer:number;slot:CastSlot;owner:string;startX:number;startY:number;
  x:number;y:number;dragged:boolean;touch:boolean};
export type AimRelease={slot:CastSlot;owner:string;aim:Aim|null;tap:boolean;touch:boolean};
/** Pointer IDs isolate the skill hand from the movement hand. */
export class AimGesture {
  private current?:Gesture;
  get active(){return this.current}
  start(pointer:number,slot:CastSlot,owner:string,x:number,y:number,touch:boolean):boolean{
    if(this.current)return false;
    this.current={pointer,slot,owner,startX:x,startY:y,x,y,dragged:false,touch};
    return true;
  }
  move(pointer:number,x:number,y:number):boolean{
    const g=this.current;if(!g||g.pointer!==pointer)return false;
    g.x=x;g.y=y;
    if(Math.hypot(x-g.startX,y-g.startY)>= (g.touch?12:8))g.dragged=true;
    return true;
  }
  vector(sx=1,sy=1,fallback:Point={x:0,y:1}):Aim{
    const g=this.current;
    return g&&g.dragged?direction((g.x-g.startX)*sx,(g.y-g.startY)*sy,fallback):direction(fallback.x,fallback.y);
  }
  release(pointer:number,x:number,y:number,owner:string,cancelBox?:Box,sx=1,sy=1):AimRelease|undefined{
    const g=this.current;
    if(!g||g.pointer!==pointer)return;
    this.move(pointer,x,y);
    const tap=!g.dragged,returned=g.dragged&&Math.hypot(x-g.startX,y-g.startY)<(g.touch?6:4);
    const aim=g.owner!==owner||inBox(x,y,cancelBox)||returned?null:
      tap?{mode:"auto" as const}:this.vector(sx,sy);
    this.current=undefined;
    return {slot:g.slot,owner:g.owner,aim,tap,touch:g.touch};
  }
  cancel(pointer?:number):Gesture|undefined{
    const g=this.current;
    if(!g||(pointer!==undefined&&pointer!==g.pointer))return;
    this.current=undefined;return g;
  }
}
export function previewGeometry(meta:AimMetadata|undefined){
  if(!meta?.cast_shape||!Number.isFinite(meta.range)||meta.range<0||
    typeof meta.hit_padding!=="number"||meta.hit_padding<0)return null;
  const radius=meta.range+meta.hit_padding;
  if(meta.cast_shape==="self")return {shape:"self" as const,radius:0,halfAngle:0,nearRadius:0};
  if(meta.cast_shape==="circle")return {shape:"circle" as const,radius,halfAngle:Math.PI,nearRadius:0};
  if(typeof meta.arc_cos!=="number"||!Number.isFinite(meta.arc_cos)||meta.arc_cos< -1||meta.arc_cos>1||
     typeof meta.omni_radius!=="number"||meta.omni_radius<0)return null;
  return {shape:"cone" as const,radius,halfAngle:Math.acos(meta.arc_cos),nearRadius:meta.omni_radius};
}
