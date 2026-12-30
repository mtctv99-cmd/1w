import {projectedBounds} from "./elevation.js";
import { GROUND_RENDER_REVISION } from "./ground-render-revision.js";
import { globalChunkKey, type PlacedEntry, type Zone } from "./chunk-stream.js";
export type RasterEntry={zone_id:string;cx:number;cy:number;source_revision:string;chunk_sha256:string;
 renderer_revision:string;encoding:"webp-lossless";path:string;width_px:number;height_px:number;projected_top_px?:number;bytes:number;sha256:string};
type RasterManifest={schema_version:number;renderer_revision:string;entries:RasterEntry[]};
type RasterImage={width:number;height:number;close():void};
export type RasterState="pending"|"ready"|"fallback";
/** Shared render policy: a healthy requested derivative must finish loading
 * without triggering the expensive synchronous live renderer. */
export function groundRenderPolicy(state:RasterState,liveArtReady:boolean):"baked"|"wait"|"live"{
 return state==="ready"?"baked":state==="pending"||!liveArtReady?"wait":"live";
}
const MAX_RASTER_BYTES=4*1024*1024;
const hex=(a:ArrayBuffer)=>Array.from(new Uint8Array(a)).map(x=>x.toString(16).padStart(2,"0")).join("");
const sha256=(a:ArrayBuffer)=>crypto.subtle.digest("SHA-256",a).then(hex);
const validHash=(s:string)=>/^[a-f0-9]{64}$/.test(s);
const projectedByZone=new WeakMap<Zone,Map<string,{top:number;height:number}>>();
function expectedProjection(p:PlacedEntry,z:Zone){
 if(!z.elevation)return null;
 let m=projectedByZone.get(z);if(!m){m=new Map();projectedByZone.set(z,m)}
 const k=p.cx+','+p.cy;let v=m.get(k);if(!v){v=projectedBounds(z.elevation,p.bounds_px);m.set(k,v)}return v;
}
export function matchingRaster(entry:RasterEntry|undefined,placed:PlacedEntry,zone:Zone):entry is RasterEntry{
 const projected=expectedProjection(placed,zone);
 return !!entry&&entry.zone_id===placed.zone_id&&entry.cx===placed.cx&&entry.cy===placed.cy
  &&entry.source_revision===zone.source_revision&&entry.chunk_sha256===placed.sha256
  &&entry.renderer_revision===GROUND_RENDER_REVISION
  &&entry.width_px===placed.bounds_px[2]-placed.bounds_px[0]
  &&entry.height_px===(projected?.height??(placed.bounds_px[3]-placed.bounds_px[1]))
  &&entry.projected_top_px===projected?.top
  &&entry.encoding==="webp-lossless"&&entry.path===placed.zone_id+"/"+placed.cx+"_"+placed.cy+".webp"
  &&Number.isInteger(entry.bytes)&&entry.bytes>0&&entry.bytes<=MAX_RASTER_BYTES&&validHash(entry.sha256);
}
const browserDecode=typeof createImageBitmap==="function"?
 (raw:ArrayBuffer)=>createImageBitmap(new Blob([raw],{type:"image/webp"}),{colorSpaceConversion:"none"}):undefined;
/** Derived presentation cache. Authority remains existing ChunkStream JSON and
 * Rust state. Images follow that same wanted set, never a full-world fetch. */
