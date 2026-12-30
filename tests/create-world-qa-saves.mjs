// QA-only fixtures earned by actual commands/ticks in the exact game WASM.
// No save fields edited. Do NOT ship these disposable saves with release.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const engine=process.argv[2],out=process.argv[3];assert(engine&&out);
const readFile=fs.readFileSync(engine),enc=new TextEncoder(),dec=new TextDecoder();
async function open(){
 const {instance}=await WebAssembly.instantiate(readFile,{}),e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init);return{state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd(type,args={}){const r=call(e.web_command,JSON.stringify({type,...args}));assert(r.ok,r.error);return r.state},tick:dt=>e.web_tick(dt)};
}
function walk(g,x,y,global=false){
 for(let i=0;i<2500;i++){
  const s=g.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.2){g.cmd('input',{dx:0,dy:0});return}
  const next=g.cmd('input',{dx,dy});g.tick(Math.min(.075,d/next.traversal.speed_px_per_second));
 }
 assert.fail('actual QA route blocked '+x+','+y);
}
const route=(g,points)=>points.forEach(p=>walk(g,...p));
function advance(g,t){while(t>.00001){const dt=Math.min(.2,t);g.tick(dt);t-=dt}}
function daylight(g){
 for(let i=0;i<1400;i++){const h=g.state().world_hour;if(h>=9&&h<=15)return;g.tick(.2)}
 assert.fail('clock did not reach daylight');
}
const summaries=[];
function save(g,id){
 const s=g.state(),file=path.join(out,id+'.json');g.cmd('save');fs.writeFileSync(file,JSON.stringify(g.save()));
 summaries.push({id,world_id:s.world_id,xy:[s.player.x,s.player.y],global:s.exterior?.player_global??null,elevation:s.elevation,mode:s.traversal.mode,hour:s.world_hour,qi:s.player.qi,realm:s.player.realm});
}
fs.mkdirSync(out,{recursive:true});
let g=await open();route(g,[[519,281],[24,281]]);daylight(g);save(g,'west-seam-town');
walk(g,-24,281,true);save(g,'west-seam-road');
route(g,[[1072,416],[896,390],[720,385],[706,385]]);daylight(g);save(g,'temple-front');
route(g,[[706,344],[706,305]]);save(g,'temple-courtyard');g.cmd('interact');
assert.equal(g.state().world_id,'thanh_khe_tay_lo_tinh_quan_ground');walk(g,72,78);save(g,'temple-interior');
walk(g,72,105);g.cmd('interact');route(g,[[706,350],[720,385],[608,385],[568,354],[544,300],[508,284],[488,242]]);save(g,'lodging-front');g.cmd('interact');assert.equal(g.state().world_id,'thanh_khe_tay_lo_guest_ground');save(g,'lodging-interior');route(g,[[73,85],[73,116],[43,116],[43,129],[96,129],[96,137]]);g.cmd('interact');route(g,[[508,284],[544,300],[465,380],[448,480],[447,620]]);
daylight(g);save(g,'lake-shore');
route(g,[[448,480],[465,380],[544,300],[352,248],[336,208],[312,168],[288,120]]);
daylight(g);save(g,'ridge-on-foot');
// Real original starter character acquires four ore, two breakthroughs,
// crafts a legitimate separate flying-sword item, travels west on dry land.
g=await open();route(g,[[519,281],[959,281],[959,180]]);
for(let i=0;i<4;i++){g.cmd('interact');if(i!==3)advance(g,18.1);}
route(g,[[959,281],[855,281],[855,218]]);
for(let realm=1;realm<=2;realm++){
 g.cmd('meditate',{active:true});
 for(let i=0;i<1200&&g.state().player.cultivation+.001<g.state().breakthrough_need;i++)g.tick(.2);
 g.cmd('breakthrough');assert.equal(g.state().player.realm,realm);
}
g.cmd('craft',{recipe:'flying_sword'});g.cmd('equip_mount',{mount:'flying_sword'});
route(g,[[855,281],[24,281]]);walk(g,-24,281,true);
route(g,[[1072,416],[896,390],[720,385],[608,385],[568,354],[544,300],[352,248]]);
daylight(g);g.cmd('mount');assert.equal(g.state().traversal.mode,'flying_sword');save(g,'ridge-flight');
g.cmd('mount');route(g,[[544,300],[465,380],[448,480],[447,620]]);
daylight(g);g.cmd('mount');assert.equal(g.state().traversal.mode,'flying_sword');save(g,'lake-flight');
fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(summaries,null,2));
console.log(JSON.stringify(summaries,null,2));
