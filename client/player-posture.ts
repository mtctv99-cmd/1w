/** Stationary body presentation from authoritative Rust player flags only.
 * No input predicts posture and no new game action is invented. */
import {cardinalFacing,playerRow} from "./player-direction.js";
export type PlayerPosture="meditate"|"rest";
export type PostureFacing="down"|"left"|"right"|"up";
export type PostureSnapshot={alive:boolean;meditating:boolean;resting?:boolean;facing:string};
export function playerPosture(p:PostureSnapshot,moving:boolean,hasAction:boolean,mountMode?:string|null):{action:PlayerPosture;row:number;column:number}|null{
  if(!p.alive||moving||hasAction||(mountMode&&mountMode!=="ground"))return null;
  const action=p.meditating?"meditate":p.resting?"rest":null;
  if(!action)return null;
  const row=playerRow(cardinalFacing(p.facing));
  return {action,row,column:action==="meditate"?0:1};
}
export class PlayerPostureArt{
  private image=new Image();
  constructor(src="assets/swordsman-seated.png"){this.image.src=src;}
  draw(c:CanvasRenderingContext2D,x:number,y:number,p:PostureSnapshot,moving:boolean,hasAction:boolean,mountMode?:string|null){
    const pose=playerPosture(p,moving,hasAction,mountMode);
    if(!pose||!this.image.complete||this.image.naturalWidth!==64||this.image.naturalHeight!==160)return null;
    c.drawImage(this.image,pose.column*32,pose.row*40,32,40,Math.round(x)-16,Math.round(y)-38,32,40);
    return pose;
  }
}
