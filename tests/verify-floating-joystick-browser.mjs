// Actual browser, real isolated game URL, CDP contacts; no mock state/save.
import {chromium} from 'playwright';import assert from 'node:assert/strict';
const url=process.argv[2];assert(url,'Actual isolated game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const state=p=>p.evaluate(async()=> (await fetch('/api/state',{cache:'no-store'})).json());
const engaged=p=>p.locator('#joystick').evaluate(e=>e.classList.contains('engaged'));
const waitReleased=p=>p.waitForFunction(()=>!document.querySelector('#joystick').classList.contains('engaged'));
const box=loc=>loc.boundingBox();const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const sameBox=(a,b)=>Math.abs(a.x-b.x)<1&&Math.abs(a.y-b.y)<1;
async function walkRoad(p){const held=new Set();try{for(let i=0;i<500;i++){
 const a=(await state(p)).player,dx=519-a.x,dy=281-a.y,d=Math.hypot(dx,dy);if(d<10)return;
 const want=new Set();if(Math.abs(dx)>5)want.add(dx>0?'d':'a');if(Math.abs(dy)>5)want.add(dy>0?'s':'w');
 for(const k of [...held])if(!want.has(k)){await p.keyboard.up(k);held.delete(k);}for(const k of want)if(!held.has(k)){await p.keyboard.down(k);held.add(k);}await p.waitForTimeout(Math.max(35,Math.min(90,d*8)));
 }assert.fail('actual route to clear village road blocked');}finally{for(const k of held)await p.keyboard.up(k);await p.waitForTimeout(180);}}
async function blankPoints(p,lower){return p.evaluate(lower=>{
 const c=document.querySelector('#game'),r=c.getBoundingClientRect(),j=document.querySelector('#joystick').getBoundingClientRect(),points=[];
 for(const fy of lower?[.62,.7,.78,.87,.95]:[.35,.42])for(const fx of lower?[.17,.30,.42,.05]:[.18,.40,.68]){
  const x=Math.round(r.left+r.width*fx),y=Math.round(r.top+r.height*fy),el=document.elementFromPoint(x,y);
  if(el===c&&!(x>=j.left&&x<=j.right&&y>=j.top&&y<=j.bottom))points.push({x,y});
 }return points;
 },lower);}
async function startBlank(p,cdp,id=1){for(const point of await blankPoints(p,true)){
 const contact={...point,id};await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[contact]});await p.waitForTimeout(70);
 if(await engaged(p))return contact;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }assert.fail('no actual blank lower-left canvas contact captured');}
const overlap=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
try{
 for(const viewport of [{width:320,height:568},{width:390,height:780},{width:568,height:320},{width:780,height:390}]){
  const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>document.documentElement.dataset.control==='touch'&&document.querySelector('#game')?.dataset.worldClock);
  // Keyboard is only a route setup; explicitly retain touch mode before using
  // a physical-like keyboard input which Auto now correctly recognizes.
  await p.locator('#avatarBtn').tap();await p.locator('#settingsBtn').tap();
  await p.locator('#settingsControlMode').selectOption('touch');await p.locator('#closePanel').tap();
  assert.equal(await p.locator('html').getAttribute('data-control'),'touch');
  await walkRoad(p);const cdp=await ctx.newCDPSession(p);const rest=await box(p.locator('#joystick')),before=(await state(p)).player;
  const first=await startBlank(p,cdp);const movedBase=await box(p.locator('#joystick')),play=await box(p.locator('#game'));
  assert(!sameBox(rest,movedBase),'blank playfield moved base away from default');
  assert(movedBase.x>=play.x&&movedBase.y>=play.y+play.height/2-.5&&movedBase.x+movedBase.width<=play.x+play.width/2+.5&&movedBase.y+movedBase.height<=play.y+play.height+.5,'base entirely in lower-left quarter');
  for(const sel of ['.skill:visible','#context','#quickItems','#hudFullscreenBtn','.map-sidebar'])for(const loc of await p.locator(sel).all())if(await loc.isVisible())assert(!overlap(movedBase,await box(loc)),'floating base overlaps '+sel);
  await p.waitForTimeout(150);assert(dist((await state(p)).player,before)<3,'new touch is neutral');
  const drag={...first,x:first.x+36};await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[drag]});await p.waitForTimeout(230);
  const after=(await state(p)).player;assert(after.x>before.x+6,'actual position moves following blank-field drag');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await waitReleased(p);await p.waitForTimeout(170);
  const stopped=(await state(p)).player;await p.waitForTimeout(180);assert(dist((await state(p)).player,stopped)<2,'actual zero-stop after touchcancel');assert(sameBox(rest,await box(p.locator('#joystick'))),'default base returns');
  // Outside movement quarter remains field targeting, never a joystick owner.
  const outside=(await blankPoints(p,false))[0];assert(outside);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...outside,id:2}]});await p.waitForTimeout(80);assert(!await engaged(p));await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  // Rotation while owning a pointer must cancel, restore and stop in the new
  // layout; stale release cannot revive a contact or cast another action.
  const rot=await startBlank(p,cdp,3);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...rot,x:rot.x+25}]});await p.waitForTimeout(80);
  await p.setViewportSize({width:viewport.height,height:viewport.width});await waitReleased(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(170);
  const afterRotate=(await state(p)).player;await p.waitForTimeout(180);assert(dist((await state(p)).player,afterRotate)<2,'rotation stopped movement');
  await p.locator('#avatarBtn').tap();assert(!await p.locator('#joystick').isVisible(),'panel hides joystick');await p.locator('#closePanel').tap();assert(await p.locator('#joystick').isVisible());
  assert.deepEqual(errors,[]);await ctx.close();console.log('PASS actual floating drag/neutral/quarter/target/cancel/rotate',viewport.width,viewport.height);
 }
 const pc=await browser.newContext({viewport:{width:1366,height:768}});const p=await pc.newPage();await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);assert(!await p.locator('#joystick').isVisible());await walkRoad(p);const before=(await state(p)).player;await p.keyboard.down('d');await p.waitForTimeout(180);await p.keyboard.up('d');assert((await state(p)).player.x>before.x+5);await pc.close();
 console.log('PASS keyboard PC unchanged, physical two-finger touch remains separately verified by verify-dash-browser.mjs');
}finally{await browser.close();}
