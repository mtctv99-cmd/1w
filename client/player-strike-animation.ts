/** Renderer-only sampling of the Rust sword strike event. No input predicts an attack. */
export interface StrikeEffect {
  id: number; kind: string; x: number; y: number; tx: number; ty: number; ttl: number;
}
export type StrikeFacing = 'down' | 'left' | 'right' | 'up';
export interface StrikePose {id:number; facing:StrikeFacing; row:number; frame:number; ttl:number}
export const SWORD_STRIKE_TTL=0.22;
export const STRIKE_CELL=64;
export const STRIKE_FEET=[32,46] as const;
const rows: Record<StrikeFacing,number>={down:0,left:1,right:2,up:3};
/** Rust dir() uses strict abs(dx)>abs(dy); preserve the vertical tie break. */
export function strikeFacing(x:number,y:number):StrikeFacing {
  return Math.abs(x)>Math.abs(y) ? (x<0?'left':'right') : (y<0?'up':'down');
}
export function strikeFrame(ttl:number):number {
  const phase=1-Math.max(0,Math.min(1,ttl/SWORD_STRIKE_TTL));
  return phase<0.2?0:phase<0.42?1:phase<0.73?2:3;
}
/** Repeated server snapshots never rewind a cel. Actual expiry can shorten
 * the local deadline; no event remains active after it disappears from Rust. */
export class SwordStrikeClock {
  private deadlines=new Map<number,number>();
  clear(){this.deadlines.clear();}
  sample(effects:readonly StrikeEffect[],now:number):StrikePose|null {
    const current=new Set<number>();
    let newest:StrikePose|null=null;
    for(const e of effects){
      if(e.kind!=='strike'||!Number.isFinite(e.ttl)||e.ttl<=0)continue;
      current.add(e.id);
      const end=now+1000*Math.min(e.ttl,SWORD_STRIKE_TTL);
      const deadline=Math.min(this.deadlines.get(e.id)??end,end);
      this.deadlines.set(e.id,deadline);
      const ttl=(deadline-now)/1000;
      if(ttl<=0)continue;
      const facing=strikeFacing(e.tx-e.x,e.ty-e.y);
      const pose={id:e.id,facing,row:rows[facing],frame:strikeFrame(ttl),ttl};
      if(!newest||pose.id>newest.id)newest=pose;
    }
    for(const id of this.deadlines.keys())if(!current.has(id))this.deadlines.delete(id);
    return newest;
  }
}

/** QA-only history: record a pose only after the generated cel was actually
 * drawn. It does not drive the strike clock, renderer, or gameplay. */
export class DrawnStrikeDiagnostics {
  private id: number|null=null;
  private facing: StrikeFacing|null=null;
  private frames=new Set<number>();
  record(pose: StrikePose) {
    if(this.id!==pose.id){
      this.id=pose.id;
      this.facing=pose.facing;
      this.frames.clear();
    }
    this.frames.add(pose.frame);
    return this.latest();
  }
  latest(){
    return {id:this.id,facing:this.facing,frameCount:this.frames.size};
  }
}
