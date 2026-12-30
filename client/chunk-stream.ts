import type {ElevationSurface} from "./elevation.js";
export type Bounds = [number,number,number,number];
export type ChunkCoord={cx:number;cy:number};
export type ChunkInterest={zone_id:string;chunk_px:number;current:ChunkCoord;authority:ChunkCoord[];prefetch:ChunkCoord[]};
export type Entry=ChunkCoord&{bounds_px:Bounds;bytes:number;path:string;sha256:string;neighbors:number[][]};
export type InteriorMeta={parent_zone_id:string;building_id:string;floor:number;floor_bounds:[number,number,number,number];access:string;resident_anchors?:Record<string,[number,number]>;household_anchor?:[number,number];work_anchor?:[number,number];customer_anchor?:[number,number]};
export type Zone={elevation?:ElevationSurface;interior?:InteriorMeta;zone_id:string;name:string;space_id?:string;exterior_origin_px?:[number,number];design?:unknown;landscape?:{revision:string;status:string;river:{flow:string;macro_basin_ref:string|null;grade_status:string};resource_habitats:{poi_id:string;habitat_id:string}[];mob_habitats:{mob_id:string;habitat_id:string}[]};river:{x:number;width:number;bridges:number[][]};source_revision:string;width_px:number;height_px:number;chunk_px:number;tile_px:number;chunks:Entry[];spawn_px:number[]};
export type SeamLink={id:string;travel_mode:string;status:string;global_seam_x?:number;corridor_y?:[number,number];ends:{zone_id:string;poi_id:string}[]};
export type Manifest={schema_version:number;collision_halo_px:number;zones:Zone[];links?:SeamLink[]};
export type RecordData={id:string;category:string;source_ordinal:number;bounds_px:Bounds;owner:number[];data:unknown};
/** Draw and interact with seam POIs according to the actual authored link
 * registry. A walk-seam guide is not a door; every current/future active
 * seam endpoint must be recognized independently of the zone identifier. */
