// Actual game URL required. This uses Chromium touch viewport emulation, not
// a physical device and not a mock screenshot. No player save is injected.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const url=process.argv[2];assert(url,"Usage: node tests/verify-mobile-combat-layout.mjs <isolated actual game URL>");
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
try{
 for(const viewport of [{width:390,height:780},{width:360,height:780},{width:430,height:932},{width:844,height:390},{width:640,height:360}]){
   const ctx=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2});
   const page=await ctx.newPage();
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(url);
   await page.waitForFunction(()=>document.documentElement.dataset.control==="touch"&&document.querySelector("#game")?.dataset.worldClock);
   const state=await page.evaluate(async()=>await (await fetch("/api/state",{cache:"no-store"})).json());
   const visible=await page.locator(".skill:visible").all();
   assert.equal(visible.length,7);
   assert.equal(await page.locator(".skill[data-arc]:visible,.skill[data-empty-arc]:visible").count(),4);
   assert.equal(await page.locator(".skill[data-skill=pill]").isVisible(),false);
   const rects=[];
   for(const button of visible){
     const id=await button.getAttribute("data-skill")??"empty-"+await button.getAttribute("data-empty-arc"),box=await button.boundingBox();
     assert(box&&box.width>=44&&box.height>=44,"target small: "+id);
     assert(box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,"outside safe viewport: "+id);
     rects.push({id,...box});
   }
   const primary=rects.find(r=>r.id==="strike");
   assert(primary&&primary.width>=64&&primary.height>=64);
   assert(primary.width>rects.find(r=>r.id==="dodge").width);
   const qRect=rects.find(r=>r.id==="q");if(qRect)assert(primary.width>qRect.width);
   for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)
     assert(!overlaps(rects[i],rects[j]),`button overlap ${rects[i].id}/${rects[j].id}`);
   for(const selector of ["#joystick","#mobileInteract",".map-sidebar","#context","#quickItems"]){
     const loc=page.locator(selector);if(!(await loc.isVisible()))continue;
     const box=await loc.boundingBox();if(!box)continue;
     for(const r of rects)assert(!overlaps(r,box),`overlap ${r.id}/${selector}`);
   }
   const label=await page.locator('[data-skill="strike"] span').innerText();
   const wanted=state.player.equipped_weapon==="unarmed"?"Quyền pháp":state.item_catalog.find(d=>d.id===state.player.equipped_weapon).name;
   assert.equal(label.replace(/\s+/g," "),wanted,"actual equipped weapon label");
   assert.deepEqual(errors,[]);
   console.log(`PASS visible seven actions, ${viewport.width}×${viewport.height}, primary ${primary.width}×${primary.height}, ${label}; touch targets/non-overlap`);
   await ctx.close();
 }
 const pc=await browser.newContext({viewport:{width:1366,height:768},hasTouch:false});
 const p=await pc.newPage();await p.goto(url);await p.waitForFunction(()=>document.querySelector("#game")?.dataset.worldClock);
 assert.equal(await p.locator("#joystick").isVisible(),false);
 assert.equal(await p.locator(".skillbar").evaluate(e=>getComputedStyle(e).display),"flex");
 console.log("PASS desktop belt unchanged, joystick hidden");
 await pc.close();
}finally{await browser.close();}
