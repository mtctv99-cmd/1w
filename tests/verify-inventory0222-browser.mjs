// Real game on disposable browser contexts; no mocked engine, saved-state
// rewrites or artificial inventory entries. Run against integrated live preview.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const url=process.argv[2];
assert(url,"Actual game URL required");
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const sizes=[
  [1358,860,false], [1358,860,true], [1608,1230,false], [1366,768,false], [390,780,true],
  [780,390,true], [320,568,true],
];
try {
  for(const [width,height,touch] of sizes){
    const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
    const p=await ctx.newPage(),errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    await p.goto(url);
    await p.waitForFunction(()=>document.querySelector("#game")?.dataset.worldClock);
    const rect=selector=>p.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
    const canvas=await rect("#game");
    await p.locator("#avatarBtn").click();await p.locator("#inventoryBtn").click();
    const panel=await rect("#panel");
    assert.deepEqual(await rect("#game"),canvas);
    assert.equal(await p.locator("#bagDetail").isVisible(),false,"no automatic selection");
    assert.equal(await p.locator(".bag-wallet,#bagInspect").count(),0,"redundant standalone cards removed");
    const coins=p.locator('#inventoryGrid [data-inv-key="item:spirit_stone"]');
    const live=await p.evaluate(async()=>await (await fetch("/api/state")).json());
    assert(await coins.isVisible(),"actual physical currency cell");
    assert.equal(await coins.locator("em").innerText(),String(Math.min(100,live.player.spirit_stones)));
    assert.equal(await p.locator('[data-inv-key="wallet:spirit_stone"]').count(),0);
    const grid=await rect("#inventoryGrid"),items=await rect(".bag-items");
    assert(await p.locator("#bagGearToggle").isVisible());assert.equal(await p.locator("#panelBody #characterGearDrawer").count(),0,"separate gear never takes grid space");
    assert.equal(await p.locator("#bagCapacityMini").count(),0,"duplicate capacity mini removed");
    const footer=await rect("#bagCapacityFooter"),workspace=await rect("#bagWorkspace");
    assert(footer[1]>=workspace[1]+workspace[3]-1,"capacity below the independent item scroller");
    const bodyRect=await rect("#panelBody");
    assert(footer[1]+footer[3]<=bodyRect[1]+bodyRect[3]+1,"footer entirely inside panel body");
    assert(await p.locator("#panelBody").evaluate(el=>el.scrollHeight<=el.clientHeight+1),"body remains bounded");
    assert(await p.locator("#bagSlotCount").isVisible(),"actual slot count visible");
    assert.equal(await p.locator("#equippedSlot").isVisible(),false,"standalone weapon card removed");
    assert.equal(await p.locator("#storageManage").isVisible(),false,"standalone storage title removed");
    const list=p.locator("#inventoryGrid .bag-slot");
    const count=await list.count();assert(count>=1,"real starter inventory");
    assert.equal(await p.locator("#bagSlotCount").innerText(),`${live.storage.used_slots} / ${live.storage.slot_capacity} ô`);
    assert.equal(live.storage.slot_capacity,10,"fresh base capacity");
    assert.equal(live.storage.weight_capacity_grams,5000);
    assert.equal(await p.locator("#inventoryGrid [data-physical-slot]").count(),live.storage.slot_capacity);
    assert.equal(count,live.storage.used_slots);
    assert.equal(await p.locator("#inventoryGrid .bag-empty-cell").count(),live.storage.slot_capacity-count);
    assert.equal(await coins.evaluate(el=>!!el.closest("#inventoryGrid")),true);
    assert.equal(await p.locator("#bagWeightCount").innerText(),`${(live.storage.used_weight_grams/1000).toLocaleString("vi",{maximumFractionDigits:3})} kg / 5 kg`);
    assert.equal(await p.locator("#inventoryGrid .bag-slot .bag-item-name").count(),count);
    const columns=await p.locator("#inventoryGrid").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);
    if(touch && width>height) {
      assert.ok(columns>=4,"compact landscape inventory columns");
      const tile=await rect("#inventoryGrid .bag-slot:first-child");assert(tile[2]>=44&&tile[2]<=64.01,"landscape tiles stay 44–64px");
    } else assert.ok(columns>=3,"responsive actual inventory columns beside rail");
    assert.equal(await p.locator("#inventoryGrid .bag-display-cell").count(),0,"no fake capacity slots");
    const overflow=await p.locator("#panelBody").evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
    assert(overflow.scroll<=overflow.client+1,"no horizontal overflow");
    if(touch){
      for(const selector of ["#bagSearch","#bagFilters",".bag-slot","#bagGearToggle"]){
        const target=selector === ".bag-slot" ? "#inventoryGrid .bag-slot:first-child" : selector;
        if(!(await p.locator(target).isVisible()))continue;
        const r=await rect(target);
        assert(r[2]>=44&&r[3]>=44,selector+" touch target");
      }
    }
    const searchBounds=await rect("#bagSearch");
    assert(searchBounds[3]<=(touch?44:24.1),"compact search");
    await coins.click();
    assert.equal(await p.locator("#bagDetailName").innerText(),"Linh thạch");
    assert((await p.locator("#bagDetailQuantity").innerText()).includes(String(live.player.spirit_stones)));
    assert.equal(await p.locator("#bagAction").isVisible(),false,"currency has no use/equip");
    assert(await p.locator("#bagDrop").isVisible(),"actual currency drop");
    if(await p.locator("#bagDrop").isEnabled()){
      await p.locator("#bagDrop").click();assert(await p.locator("#bagCoinDropCancel").isVisible());
      await p.locator("#bagCoinDropCancel").click();assert.equal(await p.locator("#bagCoinDropCancel").isVisible(),false);
    }
    assert.equal(await p.locator("#view > #bagDetail").count(),1,"detail outside scroll body");
    const detail=await rect("#bagDetail"),dock=await p.locator("#bagDetail").getAttribute("data-dock");
    assert(detail[0]>=0&&detail[1]>=0&&detail[0]+detail[2]<=width+1&&detail[1]+detail[3]<=height+1,"detail within viewport");
    if(!touch)assert.equal(dock,"left");
    if(dock==="left")assert(detail[0]+detail[2]<=panel[0],"left detail no panel overlap");
    if(dock==="overlay")assert(await p.locator("#panelBody").evaluate(el=>el.inert),"safe overlay disables covered body");
    assert.deepEqual(await rect("#panel"),panel);
    assert.deepEqual(await rect("#game"),canvas);
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("#bagDetail").isVisible(),false,"Escape closes detail only");
    assert(await p.locator("#panel").isVisible());
    assert.equal(await p.locator("#panelBody").evaluate(el=>el.inert),false);
    await p.locator("#bagGearToggle").click();
    assert.deepEqual(await rect("#bagCapacityFooter"),footer,"footer stays fixed on gear expand");
    assert(await p.locator("#panelBody").evaluate(el=>el.scrollHeight<=el.clientHeight+1),"expanded body remains bounded");
    const expandedGear=await rect("#characterGearDrawer"),expandedItems=await rect(".bag-items");
    assert.deepEqual(expandedItems,items,"expanded gear does not squeeze the item column");
    assert.deepEqual(await rect("#inventoryGrid"),grid,"drawer does not change grid geometry");
    if(await p.locator("#characterGearDrawer").getAttribute("data-dock")==="left")assert(Math.abs(expandedGear[0]+expandedGear[2]-panel[0])<=1,"side drawer flush to left");
    else assert(await p.locator("#panelBody").evaluate(el=>el.inert),"narrow overlay preserves inactive underlying body");
    const equipped=p.locator("#equippedSlot");
    if(await equipped.isVisible()){
      const name=await p.locator("#equippedName").innerText();
      await equipped.click();
      assert.equal(await p.locator("#bagDetailName").innerText(),name);
      assert.equal(await equipped.getAttribute("aria-pressed"),"true");
      const action=p.locator("#bagAction");
      if(await action.isEnabled()){
        await action.click();
        await p.waitForFunction(()=>!document.querySelector("#noEquipped").hidden);
        assert.equal(await p.locator("#noEquipped").isVisible(),true,"actual unequip");
        await action.click();
        await p.waitForFunction(()=>!document.querySelector("#equippedSlot").hidden);
        assert.equal(await p.locator("#equippedName").innerText(),name,"actual re-equip");
      }
      if(await p.locator("#bagDetailClose").isVisible())await p.locator("#bagDetailClose").click();
    }
    const manage=p.locator("#storageManage");
    if(await manage.isVisible()&&await manage.getAttribute("aria-expanded")==="false")await manage.click();
    const drop=p.locator("#storageDrop");
    if(await drop.isVisible()&&await drop.isEnabled()){
      await drop.click();
      assert(await p.locator("#storageWarning").isVisible(),"real confirmation shown");
      await p.locator("#storageCancel").click();
      assert.equal(await p.locator("#storageWarning").isVisible(),false,"cancel does not drop storage");
    }
    await p.locator("#bagGearToggle").click();
    await list.first().click();
    assert(await p.locator("#bagDetail").isVisible(),"item detail opens immediately");
    assert((await p.locator("#bagDetailName").innerText()).trim());
    await p.locator("#bagDetailClose").click();
    await p.locator("#bagSearch").fill("zz-no-match-0222");
    assert.equal(await list.count(),0);
    assert.equal(await p.locator("#bagSlotCount").innerText(),`${live.storage.used_slots} / ${live.storage.slot_capacity} ô`,"filter never changes capacity counter");
    assert.equal(await p.locator("#inventoryGrid .bag-empty-cell").count(),0,"no physical empty cells in filtered no-match");
    assert(await p.locator(".bag-empty").isVisible());
    await p.locator("#bagReset").click();
    assert.equal(await list.count(),count);
    await coins.click();
    await p.locator("#skillBtn").click();
    assert.equal(await p.locator("#bagDetail").count(),1,"one reusable detail");assert.equal(await p.locator("#bagDetail").isVisible(),false,"tab switch hides bag-owned detail");
    await p.locator("#inventoryBtn").click();
    await p.locator("#bagFilters").selectOption("material");
    await p.locator("#skillBtn").click();await p.locator("#inventoryBtn").click();
    assert.equal(await p.locator("#bagFilters").inputValue(),"all");
    assert.equal(await p.locator("#bagDetail").isVisible(),false);
    assert.deepEqual(await rect("#panel"),panel);
    assert.deepEqual(await rect("#game"),canvas);
    assert.deepEqual(errors,[]);
    await ctx.close();console.log("PASS actual inventory content",width,height,touch?"touch":"keyboard");
  }
}finally{await browser.close();}