export function isWalkSeamAnchor(manifest:Manifest|undefined,zoneId:string,poiId:string):boolean {
 return !!manifest?.links?.some(l=>l.status==="active"&&l.travel_mode==="walk_seam"&&l.ends.some(e=>e.zone_id===zoneId&&e.poi_id===poiId));
}
export type Chunk=ChunkCoord&{interior?:InteriorMeta;schema_version:number;zone_id:string;source_revision:string;bounds_px:Bounds;halo_bounds_px:Bounds;owned_ids:string[];records:RecordData[];river:{x:number;width:number;bridges:number[][]}};
const key=(c:ChunkCoord)=>c.cx+','+c.cy;
export const overlaps=(a:Bounds,b:Bounds)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const expand=(r:Bounds,p:number):Bounds=>[r[0]-p,r[1]-p,r[2]+p,r[3]+p];
const indexes = new WeakMap<Zone,Map<string,Entry>>();
function zoneIndex(zone:Zone){let index=indexes.get(zone);if(!index){index=new Map(zone.chunks.map(e=>[key(e),e]));indexes.set(zone,index)}return index}
export function entriesInRect(zone:Zone,rect:Bounds):Entry[]{
 const [x0,y0,x1,y1]=rect,step=zone.chunk_px;
 const l=Math.max(0,Math.floor(x0/step)),t=Math.max(0,Math.floor(y0/step));
 const r=Math.min(Math.ceil(zone.width_px/step),Math.ceil(x1/step)),b=Math.min(Math.ceil(zone.height_px/step),Math.ceil(y1/step));
 const index=zoneIndex(zone),result:Entry[]=[];
 for(let cy=t;cy<b;cy++)for(let cx=l;cx<r;cx++){const e=index.get(cx+','+cy);if(e&&overlaps(e.bounds_px,rect))result.push(e)}
 return result;
}
export function orderedRequests(zone:Zone,view:Bounds,halo:number,interest?:ChunkInterest){
 const visible=entriesInRect(zone,view);
 const byKey=zoneIndex(zone),out=new Map<string,Entry>();
 const add=(c:ChunkCoord)=>{const e=byKey.get(key(c));if(e)out.set(key(e),e)};
 // Visible chunks first; current player chunk, authority then directional lookahead.
 if(interest?.zone_id===zone.zone_id)add(interest.current);
 visible.forEach(add);
 if(interest?.zone_id===zone.zone_id)interest.authority.forEach(add);
 entriesInRect(zone,expand(view,halo)).forEach(add);
 if(interest?.zone_id===zone.zone_id)interest.prefetch.forEach(add);
 const pinned=new Set(visible.map(key));
 if(interest?.zone_id===zone.zone_id){pinned.add(key(interest.current));interest.authority.forEach(c=>pinned.add(key(c)))}
 return {ordered:[...out.values()],pinned,visible};
}
export function dedupRecords(chunks:Iterable<Chunk>):RecordData[]{
 const result=new Map<string,RecordData>();
 for(const c of chunks)for(const r of c.records)if(!result.has(r.id))result.set(r.id,r);
 return [...result.values()].sort((a,b)=>a.category.localeCompare(b.category)||a.source_ordinal-b.source_ordinal);
}
export class ChunkStream {
 manifest?:Manifest;zone?:Zone;epoch=0;requests=0;bytes=0;failed=0;evictions=0;
 resident=new Map<string,{data:Chunk;last:number}>();
 private inFlight=new Map<string,AbortController>();
 private retryAt=new Map<string,number>();private desired:Entry[]=[];private pinned=new Set<string>();private serial=0;
 constructor(readonly base:URL,readonly capacity=24,readonly concurrency=4,readonly onChange:()=>void=()=>{}){}
 async init(){
   if(this.manifest)return;
   const response=await fetch(new URL('index.json',this.base),{cache:'no-cache'});
   if(!response.ok)throw Error('Chunk manifest '+response.status);
   const m=await response.json() as Manifest;
   if(m.schema_version!==1||!Array.isArray(m.zones))throw Error('Invalid chunk manifest');
   this.manifest=m;
 }
 reset(zoneId:string,width:number,height:number){
   this.abort();const z=this.manifest?.zones.find(q=>q.zone_id===zoneId);
   if(!z||z.width_px!==width||z.height_px!==height)throw Error('Chunk manifest does not match active world');
   this.zone=z;
 }
 abort(){this.epoch++;for(const controller of this.inFlight.values())controller.abort();this.inFlight.clear();this.resident.clear();this.retryAt.clear();this.desired=[];this.pinned.clear();this.zone=undefined;this.onChange()}
 update(view:Bounds,interest?:ChunkInterest){
   if(!this.zone)return;
   const plan=orderedRequests(this.zone,view,this.manifest!.collision_halo_px,interest);
   this.pinned=plan.pinned;
   const capacity=Math.max(this.capacity,this.pinned.size);
   // Pinned entries may not be dropped; prefetch is bounded and follows priority.
   const wanted=new Set([...this.pinned]);
   for(const e of plan.ordered)if(wanted.size<capacity)wanted.add(key(e));
   this.desired=plan.ordered.filter(e=>wanted.has(key(e)));
   for(const [k,controller] of this.inFlight)if(!wanted.has(k)){controller.abort();this.inFlight.delete(k)}
   for(const k of wanted){const r=this.resident.get(k);if(r)r.last=++this.serial}
   this.evict(capacity);this.pump();
 }
 private evict(capacity:number){
   const wanted=new Set(this.desired.map(key));
   while(this.resident.size>capacity||this.resident.size+this.inFlight.size>=capacity&&this.desired.some(e=>!this.resident.has(key(e))&&!this.inFlight.has(key(e)))){
     const candidates=[...this.resident].filter(([k])=>!this.pinned.has(k)&&!wanted.has(k)).sort((a,b)=>a[1].last-b[1].last);
     if(!candidates.length)break;
     this.resident.delete(candidates[0][0]);this.evictions++;this.onChange();
   }
 }
 private pump(){
   if(!this.zone)return;
   const capacity=Math.max(this.capacity,this.pinned.size);
   this.evict(capacity);
   for(const e of this.desired){
     if(this.inFlight.size>=this.concurrency||this.resident.size+this.inFlight.size>=capacity)break;
     const k=key(e);if(this.resident.has(k)||this.inFlight.has(k)||(this.retryAt.get(k)??0)>Date.now())continue;
     const controller=new AbortController();this.inFlight.set(k,controller);
     void this.load(e,this.zone,this.epoch,controller);
   }
 }
 private async load(e:Entry,z:Zone,epoch:number,controller:AbortController){
   const k=key(e);this.requests++;
   try{
     const url=new URL(e.path,this.base);url.searchParams.set('v',z.source_revision);
     const response=await fetch(url,{cache:'force-cache',signal:controller.signal});
     if(!response.ok)throw Error('Chunk fetch '+response.status);
     const raw=await response.arrayBuffer();this.bytes+=raw.byteLength;
     if(raw.byteLength!==e.bytes)throw Error('Chunk length mismatch');
     const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw))).map(x=>x.toString(16).padStart(2,'0')).join('');
     if(hash!==e.sha256)throw Error('Chunk hash mismatch');
     const c=JSON.parse(new TextDecoder().decode(raw)) as Chunk;
     if(c.schema_version!==1||c.zone_id!==z.zone_id||c.source_revision!==z.source_revision||c.cx!==e.cx||c.cy!==e.cy||String(c.bounds_px)!==String(e.bounds_px)||JSON.stringify(c.interior??null)!==JSON.stringify(z.interior??null))throw Error('Chunk identity mismatch');
     if(epoch!==this.epoch||controller.signal.aborted)return;
     this.resident.set(k,{data:c,last:++this.serial});this.retryAt.delete(k);this.onChange();
   }catch(error){
     if(epoch===this.epoch&&!controller.signal.aborted){this.failed++;this.retryAt.set(k,Date.now()+1500);console.warn('Chunk unavailable',e.path,error)}
   }finally{
     if(this.inFlight.get(k)===controller)this.inFlight.delete(k);
     if(epoch===this.epoch)this.pump();
   }
 }
 visible(view:Bounds){return this.zone?entriesInRect(this.zone,view):[]}
 get(c:ChunkCoord){return this.resident.get(key(c))?.data}
 hasPoint(x:number,y:number){
   const z=this.zone;if(!z)return false;
   // Out-of-zone positions are handled by the authoritative collider.
   const cx=Math.floor(Math.max(0,Math.min(z.width_px-1,x))/z.chunk_px);
   const cy=Math.floor(Math.max(0,Math.min(z.height_px-1,y))/z.chunk_px);
   return !!this.get({cx,cy});
 }
 get pending(){return this.inFlight.size}
 get wantedEntries():Entry[]{return this.desired.slice()}
}

