// Actual local game / WASM engine only, no mocked server or edited character.
// Usage: CHROMIUM_PATH=/path/to/chromium node tests/verify-cultsettings0222-browser.mjs REAL_GAME_URL
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url=process.argv[2];assert(url,'real game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const cases=[[1608,1230,false],[1366,768,false],[320,640,true],[390,780,true],[780,390,true]];
const prefsKey='1w-ui-settings-v1';
const state=page=>page.evaluate(async()=>(await fetch('/api/state',{cache:'no-store'})).json());
const geometry=page=>page.evaluate(()=>{
 const p=document.querySelector('#panel'),b=document.querySelector('#panelBody'),h=document.querySelector('.panel-head'),g=document.querySelector('#game');
 const r=e=>{const q=e.getBoundingClientRect();return [q.x,q.y,q.width,q.height]};
 return {panel:r(p),head:r(h),canvas:r(g),bitmap:[g.width,g.height],bodyOverflow:b.scrollWidth-b.clientWidth,outerScroll:p.scrollTop,bodyY:getComputedStyle(b).overflowY};
});
const waitState=(page,pred,arg)=>page.waitForFunction(pred,arg,{timeout:25000});
const assertTouch=async(page,selector)=>{
 for(const el of await page.locator(selector).all()){const r=await el.boundingBox();assert(r&&r.width>=43.5&&r.height>=43.5,selector+' actual touch rectangle');}
};
try{
 for(const [width,height,touch] of cases){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
  // New independent browser session, authentic player from engine. Preferences
  // are only set through the real controls below; no artificial player seed.
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
  await p.locator('#avatarBtn').click();await p.locator('#cultBtn').click();
  const old=await state(p),base=await geometry(p);
  assert.equal(await p.locator('.cultivation-realm-heading h3').innerText(),old.realm_name);
  assert.equal(await p.locator('#cultivationState').innerText(),old.player.meditating?'Đang vận công':'Chưa vận công');
  assert.equal(await p.locator('.cultivation-hero-art').count(),0,"no decorative hero image");
  assert.equal(await p.locator('#cultAptitude').innerText(),old.player.aptitude);
  assert.equal(await p.locator('#cultRoots').innerText(),old.player.roots.join(" · "));
  assert((await p.locator('#cultMethod').innerText()).includes('Mặc định'));
  const roots=await p.locator('.cultivation-profile').innerText();
  assert(roots.includes(old.player.aptitude)&&old.player.roots.every(r=>roots.includes(r)));
  assert.equal(Number(await p.locator('#cultProgressMeter').getAttribute('aria-valuemax')),old.breakthrough_need);
  assert.equal(await p.locator('#potentialRows .potential-row').count(),5);
  if(old.progression){
    assert.equal(await p.locator('#potentialAvailable').innerText(),'Còn '+old.progression.unspent_points+' điểm');
    for(const [key,value] of Object.entries(old.progression.attributes)) {
      const track=p.locator('#potentialFill-'+key);
      assert.equal(await track.locator('i').count(),old.progression.stat_cap);
      assert.equal(await track.locator('i[data-filled="true"]').count(),value);
    }
    const d=old.progression.derived;
    for(const [id,val] of [['Hp',d.max_hp],['Qi',d.max_qi],['Stamina',d.max_stamina],['Physical','+'+d.physical_bonus],['Mastery','+'+d.mastery_bonus]])
      assert.equal(await p.locator('#potentialDerived'+id).innerText(),String(val));
  }
  if(touch)await assertTouch(p,'#medBtn,#breakBtn,.potential-row button');
  assert(base.bodyOverflow<=1&&base.outerScroll===0&&base.bodyY==='auto','only body scrolls');
  // On first independent viewport exercise real in-game progression: start
  // meditation, wait for real ticks, breakthrough and allocate one point.
  if(width===1608&&old.player.realm===0&&old.player.alive&&await p.locator('#medBtn').isEnabled()){
    if(!old.player.meditating)await p.locator('#medBtn').click();
    await waitState(p,async()=>{const s=await(await fetch('/api/state')).json();return s.player.meditating});
    await p.waitForFunction(()=>document.querySelector('#cultivationState')?.textContent==='Đang vận công');
    await waitState(p,async()=>{const s=await(await fetch('/api/state')).json();return s.player.cultivation+0.001>=s.breakthrough_need});
    await p.locator('#breakBtn').click();
    await waitState(p,async previous=>(await(await fetch('/api/state')).json()).player.realm===previous+1,old.player.realm);
    const progressed=await state(p),available=progressed.progression.unspent_points;
    assert(available>old.progression.unspent_points);
    const key='constitution',score=progressed.progression.attributes[key];
    await p.locator('[data-potential="'+key+'"]').click();
    await waitState(p,async ({available,key,score})=>{const s=await(await fetch('/api/state')).json();return s.progression.unspent_points===available-1&&s.progression.attributes[key]===score+1},{available,key,score});
    const allocated=await state(p);
    await p.waitForFunction(value=>document.querySelector('#potentialAvailable')?.textContent===value,'Còn '+allocated.progression.unspent_points+' điểm');
    assert.equal(await p.locator('#potential-constitution').innerText(),allocated.progression.attributes.constitution+'/'+allocated.progression.stat_cap);
    assert.equal(await p.locator('#potentialDerivedHp').innerText(),String(allocated.progression.derived.max_hp));
    assert.equal(await p.locator('#potentialFill-constitution i[data-filled="true"]').count(),allocated.progression.attributes.constitution);
    assert.equal(await p.locator('#potentialFill-constitution i').count(),allocated.progression.stat_cap);
  }
  await p.locator('#settingsBtn').click();
  const g=await geometry(p);assert.deepEqual(g.canvas,base.canvas);assert.deepEqual(g.bitmap,base.bitmap);assert.deepEqual(g.panel,base.panel);assert.deepEqual(g.head,base.head);
  assert(g.bodyOverflow<=1&&g.outerScroll===0);
  const headings=await p.locator('.settings-group h3').allTextContents();
  assert.deepEqual(headings,['Nhân vật','Hiển thị','Điều khiển','Lưu tiến độ']);
  const before={};
  for(const key of ['showMinimapCoordinates','playerName','worldLabels','quickCast','keyboardAutoAim']){
    const b=p.locator('[data-ui-setting="'+key+'"]');
    before[key]=(await b.getAttribute('aria-pressed'))==='true';
    assert.equal(await b.innerText(),before[key]?'Bật':'Tắt');
    await b.click();assert.equal(await b.getAttribute('aria-pressed'),String(!before[key]));
    assert.equal(await b.innerText(),before[key]?'Tắt':'Bật');
  }
  if(touch)await assertTouch(p,'.settings-group .ui-setting button,#saveBtn');
  const saved=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),prefsKey);
  assert.deepEqual(saved,Object.fromEntries(Object.entries(before).map(([k,v])=>[k,!v])));
  await p.locator('#openAppearanceBtn').click();assert(await p.locator('#appearanceBackBtn').isVisible());await p.locator('#appearanceBackBtn').click();
  await p.locator('#openJourneyBtn').click();assert(await p.locator('#guideTasks').isVisible());await p.locator('#guideBackBtn').click();
  assert.equal(await p.locator('#fullscreenBtn').isVisible(),touch);
  await p.locator('#saveBtn').click();
  await p.waitForFunction(()=>document.querySelector('#manualSaveStatus')?.textContent==='Đã lưu nhân vật.');
  const beforeReload=await state(p);
  await p.reload();await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
  await p.locator('#avatarBtn').click();await p.locator('#settingsBtn').click();
  assert.deepEqual(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),prefsKey),saved);
  for(const [key,v] of Object.entries(saved))assert.equal(await p.locator('[data-ui-setting="'+key+'"]').getAttribute('aria-pressed'),String(v));
  const reloaded=await state(p);
  assert.equal(reloaded.player.realm,beforeReload.player.realm);
  assert.deepEqual(reloaded.progression.attributes,beforeReload.progression.attributes);
  await p.locator('#closePanel').click();assert.equal(await p.locator('#panel').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('PASS actual cultivation/settings controls, UI and persistence',width,height,touch?'touch':'keyboard');
  await ctx.close();
 }
}finally{await browser.close();}
