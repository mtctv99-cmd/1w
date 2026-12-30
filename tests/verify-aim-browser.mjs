// Run on an isolated actual game URL with the new authoritative WASM.
// No injected state or mocked API: browser input and /api/state from real engine.
// CDP touch events emulate multiple contacts; this is NOT a physical phone test.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const url=process.argv[2];
assert(url,"Usage: node tests/verify-aim-browser.mjs http://127.0.0.1:PORT/");
const browser=await chromium.launch({
 headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})
});
const gameState=page=>page.evaluate(async()=>{const r=await fetch("/api/state",{cache:"no-store"});return r.json()});
const center=async locator=>{const b=await locator.boundingBox();assert(b);return {x:b.x+b.width/2,y:b.y+b.height/2}};
const ready=async page=>{
 await page.goto(url);
 await page.waitForFunction(()=>document.querySelector("#game")?.dataset.worldClock);
 const s=await gameState(page);assert(s.cast_targets&&s.techniques.some(t=>t.cast_shape));
 return s;
};
try{
 const desktop=await browser.newContext({viewport:{width:1366,height:768}});
 const page=await desktop.newPage();const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await ready(page);
 const before=await gameState(page);
 // Existing default quickcast is manual mouse. Real WASD stays down as Q fires.
 const canvas=await center(page.locator("#game"));
 await page.mouse.move(canvas.x+90,canvas.y);
 await page.keyboard.down("d");await page.waitForTimeout(100);
 await page.keyboard.press("q");await page.waitForTimeout(350);await page.keyboard.up("d");
 let after=await gameState(page);
 assert(after.cooldowns.slash>0,"actual manual quickcast spent cooldown");
 assert(after.player.x>before.player.x+2,"actual movement persisted during quickcast");
 await page.waitForTimeout(1600);
 // Real UI settings, no localStorage edits. Disable quickcast and hold/release.
 await page.locator("#avatarBtn").click();
 await page.locator("#settingsBtn").click();
 await page.locator('[data-ui-setting="quickCast"]').click();
 await page.locator("#closePanel").click();
 await page.locator("#game").focus();
 const preCancel=await gameState(page);
 await page.keyboard.down("q");
 await page.waitForFunction(()=>document.querySelector("#game")?.dataset.aimSlot==="q");
 await page.keyboard.press("Escape");await page.keyboard.up("q");await page.waitForTimeout(150);
 after=await gameState(page);
 assert(!after.cooldowns.slash,"Escape cancels without cooldown");
 assert(after.player.qi>=preCancel.player.qi-.01,"cancel no resource spend");
 assert(!await page.locator("#aimCancel").isVisible());
 assert.deepEqual(errors,[]);
 await desktop.close();

 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const touch=await mobile.newPage();const mobileErrors=[];
 touch.on("pageerror",e=>mobileErrors.push(e.message));
 await ready(touch);
 const session=await mobile.newCDPSession(touch);
 const joystick=await center(touch.locator("#joystick"));
 const q=await center(touch.locator('[data-skill="q"]'));
 const finger1={x:Math.round(joystick.x+22),y:Math.round(joystick.y),id:1};
 const finger2={x:Math.round(q.x),y:Math.round(q.y),id:2};
 const movedFinger2={...finger2,x:finger2.x-35,y:finger2.y-28};
 const start=await gameState(touch);
 await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[finger1]});
 await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[finger1,finger2]});
 await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[finger1,movedFinger2]});
 await touch.waitForFunction(()=>document.querySelector("#game")?.dataset.aimSlot==="q");
 await touch.waitForTimeout(250);
 const moving=await gameState(touch);
 assert(moving.player.x>start.player.x+2,"joystick remains driving while aiming");
 assert(await touch.locator("#joystick").evaluate(e=>e.classList.contains("engaged")));
 // Real browser touch cancellation releases all contacts; no cast.
 await session.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
 await touch.waitForTimeout(150);
 const canceled=await gameState(touch);
 assert(!canceled.cooldowns.slash,"pointercancel cannot cast");
 assert(canceled.player.qi>=start.player.qi-.01);
 assert(!await touch.locator("#aimCancel").isVisible());
 assert(!await touch.locator("#joystick").evaluate(e=>e.classList.contains("engaged")));
 assert.deepEqual(mobileErrors,[]);
 await mobile.close();
 console.log("PASS actual browser keyboard quickcast+movement, hold/Escape and CDP two contacts/drag/cancel, real resources; phone hardware untested");
}finally{await browser.close();}
