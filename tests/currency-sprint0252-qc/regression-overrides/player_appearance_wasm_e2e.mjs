import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Actual old/current Rust WASM commands and real generated atlas Canvas2D cels.
// No mock engine, authored fake save, or guessed identity fallback.
import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
import {appearanceDimensions,appearanceWalk,validAppearancePreset} from '../web/appearance.js';
import {mountPose,drawMountFrame} from '../web/mount-animation.js';
import {playerPosture} from '../web/player-posture.js';
import {SwordStrikeClock} from '../web/player-strike-animation.js';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const [file,prior]=process.argv.slice(2);assert(file&&prior,'actual new and old compiled engines required');
async function open(path=file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}}
 if(!save&&path===file)save=await legacySkillSave();const initialized=call(e.web_init,save);assert.notEqual(initialized?.ok,false,initialized?.error);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),cmd:(c,ok=true)=>{const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;},rejectSave:s=>call(e.web_init,JSON.stringify(s)),tick:t=>e.web_tick(t)};
}
const cmd=(g,type,args={},ok=true)=>g.cmd({type,...args},ok);
const wait=(g,s)=>{while(s>1e-5){const t=Math.min(.1,s);g.tick(t);s-=t;}};
function walk(g,x,y,global=false){for(let i=0;i<1600;i++){const s=g.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.22){cmd(g,'input',{dx:0,dy:0});return;}cmd(g,'input',{dx,dy});g.tick(Math.min(.1,d/s.traversal.speed_px_per_second));}assert.fail('actual route blocked '+x+','+y);}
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
function approach(g,x,y){
 const w=g.world(),p=g.state().player;const a=[p.x,p.y],goal=[x,y];if(segment(w,a,goal)){walk(g,x,y);return;}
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
 for(let i=0;i<points.length;){let j=i;while(j+1<points.length&&segment(w,current,points[j+1]))j++;walk(g,...points[j]);current=points[j];i=j+1;}
}

const go=(g,id)=>{const p=g.world().pois.find(p=>p.id===id);assert(p,id);approach(g,p.x,p.y);};
const dirs=[[0,1,'down',0],[-1,0,'left',1],[1,0,'right',2],[0,-1,'up',3]];
const id=g=>g.state().player.appearance.preset_id;
const set=(g,p,ok=true)=>cmd(g,'set_appearance',{preset_id:p,expected_preset_id:id(g)},ok);
const without=p=>{const q=structuredClone(p);delete q.appearance;return q;};
let old=await open(prior);walk(old,519,281);cmd(old,'learn_skill',{skill:'r'});old=await open(prior,JSON.stringify(old.save()));const oldSave=old.save();assert(!oldSave.player.appearance);
let g=await open(file,JSON.stringify(oldSave));assert.equal(id(g),'male_adult_van_du');const migratedPlayer=without(g.state().player);assert.equal(migratedPlayer.storage.payload_revision,2);assert.equal(g.save().inventory_revision,2);delete migratedPlayer.storage.payload_revision;assert.equal(migratedPlayer.profession_learning_version,1);delete migratedPlayer.profession_learning_version;assert.equal(migratedPlayer.skill_learning_version,1);delete migratedPlayer.skill_learning_version;assert.deepEqual(migratedPlayer.learned_skills,[...new Set([...oldSave.player.learned_skills,"kick"])].sort());migratedPlayer.learned_skills=oldSave.player.learned_skills;assert.equal(migratedPlayer.equipment_layout_version,2);delete migratedPlayer.equipment_layout_version;assert.deepEqual(migratedPlayer.gear_slots,{right_hand:'equipment:starter-sword'});delete migratedPlayer.gear_slots;assert.equal(migratedPlayer.gear_right_hand_exact,false);delete migratedPlayer.gear_right_hand_exact;assert.deepEqual(migratedPlayer,oldSave.player);assert.deepEqual(g.save().quest_progress,oldSave.quest_progress);
console.log('PASS actual previous save default identity, all existing player fields and quest state preserved');
const catalog=g.state().appearance_catalog;assert(catalog.length>=2&&new Set(catalog.map(p=>p.id)).size===catalog.length);
const imgs=new Map;let samples=0;
for(const p of catalog){assert(validAppearancePreset(p));const a={};for(const key of ['portrait','walk','strike','punch','kick','dodge','posture','horse','flying_sword']){const im=await loadImage('web/assets/'+p.art[key]);assert.deepEqual([im.width,im.height],appearanceDimensions(p,key),p.id+' '+key);a[key]=im;}imgs.set(p.id,a);}
function cell(p,key,row,col,w,h,pivot){const im=imgs.get(p.id)[key],cv=createCanvas(128,128),c=cv.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(im,col*w,row*h,w,h,64-pivot[0],80-pivot[1],w,h);const a=c.getImageData(0,0,128,128).data;assert(a.some((v,i)=>i%4===3&&v>100),'actual '+p.id+' '+key+' cel');samples++;}
const shadows={horse:await loadImage('web/assets/mount-horse-shadow.png'),flying_sword:await loadImage('web/assets/mount-flying-sword-shadow.png')};
async function mountCheck(g,p,mode){for(const [dx,dy,facing,row] of dirs){cmd(g,'input',{dx,dy});g.tick(.025);cmd(g,'input',{dx:0,dy:0});let s=g.state();assert.equal(id(g),p.id);assert.equal(s.player.facing,facing);
 for(let i=0;i<4;i++){const pose=mountPose(s.traversal,s.player.facing,i>0,(i-1)*(mode==='horse'?105:125));assert.equal(pose.row,row);const cv=createCanvas(128,128),c=cv.getContext('2d');const draw=drawMountFrame(c,imgs.get(p.id)[mode],shadows[mode],pose,64,80);assert(draw&&draw.shadowDrawn);assert.equal(draw.platformY,80-s.traversal.altitude_px);samples++;}
 }const other=catalog.find(x=>x.id!==p.id);set(g,other.id,false);assert.equal(id(g),p.id);const restored=await open(file,JSON.stringify(g.save()));assert.equal(id(restored),p.id);assert.equal(restored.state().traversal.mode,mode);cmd(g,'mount');}
