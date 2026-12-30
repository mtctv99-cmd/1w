// Real isolated game URL only. Actual loaded FontFaceSet and Canvas measure
// plus all five real panel layouts after fonts settle; no mocked font API.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=process.argv[2];assert(url,'actual game URL required');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const sample='Ắ Ằ Ẳ Ẵ Ặ Ấ Ầ Ẩ Ẫ Ậ Ế Ề Ể Ễ Ệ Ố Ồ Ổ Ỗ Ộ Ớ Ờ Ở Ỡ Ợ Ứ Ừ Ử Ữ Ự Đ đ ắ ằ ẳ ẵ ặ ấ ầ ẩ ẫ ậ ế ề ể ễ ệ ố ồ ổ ỗ ộ ớ ờ ở ỡ ợ ứ ừ ử ữ ự Tu luyện · Hành trang · Kỹ năng · Nghề nghiệp · Cài đặt';
try {
 for(const [width,height,touch] of [[1608,1230,false],[1366,768,false],[320,640,true],[390,780,true],[780,390,true]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
  const p=await ctx.newPage(),fontRequests=[],errors=[];
  p.on('request',r=>{if(r.resourceType()==='font')fontRequests.push(r.url())});
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);
  const faces=await p.evaluate(async(sample)=>{
   const c=document.createElement('canvas').getContext('2d'),result=[];
   for(const family of ['1W Viet Sans','1W Viet Serif','1W Viet Mono']){
    for(const weight of [400,700]){
     const font=weight+' 20px "'+family+'"';
     const actual=await document.fonts.load(font,sample);
     c.font=font;
     const nfc=c.measureText(sample.normalize('NFC')).width,nfd=c.measureText(sample.normalize('NFD')).width;
     result.push({family,weight,loaded:actual.some(f=>f.family.replaceAll('"','')===family&&f.status==='loaded'),nfc,nfd});
    }
   }
   return result;
  },sample);
  assert(faces.length===6&&faces.every(f=>f.loaded&&f.nfc>0&&Math.abs(f.nfc-f.nfd)<1.5),JSON.stringify(faces));
  assert.match(await p.locator('body').evaluate(e=>getComputedStyle(e).fontFamily),/^["']?1W Viet Sans/);
  assert.match(await p.locator('#zoneMini').evaluate(e=>getComputedStyle(e).fontFamily),/^["']?1W Viet Sans/);
  const mini=await p.locator('#zoneMini').evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth,title:e.textContent,font:getComputedStyle(e).fontFamily,mapLabel:document.querySelector('#mini').getAttribute('aria-label'),mapTitle:document.querySelector('#mini').title}));
  assert(mini.mapLabel.includes(mini.title)&&mini.mapTitle.includes(mini.title),'full Vietnamese zone name remains accessible');
  if(mini.title==='Thanh Khê Tây Bắc Lộ')assert(mini.scroll<=mini.client+1,'full minimap title fits');
  const geom=()=>p.locator('#panel').evaluate(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
  await p.locator('#avatarBtn').click();const base=await geom();
  for(const [id,label] of [['cultBtn','Tu luyện'],['inventoryBtn','Hành trang'],['skillBtn','Kỹ năng'],['craftBtn','Nghề nghiệp'],['settingsBtn','Cài đặt']]){
   await p.locator('#'+id).click();
   assert.equal((await p.locator('#'+id).innerText()).trim(),label);
   assert.match(await p.locator('#'+id).evaluate(e=>getComputedStyle(e).fontFamily),/^["']?1W Viet Sans/);
   const panel=await p.locator('#panelBody').evaluate(e=>({ox:e.scrollWidth-e.clientWidth,outer:e.parentElement.scrollTop}));
   assert(panel.ox<=1&&panel.outer===0,'body-only scroll with loaded fonts');
   assert.deepEqual(await geom(),base,'shared fixed panel geometry');
   const tab=await p.locator('#'+id).evaluate(e=>{
    const s=e.querySelector('span'),r=document.createRange();r.selectNodeContents(s);const b=r.getBoundingClientRect(),a=e.getBoundingClientRect();
    return {above:b.top<a.top-.5,below:b.bottom>a.bottom+.5,w:e.scrollWidth-e.clientWidth};
   });
   assert(!tab.above&&!tab.below&&tab.w<=1,'tab diacritics fit fixed 50px rail: '+label);
  }
  await p.locator('#cultBtn').click();
  assert.match(await p.locator('.cultivation-hero-title h3').evaluate(e=>getComputedStyle(e).fontFamily),/^["']?1W Viet Serif/);
  await p.locator('#closePanel').click();
  await p.locator('#mini').click();
  const map=p.frameLocator('#worldMapFrame');
  await map.locator('body').waitFor({state:'visible'});
  const mapFamily=await map.locator('body').evaluate(async e=>{await e.ownerDocument.fonts.ready;return e.ownerDocument.defaultView.getComputedStyle(e).fontFamily});
  assert.match(mapFamily,/^["']?1W Viet Sans/,'atlas self-hosted font CSS');
  await p.locator('#worldMapClose').click();
  assert(fontRequests.length>0&&fontRequests.every(r=>new URL(r).origin===new URL(url).origin),'fonts load only from game origin');
  assert.deepEqual(errors,[]);
  console.log('PASS real Vietnamese font faces + NFC/NFD layout',width,height,touch?'touch':'desktop',JSON.stringify(faces));
  await ctx.close();
 }
}finally{await browser.close();}
