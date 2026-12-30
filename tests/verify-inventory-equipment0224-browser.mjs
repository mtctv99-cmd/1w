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
  assert.equal(await toggle.textContent(),"","arrow-only control");
  assert.equal(await p.locator("#gearDrawerClose").count(),0,"no duplicate close");
  assert.equal(await p.locator("#gearDrawerTitle").textContent(),"Tu vi nhân vật");
  assert.equal(await toggle.getAttribute("aria-controls"),"characterGearDrawer");
  assert.equal(await details.isVisible(),false);
  const [,,w,h]=await box("#bagGearToggle");
  assert(w>=(touch?44:26)&&h>=44,"slim global handle with touch target");
  const overlap=(a,b)=>a[0]<b[0]+b[2]-.5&&a[0]+a[2]>b[0]+.5&&a[1]<b[1]+b[3]-.5&&a[1]+a[3]>b[1]+.5;
  const handle=await box("#bagGearToggle"),tabRail=await box("#characterTabs");
  assert(!overlap(handle,await box("#panelBody")),"handle never covers body controls");
  assert(!overlap(handle,tabRail)&&!overlap(handle,await box("#closePanel")),"handle does not cover tabs or close");
  if(touch)for(const el of await p.locator("#characterTabs button").all()){
    const r=await el.boundingBox();assert(r&&r.width>=43.5&&r.height>=44,"all five tab touch targets retained");
  }
  assert.equal(await p.locator("#panelBody #bagCharacterDetails").count(),0,"gear never occupies bag body");
  await p.locator("#bagFilters").selectOption("consumable");
  const slots=p.locator("#inventoryGrid .bag-slot");
  const count=await slots.count();assert(count>=1,"real owned starter pill");
  await slots.first().click();
  const selection=await p.locator("#bagDetailName").textContent();
  await p.locator("#bagDetailClose").click();
  const gridBefore=await box("#inventoryGrid");
  const storage=await p.locator("#storageManage").getAttribute("aria-expanded");
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-expanded"),"true");
  assert.equal(await details.isVisible(),true);
  assert.equal(await p.locator(".equipment-slot:visible").count(),22,"all 22 authoritative slots");
  assert.equal(await p.locator(".equipment-slot[data-equipment-slot*=ring]:visible").count(),4,"two rings per hand");
  assert.equal(await p.locator("#gearLeftRingSlots .equipment-slot:visible").count(),2);
  assert.equal(await p.locator("#gearRightRingSlots .equipment-slot:visible").count(),2);
  assert.equal(await p.locator(".gear-side-slots .equipment-slot[data-equipment-slot*=ring]").count(),0);
  assert.equal(await p.locator(".gear-side-slots .equipment-slot[data-equipment-slot*=wrist_wrap]:visible").count(),2);
  assert.equal(await p.locator(".gear-side-slots .equipment-slot[data-equipment-slot*=bracelet]:visible").count(),2);
  assert(await p.locator("#gearClothesSlots").evaluate(el=>!!(el.compareDocumentPosition(document.querySelector(".gear-paper-doll"))&Node.DOCUMENT_POSITION_FOLLOWING)));
  assert(await p.locator(".gear-paper-doll").evaluate(el=>!!(el.compareDocumentPosition(document.querySelector("#gearPetSlot"))&Node.DOCUMENT_POSITION_FOLLOWING)));
  assert(await p.locator("#gearPetSlot").evaluate(el=>!!(el.compareDocumentPosition(document.querySelector("#gearBeltSlots"))&Node.DOCUMENT_POSITION_FOLLOWING)));
  assert.equal(await p.locator(".equipment-slot[data-equipment-slot^=belt_][data-slot-unlocked=false]:visible").count(),3,"starter belt attachments locked");
  assert.equal(await p.locator(".gear-slot-grid > :is(#gearPetSlot,#bagMountManager,#storagePanel)").count(),3,"pet, mount and storage separate");
  assert.equal(await p.locator(".gear-outfit small").innerText(),"Y phục hiển thị · Ngoại hình","outfit is cosmetic");
  assert(await p.locator(".gear-portrait").evaluate(el=>getComputedStyle(el).backgroundImage.includes("gear-portrait-alcove.png")),"original generated alcove");
  assert(await p.locator("#storageIcon").evaluate(c=>!c.hidden&&!!c.dataset.icon),"actual storage or base bag icon");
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
  assert.equal(await toggle.evaluate(el=>el===document.activeElement),true,"single arrow retains focus");
  assert.deepEqual(await box("#inventoryGrid"),gridBefore,"gear never narrows grid");
  assert.deepEqual(await box("#game"),canvas);
  assert.deepEqual(await box("#panel"),panel);
  assert(await details.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"expanded character has no horizontal overflow");
  // Direct weapon detail remains the existing real equipment action route.
  if(touch)for(const selector of ["#equippedSlot","#bagMountSummary","#storageManage"]){
    const r=await box(selector);if(await p.locator(selector).isVisible())assert(r[2]>=44&&r[3]>=44,selector+" touch target");
  }
  assert(await p.locator("#bagMountLabel").evaluate(el=>el.scrollWidth<=el.clientWidth+1),"mount label not truncated");
  if(touch&&width>height&&height<=500){
    const portrait=await box(".gear-portrait");
    assert(portrait[3]<=153.01,"compact touch-landscape portrait");
    const rail=await box(".bag-equipped"),slots=await box(".gear-paper-doll");
    assert(slots[1]<rail[1]+rail[3],"gear slots start in first fold");
  }
  const mountSummary=p.locator("#bagMountSummary");
  await mountSummary.click();
  assert(await p.locator("#bagMountManager").evaluate(el=>el.open),"actual mount management via gear slot");
  assert(await p.locator("#traversalOptions .mount-option").count()>0,"actual engine options");
  await p.locator("#storageManage").click();
  assert.equal(await p.locator("#bagMountManager").evaluate(el=>el.open),false,"one focused gear manager");
  assert(await p.locator("#storageManageBody").isVisible());
  await p.locator("#storageManage").click();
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
  const drawer=await box("#characterGearDrawer");
  for(const tab of ["#skillBtn","#cultBtn","#craftBtn","#settingsBtn","#inventoryBtn"]){await p.locator(tab).click();assert(await details.isVisible());assert.deepEqual(await box("#characterGearDrawer"),drawer);assert.deepEqual(await box("#panel"),panel);}
  assert.equal(await toggle.getAttribute("aria-expanded"),"true","retained across tabs this session");
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-expanded"),"false");
  assert.equal(await details.isVisible(),false);
  assert.equal(await toggle.evaluate(el=>el===document.activeElement),true);
  assert.deepEqual(await box("#game"),canvas);
  assert.deepEqual(await box("#panel"),panel);
  assert((await box("#bagGearToggle"))[2]<=(touch?44:34),"collapsed restores global compact handle");
  assert.deepEqual(errors,[]);
  await ctx.close();console.log("PASS actual inventory equipment disclosure",width,height,touch?"touch":"keyboard");
 }
}finally{await browser.close();}
