// Real game on disposable browser contexts; no mocked engine, saved-state
// rewrites or artificial inventory entries. Run against integrated live preview.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const url=process.argv[2];
assert(url,"Actual game URL required");
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const sizes=[
  [1608,1230,false], [1366,768,false], [390,780,true],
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
    assert(await p.locator(".bag-wallet").isVisible(),"wallet visibly at top");
    assert.match(await p.locator("#pStones").innerText(),/^\d+$/);
    const wallet=await rect(".bag-wallet"),equipment=await rect(".bag-equipped"),grid=await rect("#inventoryGrid");
    assert(wallet[1]<equipment[1]&&equipment[1]<grid[1],"wallet > equipped > bag");
    const list=p.locator("#inventoryGrid .bag-slot");
    const count=await list.count();assert(count>=1,"real starter inventory");
    assert.equal(await p.locator("#bagSlotCount").innerText(),`${count} mục`);
    assert.equal(await p.locator("#inventoryGrid .bag-slot .bag-item-name").count(),count);
    const columns=await p.locator("#inventoryGrid").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);
    assert.equal(columns,4,"four inventory display columns");
    assert.equal(await p.locator("#inventoryGrid .bag-display-cell").count(),Math.max(20,Math.ceil(count/4)*4)-count);
    assert.equal(await p.locator("#inventoryGrid .bag-display-cell:not([aria-hidden=true])").count(),0);
    const overflow=await p.locator("#panelBody").evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
    assert(overflow.scroll<=overflow.client+1,"no horizontal overflow");
    if(touch){
      for(const selector of ["#bagSearch","#bagFilters",".bag-slot","#storageManage","#bagInspectOpen"]){
        const target=selector === ".bag-slot" ? "#inventoryGrid .bag-slot:first-child" : selector;
        if(!(await p.locator(target).isVisible()))continue;
        const r=await rect(target);
        assert(r[2]>=44&&r[3]>=44,selector+" touch target");
      }
    }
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
    await list.first().click();
    assert.equal(await p.locator("#bagDetail").isVisible(),false,"summary-only selection");
    assert(await p.locator("#bagInspectOpen").isEnabled());
    await p.locator("#bagInspectOpen").click();
    assert(await p.locator("#bagDetail").isVisible());
    assert((await p.locator("#bagDetailName").innerText()).trim());
    await p.locator("#bagDetailClose").click();
    await p.locator("#bagSearch").fill("zz-no-match-0222");
    assert.equal(await list.count(),0);
    assert.equal(await p.locator("#inventoryGrid .bag-display-cell").count(),0,"no decorative cells in filtered no-match");
    assert(await p.locator(".bag-empty").isVisible());
    await p.locator("#bagReset").click();
    assert.equal(await list.count(),count);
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
