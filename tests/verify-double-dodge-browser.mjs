// Actual isolated game/fixture URL. Browser-generated keyboard/mouse or CDP
// touch contacts, actual Rust state and drawn-asset diagnostics. Not a phone
// hardware certification; no edited coordinates, save payload or mock engine.
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const url=process.argv[2];assert(url,'Pass QA-only actual game-generated road fixture loader URL');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const state=page=>page.evaluate(async()=>(await fetch('/api/state',{cache:'no-store'})).json());
const near=(a,b,t=.5)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
async function ready(page){await page.goto(url);await page.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);const s=await state(page);assert.equal(s.dodge_charge.double_window_seconds,.18);assert.equal(s.player.facing,'right');return s}
async function committed(p){for(let i=0;i<15;i++){const s=await state(p);if(s.cooldowns.dodge>0)return s;await p.waitForTimeout(25)}assert.fail('No actual mobility commit')}
async function checkBlink(p,s,after){near(after.player.x-s.player.x,100);near(s.player.stamina-after.player.stamina,28,1);assert.equal(after.effects.filter(e=>e.kind==='blink').length,1);assert(!after.effects.some(e=>e.kind==='dodge'));await p.waitForFunction(id=>document.querySelector('#game')?.dataset.playerBlinkAppearance===id,after.player.appearance.preset_id);await p.waitForFunction(()=>Number(document.querySelector('#game')?.dataset.playerBlinkLastFrameCount)>=2);const art=after.appearance_catalog.find(a=>a.id===after.player.appearance.preset_id);assert.equal(await p.locator('#game').getAttribute('data-player-blink-ghost-asset'),art.art.walk);}
try{
 const desktop=await browser.newContext({viewport:{width:1366,height:768}});const p=await desktop.newPage();let before=await ready(p);
 // PC Space contact down/up twice, no special dblclick-only event.
 await p.keyboard.press('Space');await p.keyboard.press('Space');
 let s=await committed(p);await checkBlink(p,before,s);
 await p.waitForTimeout(1500);before=await state(p);
 const release=performance.now();await p.keyboard.press('Space');
 s=await committed(p);near(s.player.x-before.player.x,60);assert(!s.effects.some(e=>e.kind==='blink'));console.log('Actual managed keyboard single observed latency',Math.round(performance.now()-release),'ms');
 await p.waitForTimeout(1500);before=await state(p);await p.keyboard.down('Space');await p.waitForTimeout(810);assert(!(await state(p)).cooldowns.dodge);await p.keyboard.up('Space');s=await committed(p);near(s.player.x-before.player.x,132);
 await p.waitForTimeout(1500);before=await state(p);await p.keyboard.press('Space');await p.keyboard.press('Escape');await p.waitForTimeout(300);s=await state(p);near(s.player.x,before.player.x);assert(!s.cooldowns.dodge);await desktop.close();
 for(const [width,height] of [[390,780],[780,390]]){
  const c=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});const m=await c.newPage();before=await ready(m);const cdp=await c.newCDPSession(m);
  const box=await m.locator('[data-skill="dodge"]').boundingBox();assert(box);const contact={id:21,x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)};
  for(let i=0;i<2;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[contact]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  s=await committed(m);await checkBlink(m,before,s);console.log('PASS genuine touch contacts double, selected body ghost',width,height);await c.close();
 }
 console.log('PASS actual managed browser keyboard/touch single/hold/double and cancellation; no physical hardware claim');
}finally{await browser.close()}
