// Actual browser/game UI only. Pass a live isolated game URL and optional screenshot directory.
import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const url=process.argv[2],out=process.argv[3];assert(url,'actual game URL required');
if(out)fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const cases=[[1366,768,false],[1024,600,false],[320,568,true],[390,844,true],[568,320,true],[640,360,true],[780,390,true],[844,390,true]];
const overlaps=(a,b)=>a.left<b.right-.5&&a.right>b.left+.5&&a.top<b.bottom-.5&&a.bottom>b.top+.5;
try{
 for(const [width,height,touch] of cases){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.waitForFunction(()=>document.querySelector('#mini')?.dataset.localMapBounds);
  const info=await page.evaluate(()=>{
   const box=el=>{const r=el.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
   const c=document.querySelector('#mini'),f=document.querySelector('.mini-map'),card=document.querySelector('.mini'),full=document.querySelector('#hudFullscreenBtn'),portrait=document.querySelector('.char'),coords=document.querySelector('#pos'),title=document.querySelector('#zoneMini'),time=document.querySelector('#worldClock');
   const inner=box(f),canvas=box(c),style=getComputedStyle(c),frame=getComputedStyle(f,'::after');
   const isVisible=el=>!!el&&!!el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&getComputedStyle(el).display!=='none';
   const ts=getComputedStyle(title),north=document.querySelector('.mini-north');return {canvas,frame:inner,card:box(card),full:isVisible(full)?box(full):null,portrait:box(portrait),overlayBoxes:[title,time,north].map(box),overlayClicks:[title,time,north,coords].map(e=>getComputedStyle(e).pointerEvents),coord:isVisible(coords),title:isVisible(title),titleMetrics:{height:box(title).height,fontSize:parseFloat(ts.fontSize),lineHeight:parseFloat(ts.lineHeight),nowrap:ts.whiteSpace,overflow:ts.overflow,textOverflow:ts.textOverflow,fullName:title.textContent,tooltip:title.title,mapAria:c.getAttribute('aria-label')},time:isVisible(time),backing:[c.width,c.height],css:[style.width,style.height,style.maxHeight,style.marginLeft,style.marginRight],frameDisplay:frame.display,mapBounds:c.dataset.localMapBounds,skills:[...document.querySelectorAll('.skill')].filter(isVisible).map(box)};
  });
  const {canvas,frame,card,full,portrait,skills}=info;
  assert(canvas.width/frame.width>.90&&canvas.height/frame.height>.90,'minimap must fill frame');
  assert(Math.abs(canvas.width-frame.width)<1.5&&Math.abs(canvas.height-frame.height)<1.5,'no visible graphite side gutters');
  assert(Math.abs(canvas.width/canvas.height-1.5)<.03,'no aspect distortion');
  assert(Math.abs(canvas.width-card.width)<.6&&Math.abs(canvas.height-card.height)<.6&&Math.abs(canvas.top-card.top)<.6&&Math.abs(canvas.left-card.left)<.6,'map canvas fills entire card, not just inner frame');
  assert(info.overlayClicks.every(v=>v==='none'),'no overlay text steals map pointer input');
  for(const o of info.overlayBoxes)assert(o.left>=canvas.left&&o.right<=canvas.right&&o.top>=canvas.top&&o.bottom<=canvas.bottom,'all text within canvas');
  for(let a=0;a<info.overlayBoxes.length;a++)for(let b=a+1;b<info.overlayBoxes.length;b++)assert(!overlaps(info.overlayBoxes[a],info.overlayBoxes[b]),'overlay labels never overlap');
  assert.deepEqual(info.backing,[192,128]);assert.equal(info.frameDisplay,'block');
  assert(!info.coord&&info.title&&info.time,'coordinates hidden by default; retain actual map title/time');
  const tm=info.titleMetrics;
  assert(tm.fontSize<=10&&tm.nowrap==='nowrap'&&tm.overflow==='hidden'&&tm.textOverflow==='ellipsis');
  assert(tm.height<=tm.lineHeight+1,'compact map title remains exactly one line');
  assert(tm.tooltip.includes(tm.fullName)&&tm.mapAria.includes(tm.fullName),'full scene name remains accessible despite ellipsis');
  if(touch)assert(full&&full.width>=44&&full.height>=44,'retain mobile fullscreen target');
  else assert.equal(full,null,'PC fullscreen control absent');
  assert(!overlaps(card,portrait),'map card overlaps character');
  if(touch){assert(canvas.width>=44&&canvas.height>=44,'map tap target');for(const s of skills){assert(!overlaps(card,s),'map overlaps skill arc');assert(!overlaps(full,s),'fullscreen overlaps skill arc')}}
  assert(canvas.left>=0&&canvas.top>=0&&canvas.right<=width+.5&&canvas.bottom<=height+.5);
  console.log('PASS',width,height,'canvas',canvas.width.toFixed(1),canvas.height.toFixed(1),'frame',frame.width.toFixed(1),frame.height.toFixed(1),'fill',(100*canvas.width/frame.width).toFixed(1)+'%','bounds',info.mapBounds);
  if(out){await page.locator('.mini').screenshot({path:out+'/'+width+'x'+height+'-minimap.png'});await page.screenshot({path:out+'/'+width+'x'+height+'-hud.png'})}
  // Click the title itself (pointer-events:none forwards to actual minimap).
  await page.mouse.click(canvas.left+canvas.width/2,canvas.top+6);await page.waitForFunction(()=>document.querySelector('#worldMapDialog').open);await page.locator('#worldMapClose').click();await page.waitForFunction(()=>!document.querySelector('#worldMapDialog').open);
  if(!touch){
   await page.locator('#mini').focus();await page.keyboard.press('Enter');
   await page.waitForFunction(()=>document.querySelector('#worldMapDialog').open);
   await page.locator('#worldMapClose').click();
  }
  // Show real coordinate preference via the real settings tab. The overlay
  // may truncate only at the smallest view, but full text is present.
  await page.locator('#avatarBtn').click();await page.locator('#settingsBtn').click();
  const measure=()=>page.evaluate(()=>{
   const box=id=>{const r=document.querySelector(id).getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
   return {card:box('.mini'),canvas:box('#mini'),panel:box('#panel'),full:box('#hudFullscreenBtn')};
  });
  const before=await measure();
  const toggle=page.locator('[data-ui-setting="showMinimapCoordinates"]');assert.equal(await toggle.getAttribute('aria-pressed'),'false');
  await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  const opted=await page.locator('#pos').evaluate(e=>{
   const c=document.querySelector('#mini'),r=e.getBoundingClientRect(),m=c.getBoundingClientRect();
   return {rect:[r.left,r.top,r.right,r.bottom],map:[m.left,m.top,m.right,m.bottom],hidden:e.hidden,text:e.textContent,title:e.title};
  });
  assert(!opted.hidden&&opted.title===opted.text&&/^X -?\d+ · Y -?\d+/.test(opted.text),'actual full coordinate text on opt-in');
  const [l,t,r,b]=opted.rect,[ml,mt,mr,mb]=opted.map;
  assert(l>=ml&&t>=mt&&r<=mr&&b<=mb,'coordinates are internal overlay');
  const after=await measure();assert.deepEqual(after,before,'toggle does not resize map, game or panel');
  if(!touch&&width>=741&&height>=526)assert(Math.abs(after.panel[1]-after.card[1]-after.card[3])<1,'panel flush at minimap bottom');
  await page.locator('#closePanel').click();
  await page.reload();await page.waitForFunction(()=>document.querySelector('#mini')?.dataset.localMapBounds);
  assert.equal(await page.locator('#pos').evaluate(e=>e.hidden),false,'opt-in survives real reload');
  await page.locator('#avatarBtn').click();await page.locator('#settingsBtn').click();await page.locator('[data-ui-setting="showMinimapCoordinates"]').click();await page.locator('#closePanel').click();
  assert.equal(await page.locator('#pos').evaluate(e=>e.hidden),true,'opt-out returns to hidden');
  assert.deepEqual(errors,[]);await ctx.close();
 }
}finally{await browser.close()}
