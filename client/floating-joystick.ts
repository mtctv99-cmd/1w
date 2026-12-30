/** Single contact owner for the lower-left quarter. CSS px only (same
 * coordinate space as PointerEvent.clientX/Y and getBoundingClientRect).
 * Rust remains the sole movement/terrain authority. */
export type StickPoint={x:number;y:number};
export type StickRect={left:number;top:number;right:number;bottom:number};
export type StickSafe={left:number;bottom:number};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const finite=(v:number)=>Number.isFinite(v);
const inside=(p:StickPoint,r:StickRect)=>p.x>=r.left&&p.x<r.right&&p.y>=r.top&&p.y<r.bottom;
export function inMovementQuarter(p:StickPoint,play:StickRect):boolean{
 return finite(p.x)&&finite(p.y)&&inside(p,{left:play.left,top:(play.top+play.bottom)/2,right:(play.left+play.right)/2,bottom:play.bottom});
}
/** Keep the entire base in the safe lower-left quarter and out of the
 * actual visible controls. The closest legal centre is selected rather than
 * shrinking skill hit targets; a contact at a screen edge starts neutral. */
export function floatingCenter(origin:StickPoint,play:StickRect,size:number,safe:StickSafe,obstacles:readonly StickRect[]):StickPoint|null{
 if(!inMovementQuarter(origin,play)||!finite(size)||size<=0||obstacles.some(r=>inside(origin,r)))return null;
 const half=size/2,minX=play.left+Math.max(0,safe.left)+half,maxX=(play.left+play.right)/2-half;
 const minY=(play.top+play.bottom)/2+half,maxY=play.bottom-Math.max(0,safe.bottom)-half;
 if(maxX<minX||maxY<minY)return null;
 const xs=[clamp(origin.x,minX,maxX),minX,maxX],ys=[clamp(origin.y,minY,maxY),minY,maxY];
 // Axis-aligned obstacles: nearest feasible point is the desired coordinate,
 // a boundary, or one of an obstacle's expanded edges. One px visual gap.
 for(const r of obstacles){xs.push(clamp(r.left-half-1,minX,maxX),clamp(r.right+half+1,minX,maxX));ys.push(clamp(r.top-half-1,minY,maxY),clamp(r.bottom+half+1,minY,maxY));}
 let best:StickPoint|null=null,d=Infinity;
 for(const x of xs)for(const y of ys){
  if(obstacles.some(r=>x-half<r.right+1&&x+half>r.left-1&&y-half<r.bottom+1&&y+half>r.top-1))continue;
  const score=(x-origin.x)**2+(y-origin.y)**2;
  if(score<d){d=score;best={x,y};}
 }
 return best;
}
export type StickVector={dx:number;dy:number;knobX:number;knobY:number};
/** Finger displacement is relative to its initial contact, never the
 * clamped visual base. This avoids an unintended step on edge touches. */
export function stickVector(origin:StickPoint,point:StickPoint,size:number):StickVector{
 const x=point.x-origin.x,y=point.y-origin.y,n=Math.hypot(x,y);
 if(!finite(n)||!finite(size)||size<=0||n<size*.08)return {dx:0,dy:0,knobX:0,knobY:0};
 const k=Math.min(n,size*.29);
 return {dx:x/n,dy:y/n,knobX:x/n*k,knobY:y/n*k};
}
export class FloatingJoystick{
 pointer:number|null=null;dx=0;dy=0;private origin:StickPoint|null=null;private size=0;
 begin(pointer:number,origin:StickPoint,play:StickRect,size:number,safe:StickSafe,obstacles:readonly StickRect[]):StickPoint|null{
  if(this.pointer!==null)return null;
  const center=floatingCenter(origin,play,size,safe,obstacles);if(!center)return null;
  this.pointer=pointer;this.origin={...origin};this.size=size;this.dx=0;this.dy=0;return center;
 }
 move(pointer:number,point:StickPoint):StickVector|null{
  if(this.pointer!==pointer||!this.origin)return null;
  const v=stickVector(this.origin,point,this.size);this.dx=v.dx;this.dy=v.dy;return v;
 }
 reset(pointer?:number):boolean{
  if(pointer!==undefined&&pointer!==this.pointer)return false;
  this.pointer=null;this.origin=null;this.size=0;this.dx=0;this.dy=0;return true;
 }
}