export class GroundRasterStream<T extends RasterImage=ImageBitmap>{
 private mode:"idle"|"loading"|"ready"|"unavailable"="idle";
 private descriptors=new Map<string,RasterEntry>();
 private plane="";
 private epoch=0;
 private wanted=new Map<string,RasterEntry>();
 private failed=new Set<string>();
 private flights=new Map<string,AbortController>();
 private images=new Map<string,T>();
 private activeLoads=0; // includes cancelled, not-yet-finished decoder promises
 requests=0;networkBytes=0;failures=0;evictions=0;
 constructor(readonly base:URL,readonly capacity=24,readonly byteBudget=12*1024*1024,readonly concurrency=3,
   readonly onChange:()=>void=()=>{},readonly decode:((raw:ArrayBuffer)=>Promise<T>)|undefined=browserDecode as ((raw:ArrayBuffer)=>Promise<T>)|undefined){
   if(!decode||!globalThis.crypto?.subtle||String(GROUND_RENDER_REVISION)==="unbuilt")this.mode="unavailable";
 }
 get manifestState(){return this.mode;}
 get residentCount(){return this.images.size;}
 get pendingCount(){return this.activeLoads;}
 get decodedBytes(){let n=0;for(const im of this.images.values())n+=im.width*im.height*4;return n;}
 get(key:string){return this.images.get(key);}
 projectedTop(key:string){return this.images.has(key)?this.descriptors.get(key)?.projected_top_px:undefined;}
 state(key:string):RasterState{
   if(this.images.has(key))return "ready";
   if(this.mode==="idle"||this.mode==="loading")return "pending";
   if(this.mode==="unavailable"||this.failed.has(key)||!this.wanted.has(key))return "fallback";
   return "pending";
 }
 /** Metadata itself is tiny; a missing/unsupported/stale manifest is not
  * retried every frame. It only disables the optional raster optimization. */
 private init(){
   if(this.mode!=="idle")return;
   this.mode="loading";
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);
   void(async()=>{
     try{
       const r=await fetch(new URL("index.json",this.base),{cache:"no-cache",signal:controller.signal});
       if(!r.ok)throw Error("Ground manifest unavailable");
       const text=await r.text();if(text.length>512*1024)throw Error("Ground manifest too large");
       const m=JSON.parse(text) as RasterManifest;
       if(m.schema_version!==1||m.renderer_revision!==GROUND_RENDER_REVISION||!Array.isArray(m.entries))throw Error("Ground manifest revision mismatch");
       for(const e of m.entries){const k=globalChunkKey(e);if(this.descriptors.has(k))throw Error("Duplicate ground entry");this.descriptors.set(k,e);}
       this.mode="ready";
     }catch{
       this.descriptors.clear();this.mode="unavailable";
     }finally{clearTimeout(timer);this.onChange();}
   })();
 }
 clear(){
   this.epoch++;
   for(const c of this.flights.values())c.abort();
   this.flights.clear();this.wanted.clear();this.failed.clear();
   for(const im of this.images.values()){im.close();this.evictions++}
   this.images.clear();this.plane="";this.onChange();
 }
 /** Visible first, then the exact authoritative chunk stream's planned
  * wanted entries. Both decoded pixel bytes and count include reservation for
  * inflight/queued images, so prefetch cannot quietly exceed the cache cap. */
 update(plane:string,visible:PlacedEntry[],wanted:PlacedEntry[],zones:Zone[]){
   if(this.plane!==plane){this.clear();this.plane=plane;}
   const outdoors=new Map(zones.filter(z=>z.space_id&&!z.interior).map(z=>[z.zone_id,z]));
   if(!outdoors.size)return;
   this.init();if(this.mode!=="ready")return;
   const next=new Map<string,RasterEntry>();let reservedBytes=0;
   for(const p of [...visible,...wanted]){
     const k=globalChunkKey(p),z=outdoors.get(p.zone_id);
     if(!z||next.has(k)||this.failed.has(k))continue;
     const e=this.descriptors.get(k);
     if(!matchingRaster(e,p,z)){this.failed.add(k);continue;}
     const bytes=e.width_px*e.height_px*4;
     if(next.size>=this.capacity||reservedBytes+bytes>this.byteBudget)continue;
     next.set(k,e);reservedBytes+=bytes;
   }
   this.wanted=next;
   for(const [k,c] of this.flights)if(!next.has(k)){c.abort();this.flights.delete(k)}
   for(const [k,im] of this.images)if(!next.has(k)){im.close();this.images.delete(k);this.evictions++;this.onChange()}
   this.pump();
 }
 private pump(){
   if(this.mode!=="ready")return;
   for(const [k,e] of this.wanted){
     if(this.activeLoads>=this.concurrency)break;
     if(this.images.has(k)||this.flights.has(k)||this.failed.has(k))continue;
     const c=new AbortController();this.flights.set(k,c);this.activeLoads++;
     void this.load(k,e,this.epoch,c);
   }
 }
 private async load(k:string,e:RasterEntry,epoch:number,c:AbortController){
   this.requests++;
   const timer=setTimeout(()=>c.abort(),4000);
   let image:T|undefined;
   try{
     const url=new URL(e.path,this.base);url.searchParams.set("v",e.sha256);
     const response=await fetch(url,{cache:"force-cache",signal:c.signal});
     if(!response.ok)throw Error("Ground fetch failed");
     const length=response.headers.get("content-length"),encoding=response.headers.get("content-encoding");
     // HTTP Content-Length can be wire-compressed; always verify decoded
     // bytes below, but only precheck length when transmission is identity.
     if(length!==null&&(!encoding||encoding==="identity")&&Number(length)!==e.bytes)throw Error("Ground length mismatch");
     const raw=await response.arrayBuffer();this.networkBytes+=raw.byteLength;
     if(raw.byteLength!==e.bytes||await sha256(raw)!==e.sha256)throw Error("Ground hash mismatch");
     if(epoch!==this.epoch||this.flights.get(k)!==c||!this.wanted.has(k))return;
     if(c.signal.aborted)throw Error("Ground request timeout");
     image=await this.decode!(raw);
     if(image.width!==e.width_px||image.height!==e.height_px)throw Error("Ground dimensions mismatch");
     if(epoch!==this.epoch||this.flights.get(k)!==c||!this.wanted.has(k))return;
     if(c.signal.aborted)throw Error("Ground request timeout");
     this.images.set(k,image);image=undefined;this.onChange();
   }catch{
     // Eviction abort is normal; a failure of a still-wanted item must
     // fall back exactly once instead of forcing the browser to retry forever.
     if(epoch===this.epoch&&this.flights.get(k)===c&&this.wanted.has(k)){
       this.failed.add(k);this.failures++;this.onChange();
     }
   }finally{
     image?.close();clearTimeout(timer);this.activeLoads--;
     if(this.flights.get(k)===c)this.flights.delete(k);
     this.pump(); // a stale decode finishing releases a real global slot
   }
 }
}
