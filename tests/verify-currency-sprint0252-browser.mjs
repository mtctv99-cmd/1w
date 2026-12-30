// Use the actual native or WASM game and fresh browser, not injected game state.
// CHROMIUM_PATH=... node tests/verify-currency-sprint0252-browser.mjs ACTUAL_URL
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.argv[2];assert(url,'actual game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const state=p=>p.evaluate(async()=>await(await fetch('/api/state',{cache:'no-store'})).json());
const wait=(p,pred,arg)=>p.waitForFunction(pred,arg,{timeout:15000});
try{
 const c=await browser.newContext({viewport:{width:1358,height:860},hasTouch:false});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await wait(p,()=>document.querySelector('#game')?.dataset.worldClock);
 const initial=await state(p);
 assert.equal(initial.storage.capacity_revision,2);
 const coinDef=initial.item_catalog.find(x=>x.id==='spirit_stone');
 assert.equal(coinDef.weight_grams,5);assert.equal(coinDef.stack_limit,100);
 const run=initial.storage.slot_runs.find(x=>x.item_id==='spirit_stone');
 assert(run&&run.quantity===initial.player.spirit_stones,'one real starter balance');
 await p.locator('#avatarBtn').click();await p.locator('#inventoryBtn').click();
 assert.equal(await p.locator('[data-inv-key="wallet:spirit_stone"]').count(),0);
 const coins=p.locator('#inventoryGrid [data-inv-key^="item:spirit_stone"]');
 assert.equal(await coins.count(),run.occupied_slots);
 assert.equal(await coins.locator('em').allTextContents().then(a=>a.map(Number).reduce((x,y)=>x+y,0)),run.quantity);
 await coins.first().click();
 assert.match(await p.locator('#bagDetailWeight').innerText(),/5 g/);
 const drop=p.locator('#bagDrop');await drop.click();
 assert(await p.locator('#bagCoinDropCancel').isVisible());
 assert.equal((await state(p)).player.spirit_stones,initial.player.spirit_stones,'first click cannot drop');
 await p.locator('#bagCoinDropCancel').click();
 await drop.click();await drop.click();
 await wait(p,async old=>(await(await fetch('/api/state')).json()).player.spirit_stones===old-1,initial.player.spirit_stones);
 const dropped=await state(p);assert.equal(dropped.storage.used_weight_grams,initial.storage.used_weight_grams-5);
 assert(dropped.ground_loot.some(x=>x.payload?.stacks?.spirit_stone===1),'physical ground drop');
 await p.locator('#closePanel').click();
 // Exercise actual browser Shift evidence on a traversable ground direction.
 await p.locator('#game').focus();
 await p.keyboard.down('Shift');
 let moving=false,held='';
 for(const key of ['d','s','a','w']){
  await p.keyboard.down(key);held=key;
  try{await p.waitForFunction(()=>document.querySelector('#game')?.dataset.sprintActive==='true',null,{timeout:1500});moving=true;break;}
  catch{await p.keyboard.up(key);held='';}
 }
 assert(moving,'actual Rust sprint activated on movable ground');
 const before=await state(p);await p.waitForTimeout(300);const after=await state(p);
 assert(after.player.stamina<before.player.stamina,'real sprint stamina drain');
 await p.keyboard.up('Shift');await wait(p,()=>document.querySelector('#game')?.dataset.sprintActive==='false');
 await p.keyboard.up(held);
 await p.keyboard.down('Shift');await p.keyboard.down(held);
 await wait(p,()=>document.querySelector('#game')?.dataset.sprintActive==='true');
 await p.locator('#avatarBtn').click();
 await wait(p,()=>document.querySelector('#game')?.dataset.sprintActive==='false');
 await p.keyboard.up('Shift');await p.keyboard.up(held);
 await p.locator('#closePanel').click();
 assert.deepEqual(errors,[]);
 await c.close();
 console.log('PASS actual currency projection/drop and held Shift sprint, release/menu cancellation.');
}finally{await browser.close();}