export type PlacedEntry=Entry&{zone_id:string;origin_px:[number,number];global_bounds:Bounds};
export const originOf=(zone:Zone):[number,number]=>zone.exterior_origin_px??[0,0];
export const translateBounds=(b:Bounds,[x,y]:[number,number]):Bounds=>[b[0]+x,b[1]+y,b[2]+x,b[3]+y];
const localRect=(b:Bounds,[x,y]:[number,number]):Bounds=>[b[0]-x,b[1]-y,b[2]-x,b[3]-y];
const zoneBounds=(z:Zone):Bounds=>translateBounds([0,0,z.width_px,z.height_px],originOf(z));
export const globalChunkKey=(c:ChunkCoord&{zone_id:string})=>c.zone_id+':'+key(c);
export function planeZones(manifest:Manifest,active:string){const z=manifest.zones.find(z=>z.zone_id===active);return !z?[]:z.space_id?manifest.zones.filter(q=>q.space_id===z.space_id):[z]}
export function planeBounds(zones:Zone[]):Bounds{return zones.reduce<Bounds>((b,z)=>{const q=zoneBounds(z);return [Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]},[Infinity,Infinity,-Infinity,-Infinity])}
// The bounding box of two authored zones includes corners with no terrain.
// Prefer their shared vertical aperture where both are substantially visible;
// blend by horizontal overlap so entering/leaving an adjacent zone cannot jump
// the camera. Preserve player visibility if they walk outside the shared band.
export function exteriorCameraY(zones:Zone[],camX:number,viewW:number,viewH:number,playerY:number,desiredY:number):number{
 const [,unionTop,,unionBottom]=planeBounds(zones);
 if(!Number.isFinite(unionTop)||!Number.isFinite(unionBottom))return desiredY;
 const ramp=Math.max(1,Math.min(128,viewW*.30));
 let top=unionTop,bottom=unionBottom;
 for(const z of zones){
   const [l,t,r,b]=zoneBounds(z);
   const overlap=Math.max(0,Math.min(camX+viewW,r)-Math.max(camX,l));
   const w=Math.min(1,overlap/ramp);
   top=Math.max(top,unionTop+(t-unionTop)*w);
   bottom=Math.min(bottom,unionBottom-(unionBottom-b)*w);
 }
 // The aperture is only render framing: never alter collision or invent terrain.
 const margin=Math.min(24,viewH*.12);
 top=Math.max(unionTop,Math.min(top,playerY-margin));
 bottom=Math.min(unionBottom,Math.max(bottom,playerY+margin));
 const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
 if(bottom-top<viewH){
   // Tall viewport cannot fit the aperture. Center its letterboxing within the
   // verified union rather than hiding the player or forcing different zoom.
   const center=(top+bottom-viewH)/2;
   return unionBottom-unionTop>=viewH?clamp(center,unionTop,unionBottom-viewH):center;
 }
 return clamp(desiredY,top,bottom-viewH);
}
export function planeVisible(zones:Zone[],view:Bounds):PlacedEntry[]{return zones.flatMap(z=>entriesInRect(z,localRect(view,originOf(z))).map(e=>({...e,zone_id:z.zone_id,origin_px:originOf(z),global_bounds:translateBounds(e.bounds_px,originOf(z))})))}
export function planeRecords(chunks:Iterable<Chunk>,zones:Zone[]){
 const result=new Map<string,RecordData&{zone_id:string;origin_px:[number,number]}>();
 for(const c of chunks){const z=zones.find(z=>z.zone_id===c.zone_id);if(!z)continue;const o=originOf(z);
  for(const r of c.records){const id=c.zone_id+':'+r.id;if(result.has(id))continue;
   const data:any=Array.isArray(r.data)?[...r.data]:r.data&&typeof r.data==="object"?{...r.data}:r.data;
   if(r.category==='trees'){data[0]+=o[0];data[1]+=o[1]}
   else if(data&&typeof data.x==='number'&&typeof data.y==='number'){data.x+=o[0];data.y+=o[1]}
   result.set(id,{...r,id,zone_id:c.zone_id,origin_px:o,bounds_px:translateBounds(r.bounds_px,o),data});
  }
 }
 return [...result.values()].sort((a,b)=>a.zone_id.localeCompare(b.zone_id)||a.category.localeCompare(b.category)||a.source_ordinal-b.source_ordinal);
}
// One physical plane, many immutable author-zone caches. Never clear or reset
// camera on owner-zone change. A real interior/floor transition changes plane.
export class PlaneStream {
 manifest?:Manifest;zones:Zone[]=[];spaceId='';private children=new Map<string,ChunkStream>();
 requestsTotal=0;bytesTotal=0;evictionsTotal=0;
 constructor(readonly base:URL,readonly capacity=24,readonly concurrency=4,readonly onChange:()=>void=()=>{}){}
 async init(){if(this.manifest)return;const bootstrap=new ChunkStream(this.base);await bootstrap.init();this.manifest=bootstrap.manifest}
 reset(zoneId:string,width:number,height:number){
  const z=this.manifest?.zones.find(q=>q.zone_id===zoneId);if(!z||z.width_px!==width||z.height_px!==height)throw Error('Missing plane metadata');
  const space=z.space_id??z.zone_id;
  if(this.spaceId===space)return;
  this.abort();this.spaceId=space;this.zones=planeZones(this.manifest!,zoneId);
 }
 abort(){for(const child of this.children.values()){this.requestsTotal+=child.requests;this.bytesTotal+=child.bytes;this.evictionsTotal+=child.evictions;child.abort()}this.children.clear();this.zones=[];this.spaceId='';this.onChange()}
 get bounds(){return planeBounds(this.zones)}
 private child(z:Zone){let c=this.children.get(z.zone_id);if(!c){const n=Math.max(1,this.zones.length);c=new ChunkStream(this.base,Math.max(2,Math.floor(this.capacity/n)),Math.max(1,Math.floor(this.concurrency/n)),this.onChange);c.manifest=this.manifest;c.reset(z.zone_id,z.width_px,z.height_px);this.children.set(z.zone_id,c)}return c}
 update(view:Bounds,interest?:ChunkInterest){
  const look=expand(view,Math.max(192,this.manifest?.collision_halo_px??0));
  for(const z of this.zones){if(!overlaps(zoneBounds(z),look)&&interest?.zone_id!==z.zone_id)continue;this.child(z).update(localRect(view,originOf(z)),interest)}
  // Cold distant author-zone visual cache can be released without affecting Rust state.
  for(const [id,c] of this.children){const z=this.zones.find(z=>z.zone_id===id)!;if(!overlaps(zoneBounds(z),expand(view,512))&&interest?.zone_id!==id){this.requestsTotal+=c.requests;this.bytesTotal+=c.bytes;this.evictionsTotal+=c.evictions;c.abort();this.children.delete(id)}}
 }
 visible(view:Bounds){return planeVisible(this.zones,view)}
 get(e:PlacedEntry){return this.children.get(e.zone_id)?.get(e)}
 hasPoint(x:number,y:number){const z=this.zones.find(z=>{const b=zoneBounds(z);return x>=b[0]&&x<b[2]&&y>=b[1]&&y<b[3]});if(!z)return false;const [ox,oy]=originOf(z);return this.children.get(z.zone_id)?.hasPoint(x-ox,y-oy)??false}
 get wantedEntries():PlacedEntry[]{
  const entries:PlacedEntry[]=[];
  for(const [id,c] of this.children){const z=this.zones.find(z=>z.zone_id===id)!;const o=originOf(z);
   for(const e of c.wantedEntries)entries.push({...e,zone_id:id,origin_px:o,global_bounds:translateBounds(e.bounds_px,o)});
  }
  return entries;
 }
 get resident(){const out=new Map<string,{data:Chunk;last:number}>();for(const [id,c] of this.children)for(const [k,r] of c.resident)out.set(id+':'+k,r);return out}
 get requests(){return this.requestsTotal+[...this.children.values()].reduce((n,c)=>n+c.requests,0)}
 get bytes(){return this.bytesTotal+[...this.children.values()].reduce((n,c)=>n+c.bytes,0)}
 get evictions(){return this.evictionsTotal+[...this.children.values()].reduce((n,c)=>n+c.evictions,0)}
 get pending(){return [...this.children.values()].reduce((n,c)=>n+c.pending,0)}
}
