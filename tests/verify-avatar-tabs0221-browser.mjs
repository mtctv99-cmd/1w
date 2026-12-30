// Playwright test of the real game with an isolated browser session per size.
// Usage: CHROMIUM_PATH=/path/to/chromium node tests/verify-avatar-tabs0221-browser.mjs URL [screenshots-dir]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const url=process.argv[2],out=process.argv[3];
assert(url,'actual game URL required');
if(out)fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const cases=[
 {w:1608,h:1230,touch:false},{w:1366,h:768,touch:false},{w:1024,h:600,touch:false},{w:800,h:480,touch:false},
 {w:320,h:568,touch:true},{w:390,h:780,touch:true},{w:640,h:360,touch:true},{w:780,h:390,touch:true}
];
const tabIds=['cultBtn','inventoryBtn','skillBtn','craftBtn','settingsBtn'];
const labels=['Tu luyện','Hành trang','Kỹ năng','Nghề nghiệp','Cài đặt'];
const near=(a,b)=>Math.abs(a-b)<1;
const overlap=(a,b)=>a.x<b.x+b.w-.5&&a.x+a.w>b.x+.5&&a.y<b.y+b.h-.5&&a.y+a.h>b.y+.5;
const read=page=>page.evaluate(()=>{
 const rect=id=>{const el=document.querySelector(id),r=el.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}};
 const body=document.querySelector('#panelBody'),panel=document.querySelector('#panel'),header=document.querySelector('.panel-head');
 const game=document.querySelector('#game'),c=game.getBoundingClientRect(),nav=document.querySelector('#characterTabs');
 return {canvas:[c.x,c.y,c.width,c.height,game.width,game.height],panel:rect('#panel'),head:rect('.panel-head'),body:rect('#panelBody'),title:rect('#panelTitle'),close:rect('#closePanel'),mini:rect('.map-sidebar .mini'),
  nav:{r:rect('#characterTabs'),scrollWidth:nav.scrollWidth,clientWidth:nav.clientWidth},
  tabs:Array.from(nav.querySelectorAll('[role=tab]'),e=>({id:e.id,r:rect('#'+e.id),selected:e.getAttribute('aria-selected'),tabindex:e.tabIndex,label:e.textContent.trim(),indicator:getComputedStyle(e).borderBottomColor,bg:getComputedStyle(e).backgroundImage})),
  overflow:[getComputedStyle(panel).overflowY,getComputedStyle(body).overflowY],bodyScroll:[body.scrollTop,body.scrollHeight,body.clientHeight],outerScroll:panel.scrollTop,bodyOverflow:body.scrollWidth-body.clientWidth,bodyLabel:body.getAttribute('aria-labelledby'),legacyTitleCount:header.querySelectorAll('.panel-title').length,focus:document.activeElement?.id};
});
function layout(s,{w,h,touch}){
  const {head,panel,body,tabs,close,title,nav}=s;
  assert(head.h<=56&&head.h>=50,'one compact 50px rail');
  assert(title.h<=1&&title.w<=1&&!s.legacyTitleCount,'no visible duplicate page title');
  assert(near(close.y,head.y)&&near(close.x+close.w,head.x+head.w),'close flush within upper-right corner');
  assert(close.w>=44&&close.h>=44,'close 44px actual hit area');
  assert(tabs.length===5&&tabs.every((t,i)=>t.label===labels[i]),'all labels preserved');
  assert(tabs.every(t=>near(t.r.y,head.y)&&t.r.h>=44&&t.r.w>=43.5),'consistent tab hit targets');
  assert(nav.scrollWidth<=nav.clientWidth+1,'all tabs in one strip');
  const hits=[...tabs.map(t=>t.r),close];
  for(let i=0;i<hits.length;i++)for(let j=i+1;j<hits.length;j++)assert(!overlap(hits[i],hits[j]),'tab/close targets never overlap');
  assert(body.y>=head.y+head.h-.5&&near(body.y+body.h,panel.y+panel.h-4),'body takes remaining panel height');
  assert(s.overflow[0]==='hidden'&&s.overflow[1]==='auto'&&s.outerScroll===0,'body-only scroll');
  assert(s.bodyOverflow<=1,'no horizontal body overflow');
  assert(panel.x>=0&&panel.y>=0&&panel.x+panel.w<=w+1&&panel.y+panel.h<=h+1,'panel in viewport');
  if(!touch&&w>=741&&h>=526){
    assert(near(panel.y,s.mini.y+s.mini.h),'panel flush below minimap');
    assert(near(panel.x+panel.w,s.mini.x+s.mini.w),'panel aligned right to minimap');
    assert(near(panel.w,Math.max(280,w/4)),'quarter desktop width');
    assert(near(panel.h,Math.min(h*2/3,h-panel.y-13)),'two-thirds desktop height');
  }
}
async function route(p,touch){
 const r=await p.locator('.panel-route').evaluate(e=>{
  const b=e.querySelector('button'),h=e.querySelector('h3'),br=b.getBoundingClientRect(),hr=h.getBoundingClientRect(),er=e.getBoundingClientRect();
  return {back:[br.width,br.height,br.right],heading:[hr.width,hr.height,hr.left,hr.right],right:er.right,overflow:e.scrollWidth-e.clientWidth};
 });
 assert(r.overflow<=1&&r.heading[0]>=45&&r.heading[1]<=28,'nested title remains readable, no one-character line/cropped overflow');
 assert(r.back[2]+2<=r.heading[2]&&r.heading[3]<=r.right+1,'back button and route title fit in same row');
 if(touch)assert(r.back[0]>=44&&r.back[1]>=44,'nested back target');
 assert((await read(p)).bodyOverflow<=1,'nested body no horizontal overflow');
}
try{
 for(const size of cases){
   const ctx=await browser.newContext({viewport:{width:size.w,height:size.h},isMobile:size.touch,hasTouch:size.touch});
   const p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
   const before=await read(p);
   await p.locator('#avatarBtn').click();await p.locator('#settingsBtn').click();
   const base=await read(p);
   layout(base,size);
   assert.deepEqual(base.canvas,before.canvas,'panel does not resize canvas');
   for(const id of tabIds){
     await p.locator('#'+id).click();
     const s=await read(p);
     layout(s,size);
     assert.deepEqual(s.panel,base.panel,'stable window geometry across tabs');
     assert.deepEqual(s.head,base.head,'identical fixed tab bar across tabs');
     assert.deepEqual(s.canvas,base.canvas,'game canvas unchanged');
     assert.equal(s.tabs.filter(t=>t.selected==='true').length,1);
     assert.equal(s.tabs.find(t=>t.selected==='true').id,id);
     assert.equal(s.tabs.find(t=>t.id===id).tabindex,0,'roving focus selected tab');
     assert.equal(s.bodyLabel,id,'tab labels actual tab content');
     const selected=s.tabs.find(t=>t.id===id);
     assert.notEqual(selected.indicator,'rgba(0, 0, 0, 0)','visible selected indicator');
     assert.equal(selected.bg,'none','no duplicate generated tab frame');
   }
   // Scroll long real settings content; fixed tab bar and corner remain in place.
   const scroller=p.locator('#panelBody');
   await scroller.evaluate(e=>e.scrollTop=e.scrollHeight);
   const down=await read(p);
   if(down.bodyScroll[1]>down.bodyScroll[2]+4)assert(down.bodyScroll[0]>0,'actual settings scrolled');
   assert.deepEqual(down.head,base.head);assert.deepEqual(down.close,base.close);assert.equal(down.outerScroll,0);
   await scroller.evaluate(e=>e.scrollTop=0);
   if(out)await p.screenshot({path:out+'/'+size.w+'x'+size.h+'-settings.png'});
   await p.locator('#openAppearanceBtn').click();
   assert.equal((await read(p)).bodyLabel,'panelTitle','nested appearance labelled accurately');
   assert(await p.locator('#appearanceBackBtn').isVisible());
   await route(p,size.touch);
   await p.locator('#appearanceBackBtn').click();
   assert.equal((await read(p)).focus,'settingsBtn');
   await p.locator('#openJourneyBtn').click();
   assert.equal((await read(p)).bodyLabel,'panelTitle','nested journey labelled accurately');
   assert(await p.locator('#guideTasks').isVisible());await route(p,size.touch);await p.locator('#guideJournalBtn').click();
   assert(await p.locator('#guideJournal').isVisible());
   await p.locator('#guideBackBtn').click();
   assert.equal((await read(p)).focus,'settingsBtn');
   await p.locator('#settingsBtn').focus();
   await p.keyboard.press('Home');assert.equal((await read(p)).focus,'cultBtn');
   await p.keyboard.press('ArrowRight');assert.equal((await read(p)).focus,'inventoryBtn');
   await p.keyboard.press('End');assert.equal((await read(p)).focus,'settingsBtn');
   await p.keyboard.press('ArrowLeft');assert.equal((await read(p)).focus,'craftBtn');
   await p.locator('#closePanel').click();
   assert.equal(await p.locator('#panel').isVisible(),false);
   assert.equal((await read(p)).focus,'game','pointer close returns to gameplay for Space dash');
   assert.deepEqual((await read(p)).canvas,before.canvas);
   await p.locator('#avatarBtn').click();await p.keyboard.press('Escape');
   assert.equal(await p.locator('#panel').isVisible(),false,'Esc closes shared panel');
   assert.equal((await read(p)).focus,'game','pointer-open Escape returns to gameplay');
   await p.locator('#avatarBtn').focus();await p.keyboard.press('Enter');
   assert.equal(await p.locator('#panel').isVisible(),true,'keyboard activation still opens avatar');
   await p.keyboard.press('Escape');
   assert.equal((await read(p)).focus,'avatarBtn','keyboard activation retains accessible focus');
   assert.deepEqual(errors,[]);
   console.log('PASS actual compact avatar tabs',size.w,size.h,size.touch?'touch':'keyboard');
   await ctx.close();
 }
}finally{await browser.close();}
