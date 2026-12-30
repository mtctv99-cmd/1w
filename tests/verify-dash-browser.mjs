// Isolated actual game URL; CDP emulates contact ownership, not phone hardware.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url=process.argv[2];assert(url,'Usage: node tests/verify-dash-browser.mjs <isolated-game-url>');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const state=page=>page.evaluate(async()=> (await fetch('/api/state',{cache:'no-store'})).json());
const waitCharge=page=>page.waitForFunction(()=>Number(document.querySelector('#game')?.dataset.dashFraction)>=.999);
const waitRelease=page=>page.waitForFunction(()=>!document.querySelector('#game')?.dataset.dashCharging);
const center=async locator=>{const b=await locator.boundingBox();assert(b);return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}};
const ready=async page=>{await page.goto(url);await page.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);const s=await state(page);assert(s.dodge_charge?.max_distance_px===132);return s};
const findDash=async page=>{
 let s;for(let i=0;i<7;i++){s=await state(page);if(s.cooldowns.dodge)return s;await page.waitForTimeout(40)}
 assert.fail('real engine did not commit dash');
};
try{
 const desktop=await browser.newContext({viewport:{width:1366,height:768}});
 const p=await desktop.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const start=await ready(p),commands=[];
 p.on('request',r=>{if(r.url().endsWith('/api/command')){try{commands.push(r.postDataJSON().type)}catch{}}});
 await p.keyboard.down('d');await p.waitForTimeout(120);
 const press=performance.now();await p.keyboard.down('Space');
 const committed=await findDash(p);
 assert(committed.cooldowns.dodge<=.8&&committed.cooldowns.dodge>0);
 assert(!committed.dodge_charge.charging&&!committed.dodge_charge.pending_tap);
 assert(committed.player.x>start.player.x+45,'WASD-directed immediate dash while Space still down');
 assert(committed.effects.some(e=>e.kind==='dodge'&&Math.abs(e.tx-e.x-60)<.5));
 console.log('Actual observed Space keydown to authoritative dash response',Math.round(performance.now()-press),'ms');
 await p.waitForTimeout(170);const stillMoving=await state(p);await p.keyboard.up('d');
 assert(stillMoving.player.x>committed.player.x+2,'WASD movement remains active without waiting for Space release');
 await p.waitForTimeout(900);await p.keyboard.down('Space');await p.keyboard.down('Space');await p.waitForTimeout(120);
 assert.equal(commands.filter(t=>t==='dodge').length,1,'repeated keydown even after cooldown cannot dash twice');
 assert(!commands.some(t=>t==='dodge_gesture_begin'||t==='dodge_gesture_release'));
 await p.keyboard.up('Space');await p.waitForTimeout(120);
 assert.equal(commands.filter(t=>t==='dodge').length,1,'release never spends');
 const beforeTap=await state(p);
 await p.keyboard.press('Space');const tap=await findDash(p);assert(tap.cooldowns.dodge<=.8);
 assert(Math.hypot(tap.player.x-beforeTap.player.x,tap.player.y-beforeTap.player.y)<=60.5);
 await p.keyboard.press('Space');await p.waitForTimeout(120);
 const blocked=await state(p);assert.equal(blocked.player.x,tap.player.x);assert.equal(blocked.player.y,tap.player.y);
 await p.waitForTimeout(1050);await p.keyboard.press('b');await p.keyboard.press('Space');
 assert.equal((await state(p)).cooldowns.dodge??0,0,'panel focus cannot dash');
 await p.keyboard.press('Escape');
 assert.deepEqual(errors,[]);await desktop.close();

 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const m=await mobile.newPage();const mobileErrors=[];m.on('pageerror',e=>mobileErrors.push(e.message));
 const initial=await ready(m);const cdp=await mobile.newCDPSession(m);
 const j=await center(m.locator('#joystick')),d=await center(m.locator('[data-skill="dodge"]'));
 const blank=await m.evaluate(()=>{const c=document.querySelector('#game'),r=c.getBoundingClientRect();const p={x:Math.round(r.left+r.width*.22),y:Math.round(r.top+r.height*.66)};return document.elementFromPoint(p.x,p.y)===c?p:null;});assert(blank,'blank lower-left canvas for floating contact');assert(Math.hypot(blank.x-j.x,blank.y-j.y)>50,'test starts outside old fixed joystick');
 const origin={...blank,id:1},first={x:blank.x+26,y:blank.y,id:1},second={x:d.x,y:d.y,id:2};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[origin]});
 await m.waitForFunction(()=>document.querySelector('#joystick')?.classList.contains('engaged'));
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[first]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first,second]});
 await waitCharge(m);
 const atFull=await state(m);assert(atFull.player.x>initial.player.x+5,'joystick continues moving while second contact held Lướt');assert(!atFull.cooldowns.dodge);
 assert(await m.locator('#joystick').evaluate(e=>e.classList.contains('engaged')));
 let partial=false;
 try{
   // CDP implementation may permit remaining-point touchEnd; some versions require empty.
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[first]});
   partial=await m.locator('#joystick').evaluate(e=>e.classList.contains('engaged'));
 }catch(e){console.log('CDP partial-release not supported:',String(e));}
 if(!partial || !(await state(m)).cooldowns.dodge){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   partial=false;
 }
 const mobileCommit=await findDash(m);assert(mobileCommit.cooldowns.dodge>.8);assert(!mobileCommit.dodge_charge.charging);
 if(partial){await m.waitForTimeout(170);assert((await state(m)).player.x>mobileCommit.player.x+2,'remaining joystick contact moves after Lướt release');await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else console.log('Verified concurrent held joystick and Lướt; browser protocol did not verify partial finger release.');
 await m.waitForTimeout(1400);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[second]});
 await m.waitForFunction(()=>document.querySelector('#game')?.dataset.dashCharging==='true');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await waitRelease(m);await m.waitForTimeout(120);
 assert(!(await state(m)).cooldowns.dodge,'cancelled mobile gesture did not dash');
 assert.deepEqual(mobileErrors,[]);await mobile.close();
 console.log('PASS actual browser immediate WASD+Space, repeat/cooldown/panel guards, mobile held charge, second contact with joystick and cancel; physical device untested.');
}finally{await browser.close()}
