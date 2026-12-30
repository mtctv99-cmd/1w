// Actual browser on real isolated game URL; movement uses actual WASD keyboard input in touch-emulated viewport;
// pickup uses actual semantic context tap. No mocked save or API.
import {chromium} from 'playwright';import assert from 'node:assert/strict';
const url=process.argv[2];assert(url,'Actual isolated fresh game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const ctx=await browser.newContext({viewport:{width:390,height:780},isMobile:true,hasTouch:true});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
const state=()=>p.evaluate(async()=>await (await fetch('/api/state',{cache:'no-store'})).json());
async function walk(x,y){
 const held=new Set();
 try{for(let i=0;i<800;i++){const s=await state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);if(d<8)return;
  const wanted=new Set();if(Math.abs(dx)>5)wanted.add(dx>0?'d':'a');if(Math.abs(dy)>5)wanted.add(dy>0?'s':'w');
  for(const k of held)if(!wanted.has(k)){await p.keyboard.up(k);held.delete(k);}
  for(const k of wanted)if(!held.has(k)){await p.keyboard.down(k);held.add(k);}
  await p.waitForTimeout(Math.min(100,Math.max(30,d/s.traversal.speed_px_per_second*1000)));
 }assert.fail('actual keyboard route stuck');}
 finally{for(const k of held)await p.keyboard.up(k);await p.waitForTimeout(100);}
}
try{
 await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
 assert.equal(await p.locator('#journalBtn,#guideBtn,#mobileInteract').count(),0);
 // Keyboard is only a path setup, so explicitly select the real touch HUD.
 await p.locator('#avatarBtn').tap();await p.locator('#settingsBtn').tap();
 await p.locator('#settingsControlMode').selectOption('touch');await p.locator('#closePanel').tap();
 assert.equal(await p.locator('html').getAttribute('data-control'),'touch');
 // Actual clear road then actual ore location/collision, not a simulated target.
 await walk(519,281);await walk(959,281);await walk(959,180);
 await p.waitForFunction(()=>document.querySelector('#context')?.dataset.targetId==='ore_a'&&!document.querySelector('#context').hidden);
 const prompt=p.locator('#context'),r=await prompt.boundingBox();assert(r&&r.width>=44&&r.height>=44);
 assert.equal(await prompt.evaluate(e=>e.tagName),'BUTTON');assert.match(await prompt.innerText(),/Khai thác/);
 let before=(await state()).player.inventory.ore??0;await prompt.tap();await p.waitForFunction(async previous=>(await (await fetch('/api/state',{cache:'no-store'})).json()).player.inventory.ore===previous+1,before);
 await p.waitForFunction(()=>document.querySelector('#context')?.dataset.targetId!=='ore_a');
 // Actual harvested resource not actionable during cooldown; never generic button.
 await p.locator('#avatarBtn').click();await p.locator('#settingsBtn').click();await p.locator('#openJourneyBtn').click();await p.locator('#guideJournalBtn').click();
 assert(await p.locator('#logs li').count()>0);assert.match(await p.locator('#logs').innerText(),/Thu được/);await p.locator('#guideTasksBtn').click();assert(await p.locator('#guideQuestList').isVisible());await p.locator('#closePanel').click();
 await p.setViewportSize({width:568,height:320});assert.equal(await p.locator('#mobileInteract,#guideBtn,#journalBtn').count(),0);assert(await p.locator('#hudFullscreenBtn').isVisible());assert.deepEqual(errors,[]);
 console.log('PASS actual browser context tap/gather/cooldown, real journal, NPC tasks, rotate and compact HUD');
}finally{await browser.close();}
