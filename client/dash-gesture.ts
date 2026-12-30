/** Dedicated contact ownership for mobility. No primary-pointer/click
 * inference; a second touch can hold/release dash while joystick owns first. */
export type DashSource={kind:"pointer";id:number}|{kind:"keyboard"}|{kind:"assistive"};
export type DashDirection={dx:number;dy:number};
export type DashContact={serial:number;source:DashSource;space:string;direction:DashDirection;phase:"held"|"released";accepted:boolean};
const same=(a:DashSource,b:DashSource)=>a.kind===b.kind&&(a.kind!=="pointer"||b.kind==="pointer"&&a.id===b.id);
export class DashGesture{
 private serial=0;
 active:DashContact|null=null;
 start(source:DashSource,space:string,direction:DashDirection,joystickPointer:number|null):DashContact|null{
  if(this.active||source.kind==="pointer"&&source.id===joystickPointer)return null;
  const contact:DashContact={serial:++this.serial,source,space,direction,phase:"held",accepted:false};
  this.active=contact;return contact;
 }
 accept(contact:DashContact):boolean{
  if(this.active!==contact)return false;
  contact.accepted=true;return true;
 }
 release(source:DashSource,space:string):DashContact|null{
  const a=this.active;
  if(!a||a.phase!=="held"||!same(a.source,source)||a.space!==space)return null;
  a.phase="released";return a;
 }
 // Enhanced mobility sends begin and release through the command queue.
 // Detach the physical contact immediately on up, even before the queued
 // begin acknowledgement, so a rapid next press is never swallowed by RTT.
 detachReleased(contact:DashContact):boolean{
  if(this.active!==contact||contact.phase!=="released")return false;
  this.active=null;return true;
 }
 finish(contact:DashContact):boolean{
  if(this.active!==contact||contact.phase!=="released"||!contact.accepted)return false;
  this.active=null;return true;
 }
 cancel(source?:DashSource):DashContact|null{
  const a=this.active;
  if(!a||source&&!same(a.source,source))return null;
  this.active=null;return a;
 }
}
