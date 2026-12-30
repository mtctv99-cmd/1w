/** Revised village and collision migration against two actual compiled builds.
 * node tests/village_wasm_e2e.mjs <alpha-0.2.wasm> [new.wasm]
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const [previous, next = fileURLToPath(new URL("../wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm", import.meta.url))] = process.argv.slice(2);
assert(previous, "Pass actual deployed Alpha 0.2 WASM");

async function open(file, save = "") {
  const { instance } = await WebAssembly.instantiate(fs.readFileSync(file), {});
  const e = instance.exports, enc = new TextEncoder(), dec = new TextDecoder();
  const read = n => JSON.parse(dec.decode(new Uint8Array(e.memory.buffer, e.web_result_ptr(), n)));
  function invoke(fn, value) {
    const b = enc.encode(value), ptr = b.length ? e.web_alloc(b.length) : 0;
    try {
      if (b.length) new Uint8Array(e.memory.buffer, ptr, b.length).set(b);
      return read(fn(ptr, b.length));
    } finally {
      if (b.length) e.web_release(ptr, b.length);
    }
  }
  const init=invoke(e.web_init,save);assert.notEqual(init?.ok,false,init?.error);
  const api = {
    state: () => read(e.web_state()),
    world: () => read(e.web_world()),
    save: () => read(e.web_save()),
    cmd(command, ok = true) {
      const result = invoke(e.web_command, JSON.stringify(command));
      assert.equal(result.ok, ok, result.error);
      return result.state;
    },
    walk(x, y) {
      for (let i = 0; i < 500; i++) {
        const p = api.state().player, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
        if (d <= 1) {
          api.cmd({ type: "input", dx: 0, dy: 0 });
          return;
        }
        api.cmd({ type: "input", dx, dy });
        e.web_tick(Math.min(.1, d / (92 + p.realm * 7)));
      }
      const p = api.state().player;
      assert.fail(`Blocked at ${p.x},${p.y} going to ${x},${y}`);
    },
  };
  return api;
}

// Independent 4px body-clear graph against actual source and new worlds.
// A prior valid location must migrate to the nearest shared reachable
// position on the same dry bank, never arbitrarily reset to global spawn.
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function blocked(w,x,y){const r=5;return x<r||y<r||x>w.width-r||y>w.height-r||(x+r>w.river.x&&x-r<w.river.x+w.river.width&&!w.river.bridges.some(([a,b])=>y-r>a&&y+r<b))||w.buildings.some(b=>x+r>b.x+5&&x-r<b.x+b.w-5&&y+r>b.y+20&&y-r<b.y+b.h+2)||(w.trees??[]).some(t=>Math.hypot(x-t[0],y-t[1]-9)<9)||(w.props??[]).some(p=>p.block_size?Math.abs(x-p.x)<p.block_size[0]/2+r&&Math.abs(y-p.y)<p.block_size[1]/2+r:p.radius>0&&Math.hypot(x-p.x,y-p.y)<p.radius+3);}
function reachable(w,start,east){const cols=Math.ceil(w.width/4),rows=Math.ceil(w.height/4),xy=i=>[(i%cols)*4+2,Math.floor(i/cols)*4+2];const valid=p=>!blocked(w,...p)&&(east?p[0]>w.river.x+w.river.width:p[0]<w.river.x);const seg=(a,b)=>{const n=Math.max(1,Math.ceil(dist(a,b)));return Array.from({length:n+1},(_,i)=>valid([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n])).every(Boolean);};let seed=-1,nearest=Infinity;for(let i=0;i<cols*rows;i++){const p=xy(i),d=dist(p,start);if(d<=12&&d<nearest&&seg(start,p)){seed=i;nearest=d;}}assert(seed>=0,'actual free starting region');const seen=new Set([seed]),q=[seed];for(let i=0;i<q.length;i++){const k=q[i],x=k%cols,y=Math.floor(k/cols);for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]]){const u=x+dx,v=y+dy,n=v*cols+u;if(u<0||v<0||u>=cols||v>=rows||seen.has(n)||!seg(xy(k),xy(n)))continue;seen.add(n);q.push(n);}}return {seen,xy};}
const old = await open(previous);
assert(old.state().mobs.some(mob => mob.kind === "boar"), "prior runtime has the retired town threat");
assert(!old.world().buildings.some(building => building.id === "home_c"));
old.walk(519,281); old.walk(264,281); old.walk(264,83);
old.cmd({type:"save"});
const actualSave = old.save();
assert(Math.hypot(actualSave.player.x - 264, actualSave.player.y - 83) < 2);
const current = await open(next, JSON.stringify(actualSave));
const world = current.world(), initial = current.state();
assert.equal(world.id, "thanh_khe_thon");
assert.deepEqual(world.macro_position, [6300,4100]);
assert.equal(world.buildings.length, 10);
assert.deepEqual(initial.mobs.map(mob => mob.kind), ["dummy"], "the saved harmful boar stays retired");
const previousPoint=[actualSave.player.x,actualSave.player.y],now=[initial.player.x,initial.player.y];
assert(!blocked(old.world(),...previousPoint),'real old coordinate valid in original authored geometry');assert(blocked(world,...previousPoint),'same coordinate now blocked by revised footprint');
const east=previousPoint[0]>old.world().river.x+old.world().river.width;assert(east?now[0]>world.river.x+world.river.width:now[0]<world.river.x,'same dry river bank');assert(!blocked(world,...now));
const a=reachable(old.world(),previousPoint,east),b=reachable(world,east?world.spawn:[65,464],east);
const both=[...a.seen].filter(k=>b.seen.has(k)).sort((i,j)=>dist(a.xy(i),previousPoint)-dist(a.xy(j),previousPoint)||i-j);assert(both.length);
assert.deepEqual(now,a.xy(both[0]),'nearest shared reachable point in actual geometry');
const again=await open(next,JSON.stringify(current.save()));assert.deepEqual([again.state().player.x,again.state().player.y],now,'valid migrated point remains exact on reload');
for (const key of ["hp", "realm", "cultivation", "inventory", "spirit_stones"]) {
  assert.deepEqual(initial.player[key], actualSave.player[key], `relocation preserves ${key}`);
}
console.log("PASS actual Alpha 0.2 village migration: retired boar removed, blocked old position relocated, possessions retained");

const westernHerb = world.pois.find(poi => poi.kind === "herb" && poi.x < world.river.x);
assert(westernHerb, "new west-bank herb available");
function segment(w,a,b){const n=Math.ceil(dist(a,b)*2);for(let i=0;i<=n;i++){const t=n?i/n:0;if(blocked(w,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false;}return true;}
function approach(x,y){
 const w=current.world(),p=current.state().player;const a=[p.x,p.y],goal=[x,y];if(segment(w,a,goal)){current.walk(x,y);return;}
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
 let cursor=a;
 for(let i=0;i<points.length;){let j=i;while(j+1<points.length&&segment(w,cursor,points[j+1]))j++;current.walk(...points[j]);cursor=points[j];i=j+1;}
}


approach(519,281); approach(33,281); approach(33,464);
approach(westernHerb.x, westernHerb.y);
const gathered = current.cmd({type:"interact"});
assert.equal(gathered.player.inventory.herb, (initial.player.inventory.herb || 0)+1);
current.cmd({type:"interact"}, false);
assert.equal(gathered.player.hp, initial.player.hp);
console.log(`PASS village north bridge, safe west-bank harvesting and cooldown at ${westernHerb.x},${westernHerb.y}`);
