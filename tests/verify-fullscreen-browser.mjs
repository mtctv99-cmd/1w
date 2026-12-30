// Actual browser fullscreen API, actual game URL, no mock permissions/state.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const url=process.argv[2];assert(url,'Usage: node tests/verify-fullscreen-browser.mjs <actual game URL>');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const overlap=(a,b)=>a&&b&&a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
let successes=0,rejections=0,unsupported=0;
try {
 for(const {width,height,touch} of [{width:1366,height:768,touch:false},{width:390,height:780,touch:true},{width:568,height:320,touch:true}]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
  const btn=page.locator('#hudFullscreenBtn');
  if(!touch){
   assert.equal(await btn.isVisible(),false,'PC has no fullscreen HUD shortcut');
   await page.locator('#avatarBtn').click();await page.locator('#settingsBtn').click();
   assert.equal(await page.locator('#fullscreenBtn').isVisible(),false);
   assert.deepEqual(errors,[]);await ctx.close();continue;
  }
  const r=await btn.boundingBox();assert(r&&r.width>=44&&r.height>=44);
  for(const sel of ['.char','#mini','#joystick','.skill:visible']){
   for(const loc of await page.locator(sel).all())if(await loc.isVisible())assert(!overlap(r,await loc.boundingBox()),'Fullscreen overlaps '+sel);
  }
  if(width===568)assert((await page.locator('.map-sidebar-actions').boundingBox()).y+(await page.locator('.map-sidebar-actions').boundingBox()).height<=132,'short map row enters combat arc');
  assert.equal(await page.locator('#journalBtn,#guideBtn,#mobileInteract').count(),0);
  await page.locator('#avatarBtn').click();await page.locator('#settingsBtn').click();await page.locator('#openJourneyBtn').click();await page.locator('#guideJournalBtn').click();
  assert(await page.locator('#guideJournal').isVisible());
  if(await btn.isVisible())assert(!overlap(await btn.boundingBox(),await page.locator('#guideJournal').boundingBox()),'journal covers fullscreen');
  await page.locator('#closePanel').click();assert(await btn.isVisible());
  const supported=await page.evaluate(()=>!!document.fullscreenEnabled&&typeof document.documentElement.requestFullscreen==='function');
  await btn.click();await page.waitForFunction(()=>document.querySelector('#hudFullscreenBtn')?.getAttribute('aria-busy')==='false');
  const active=await page.evaluate(()=>!!document.fullscreenElement);
  assert.equal(await btn.getAttribute('aria-pressed'),String(active),'quick icon matches native state');
  if(active){
   successes++;
   assert.match(await btn.getAttribute('aria-label'),/Thoát toàn màn hình/);
   // Alternative setting must reflect native state and can exit via the same API.
   await page.locator('#avatarBtn').click();await page.locator('#settingsBtn').click();
   assert.match(await page.locator('#fullscreenBtn').innerText(),/Thoát toàn màn hình/);
   await page.locator('#fullscreenBtn').click();await page.waitForFunction(()=>!document.fullscreenElement);
   assert.equal(await page.locator('#fullscreenBtn').getAttribute('aria-pressed'),'false');
   await page.locator('#closePanel').click();assert.equal(await btn.getAttribute('aria-pressed'),'false');
   // Second direct turn; resize rotates actual responsive layout, no forced lock.
   await btn.click();await page.waitForFunction(()=>document.querySelector('#hudFullscreenBtn')?.getAttribute('aria-busy')==='false');
   if(await page.evaluate(()=>!!document.fullscreenElement)){
    if(touch){await page.setViewportSize({width:height,height:width});await page.waitForTimeout(100);}
    await btn.click();await page.waitForFunction(()=>!document.fullscreenElement);
    assert.equal(await btn.getAttribute('aria-pressed'),'false');
   }
  }else{
   if(!supported)unsupported++;else rejections++;
   assert.match(await page.locator('#toast').innerText(),/không hỗ trợ toàn màn hình|không cho đổi toàn màn hình/i);
   assert.equal(await btn.getAttribute('aria-pressed'),'false');
   await page.locator('#avatarBtn').click();await page.locator('#settingsBtn').click();
   assert.equal(await page.locator('#fullscreenBtn').isDisabled(),!supported);
   assert.match(await page.locator('#fullscreenBtn').innerText(),/^Toàn màn hình$/);
  }
  assert.deepEqual(errors,[]);await ctx.close();
  console.log('PASS actual API state / layout',width,height,{supported,entered:active});
 }
 console.log('RESULT (actual native fullscreen success vs constrained environment)',{successes,rejections,unsupported});
 if(!successes)console.warn('No native fullscreen success in this browser host; do not claim verified successful entry.');
}finally{await browser.close();}
