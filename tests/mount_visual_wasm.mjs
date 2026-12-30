// Real traversal Rust WASM commands and actual generated ImageGen PNGs on
// real Canvas2D decoder. Renderer-only acceptance, not browser gameplay.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mountPose,drawMountFrame} from '../web/mount-animation.js';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const file=process.argv[2];assert(file,'provide actual traversal engine.wasm');
const assetRoot=fs.existsSync('web/assets/mount-horse.png')?'web/assets':'assets';
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);return{state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:dt=>e.web_tick(dt)};
}
const cmd=(g,type,extra={},ok=true)=>{const r=g.cmd({type,...extra});assert.equal(r.ok,ok,r.error);return r.state};
function wait(g,t){while(t>1e-5){const d=Math.min(.1,t);g.tick(d);t-=d}}
function walk(g,x,y){
 for(let i=0;i<1500;i++){
  const s=g.state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);
  if(d<.2){cmd(g,'input',{dx:0,dy:0});return}
  cmd(g,'input',{dx,dy});g.tick(Math.min(.1,d/s.traversal.speed_px_per_second));
 }
 throw Error('actual walk stuck '+x+','+y);
}
const directions=[[0,1,'down',0],[-1,0,'left',1],[1,0,'right',2],[0,-1,'up',3]];
let rendered=0;
async function checkMount(g,mode,expectedAltitude){
 const atlas=await loadImage(assetRoot+(mode==='horse'?'/mount-horse.png':'/mount-flying-sword.png'));
 const shadow=await loadImage(assetRoot+(mode==='horse'?'/mount-horse-shadow.png':'/mount-flying-sword-shadow.png'));
 for(const [dx,dy,facing,row] of directions){
   // Face through actual accepted movement input/tick, not a forged facing.
   cmd(g,'input',{dx,dy});g.tick(.025);cmd(g,'input',{dx:0,dy:0});
   let s=g.state();assert.equal(s.traversal.mode,mode);assert.equal(s.player.facing,facing);
   assert.equal(s.traversal.altitude_px,expectedAltitude);
   const idle=mountPose(s.traversal,s.player.facing,false,0);
   assert.equal(idle.row,row);assert.equal(idle.frame,0);
   const frames=[idle];
   for(let i=0;i<3;i++){
     const before=g.state().player;
     cmd(g,'input',{dx,dy});g.tick(.02);
     s=g.state();assert.equal(s.traversal.mode,mode);
     const moving=Math.hypot(s.player.x-before.x,s.player.y-before.y)>0.1;
     assert(moving,'actual mounted character moved');
     const pose=mountPose(s.traversal,s.player.facing,moving,i*(mode==='horse'?105:125));
     assert.equal(pose.frame,i+1);assert.equal(pose.row,row);
     frames.push(pose);
   }
   cmd(g,'input',{dx:0,dy:0});
   for(const pose of frames){
      const cv=createCanvas(128,128),c=cv.getContext('2d');
      const drawn=drawMountFrame(c,atlas,shadow,pose,64,80);
      assert(drawn&&drawn.shadowDrawn);
      assert.equal(drawn.platformY,80-expectedAltitude);
      const pixels=c.getImageData(0,0,128,128).data;
      let body=0,groundShadow=0;
      for(let y=0;y<128;y++)for(let x=0;x<128;x++){
         const a=pixels[(y*128+x)*4+3];
         if(a>125&&y<78)body++;
         if(a>0&&a<150&&y>=78&&y<=87)groundShadow++;
      }
      assert(body>120&&groundShadow>8,'actual composite body and separately generated shadow were drawn');
      rendered++;
   }
 }
 // Mounted offense is not represented by fabricated game events.
 cmd(g,'cast',{slot:'strike',aim:{mode:'direction',dx:1,dy:0}},false);
 cmd(g,'dodge',{dx:1,dy:0},false);
 const saved=g.save(),restored=await open(JSON.stringify(saved));
 assert.equal(restored.state().traversal.mode,mode);
 assert.equal(restored.state().traversal.altitude_px,expectedAltitude);
 cmd(g,'mount');
 assert.equal(g.state().traversal.mode,'ground');
 assert.equal(mountPose(g.state().traversal,g.state().player.facing,true,0),null,'dismount must restore ordinary body path');
}
let g=await open();
assert.equal(mountPose(g.state().traversal,g.state().player.facing,false,0),null);
walk(g,519,281);walk(g,500,234);
cmd(g,'trade',{action:'buy_horse'});cmd(g,'equip_mount',{mount:'horse'});walk(g,519,281);cmd(g,'mount');
await checkMount(g,'horse',0);
g=await open();
walk(g,519,281);walk(g,936,280);walk(g,936,216);walk(g,959,180);
for(let i=0;i<4;i++){cmd(g,'interact');if(i!==3)wait(g,18.1)}
walk(g,936,216);walk(g,936,280);walk(g,900,267);walk(g,908,247);walk(g,908,200);
for(let realm=1;realm<=2;realm++){
 cmd(g,'meditate',{active:true});
 for(let i=0;i<1200&&g.state().player.cultivation+.001<g.state().breakthrough_need;i++)g.tick(.2);
 cmd(g,'breakthrough');assert.equal(g.state().player.realm,realm);
}
cmd(g,'learn_profession',{profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"});cmd(g,'craft',{recipe:'flying_sword'});cmd(g,'equip_mount',{mount:'flying_sword'});walk(g,908,247);walk(g,900,267);walk(g,855,281);cmd(g,'mount');
await checkMount(g,'flying_sword',16);
assert.equal(rendered,32);
console.log('PASS actual traversal WASM purchase/craft/mounted four-direction movement/dismount/reload; rendered all 32 genuine cels with real Canvas2D, actual ground/platform anchor and generated shadow; mounted cast/dash denied.');
