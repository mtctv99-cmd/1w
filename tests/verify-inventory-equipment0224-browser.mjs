// Verify actual released-game UI only. Each test uses a disposable browser
// context and real starter state; no mock inventory or injected appearance.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const url=process.argv[2];
assert(url,"Actual game URL required");
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const sizes=[[1597,1222,false],[1366,768,false],[390,780,true],[780,390,true],[320,568,true]];
try{
 for(const [width,height,touch] of sizes){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
  const p=await ctx.newPage();
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(url);
  await p.waitForFunction(()=>document.querySelector("#game")?.dataset.worldClock&&document.querySelector("#portrait")?.dataset.appearance);
  const name=await p.locator("#playerName").textContent();
  const appearance=await p.locator("#portrait").getAttribute("data-appearance");
  const box=sel=>p.locator(sel).evaluate(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
  const canvas=await box("#game");
  await p.locator("#avatarBtn").click();await p.locator("#inventoryBtn").click();
  const panel=await box("#panel"),toggle=p.locator("#bagGearToggle"),details=p.locator("#bagCharacterDetails");
  assert.equal(await toggle.getAttribute("aria-expanded"),"false","default collapsed");
  assert.equal(await toggle.getAttribute("aria-controls"),"bagCharacterDetails");
  assert.equal(await details.isVisible(),false);
  const [,,w,h]=await box("#bagGearToggle");
  assert(w>=(touch?44:26)&&h>=90,"slim vertical desktop rail and 44px touch target");
  const row=await box(".bag-equipped-row");
  assert(row[3]>=90&&row[2]<=(touch?44:32),"collapsed vertical rail remains compact");
  await p.locator("#bagFilters").selectOption("consumable");
  const slots=p.locator("#inventoryGrid .bag-slot");
  const count=await slots.count();assert(count>=1,"real owned starter pill");
  await slots.first().click();
  const selection=await p.locator("#bagDetailName").textContent();
  await p.locator("#bagDetailClose").click();
  const storage=await p.locator("#storageManage").getAttribute("aria-expanded");
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-expanded"),"true");
  assert.equal(await details.isVisible(),true);
  assert.equal(await p.locator("#bagCharacterName").textContent(),name);
  await p.waitForFunction(()=>document.querySelector("#bagCharacterSprite")?.dataset.appearance);
  assert.equal(await p.locator("#bagCharacterSprite").getAttribute("data-appearance"),appearance);
  assert(await p.locator("#bagCharacterSprite").evaluate(c=>{
    const pixels=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]>0)return true;
    return false;
  }),"actual sprite pixels");
  assert.equal(await p.locator("#bagFilters").inputValue(),"consumable","toggle retains filter");
  assert.equal(await slots.count(),count,"toggle retains real items");
  assert.equal(await p.locator("#inventoryGrid .bag-slot[aria-pressed=true] .bag-item-name").textContent(),selection,"toggle retains selection");
  assert((await p.locator("#bagCharacterOutfit").textContent()).trim(),"actual cosmetic outfit displayed");
  assert.equal(await p.locator("#storageManage").getAttribute("aria-expanded"),storage,"toggle leaves storage alone");
  assert.equal(await p.locator("#bagDetail").isVisible(),false,"toggle does not open item actions");
  assert.equal(await toggle.evaluate(el=>el===document.activeElement),true,"toggle focus retained");
  assert.deepEqual(await box("#game"),canvas);
  assert.deepEqual(await box("#panel"),panel);
  assert(await details.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"expanded character has no horizontal overflow");
  // Direct weapon detail remains the existing real equipment action route.
  const equipped=p.locator("#equippedSlot");
  if(await equipped.isVisible()){
   const equippedName=await p.locator("#equippedName").textContent();
   await equipped.click();assert.equal(await p.locator("#bagDetail").isVisible(),true);
   assert.equal(await p.locator("#bagDetailName").textContent(),equippedName);
   const action=p.locator("#bagAction");
   if(await action.isEnabled()){
    await action.click();await p.waitForFunction(()=>!document.querySelector("#noEquipped").hidden);
    assert.equal(await p.locator("#bagCharacterWeapon").textContent(),"Tay không","actual unequip reflected");
    await action.click();await p.waitForFunction(()=>!document.querySelector("#equippedSlot").hidden);
    assert((await p.locator("#bagCharacterWeapon").textContent()).startsWith(equippedName),"actual re-equip reflected");
   }
   await p.locator("#bagDetailClose").click();
  }
  await p.locator("#skillBtn").click();await p.locator("#inventoryBtn").click();
  assert.equal(await toggle.getAttribute("aria-expanded"),"true","retained across tabs this session");
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-expanded"),"false");
  assert.equal(await details.isVisible(),false);
  assert.equal(await toggle.evaluate(el=>el===document.activeElement),true);
  assert.deepEqual(await box("#game"),canvas);
  assert.deepEqual(await box("#panel"),panel);
  assert((await box(".bag-equipped-row"))[2]<=(touch?44:32),"collapsed restores compact rail");
  assert.deepEqual(errors,[]);
  await ctx.close();console.log("PASS actual inventory equipment disclosure",width,height,touch?"touch":"keyboard");
 }
}finally{await browser.close();}
