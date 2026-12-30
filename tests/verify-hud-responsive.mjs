// Actual browser+engine UI only; no mock state or injected saves. Run against
// isolated live build with Chromium installed: CHROMIUM_PATH=... node
// tests/verify-hud-responsive.mjs http://127.0.0.1:4173 screenshots-directory
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const url=process.argv[2],out=process.argv[3];
assert(url,'Actual game URL required');
if(out)fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const sizes=[
 {w:1366,h:768,touch:false},{w:1024,h:600,touch:false},{w:800,h:480,touch:false},
 {w:320,h:568,touch:true},{w:360,h:640,touch:true},{w:390,h:780,touch:true},
 {w:430,h:932,touch:true},{w:568,h:320,touch:true},{w:640,h:360,touch:true},{w:780,h:390,touch:true},{w:844,h:390,touch:true}
];
const overlap=(a,b)=>a&&b&&a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const bbox=async(loc)=>await loc.isVisible()?loc.boundingBox():null;
async function shot(p,name){if(out)await p.screenshot({path:out+'/'+name+'.png',animations:'disabled'});}
try {
 for(const {w,h,touch} of sizes){
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});
  const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
  assert.equal(await p.locator('html').getAttribute('data-control'),touch?'touch':'keyboard');
  assert.equal(await p.locator('.zone-badge,#journalBtn,#guideBtn,#mobileInteract').count(),0,'redundant playfield DOM removed');
  const avatar=await bbox(p.locator('#avatarBtn')),map=await bbox(p.locator('.map-sidebar')),char=await bbox(p.locator('.char'));
  assert(avatar&&map&&char&&!overlap(char,map),'avatar and map overlap');
  const minibox=await bbox(p.locator('#mini'));
  if(touch){
   assert(avatar.width>=44&&avatar.height>=44,'avatar target');
   assert(minibox.width>=44&&minibox.height>=44,'minimap target');
   for(const id of ['#hudFullscreenBtn']){
    const a=await bbox(p.locator(id));assert(a&&a.width>=44&&a.height>=44,id+' tap target');
   }
   if(w>h&&h<=360){
    assert(map.y+map.height<=132+(h-320),'short landscape compact map does not reserve combat space');
    const intrinsic=await p.locator('#mini').evaluate(e=>e.width/e.height);assert(Math.abs(minibox.width/minibox.height-intrinsic)<.04,'minimap canvas intrinsic aspect retained');
    assert((await bbox(p.locator('#hudFullscreenBtn'))).height>=44,'short landscape keeps fullscreen target');
   }
   const skills=await p.locator('.skill:visible').all(),rects=[];
   for(const s of skills){const b=await bbox(s);assert(b&&b.width>=44&&b.height>=44,'skill target');rects.push(b);}
   assert.equal(skills.length,7,'4 arc + primary + dodge + mount');
   for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)assert(!overlap(rects[i],rects[j]),'skill overlap');
   for(const sel of ['#joystick','#context','.map-sidebar','#hudFullscreenBtn']){
    const b=await bbox(p.locator(sel));for(const a of rects)assert(!overlap(a,b),'combat overlaps '+sel);
   }
  }else assert.equal(await p.locator('#joystick').isVisible(),false);
  await shot(p,`${w}x${h}-hud`);
  if(await p.locator('#quickItemsToggle').isVisible()){
   await p.locator('#quickItemsToggle').click();
   if(touch)for(const i of await p.locator('.quick-item:visible').all()){const r=await bbox(i);assert(r.width>=44&&r.height>=44,'quick item target');}
   await shot(p,`${w}x${h}-quick`);await p.locator('#quickItemsToggle').click();
  }
  const context=await bbox(p.locator('#context'));
  if(context){assert(context.width>=44&&context.height>=44,'available context target');assert(await p.locator('#context').getAttribute('data-target-id'));}
  await p.locator('#avatarBtn').click();
  if(touch||w<=740||h<=525){
   for(const s of ['.char','.map-sidebar','.action-belt','.quick-items'])assert.equal(await p.locator(s).isVisible(),false,'covered '+s+' must not receive tap');
  }
  await p.locator('#settingsBtn').click();
  const panel=await bbox(p.locator('#panel')),head=await bbox(p.locator('.panel-head'));
  assert(panel&&head);
  if(touch||w<=740||h<=525){
   assert(panel.height>=h-30,'open panel uses actual safe height');
   assert(panel.y+panel.height-head.y-head.height>=105,'readable panel body after sticky header');
  }
  await shot(p,`${w}x${h}-settings`);
  await p.locator('#panel').evaluate(el=>el.scrollTop=el.scrollHeight);
  const scroll=await p.locator('#panel').evaluate(el=>({top:el.scrollTop,max:el.scrollHeight-el.clientHeight}));
  if(scroll.max>5)assert(scroll.top>0,'actual panel scroll');
  await p.locator('#panel').evaluate(el=>el.scrollTop=0);
  await p.locator('#openJourneyBtn').click();
  assert.equal(await p.locator('#guideTasks').isVisible(),true,'actual NPC tasks remain accessible');
  for(const id of ['#guideTasksBtn','#guideJournalBtn','#guideControlsBtn']){
    const a=await bbox(p.locator(id));assert(a&&a.height>=44&&a.width>=44,id+' subpage target');
  }
  await p.locator('#guideJournalBtn').click();
  const journal=await bbox(p.locator('#guideJournal')),logs=await bbox(p.locator('#logs'));
  assert(journal&&logs&&logs.height>=12,'journal readable in panel');
  assert.equal(await p.locator('.map-sidebar #logs').count(),0,'not separate floating HUD');
  await shot(p,`${w}x${h}-journal`);
  await p.locator('#guideControlsBtn').click();await shot(p,`${w}x${h}-guide`);
  await p.locator('#closePanel').click();
  assert.equal(await p.locator('#avatarBtn').isVisible(),true,'HUD restores');
  assert.equal(await p.locator('#avatarBtn').evaluate(el=>el===document.activeElement),true,'focus restores avatar');
  if(!touch){await p.keyboard.press('h');assert.equal(await p.locator('#guideControls').isVisible(),true);await p.keyboard.press('l');assert.equal(await p.locator('#guideJournal').isVisible(),true);await p.locator('#closePanel').click();}
  await p.locator('#mini').click();
  const dialog=await bbox(p.locator('#worldMapDialog'));
  assert(dialog&&dialog.x>=0&&dialog.y>=0&&dialog.x+dialog.width<=w+1&&dialog.y+dialog.height<=h+1,'map stays in viewport');
  await shot(p,`${w}x${h}-map`);await p.locator('#worldMapClose').click();
  assert.deepEqual(errors,[]);
  await ctx.close();console.log('PASS actual responsive HUD',w,h,touch?'touch':'keyboard');
 }
}finally{await browser.close();}
