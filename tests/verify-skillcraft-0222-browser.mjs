// Alpha 0.22.3 reference UI; genuine hosted game/browser regression. Fresh isolated browser context per
// size. No mocked API, position teleport, inventory seed or fabricated save.
// Usage CHROMIUM_PATH=... node tests/verify-skillcraft-0222-browser.mjs http://127.0.0.1:4173
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=process.argv[2];assert(url,'Actual isolated game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const sizes=[[1366,768,false],[1608,1230,false],[320,568,true],[390,780,true],[780,390,true]];
const rect=async(p,s)=>p.locator(s).evaluate(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
const state=p=>p.evaluate(async()=>await(await fetch('/api/state',{cache:'no-store'})).json());
const text=(p,s)=>p.locator(s).innerText();
const num=(p,s)=>text(p,s).then(Number);
async function walk(p,x,y){
 const held=new Set();
 try{
  for(let i=0;i<1500;i++){
   const s=await state(p),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);
   if(d<6)return;
   const wanted=new Set();
   if(Math.abs(dx)>4)wanted.add(dx>0?'d':'a');
   if(Math.abs(dy)>4)wanted.add(dy>0?'s':'w');
   for(const k of [...held])if(!wanted.has(k)){await p.keyboard.up(k);held.delete(k);}
   for(const k of wanted)if(!held.has(k)){await p.keyboard.down(k);held.add(k);}
   await p.waitForTimeout(Math.min(100,Math.max(30,d/s.traversal.speed_px_per_second*1000)));
  }
  assert.fail('real keyboard route stuck: '+x+','+y);
 }finally{
  for(const k of held)await p.keyboard.up(k);
  await p.waitForTimeout(100);
 }
}
async function openPanel(p,tab){if(await p.locator('#panel').isHidden())await p.locator('#avatarBtn').click();await p.locator(tab).click();}
async function sections(p,touch,panelRect,canvasRect){
 for(const tab of ['#skillBtn','#craftBtn','#skillBtn']){
  await p.locator(tab).click();
  assert.deepEqual(await rect(p,'#panel'),panelRect,'same outer panel');assert.deepEqual(await rect(p,'#game'),canvasRect,'same canvas');
  const overflow=await p.locator('#panelBody').evaluate(e=>({w:e.scrollWidth-e.clientWidth,vertical:e.scrollHeight>=e.clientHeight}));
  assert(overflow.w<=1,'body must not horizontally overflow: '+overflow.w);
  assert(overflow.vertical);
  if(touch)for(const el of await p.locator('.sc-button:visible,.sc-loadout-slot select:visible,.sc-traversal .mount-option button:visible,.sc-select-row:visible,.sc-nested-tabs button:visible').all()){
   const r=await el.boundingBox();assert(r&&r.width>=44&&r.height>=44,'touch target');
  }
 }
}
try {
 for(const [w,h,touch] of sizes){
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch});
  const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
  const canvasRect=await rect(p,'#game');await openPanel(p,'#skillBtn');const panelRect=await rect(p,'#panel');
  const start=await state(p);
  await sections(p,touch,panelRect,canvasRect);
  assert.equal(await p.locator('#skillList article').count(),7);
  assert.equal(await p.locator('#skillModeTechniques').getAttribute('aria-selected'),'true');
  assert.equal(await p.locator('.sc-ref-skill-detail:visible').count(),1);
  assert(await p.locator('#skill-detail-strike').isVisible());
  const strike=start.techniques.find(t=>t.slot==='strike'&&t.weapon_id===start.player.equipped_weapon);
  assert(strike,'actual active weapon technique');
  assert.equal(await num(p,'#skill-stat-damage-strike'),strike.base_damage);
  assert.equal(await text(p,'#skill-stat-cooldown-strike'),strike.cooldown_seconds+'s');
  assert.match(await text(p,'#skill-stat-cost-strike'),new RegExp('^'+strike.cost+' '));
  assert.equal(await num(p,'#skill-xp-strike'),strike.mastery_xp);
  assert.equal(await p.locator('#skill-progress-strike').getAttribute('aria-valuenow'),String(strike.mastery_rank>=31?20:strike.mastery_xp%20));
  // Dodge is selectable with actual traversal DTO but no fabricated rank XP.
  await p.locator('#skill-select-dodge').click();
  assert.equal(await p.locator('.sc-ref-skill-detail:visible').count(),1);
  assert.equal(await p.locator('#skill-detail-strike').isVisible(),false);
  assert.equal(await p.locator('#skill-xp-dodge').isVisible(),false);
  assert.equal(await p.locator('#skill-progress-dodge').isVisible(),false);
  assert.match(await text(p,'#skill-stat-range-dodge'),new RegExp('^'+start.dodge_charge.base_distance_px+' '));
  assert(await p.locator('#skill-entry-r').getAttribute('data-learned')==='false');
  await p.locator('#skill-select-r').click();
  assert.equal(await p.locator('.sc-ref-skill-detail:visible').count(),1);
  assert.match(await text(p,'#skill-state-r'),/Chưa học/);assert.match(await text(p,'#learn-r'),/2 linh thạch/);
  await p.waitForFunction(()=>[...document.querySelectorAll('#skillList canvas')].every(c=>{const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<pixels.length;i+=4)if(pixels[i])return true;return false;}));
  // Learn actual R and validate the selected detail, authoritative currency and quick-slot option.
  await p.locator('#learn-r').click();
  await p.waitForFunction(async old=>{const s=await(await fetch('/api/state',{cache:'no-store'})).json();return s.player.spirit_stones===old-2&&s.techniques.some(t=>t.slot==='r'&&t.learned);},start.player.spirit_stones);
  assert.equal(await p.locator('#learn-r').isVisible(),false);
  const learnedR=(await state(p)).techniques.find(t=>t.slot==='r');
  assert.equal(await text(p,'#skill-state-r'),'Bậc '+learnedR.mastery_rank);
  assert.equal(await num(p,'#skill-xp-r'),learnedR.mastery_xp);
  // Nested accessible tabs react to arrows and keep a single visible pane.
  await p.locator('#skillModeTechniques').focus();
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('#skillModeLoadout').getAttribute('aria-selected'),'true');
  assert(await p.locator('#skillViewLoadout').isVisible());
  assert.equal(await p.locator('#skillViewTechniques').isVisible(),false);
  assert.equal(await p.locator('#mobileLoadout select').count(),4);
  const select=p.getByRole('combobox',{name:'Kỹ năng ô 1'});
  assert(await select.locator('option[value=r]').count());
  await select.selectOption('r');
  assert.equal(await p.getByRole('combobox',{name:'Kỹ năng ô 1'}).inputValue(),'r');
  assert.equal(await num(p,'#pSkillStones'),start.player.spirit_stones-2);
  await p.locator('#skillModeMount').click();
  assert.equal(await p.locator('#skillViewLoadout').isVisible(),false);
  assert.equal(await p.locator('#traversalOptions .mount-option').count(),start.traversal.options.length);
  assert(await p.locator('#skillViewMount').isVisible());
  if(touch)for(const el of await p.locator('.sc-nested-tabs button:visible,.sc-traversal .mount-option button:visible').all()){
   const r=await el.boundingBox();assert(r&&r.width>=44&&r.height>=44,'mount tab/target');
  }
  await p.locator('#craftBtn').click();
  assert.equal(await p.locator('#professionList button').count(),5);
  assert.equal(await p.locator('.sc-profession-detail:visible').count(),1);
  assert(await p.locator('#profession-detail-alchemy').isVisible());
  assert.equal(await num(p,'#craft-herb'),start.player.inventory.herb||0);
  assert(await p.locator('#craftPill').isDisabled());assert.match(await text(p,'#craftPillReason'),/Đến gần/);
  for(const [id,kind] of [['herbalism','herb'],['mining','ore']]){
   await p.locator('#profession-select-'+id).click();
   assert.equal(await p.locator('.sc-profession-detail:visible').count(),1);
   assert(await p.locator('#profession-detail-'+id).isVisible());
   assert.equal(await p.locator('#profession-detail-'+id+' button').count(),0,'resource profession is informational');
   assert.equal(await num(p,'#gather-count-'+kind),start.player.inventory[kind]||0);
  }
  await p.locator('#profession-select-smithing').click();
  assert.equal(await num(p,'#craft-ore'),start.player.inventory.ore||0);
  assert.equal(await num(p,'#profession-smithing'),start.player.profession_xp?.smithing||0);
  assert(await p.locator('#craft-blade').isDisabled());assert.match(await text(p,'#craftForgeReason'),/Đến gần/);
  await p.locator('#profession-select-commerce').click();assert(await p.locator('#buyPill').isDisabled());
  assert.equal(await p.locator('.sc-profession-detail:visible').count(),1);
  assert.deepEqual(await rect(p,'#panel'),panelRect);assert.deepEqual(await rect(p,'#game'),canvasRect);
  // Actual service actions at a real authored POI, not a fabricated state.
  if(w===1366){
   await p.locator('#closePanel').click();
   await walk(p,519,281);await walk(p,500,234);
   const preTrade=await state(p);await openPanel(p,'#craftBtn');await p.locator('#profession-select-commerce').click();
   await p.waitForFunction(()=>!document.querySelector('#buyPill').disabled);
   await p.locator('#buyPill').click();
   await p.waitForFunction(async pre=>{const s=await(await fetch('/api/state',{cache:'no-store'})).json();return s.player.inventory.pill===pre.pill+1&&s.player.spirit_stones===pre.stones-5;},{pill:preTrade.player.inventory.pill||0,stones:preTrade.player.spirit_stones});
   assert.equal(await p.locator('#buyPill').evaluate(b=>b.closest('.sc-craft-row').nextElementSibling.id),'craftStatus');
   await p.locator('#closePanel').click();
   await walk(p,519,281);await walk(p,936,280);await walk(p,936,216);await walk(p,959,180);
   await p.waitForFunction(()=>document.querySelector('#context')?.dataset.targetId==='ore_a'&&!document.querySelector('#context').hidden);
   await p.locator('#context').click();await p.waitForTimeout(18400);
   await p.waitForFunction(()=>document.querySelector('#context')?.dataset.targetId==='ore_a'&&!document.querySelector('#context').hidden);
   await p.locator('#context').click();
   await walk(p,936,216);await walk(p,936,280);await walk(p,900,267);await walk(p,908,247);await walk(p,908,200);
   const preCraft=await state(p);assert(preCraft.player.inventory.ore>=2);
   await openPanel(p,'#craftBtn');await p.locator('#profession-select-smithing').click();await p.waitForFunction(()=>!document.querySelector('#craft-blade').disabled);
   await p.locator('#craft-blade').click();
   await p.waitForFunction(async pre=>{const s=await(await fetch('/api/state',{cache:'no-store'})).json();return s.player.inventory.ore===pre.ore-2&&(s.player.weapons.blade||0)===pre.rank+1;},{ore:preCraft.player.inventory.ore,rank:preCraft.player.weapons.blade||0});
   assert.equal(await p.locator('#craft-blade').evaluate(b=>b.closest('.sc-craft-row').nextElementSibling.id),'craftStatus');
   assert.equal(await num(p,'#profession-smithing'),(await state(p)).player.profession_xp.smithing);
  }
  await p.locator('#closePanel').click();
  assert.deepEqual(await rect(p,'#game'),canvasRect);assert.deepEqual(errs,[]);
  console.log('PASS',w+'x'+h,'actual skill unlock, loadout, craft gates, geometry and icons');
  await ctx.close();
 }
}finally{await browser.close();}
