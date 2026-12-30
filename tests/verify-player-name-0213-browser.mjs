// Runs real isolated game URL, preferably actual exterior fixture loader.
// No mock API/state or edited game saves. Seeds only prior UI preference
// booleans to test additive local settings compatibility.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.argv[2];assert(url,'actual isolated exterior game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const prefs='1w-ui-settings-v1';
const retained={worldLabels:false,quickCast:false,keyboardAutoAim:true};
const old={minimapPosition:true,...retained};
const readPrefs=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),prefs);
const state=p=>p.evaluate(async()=>(await fetch('/api/state',{cache:'no-store'})).json());
const labelReady=p=>p.waitForFunction(()=>document.querySelector('#game')?.dataset.playerNameVisible!==undefined);
async function openSettings(p){await p.locator('#avatarBtn').click();await p.locator('#settingsBtn').click();return p.locator('[data-ui-setting="playerName"]');}
const visible=p=>p.locator('#game').getAttribute('data-player-name-visible');
const size=p=>p.locator('#game').getAttribute('data-player-name-size');
try{
 for(const [width,height,touch] of [[1608,1230,false],[1366,768,false],[390,780,true],[780,390,true]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
  await ctx.addInitScript(({prefs,old})=>{if(!localStorage.getItem(prefs))localStorage.setItem(prefs,JSON.stringify(old));},{prefs,old});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await labelReady(p);
  const initial=await state(p);assert(initial.exterior,'exterior scene required');
  const name=await p.locator('#playerName').innerText();
  assert.equal(await visible(p),'true','missing preference defaults to show');
  assert.equal(await size(p),'8');
  assert.equal(await p.locator('#pos').isVisible(),false,'legacy true must not override new default hidden');
  let toggle=await openSettings(p);assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('[data-ui-setting="worldLabels"]').getAttribute('aria-pressed'),'false');
  await toggle.click();await p.waitForFunction(()=>document.querySelector('#game')?.dataset.playerNameVisible==='false');
  assert.equal(await size(p),null);assert.equal(await p.locator('#playerName').innerText(),name,'HUD character name is independent');
  const stored=await readPrefs(p);assert.deepEqual(stored,{...retained,showMinimapCoordinates:false,playerName:false},'old independent preferences preserved; legacy coordinate preference ignored');
  const coords=p.locator('[data-ui-setting="showMinimapCoordinates"]');
  assert.equal(await coords.getAttribute('aria-pressed'),'false');
  const hiddenCard=await p.locator('.map-sidebar .mini').boundingBox();
  await coords.click();assert.equal(await p.locator('#pos').evaluate(e=>e.hidden),false);assert.match(await p.locator('#pos').innerText(),/X .*Y /);
  if(!touch){const shown=await p.locator('.map-sidebar .mini').boundingBox();assert(shown.height>hiddenCard.height,'opt-in row consumes only when visible');}
  const optedIn=await readPrefs(p);assert.deepEqual(optedIn,{...stored,showMinimapCoordinates:true});
  await p.locator('#closePanel').click();assert(await p.locator('#pos').isVisible());
  await p.reload();await labelReady(p);assert.equal(await visible(p),'false','hide is durable across real reload');assert.deepEqual(await readPrefs(p),optedIn);assert(await p.locator('#pos').isVisible(),'coordinate opt-in survives real reload');
  toggle=await openSettings(p);assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await toggle.click();await p.waitForFunction(()=>document.querySelector('#game')?.dataset.playerNameVisible==='true');
  assert.equal(await size(p),'8');
  assert.equal((await state(p)).player.name,initial.player.name);
  assert.deepEqual(await readPrefs(p),{...optedIn,playerName:true});
  await p.locator('[data-ui-setting="showMinimapCoordinates"]').click();
  assert.equal(await p.locator('#pos').isVisible(),false);
  assert.deepEqual(await readPrefs(p),{...retained,showMinimapCoordinates:false,playerName:true});
  if(!touch){
   const mini=await p.locator('.map-sidebar .mini').boundingBox(),panel=await p.locator('#panel').boundingBox();
   assert(Math.abs(panel.y-mini.y-mini.height)<1,'panel top remains actual card bottom');
   assert(Math.abs(panel.x+panel.width-mini.x-mini.width)<1);
  }
  await p.locator('#closePanel').click();
  await p.locator('#mini').click();await p.waitForFunction(()=>document.querySelector('#worldMapDialog').open);
  await p.locator('#worldMapClose').click();
  assert.deepEqual(errors,[]);
  console.log('PASS actual browser own-name preference old default/hide/reload/show, HUD identity, independent worldLabels, compact size8 and map interaction',width,height);
  await ctx.close();
 }
}finally{await browser.close();}
