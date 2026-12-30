// Real browser on an isolated game with actual engine; CDP contact and viewport
// simulation are not a physical-device orientation/multitouch test.
import assert from "node:assert/strict";
import {chromium} from "playwright";
const url=process.argv[2];assert(url,"Usage: node tests/verify-orientation-browser.mjs <actual game URL>");
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const pageContext=await browser.newContext({viewport:{width:390,height:780},isMobile:true,hasTouch:true,deviceScaleFactor:2});
const page=await pageContext.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
const state=()=>page.evaluate(async()=>await(await fetch("/api/state",{cache:"no-store"})).json());
const center=async selector=>{const b=await page.locator(selector).boundingBox();assert(b,selector);return{x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}};
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const layout=async(w,h)=>{
  const buttons=await page.locator(".skill:visible").all();assert.equal(buttons.length,7);
  assert.equal(await page.locator(".skill[data-arc]:visible,.skill[data-empty-arc]:visible").count(),4);
  const boxes=await Promise.all(buttons.map(b=>b.boundingBox()));
  for(const b of boxes)assert(b&&b.width>=44&&b.height>=44&&b.x>=0&&b.y>=0&&b.x+b.width<=w+1&&b.y+b.height<=h+1);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)assert(!overlaps(boxes[i],boxes[j]));
  for(const selector of ["#joystick","#quickItems",".map-sidebar","#context"]){
    const el=page.locator(selector);if(!await el.isVisible())continue;const box=await el.boundingBox();
    for(const b of boxes)assert(!overlaps(box,b),"combat overlap "+selector);
  }
};
try{
  await page.goto(url);await page.waitForFunction(()=>document.querySelector("#game")?.dataset.worldClock&&document.documentElement.dataset.control==="touch");
  const session=await pageContext.newCDPSession(page);
  const contacts=(type,touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
  await layout(390,780);
  let joy=await center("#joystick"),q=await center('[data-skill="q"]:visible');
  const j={id:1,x:joy.x+20,y:joy.y},k={id:2,...q};
  const before=await state();
  await contacts("touchStart",[j]);await contacts("touchStart",[j,k]);
  await contacts("touchMove",[j,{...k,x:k.x-30,y:k.y-25}]);
  await page.waitForFunction(()=>document.querySelector("#game")?.dataset.aimSlot==="q");
  await page.setViewportSize({width:780,height:390});
  await page.waitForFunction(()=>!document.querySelector("#game")?.dataset.aimSlot&&!document.querySelector("#joystick").classList.contains("engaged"));
  await contacts("touchEnd",[]);await page.waitForTimeout(650);
  let s=await state();
  assert(!s.cooldowns.slash,"rotation cannot cast");assert(s.player.qi>=before.player.qi-.01);
  const stopped=[s.player.x,s.player.y];await page.waitForTimeout(400);s=await state();
  assert(Math.hypot(s.player.x-stopped[0],s.player.y-stopped[1])<.1,"rotation clears movement");
  await layout(780,390);
  // A half-completed item tap must not survive rotation, even if the new
  // layout receives its eventual up/click.
  if(s.player.inventory.pill>0){
    await page.locator("#quickItemsToggle").tap();
    const xy=await center(".quick-item");const count=s.player.inventory.pill;
    await contacts("touchStart",[{id:3,...xy}]);await page.setViewportSize({width:390,height:780});
    await contacts("touchEnd",[]);await page.waitForTimeout(300);s=await state();
    assert.equal(s.player.inventory.pill,count,"rotation cancels item tap");
    await page.locator(".quick-item").tap();await page.waitForTimeout(450);
    assert.equal((await state()).player.inventory.pill,count-1,"fresh tap after rotation consumes exactly one");
  }
  await layout(390,780);
  await page.locator("#avatarBtn").tap();await page.locator("#settingsBtn").tap();
  const button=page.locator("#fullscreenBtn");assert(await button.isVisible());
  if(await button.isEnabled()){
    await button.tap();
    await page.waitForTimeout(250);
    const active=await page.evaluate(()=>!!document.fullscreenElement);
    if(active){assert.match(await button.innerText(),/Thoát/);await button.tap();await page.waitForTimeout(250);assert(!await page.evaluate(()=>!!document.fullscreenElement));}
    else assert.match(await page.locator("#fullscreenStatus").innerText(),/không cho|không hỗ trợ/);
  }else assert.match(await page.locator("#fullscreenStatus").innerText(),/không hỗ trợ/);
  assert.deepEqual(errors,[]);console.log("PASS real browser rotation layout, held cast and movement cancellation, quick-item tap cancellation, deliberate fullscreen (or truthful unsupported status). Physical phone not tested.");
}finally{await browser.close();}
