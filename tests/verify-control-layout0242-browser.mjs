// Real engine/browser UI; no mocked saves or injected game state. Device
// capabilities are browser-emulated, not a claim of physical device testing.
// CHROMIUM_PATH=... node tests/verify-control-layout0242-browser.mjs URL
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.argv[2];assert(url,'actual isolated game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const mode=page=>page.locator('html').getAttribute('data-control');
const boot=async page=>{await page.goto(url);await page.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);};
const game=page=>page.evaluate(async()=>await (await fetch('/api/state',{cache:'no-store'})).json());
const rect=async(page,s)=>{const loc=page.locator(s);return await loc.isVisible()?loc.boundingBox():null;};
const overlap=(a,b)=>a&&b&&a.x<b.x+b.width-.5&&a.x+a.width>b.x+.5&&a.y<b.y+b.height-.5&&a.y+a.height>b.y+.5;
const rows=async page=>Promise.all((await page.locator('.skill:visible').all()).map(x=>x.boundingBox()));
async function desktop(page){
  assert.equal(await mode(page),'keyboard');
  assert.equal(await page.locator('#hudControlMode').count(),0);
  assert.equal(await page.locator('#hudFullscreenBtn').isVisible(),false);
  assert.equal(await page.locator('#joystick').isVisible(),false);
  assert.equal(await page.locator('.skill[data-empty-arc]:visible,.skill[data-arc]:visible').count(),0);
  const buttons=await rows(page);assert(buttons.length>=2);
  for(const b of buttons){assert(Math.abs(b.y-buttons[0].y)<1,'single desktop key dock');}
  for(const el of await page.locator('.skill:visible kbd').all())assert(await el.isVisible(),'keyboard labels');
  const state=await game(page);
  const shown=await page.locator('.skill[data-skill]:visible').evaluateAll(els=>els.map(x=>x.dataset.skill));
  for(const k of ['kick','q','e','r','x'])if(!state.techniques?.some(t=>t.slot===k&&t.learned))assert(!shown.includes(k),'no unlearned desktop skill');
  const belt=await rect(page,'.action-belt'),map=await rect(page,'.map-sidebar'),char=await rect(page,'.char');
  assert(!overlap(belt,map)&&!overlap(belt,char)&&!overlap(char,map));
}
async function touch(page){
  assert.equal(await mode(page),'touch');
  assert.equal(await page.locator('#hudControlMode').count(),0);
  assert(await page.locator('#hudFullscreenBtn').isVisible());
  assert(await page.locator('#joystick').isVisible());
  assert.equal(await page.locator('.skill[data-empty-arc]:visible,.skill[data-arc]:visible').count(),4);
  assert.equal(await page.locator('.skill:visible kbd:visible').count(),0);
  const boxes=await rows(page);assert.equal(boxes.length,7);
  for(let i=0;i<boxes.length;i++){
    assert(boxes[i].width>=44&&boxes[i].height>=44,'touch hit target');
    for(let j=i+1;j<boxes.length;j++)assert(!overlap(boxes[i],boxes[j]),'touch controls do not overlap');
  }
}
async function setting(page,value){
  await page.locator('#avatarBtn').click();await page.locator('#settingsBtn').click();
  assert(await page.locator('#settingsControlMode').isVisible());
  await page.locator('#settingsControlMode').selectOption(value);
  await page.locator('#closePanel').click();
}
try {
  // A desktop capability surface with Android-looking user agent must stay PC.
  const ctx=await browser.newContext({viewport:{width:1366,height:768},userAgent:'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36',hasTouch:false});
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await boot(p);await desktop(p);
  const c0=await rect(p,'#game');
  await setting(p,'touch');await touch(p);
  await p.reload();await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);await touch(p);
  await p.locator('#game').focus();await p.keyboard.press('d');assert.equal(await mode(p),'touch','explicit touch wins keyboard evidence');
  await setting(p,'keyboard');await desktop(p);
  await p.reload();await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);await desktop(p);
  await setting(p,'auto');await desktop(p);
  assert.deepEqual(await rect(p,'#game'),c0,'mode never resizes scene');
  const before=(await game(p)).player;
  await p.locator('#game').focus();await p.keyboard.down('a');await p.waitForTimeout(160);await p.keyboard.up('a');
  const after=(await game(p)).player;assert(Math.hypot(after.x-before.x,after.y-before.y)>1,'actual keyboard movement');
  await p.locator('#avatarBtn').click();await p.locator('#inventoryBtn').click();assert(await p.locator('#bagGearToggle').isVisible());assert(await p.locator('#bagWeightCount').isVisible());
  const inv=await rect(p,'#panel');await p.locator('#skillBtn').click();assert.deepEqual(await rect(p,'#panel'),inv,'shared window geometry');await p.locator('#closePanel').click();
  assert.deepEqual(errors,[]);await ctx.close();

  // A genuine touch-emulating browser, landscape as well as portrait, retains
  // the original mobile arc. Actual keyboard use on Auto selects PC once.
  const mobile=await browser.newContext({viewport:{width:390,height:780},isMobile:true,hasTouch:true});
  const m=await mobile.newPage();await boot(m);await touch(m);
  await m.setViewportSize({width:780,height:390});await touch(m);
  await m.locator('#game').focus();await m.keyboard.press('d');await desktop(m);
  await m.touchscreen.tap(390,180);assert.equal(await mode(m),'keyboard','incidental touch does not flip sticky desktop mode');
  await setting(m,'touch');await touch(m);
  await m.reload();await m.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);await touch(m);
  await setting(m,'auto');await touch(m);
  await mobile.close();
  console.log('PASS actual control mode defaults/explicit persistence/keyboard evidence/shared panel and mobile arc; physical hardware untested.');
}finally{await browser.close();}
