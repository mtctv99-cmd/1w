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
 {w:1608,h:1230,touch:false},{w:1920,h:1080,touch:false},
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
  const canvasGeometry=()=>p.locator('#game').evaluate(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height,e.width,e.height]});
  const initialCanvas=await canvasGeometry();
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
  const desktop=!touch&&w>=741&&h>=526;
  const geometry=()=>p.locator('#panel').evaluate(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
  const shared=await geometry();
  if(desktop){
    const mini=await bbox(p.locator('.map-sidebar .mini'));
    assert(Math.abs(panel.y-(mini.y+mini.height))<1,'align live minimap card bottom');
    assert(Math.abs(panel.x+panel.width-mini.x-mini.width)<1,'same right edge');
    assert(Math.abs(panel.width-Math.max(280,w/4))<1,'normal quarter width');
    assert(Math.abs(panel.height-Math.min(h*2/3,h-mini.y-mini.height-13))<1,'normal two thirds height');
    const fs=await bbox(p.locator('#hudFullscreenBtn'));assert(!overlap(fs,panel));
  }
  for(const sel of ['#skillBtn','#inventoryBtn','#skillBtn','#inventoryBtn','#craftBtn','#cultBtn','#settingsBtn']){
    await p.locator(sel).click();await p.waitForTimeout(100);
    assert.deepEqual(await canvasGeometry(),initialCanvas,'opening/tab switching cannot resize actual canvas');
    assert.deepEqual(await geometry(),shared,'shared panel geometry across tabs');
    if(sel==='#inventoryBtn'){
      assert.equal(await p.locator('#bagDetail').isVisible(),false,'nothing auto-selected');
      const gear=p.locator('#bagGearToggle');if(await gear.getAttribute('aria-expanded')==='false')await gear.click();
      const equipped=p.locator('#equippedSlot');
      if(await equipped.isVisible()){
        const name=await p.locator('#equippedName').innerText();
        await equipped.click();assert(await p.locator('#bagDetail').isVisible(),'equipped shortcut opens matching detail even when all/search initially unchanged');
        assert.equal(await p.locator('#bagDetailName').innerText(),name);
        assert.equal(await equipped.getAttribute('aria-pressed'),'true');
        await p.locator('#bagDetailClose').click();assert.equal(await p.locator('#bagDetail').isVisible(),false);
        await equipped.click();assert(await p.locator('#bagDetail').isVisible(),'equipped detail opens again after explicit close');
        await p.locator('#bagDetailClose').click();
      }
      await p.locator('#gearDrawerClose').click();
      const first=p.locator('#inventoryGrid .bag-slot').first();assert(await first.isVisible());
      await first.click();assert(await p.locator('#bagDetail').isVisible(),'selection opens separate detail immediately');assert((await p.locator('#bagDetailName').innerText()).trim());
      await p.locator('#bagDetailClose').click();assert.equal(await p.locator('#bagDetail').isVisible(),false);
      await p.locator('#bagSearch').fill('zz-no-match-zz');assert.equal(await p.locator('#inventoryGrid .bag-slot').count(),0);
      assert(await p.locator('#bagReset').isVisible());await p.locator('#bagReset').click();assert(await first.isVisible());
      await p.locator('#bagFilters').selectOption('material');await p.locator('#skillBtn').click();await p.locator('#inventoryBtn').click();
      assert.equal(await p.locator('#bagFilters').inputValue(),'all','filter reset on reentry');
      assert.equal(await p.locator('#bagDetail').isVisible(),false);
    }
  }
  if(desktop){
    const toggle=p.locator('[data-ui-setting="showMinimapCoordinates"]');
    const originalMap=await bbox(p.locator('.map-sidebar .mini'));
    await toggle.click();await p.waitForTimeout(150);const mini=await bbox(p.locator('.map-sidebar .mini'));const changed=await bbox(p.locator('#panel'));
    assert(Math.abs(changed.y-mini.y-mini.height)<1,'coordinate overlay preserves measured minimap alignment');
    assert.deepEqual(mini,originalMap,'coordinate overlay must not resize card');
    assert.deepEqual(await geometry(),shared,'coordinate overlay must not resize panel or canvas');
    await toggle.click();await p.waitForTimeout(150);assert.deepEqual(await geometry(),shared);
  }
  await shot(p,`${w}x${h}-settings`);
  const scroller=p.locator('#panelBody');
  await scroller.evaluate(el=>el.scrollTop=el.scrollHeight);
  const scroll=await scroller.evaluate(el=>({top:el.scrollTop,max:el.scrollHeight-el.clientHeight}));
  if(scroll.max>5)assert(scroll.top>0,'actual panel scroll');
  await scroller.evaluate(el=>el.scrollTop=0);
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
