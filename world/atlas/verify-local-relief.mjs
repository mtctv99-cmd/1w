// Actual native Canvas rendering of the exact production relief routine.
// This is a focused pixel/geometry test, not a browser/DOM integration test.
import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const canvasPackage=process.env.CANVAS_PACKAGE||'@napi-rs/canvas';
const {createCanvas}=require(canvasPackage);
const file=new URL('./local-atlas.js',import.meta.url);
const raw=fs.readFileSync(file,'utf8');
const start=raw.indexOf('  const reliefCache=new Map();'),end=raw.indexOf('  function paintWorld');
assert(start>=0&&end>start);
const relief=vm.runInNewContext(raw.slice(start,end)+'\nreliefImage;',{
 document:{createElement(name){assert.equal(name,'canvas');return createCanvas(1,1)}}
});
const zones=JSON.parse(fs.readFileSync(process.argv[2]||new URL('../../web/local-atlas.json',import.meta.url),'utf8')).zones;
for(const z of zones){
 const canvas=relief(z);
 if(!z.elevation){assert.equal(canvas,null);continue}
 assert.equal(canvas,relief(z),'cached by actual source identity');
 assert.equal(canvas.width,z.elevation.columns);assert.equal(canvas.height,z.elevation.rows);
 const pixel=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
 let shaded=0,clear=0;
 for(let i=3;i<pixel.length;i+=4){if(pixel[i])shaded++;else clear++;assert(pixel[i]<=100)}
 assert(shaded>0&&clear>0,'slope shade and flat transparent pixels');
 const target=createCanvas(...z.size_px),ctx=target.getContext('2d');
 ctx.fillStyle='#a0ad83';ctx.fillRect(0,0,...z.size_px);
 ctx.imageSmoothingEnabled=true;ctx.drawImage(canvas,0,0,...z.size_px);
 const out=ctx.getImageData(0,0,...z.size_px).data;
 let changed=0;for(let i=0;i<out.length;i+=4)if(out[i]!==160||out[i+1]!==173||out[i+2]!==131)changed++;
 assert(changed>0&&changed<z.size_px[0]*z.size_px[1]);
 console.log('PASS actual '+z.id+' grid relief native Canvas pixels shaded='+shaded+' flat='+clear+' composited='+changed);
}
console.log('PASS old flat authored regions return null; full actual local atlas browser separately required.');
