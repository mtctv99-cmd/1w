// Actual released bridge JS and candidate WASM. Platform-only Storage/fetch
// harness supplies genuine historical save bytes and intentional quota faults.
import fs from 'node:fs';import assert from 'node:assert/strict';import vm from 'node:vm';
const [wasm,bridgeFile,old0,old1]=process.argv.slice(2);
assert(wasm&&bridgeFile&&old0&&old1);
const raw=fs.readFileSync(wasm),bridge=fs.readFileSync(bridgeFile,'utf8'),key='1w-rust-alpha-save-v1';
async function launch(old,rev,{exhaust=false,writeFault=false}={}){
 const data=new Map([[key,old]]),backups=[];
 for(const [label,start] of [['inventory',rev],['equipment',JSON.parse(old).player.equipment_layout_version??0]])for(let i=start+1;i<=2;i++){data.set(key+'.pre-'+label+'-v'+i,'occupied');backups.push(key+'.pre-'+label+'-v'+i+'-1');}
 if(exhaust)for(let i=0;i<100;i++)data.set(key+'.pre-inventory-v2'+(i?'-'+i:''),'taken');
 const localStorage={getItem:k=>data.get(k)??null,setItem(k,v){if(writeFault&&k===key+'.pre-inventory-v2-1')throw Error('intentional quota fault');data.set(k,String(v));}};
 const window={addEventListener(){},fetch:async path=>{assert.equal(path,'/engine.wasm?v=0.25.2');return new Response(raw)}};
 const document={hidden:false,addEventListener(){}};
 vm.runInContext(bridge,vm.createContext({window,document,localStorage,performance:{now:()=>0},location:{href:'https://example.test/',origin:'https://example.test'},setInterval(){return 1},TextEncoder,TextDecoder,Response,URL,WebAssembly,Uint8Array,console}));
 const state=()=>window.fetch('/api/state').then(r=>r.json());
 const cmd=c=>window.fetch('/api/command',{body:JSON.stringify(c)}).then(r=>r.json());
 if(writeFault||exhaust){await assert.rejects(state,/giữ nguyên/);assert.equal(data.get(key),old);return;}
 const s=await state();assert.equal(s.player.equipment_layout_version,2);
 assert.equal(data.get(key),old);
 for(const b of backups)assert.equal(data.get(b),old);
 if(rev===1)assert.equal(data.get(key+'.pre-inventory-v1'),undefined);
 assert((await cmd({type:'save'})).ok);
 assert.equal(JSON.parse(data.get(key)).player.equipment_layout_version,2);assert.equal(JSON.parse(data.get(key)).inventory_revision,2);
 for(const b of backups)assert.equal(data.get(b),old);
 if(rev===1)assert.deepEqual(s.player.gear_slots,JSON.parse(old).player.gear_slots);
}
for(const [rev,path] of [[0,old0],[1,old1]]){
 const old=fs.readFileSync(path,'utf8');
 await launch(old,rev);await launch(old,rev,{writeFault:true});await launch(old,rev,{exhaust:true});
 console.log('PASS actual hosted bridge v'+rev+'→2 byte-identical backup(s), no early save overwrite, explicit save rev2, quota/exhaustion failclosed');
}
