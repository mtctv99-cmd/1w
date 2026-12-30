// Actual game URL required. This uses Chromium touch viewport emulation, not
// a physical device and not a mock screenshot. No player save is injected.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const url=process.argv[2];assert(url,"Usage: node tests/verify-mobile-combat-layout.mjs <isolated actual game URL>");
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const overlaps=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
try{
 for(const viewport of [{width:320,height:568},{width:360,height:640},{width:390,height:780},{width:430,height:932},{width:568,height:320},{width:640,height:360},{width:780,height:390},{width:844,height:390}]){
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
   const dodge=rects.find(r=>r.id==="dodge"),mount=rects.find(r=>r.id==="mount");
   assert(primary.width>dodge.width&&primary.width>mount.width);
   const center=r=>({x:r.x+r.width/2,y:r.y+r.height/2});
   const main=center(primary),left=center(dodge),right=center(mount);
   assert(left.x<main.x&&right.x>main.x&&Math.abs(left.y-main.y)<=1&&Math.abs(right.y-main.y)<=1,"Lướt / Ngự must flank same attack center line");
   assert(Math.abs((main.x-left.x)-(right.x-main.x))<=6,"flank pair visually symmetric");
   for(const id of ["dodge","mount"]){
     const visual=await page.locator(`.skill[data-skill="${id}"]`).evaluate(el=>{
       const st=getComputedStyle(el,"::before"),b=el.getBoundingClientRect();
       return {w:parseFloat(st.width),h:parseFloat(st.height),button:b.width,radius:st.borderRadius};
     });
     assert(Math.abs(visual.w/primary.width-.5)<.02&&visual.w===visual.h&&visual.button>=44,id+" 1/2 visual face, full touch target");
     assert(visual.radius==="50%"||parseFloat(visual.radius)>=visual.w/2,id+" visual circle");
   }
   const arcBoxes=[];
   for(let i=0;i<4;i++){
     const arc=page.locator(`.skill:is([data-arc="${i}"],[data-empty-arc="${i}"]):visible`);
     assert.equal(await arc.count(),1);
     arcBoxes.push(center(await arc.boundingBox()));
   }
   assert(arcBoxes.every(a=>a.y<main.y),"outer skills above central attack");
   assert(arcBoxes.every((a,i)=>i===0||a.x>arcBoxes[i-1].x),"four positions ordered outer arc");
   assert(arcBoxes[0].y>arcBoxes[1].y&&arcBoxes[3].y>arcBoxes[2].y,"outer arc bends around attack, not horizontal row");
   assert(arcBoxes[0].x<main.x&&arcBoxes[3].x>main.x,"outer arc straddles attack");
   const qRect=rects.find(r=>r.id==="q");if(qRect)assert(primary.width>qRect.width);
   for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)
     assert(!overlaps(rects[i],rects[j]),`button overlap ${rects[i].id}/${rects[j].id}`);
   for(const selector of ["#joystick","#mobileInteract",".map-sidebar","#context","#quickItems","#hudFullscreenBtn"]){
     const loc=page.locator(selector);if(!(await loc.isVisible()))continue;
     const box=await loc.boundingBox();if(!box)continue;
     for(const r of rects)assert(!overlaps(r,box),`overlap ${r.id}/${selector}`);
   }
   if(await page.locator("#quickItemsToggle").isVisible()){
     await page.locator("#quickItemsToggle").click();
     const rail=await page.locator("#quickItems").boundingBox();
     if(rail)for(const r of rects)assert(!overlaps(r,rail),"expanded quick rail overlaps "+r.id);
     await page.locator("#quickItemsToggle").click();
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
