// Actual Rust time and scene transitions, never set clock fields or mock NPCs.
// Lighting/clock selector test; real canvas visual acceptance remains browser QA.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const lighting=await import('data:text/javascript;base64,'+
 fs.readFileSync(new URL('../web/day-night.js',import.meta.url)).toString('base64'));
const {lightAt,formatWorldClock}=lighting;
const engine=process.argv[2];assert(engine,'Provide actual current engine.wasm');
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(engine),{});
 const e=instance.exports,decoder=new TextDecoder(),encoder=new TextEncoder();
 const read=n=>JSON.parse(decoder.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,txt='')=>{const b=encoder.encode(txt),p=b.length?e.web_alloc(b.length):0;
  try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}
  finally{if(b.length)e.web_release(p,b.length)}};
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),
  cmd(c){const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error);return r.state;},
  tick(s){for(let n=0;n<Math.round(s*20);n++)e.web_tick(.05);},
  walk(x,y){for(let i=0;i<400;i++){
    const p=this.state().player,d=Math.hypot(x-p.x,y-p.y);
    if(d<.25){this.cmd({type:'input',dx:0,dy:0});return}
    this.cmd({type:'input',dx:x-p.x,dy:y-p.y});
    e.web_tick(Math.min(.1,d/(92+p.realm*7)));
   }assert.fail('Failed actual route to '+x+','+y)}
 };
}
let game=await open(),start=game.state(),last=start,previous=lightAt(start.world_hour),wraps=0;
const phases=new Set(),tasks=new Set(),dayLantern=new Set(),nightLantern=new Set();
assert.equal(start.world_day,1);assert.equal(start.world_hour,6);
for(let i=0;i<485;i++){
 game.tick(1);
 const s=game.state(), l=lightAt(s.world_hour), clock=formatWorldClock(s.world_day,s.world_hour);
 phases.add(l.phase);for(const n of s.village_life?.residents??s.npcs??[])tasks.add(n.task||n.activity);
 assert(clock.full.startsWith('Ngày '+s.world_day));
 assert.match(clock.full,/\d{2}:\d{2}$/);
 assert(s.world_hour>=0&&s.world_hour<24);assert(l.opacity>=0&&l.opacity<.5);
 assert(Math.abs(l.opacity-previous.opacity)<.08,'ambient must blend smoothly');
 if(l.phase==='day'&&s.world_hour>=8&&s.world_hour<=16)dayLantern.add(l.lantern);
 if(l.phase==='night'&&s.world_hour<4)nightLantern.add(l.lantern);
 if(s.world_hour<last.world_hour){assert.equal(s.world_day,last.world_day+1);wraps++}
 else assert.equal(s.world_day,last.world_day);
 if(i===200){
  const before=game.state();game=await open(JSON.stringify(game.save()));
  assert.equal(game.state().world_day,before.world_day);assert.equal(game.state().world_hour,before.world_hour);
  assert.deepEqual(lightAt(game.state().world_hour),lightAt(before.world_hour));
 }
 previous=l;last=s;
}
assert.equal(wraps,2);assert.deepEqual([...phases].sort(),['dawn','day','dusk','night']);
assert.deepEqual([...dayLantern],[0]);assert.deepEqual([...nightLantern],[1]);
assert(tasks.has('sleeping')); // real schedule uses same authoritative clock
// New actual character, wait via engine ticks to night, walk into actual tea house.
game=await open();game.tick(160);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function blocked(w,x,y){
 const r=5;
 if(x<r||x>w.width-r||y<r||y>w.height-r)return true;
 if(w.interior){const [a,b,c,d]=w.interior.floor_bounds;if(x-r<a||x+r>a+c||y-r<b||y+r>b+d)return true;}
 if(x+r>w.river.x&&x-r<w.river.x+w.river.width&&!w.river.bridges.some(([lo,hi])=>y-r>lo&&y+r<hi))return true;
 if(w.buildings.some(b=>x+r>b.x+5&&x-r<b.x+b.w-5&&y+r>b.y+20&&y-r<b.y+b.h+2))return true;
 if(w.trees.some(t=>Math.hypot(x-t[0],y-t[1]-9)<9))return true;
 return w.props.some(p=>p.block_size
 ?Math.abs(x-p.x)<p.block_size[0]/2+r&&Math.abs(y-p.y)<p.block_size[1]/2+r
 :p.radius>0&&Math.hypot(x-p.x,y-p.y)<p.radius+3);
}
function segment(w,a,b){const n=Math.ceil(dist(a,b)*2);for(let i=0;i<=n;i++){const t=n?i/n:0;if(blocked(w,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false;}return true;}
function approach(x,y){
 const w=game.world(),p=game.state().player;const a=[p.x,p.y],goal=[x,y];if(segment(w,a,goal)){game.walk(x,y);return;}
 const step=4,cols=Math.ceil(w.width/step),rows=Math.ceil(w.height/step);
 const at=k=>[k%cols*step+2,Math.floor(k/cols)*step+2];
 function closest(p){let best=null;const cx=Math.floor(p[0]/step),cy=Math.floor(p[1]/step);for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const x=cx+i,y=cy+j;if(x<0||x>=cols||y<0||y>=rows)continue;const k=y*cols+x,q=at(k);if(segment(w,p,q)&&(!best||dist(p,q)<best.d))best={k,d:dist(p,q)};}assert(best,"No nearby free cell");return best.k;}
 const start=closest(a),end=closest(goal),parent=new Map([[start,null]]),queue=[start];
 for(let j=0;j<queue.length&&!parent.has(end);j++){
  const k=queue[j],x=k%cols,y=Math.floor(k/cols);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,n=v*cols+u;if(u<0||u>=cols||v<0||v>=rows||parent.has(n)||!segment(w,at(k),at(n)))continue;parent.set(n,k);queue.push(n);}
 }
 assert(parent.has(end),"No real authored route to "+x+","+y);
 const points=[goal];for(let k=end;k!==null;k=parent.get(k))points.push(at(k));points.reverse();
 let current=a;
 for(let i=0;i<points.length;){let j=i;while(j+1<points.length&&segment(w,current,points[j+1]))j++;game.walk(...points[j]);current=points[j];i=j+1;}
}

const poi=id=>{const p=game.world().pois.find(p=>p.id===id);assert(p,id);return p;};
const go=id=>{const p=poi(id);approach(p.x,p.y);return p;};


go("tea_entrance");
const outside=game.state();assert.equal(lightAt(outside.world_hour).phase,'night');
game.cmd({type:'interact'});const inside=game.state();
assert.equal(inside.world_id,'thanh_khe_tea_ground');assert(game.world().interior);
assert.equal(inside.world_day,outside.world_day);assert.equal(inside.world_hour,outside.world_hour);
const indoor=lightAt(inside.world_hour,true),outdoor=lightAt(inside.world_hour,false);
assert(indoor.opacity<.12);assert(outdoor.opacity>.35);assert.equal(indoor.shadow,0);
assert.equal(indoor.lantern,0);
console.log(JSON.stringify({actualWasm:true,wraps,phases:[...phases],tasks:[...tasks],saveClockPreserved:true,nightInterior:{hour:inside.world_hour,outside:outdoor.opacity,inside:indoor.opacity}}));
