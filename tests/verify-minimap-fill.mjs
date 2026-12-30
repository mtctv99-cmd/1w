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
   const ts=getComputedStyle(title);return {canvas,frame:inner,card:box(card),full:isVisible(full)?box(full):null,portrait:box(portrait),coord:isVisible(coords),title:isVisible(title),titleMetrics:{height:box(title).height,fontSize:parseFloat(ts.fontSize),lineHeight:parseFloat(ts.lineHeight),nowrap:ts.whiteSpace,overflow:ts.overflow,textOverflow:ts.textOverflow,fullName:title.textContent,tooltip:title.title,mapAria:c.getAttribute('aria-label')},time:isVisible(time),backing:[c.width,c.height],css:[style.width,style.height,style.maxHeight,style.marginLeft,style.marginRight],frameDisplay:frame.display,mapBounds:c.dataset.localMapBounds,skills:[...document.querySelectorAll('.skill')].filter(isVisible).map(box)};
  });
  const {canvas,frame,card,full,portrait,skills}=info;
  assert(canvas.width/frame.width>.90&&canvas.height/frame.height>.90,'minimap must fill frame');
  assert(Math.abs(canvas.width-frame.width)<1.5&&Math.abs(canvas.height-frame.height)<1.5,'no visible graphite side gutters');
  assert(Math.abs(canvas.width/canvas.height-1.5)<.03,'no aspect distortion');
  assert.deepEqual(info.backing,[192,128]);assert.equal(info.frameDisplay,'block');
  assert(!info.coord&&info.title&&info.time,'coordinates hidden by default; retain actual map title/time');
  const tm=info.titleMetrics;
  assert(tm.fontSize<=10&&tm.nowrap==='nowrap'&&tm.overflow==='hidden'&&tm.textOverflow==='ellipsis');
  assert(tm.height<=tm.lineHeight+1,'compact map title remains exactly one line');
  assert(tm.tooltip.includes(tm.fullName)&&tm.mapAria.includes(tm.fullName),'full scene name remains accessible despite ellipsis');
  assert(full&&full.width>=44&&full.height>=44,'retain fullscreen target');
  assert(!overlaps(card,portrait),'map card overlaps character');
  if(touch){assert(canvas.width>=44&&canvas.height>=44,'map tap target');for(const s of skills){assert(!overlaps(card,s),'map overlaps skill arc');assert(!overlaps(full,s),'fullscreen overlaps skill arc')}}
  assert(canvas.left>=0&&canvas.top>=0&&canvas.right<=width+.5&&canvas.bottom<=height+.5);
  console.log('PASS',width,height,'canvas',canvas.width.toFixed(1),canvas.height.toFixed(1),'frame',frame.width.toFixed(1),frame.height.toFixed(1),'fill',(100*canvas.width/frame.width).toFixed(1)+'%','bounds',info.mapBounds);
  if(out){await page.locator('.mini').screenshot({path:out+'/'+width+'x'+height+'-minimap.png'});await page.screenshot({path:out+'/'+width+'x'+height+'-hud.png'})}
  await page.locator('#mini').click();await page.waitForFunction(()=>document.querySelector('#worldMapDialog').open);await page.locator('#worldMapClose').click();await page.waitForFunction(()=>!document.querySelector('#worldMapDialog').open);
  assert.deepEqual(errors,[]);await ctx.close();
 }
}finally{await browser.close()}
