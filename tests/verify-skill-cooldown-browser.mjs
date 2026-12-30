// Actual browser against isolated Rust game URL. Emulated touch, not hardware.
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const url=process.argv[2];assert(url);
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
const state=p=>p.evaluate(async()=>(await fetch('/api/state',{cache:'no-store'})).json());
const sel=id=>'.skill[data-skill="'+id+'"]';
const read=async(p,id)=>p.locator(sel(id)).evaluate(e=>{
 const c=e.querySelector('.cd'),b=e.getBoundingClientRect(),r=c.getBoundingClientRect(),label=e.querySelector('span');
 return {hidden:c.hidden,text:c.textContent,gradient:getComputedStyle(c).backgroundImage,arc:c.style.getPropertyValue('--cooldown-sweep'),pointer:getComputedStyle(c).pointerEvents,box:[b.x,b.y,b.width,b.height],face:[r.x,r.y,r.width,r.height],label:label.textContent,labelZ:getComputedStyle(label).zIndex,aria:e.getAttribute('aria-label'),locked:e.classList.contains('locked'),charge:e.querySelector('.dash-charge-meter')?.hidden,display:getComputedStyle(c).display,ready:e.classList.contains('cooling')};
});
async function check(p,id,cdKey,before){
 await p.waitForFunction(id=>!document.querySelector('.skill[data-skill="'+id+'"] .cd').hidden,id);
 const s=await state(p),r=await read(p,id);assert(s.cooldowns[cdKey]>0,r);assert(r.ready&&!r.hidden&&Number(r.text)>0&&r.gradient.includes('conic-gradient')&&r.pointer==='none');assert(r.aria.includes('Hồi chiêu'));assert.deepEqual(r.box,before.box,'never change hit geometry');
 const [x,y,w,h]=r.face,[bx,by,bw,bh]=r.box;assert(x>=bx-.1&&y>=by-.1&&x+w<=bx+bw+.1&&y+h<=by+bh+.1,'face clipped within actual button');
 assert(Number.parseInt(r.labelZ)>2,'name label remains above overlay');return r;
}
try{
 for(const [w,h,mobile] of [[1366,768,false],[320,568,true],[390,780,true],[568,320,true],[780,390,true]]){
  const c=await browser.newContext({viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>document.querySelector('#game')?.dataset.worldClock);assert((await p.title()).includes('0.17.2'));
  const eBefore=await read(p,'e');assert(eBefore.hidden&&eBefore.display==='none');
  if(mobile)await p.locator(sel('e')).tap();else await p.keyboard.press('e');
  const e=await check(p,'e','guard',eBefore);assert(Number(e.text)>=1,'real guard duration visible');
  const dBefore=await read(p,'dodge');assert(dBefore.hidden);
  if(mobile){
   const cdp=await c.newCDPSession(p),b=dBefore.box,xy={x:Math.round(b[0]+b[2]/2),y:Math.round(b[1]+b[3]/2),id:1};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[xy]});await p.waitForFunction(()=>document.querySelector('#game')?.dataset.dashCharging==='true');
   let d=await read(p,'dodge');assert(d.hidden&&d.charge===false,'charge meter distinct from cooldown');
   await p.waitForTimeout(780);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{await p.keyboard.down('Space');await p.waitForFunction(()=>document.querySelector('#game')?.dataset.dashCharging==='true');assert((await read(p,'dodge')).hidden);await p.waitForTimeout(780);await p.keyboard.up('Space');}
  const d=await check(p,'dodge','dodge',dBefore);assert(d.charge===true,'charge meter hidden after actual release');
  await p.waitForFunction(()=>document.querySelector('.skill[data-skill="dodge"] .cd').hidden);
  assert(!(await state(p)).cooldowns.dodge||((await state(p)).cooldowns.dodge<.0001));assert((await read(p,'dodge')).display==='none');
  await p.waitForFunction(()=>document.querySelector('.skill[data-skill="e"] .cd').hidden);
  assert.deepEqual(errors,[]);await c.close();console.log('PASS actual cooldown browser '+w+'×'+h);
 }
}finally{await browser.close()}