for(const p of catalog){
 g=await open(file);const before=g.save();set(g,p.id);assert.equal(id(g),p.id);const after=g.save();assert.deepEqual(without(after.player),without(before.player));assert.deepEqual(after.quest_progress,before.quest_progress);assert.deepEqual(after.zone_states,before.zone_states);
 cmd(g,'set_appearance',{preset_id:'unknown',expected_preset_id:p.id},false);cmd(g,'set_appearance',{preset_id:p.id,expected_preset_id:'unknown'},false);cmd(g,'set_appearance',{preset_id:p.id,outfit_id:'fake'},false);assert.equal(id(g),p.id);set(g,p.id);assert.deepEqual(g.save(),after);
 const corrupted=structuredClone(after);corrupted.player.appearance.preset_id='unknown';const rejected=g.rejectSave(corrupted);assert.equal(rejected.ok,false);assert.equal(id(g),p.id);assert.deepEqual(g.save(),after);
 const reload=await open(file,JSON.stringify(after));assert.equal(id(reload),p.id);
 for(const [dx,dy,facing,row] of dirs){cmd(g,'input',{dx,dy});g.tick(.05);cmd(g,'input',{dx:0,dy:0});assert.equal(g.state().player.facing,facing);cell(p,'walk',row,appearanceWalk(p,false,0),32,40,[16,38]);for(let i=0;i<p.art.walk_sequence.length;i++)cell(p,'walk',row,appearanceWalk(p,true,i*105),32,40,[16,38]);cmd(g,'meditate',{active:true});const pose=playerPosture(g.state().player,false,false,'ground');assert(pose&&pose.action==='meditate'&&pose.row===row);cell(p,'posture',pose.row,pose.column,32,40,[16,38]);cmd(g,'meditate',{active:false});}
 for(const kind of ['strike','punch','kick','dodge']){
  let a=await open();set(a,p.id);if(kind==='punch')cmd(a,'equip_weapon',{weapon:'unarmed'});
  for(const [dx,dy,facing,row] of dirs){let s;if(kind==='dodge'){cmd(a,'dodge_begin',{dx,dy});set(a,catalog.find(x=>x.id!==p.id).id,false);assert(a.state().dodge_charge.charging);s=cmd(a,'dodge_release',{dx,dy});}
   else s=cmd(a,'cast',{slot:kind==='punch'?'strike':kind,aim:{mode:'direction',dx,dy}});
   const effect=s.effects.find(f=>f.kind===kind);assert(effect,p.id+' '+kind);const clock=new SwordStrikeClock();let pose=clock.sample(s.effects,1000,s.player.facing);assert.equal(pose.kind,kind);assert.equal(pose.row,row);
   for(const t of [0,.25,.55,.85]){pose=clock.sample(s.effects,1000+t*effect.ttl*1000,s.player.facing);assert(pose);cell(p,kind,pose.row,pose.frame,64,64,[32,46]);}
   set(a,catalog.find(x=>x.id!==p.id).id,false);assert.equal(id(a),p.id);wait(a,1.5);
  }
 }
 // Actual existing public bed, no fake rest flags.
 g=await open();set(g,p.id);go(g,'home_d_entrance');cmd(g,'interact');assert.equal(g.state().world_id,'thanh_khe_home_d_ground');go(g,'home_guest_bed');
 for(const [dx,dy,facing,row] of dirs){cmd(g,'input',{dx,dy});g.tick(.025);cmd(g,'input',{dx:0,dy:0});cmd(g,'interact');const pose=playerPosture(g.state().player,false,false,'ground');assert(pose&&pose.action==='rest'&&pose.row===row);cell(p,'posture',pose.row,pose.column,32,40,[16,38]);cmd(g,'interact');}
 console.log('PASS '+p.id+' actual cosmetic save/CAS/invalid preservation, real four-direction movement/strike/punch/kick/dodge and actual meditation/rest');
}
// Legitimately acquire both mount artifacts once using real old/current gameplay.
g=await open();go(g,'trader');cmd(g,'trade',{action:'buy_horse'});go(g,'ore_a');
for(let i=0;i<4;i++){cmd(g,'interact');if(i!==3)wait(g,18.1);}
go(g,'forge_npc');cmd(g,'learn_profession',{profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"});
for(let realm=1;realm<=2;realm++){cmd(g,'meditate',{active:true});for(let i=0;i<1200&&g.state().player.cultivation+.001<g.state().breakthrough_need;i++)g.tick(.2);cmd(g,'breakthrough');assert.equal(g.state().player.realm,realm);}
cmd(g,'craft',{recipe:'flying_sword'});approach(g,519,281);const prepared=g.save();
for(const p of catalog){for(const mode of ['horse','flying_sword']){g=await open(file,JSON.stringify(prepared));set(g,p.id);cmd(g,'equip_mount',{mount:mode});cmd(g,'mount');assert.equal(g.state().traversal.mode,mode);await mountCheck(g,p,mode);assert.equal(id(g),p.id);}console.log('PASS '+p.id+' actual horse/flight distinct composite, four directions and save/reload');}
// All existing weapon professions remain actually available to every
// cosmetic preset. Craft real artifacts, then exercise actual effects;
// unsupported specialized body pose honestly stays this preset's walk/idle.
g=await open();go(g,'ore_a');for(let i=0;i<6;i++){cmd(g,'interact');if(i!==5)wait(g,18.1);}go(g,'forge_npc');cmd(g,'learn_profession',{profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"});cmd(g,'drop_item',{item_id:'spirit_stone',quantity:g.state().player.spirit_stones});for(const weapon of ['blade','fan','seal'])cmd(g,'craft',{recipe:weapon});const crafted=g.save();
for(const p of catalog){for(const [weapon,effect] of [['blade','blade_slash'],['fan','fan_wave'],['seal','seal_strike']]){const a=await open(file,JSON.stringify(crafted));set(a,p.id);cmd(a,'equip_weapon',{weapon});for(const slot of ['strike','q']){const s=cmd(a,'cast',{slot,aim:{mode:'direction',dx:1,dy:0}});assert(s.effects.some(f=>f.kind===effect));assert.equal(id(a),p.id);assert.equal(s.player.equipped_weapon,weapon);set(a,catalog.find(x=>x.id!==p.id).id,false);assert.equal(new SwordStrikeClock().sample(s.effects,1000),null,'no fake sword pose for non-sword effect');cell(p,'walk',2,appearanceWalk(p,false,0),32,40,[16,38]);wait(a,1.5);}}console.log('PASS '+p.id+' real crafted blade/fan/seal and ordinary/Q, selected body preserved without fake sword animation');}
g=await open();set(g,catalog.find(p=>p.sex==='female').id);approach(g,519,281);approach(g,990,281);walk(g,1096,281,true);walk(g,160,416);walk(g,420,416);walk(g,560,416);walk(g,630,416);
const dying=id(g);wait(g,30);assert(!g.state().player.alive);set(g,'male_adult_van_du',false);cmd(g,'respawn');assert.equal(id(g),dying);
console.log('PASS actual PvE death/rebirth retains selected appearance, '+samples+' actual generated body/pose canvas draws');
