/** Deliberate short tap only. Native pan-y owns swipes; this recognizer
 * independently remembers the pointer, scene and viewport for one click. */
type Contact={pointer:number;x:number;y:number;owner:string;viewport:string;time:number;moved:boolean;released:boolean};
export class QuickTap{
  private contact?:Contact;
  start(pointer:number,x:number,y:number,owner:string,viewport:string,time:number){
    if(this.contact&&!this.contact.released)return false;
    this.contact={pointer,x,y,owner,viewport,time,moved:false,released:false};return true;
  }
  move(pointer:number,x:number,y:number){
    const c=this.contact;
    if(c?.pointer===pointer&&Math.hypot(x-c.x,y-c.y)>8)c.moved=true;
  }
  release(pointer:number,x:number,y:number){
    if(this.contact?.pointer!==pointer)return;
    this.move(pointer,x,y);this.contact.released=true;
  }
  cancel(pointer?:number){
    if(pointer===undefined||this.contact?.pointer===pointer)this.contact=undefined;
  }
  commit(pointer:number|undefined,owner:string,viewport:string,time:number){
    const c=this.contact;
    this.contact=undefined;
    return !!c&&c.released&&!c.moved&&(pointer===undefined||pointer===c.pointer)&&
      c.owner===owner&&c.viewport===viewport&&time-c.time<=550;
  }
}
