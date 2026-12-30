/** Display-only authoritative cooldown projection. No local ticking: casts,
 * cooldown duration and remaining time are always owned by Rust snapshots. */
export type CooldownFace = {visible:boolean;fraction:number;text:string};
const EPS=0.0001;
export class SkillCooldown {
  private previous:number|null=null;
  private actualStart=0;
  sample(rawRemaining:number,nominalDuration:number,eligible:boolean,dynamic=false,charging=false):CooldownFace {
    const remaining=Number.isFinite(rawRemaining)?Math.max(0,rawRemaining):0;
    const nominal=Number.isFinite(nominalDuration)&&nominalDuration>0?nominalDuration:1;
    if(remaining<=EPS)this.actualStart=0;
    else if(this.previous!==null&&(this.previous<=EPS||remaining>this.previous+.02)){
      // Charged dodge recovery varies per actual authoritative release. A
      // newly observed cooldown duration is the engine's reported remainder.
      // Reloading mid-cooldown instead uses the published nominal maximum.
      this.actualStart=remaining;
    }
    this.previous=remaining;
    if(remaining<=EPS||!eligible||charging)return {visible:false,fraction:0,text:""};
    const duration=dynamic&&this.actualStart>EPS?this.actualStart:nominal;
    const fraction=Math.min(1,Math.max(0,remaining/Math.max(duration,EPS)));
    // Never show zero while Rust still reports a cooldown. Whole seconds
    // above one; one decimal only near readiness.
    const text=remaining>1?String(Math.ceil(remaining-EPS)):Math.max(.1,Math.ceil((remaining-EPS)*10)/10).toFixed(1);
    return {visible:true,fraction,text};
  }
}
