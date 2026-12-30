// Actual isolated game URL, actual Rust state and generated DOM/canvas draw
// diagnostics. Viewport/touch emulation is not physical device certification.
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const url=process.argv[2];assert(url,'Isolated actual game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const state=p=>p.evaluate(async()=>(await fetch('/api/state',{cache:'no-store'})).json());
async function openPanel(p){await p.locator('#avatarBtn').click();await p.locator('#settingsBtn').click();await p.locator('#openAppearanceBtn').click();await p.waitForSelector('#appearancePreview');}
async function selected(p,id){await p.waitForFunction(id=>document.querySelector('#game')?.dataset.playerAppearance===id&&document.querySelector('#portrait')?.dataset.appearance===id,id);assert.equal((await state(p)).player.appearance.preset_id,id);}
async function selectPreview(p,preset){await p.locator('[data-appearance-id="'+preset.id+'"]').click();await p.waitForFunction(id=>document.querySelector('#appearancePreview')?.dataset.appearance===id,preset.id);}
async function filter(p,preset){
 // Every cascade exposes only actual complete compatible combinations.
 await p.locator('#appearanceSex').selectOption(preset.sex);
 await p.locator('#appearanceAge').selectOption(preset.age_style);
 await p.locator('#appearanceHair').selectOption(preset.hair_id);
 await p.locator('#appearanceOutfit').selectOption(preset.outfit_id);
 const rows=await p.locator('[data-appearance-id]').evaluateAll(a=>a.map(e=>e.dataset.appearanceId));
 assert(rows.includes(preset.id));
 const expected=(await state(p)).appearance_catalog.filter(x=>x.sex===preset.sex&&x.age_style===preset.age_style&&x.hair_id===preset.hair_id&&x.outfit_id===preset.outfit_id).map(x=>x.id);
 assert.deepEqual(rows.sort(),expected.sort());
}
try{
 for(const [w,h,touch] of [[1366,768,false],[390,780,true],[780,390,true]]){
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
  const start=await state(p),catalog=start.appearance_catalog;assert(catalog.length>=4);
  const alternate=catalog.find(x=>x.id!==start.player.appearance.preset_id);
  await openPanel(p);await filter(p,alternate);await selectPreview(p,alternate);
  assert.equal((await state(p)).player.appearance.preset_id,start.player.appearance.preset_id,'preview does not mutate');
  await p.locator('#closePanel').click();await selected(p,start.player.appearance.preset_id);
  // Select each actual identity, including the original default, young and
  // elder. Each applied portrait/body must stay selected after reload.
  for(const preset of [...catalog.filter(x=>x.id!==start.player.appearance.preset_id),catalog.find(x=>x.id===start.player.appearance.preset_id)]){
   await openPanel(p);await filter(p,preset);await selectPreview(p,preset);
   let bounds=await p.locator('#appearanceApplyBtn').boundingBox();assert(bounds&&bounds.width>=44&&bounds.height>=44);
   await p.locator('#appearanceApplyBtn').click();await p.waitForFunction(id=>document.querySelector('#portrait')?.dataset.appearance===id,preset.id);
   await p.locator('#closePanel').click();await selected(p,preset.id);
   const s=await state(p);for(const k of ['realm','cultivation','inventory','roots','spirit_stones','weapons','learned_skills'])assert.deepEqual(s.player[k],start.player[k],k);
   await p.reload();await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);await selected(p,preset.id);
   assert.equal(await p.locator('#game').getAttribute('data-player-body-asset'),preset.art.walk);
  }
  const final=(await state(p)).player;
  if(!touch){await p.keyboard.down('d');await p.waitForTimeout(120);await p.keyboard.up('d');assert((await state(p)).player.x>final.x);await p.keyboard.press('q');}
  else {await p.locator('[data-skill="e"]').tap();}
  await selected(p,final.appearance.preset_id);assert.deepEqual(errors,[]);await c.close();console.log('PASS actual all-four preview/cancel/apply/persist/portrait/body '+w+'×'+h);
 }
}finally{await browser.close()}
