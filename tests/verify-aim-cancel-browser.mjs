// Actual game managed Chromium URL; CSS viewport/contact emulation, not physical phone.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=process.argv[2];assert(url,'pass isolated actual game URL');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const state=page=>page.evaluate(async()=>await(await fetch('/api/state',{cache:'no-store'})).json());
const center=async l=>{const b=await l.boundingBox();assert(b);return {x:b.x+b.width/2,y:b.y+b.height/2}};
async function ready(page){await page.goto(url);await page.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);assert(!(await page.locator('#aimCancel').isVisible()));}
async function geometry(page,pc=false){
 const data=await page.locator('#aimCancel').evaluate(el=>{
  const outer=el.getBoundingClientRect(),glyph=el.querySelector('.aim-cancel-glyph').getBoundingClientRect();
  return {name:el.getAttribute('aria-label'),text:el.innerText,outer:{x:outer.x,y:outer.y,w:outer.width,h:outer.height},glyph:{x:glyph.x,y:glyph.y,w:glyph.width,h:glyph.height},pe:getComputedStyle(el).pointerEvents};
 });
 assert.equal(data.name,'Hủy ngắm kỹ năng');assert.equal(data.text.trim(),'×');
 assert.equal(data.outer.w,64);assert.equal(data.outer.h,pc?44:48);
 assert.equal(data.glyph.w,24);assert.equal(data.glyph.h,24);assert.equal(data.pe,'none');
 assert(Math.abs(data.outer.x+32-data.glyph.x-12)<1&&Math.abs(data.outer.y+data.outer.h/2-data.glyph.y-12)<1);
 return data;
}
try{
 const pc=await browser.newContext({viewport:{width:1366,height:768}}),p=await pc.newPage();await ready(p);
 await p.locator('#avatarBtn').click();await p.locator('#settingsBtn').click();await p.locator('[data-ui-setting="quickCast"]').click();await p.locator('#closePanel').click();await p.locator('#game').focus();
 const before=await state(p);await p.keyboard.down('q');await p.waitForFunction(()=>document.querySelector('#game')?.dataset.aimSlot==='q');
 await geometry(p,true);await p.keyboard.press('Escape');await p.keyboard.up('q');assert(!(await p.locator('#aimCancel').isVisible()));const after=await state(p);assert(!after.cooldowns.slash);assert(after.player.qi>=before.player.qi-.01);await pc.close();
 for(const [width,height] of [[390,780],[780,390]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2}),page=await ctx.newPage();await ready(page);
  const cdp=await ctx.newCDPSession(page),e=await center(page.locator('[data-skill="e"]')),before=await state(page);assert(!before.cooldowns.guard);
  const finger={x:Math.round(e.x),y:Math.round(e.y),id:1};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
  await page.waitForFunction(()=>document.querySelector('#game')?.dataset.aimSlot==='e');
  const g=await geometry(page);
  // Release in unpainted 64×48 margin (outside tiny 24×24 glyph),
  // not a narrower visual box. Self-cast E would spend Qi if cancelled incorrectly.
  const end={x:Math.round(g.outer.x+4),y:Math.round(g.outer.y+g.outer.h/2),id:1};
  assert(end.x<g.glyph.x);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[end]});
  await page.waitForFunction(()=>document.querySelector('#aimCancel')?.classList.contains('is-canceling'));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(100);
  const after=await state(page);assert(!after.cooldowns.guard);assert(after.player.qi>=before.player.qi-.01);assert(!(await page.locator('#aimCancel').isVisible()));
  // Ordinary E tap remains an actual real cast, making the cancellation
  // test meaningful even without an available enemy target.
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(100);
  const fired=await state(page);assert(fired.cooldowns.guard>0&&fired.player.qi<after.player.qi);
  await ctx.close();console.log('PASS actual full-margins drag cancel',width,height);
 }
 console.log('PASS tiny × only active; mobile actual invisible margins cancel, genuine ordinary E cast, desktop Escape; physical phone hardware untested');
}finally{await browser.close()}
