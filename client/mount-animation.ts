/** Renderer-only mount composites from actual authored ImageGen cels.
 * The Rust traversal snapshot controls which mode/altitude is displayed.
 * World x/y is always the same ground collision and sort anchor. */
export type MountMode="horse"|"flying_sword";
export type MountFacing="down"|"left"|"right"|"up";
export type MountTraversal={mode:"ground"|MountMode;altitude_px:number};
export type MountPose={mode:MountMode;facing:MountFacing;row:number;frame:number;altitudePx:number;bodyOffsetY:number;shadowWidth:number;shadowHeight:number};
export type DrawnMountPose=MountPose&{platformY:number;shadowDrawn:boolean};
export const MOUNT_CELL=96;
export const MOUNT_GROUND_FEET=[48,76] as const;
export const FLYING_ART_ALTITUDE=16;
const rows:Record<MountFacing,number>={down:0,left:1,right:2,up:3};
export function mountPose(traversal:MountTraversal|undefined,facing:string,moving:boolean,now:number):MountPose|null{
 const mode=traversal?.mode;
 if(mode!=="horse"&&mode!=="flying_sword")return null;
 const face=(Object.prototype.hasOwnProperty.call(rows,facing)?facing:"down") as MountFacing;
 const altitude=mode==="flying_sword"&&Number.isFinite(traversal?.altitude_px)
   ?Math.max(0,traversal!.altitude_px):0;
 const horizontal=face==="left"||face==="right";
 // Idle and three actual moving poses. No invented hop, weapon action or
 // position prediction; caller supplies real rendered movement observation.
 const frame=moving?1+(Math.floor(Math.max(0,now)/(mode==="horse"?105:125))%3):0;
 return {mode,facing:face,row:rows[face],frame,altitudePx:altitude,
   bodyOffsetY:mode==="flying_sword"?Math.round(FLYING_ART_ALTITUDE-altitude):0,
   shadowWidth:mode==="horse"?(horizontal?42:26):(horizontal?36:22),
   shadowHeight:mode==="horse"?12:9};
}
function ready(im:HTMLImageElement|undefined,w:number,h:number){
 return !!im?.complete&&im.naturalWidth===w&&im.naturalHeight===h;
}
/** Draw exactly one composite body and its separately generated ground
 * shadow. Never call ordinary player draw in addition to a successful result. */
export function drawMountFrame(c:CanvasRenderingContext2D,atlas:HTMLImageElement|undefined,
 shadow:HTMLImageElement|undefined,pose:MountPose,x:number,y:number):DrawnMountPose|null{
 if(!ready(atlas,MOUNT_CELL*4,MOUNT_CELL*4))return null;
 const xx=Math.round(x),yy=Math.round(y);
 const shadowDrawn=pose.mode==="horse"?ready(shadow,60,14):ready(shadow,48,10);
 c.save();c.imageSmoothingEnabled=false;
 if(shadowDrawn)c.drawImage(shadow!,Math.round(xx-pose.shadowWidth/2),Math.round(yy-pose.shadowHeight/2+2),pose.shadowWidth,pose.shadowHeight);
 c.drawImage(atlas!,pose.frame*MOUNT_CELL,pose.row*MOUNT_CELL,MOUNT_CELL,MOUNT_CELL,
   xx-MOUNT_GROUND_FEET[0],yy-MOUNT_GROUND_FEET[1]+pose.bodyOffsetY,MOUNT_CELL,MOUNT_CELL);
 c.restore();
 return {...pose,platformY:yy-pose.altitudePx,shadowDrawn};
}
/** Preload the four small assets once at boot; no per-frame allocation or
 * image requests. If art is unavailable, caller may use normal player art
 * rather than inventing a horse or flying sword. */
export class MountAnimationLibrary{
 private body:Record<MountMode,HTMLImageElement>;
 private shadow:Record<MountMode,HTMLImageElement>;
 constructor(base="assets/"){
  this.body={horse:new Image(),flying_sword:new Image()};
  this.shadow={horse:new Image(),flying_sword:new Image()};
  this.body.horse.src=base+"mount-horse.png";
  this.body.flying_sword.src=base+"mount-flying-sword.png";
  this.shadow.horse.src=base+"mount-horse-shadow.png";
  this.shadow.flying_sword.src=base+"mount-flying-sword-shadow.png";
 }
 draw(c:CanvasRenderingContext2D,x:number,y:number,traversal:MountTraversal|undefined,
 facing:string,moving:boolean,now:number):DrawnMountPose|null{
  const p=mountPose(traversal,facing,moving,now);if(!p)return null;
  return drawMountFrame(c,this.body[p.mode],this.shadow[p.mode],p,x,y);
 }
}
