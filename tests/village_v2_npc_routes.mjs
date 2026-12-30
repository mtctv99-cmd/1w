// Audit exact real WASM schedule, including a live save+reload at 4s.
import fs from 'node:fs';import assert from 'node:assert/strict';
const file=process.argv[2];const enc=new TextEncoder(),dec=new TextDecoder();
async function open(save=""){const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 if(save){const b=enc.encode(save),p=e.web_alloc(b.length);new Uint8Array(e.memory.buffer,p,b.length).set(b);e.web_init(p,b.length);e.web_release(p,b.length)}else e.web_init(0,0);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:()=>e.web_tick(.05)}}
let g=await open();const report={},runs={};
for(let i=0;i<9600;i++){
 g.tick();
 if(i===79)g=await open(JSON.stringify(g.save()));
 const s=g.state();
 for(const zone of s.exterior.visible_zones)for(const n of zone.npcs){
   if(n.activity==="blocked"){
     const r=report[n.id]??={count:0,maxRun:0,events:[]};r.count++;
     const prev=runs[n.id]||0;runs[n.id]=prev+1;r.maxRun=Math.max(r.maxRun,prev+1);
     if(!prev)r.events.push({seconds:(i+1)/20,x:n.x,y:n.y,task:n.task,goal:g.save().npc_save.residents[n.id]?.goal});
   }else runs[n.id]=0;
 }
}
console.log(JSON.stringify(report,null,2));
for(const [id,r] of Object.entries(report))assert(r.maxRun*0.05<2,"persistent blockage "+id+": "+(r.maxRun*.05)+"s");
console.log("PASS two days of real WASM simulation (20Hz) plus live save/reload; blockage durations bounded to transient (<2s).");
