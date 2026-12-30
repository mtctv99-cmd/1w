// Read-only on-demand overview detail from verified gameplay static ground.
// Fits never load all ground chunks; no collision or gameplay data authority.
const LOCAL_GROUND=(()=>{
  const LIMIT=6,CONCURRENCY=2;
  const key=t=>t.zone_id+'/'+t.cx+'/'+t.cy+'/'+t.sha256;
  function plan(tiles,cam,owners=tiles){
    if(cam.zoom<1.8||cam.fit*cam.zoom<.55)return {wanted:[],visible:0,reason:'overview'};
    const [l,t]=LOCAL_GEO.unproject([0,0],cam),[r,b]=LOCAL_GEO.unproject([cam.width,cam.height],cam);
    const visible=owners.filter(e=>{const [x,y,u,v]=e.bounds_px;return x<r&&u>l&&y<b&&v>t});
    if(!visible.length)return {wanted:[],visible:0,reason:'overview'};
    if(visible.length>LIMIT)return {wanted:[],visible:visible.length,reason:'capacity'};
    const selected=visible.map(o=>tiles.find(e=>e.zone_id===o.zone_id&&e.cx===o.cx&&e.cy===o.cy&&e.bounds_px.every((v,i)=>v===o.bounds_px[i])));
    if(selected.some(e=>!e))return {wanted:[],visible:visible.length,reason:'unavailable'};
    selected.sort((a,b)=>{
      const dist=e=>Math.hypot((e.bounds_px[0]+e.bounds_px[2])/2-cam.cx,(e.bounds_px[1]+e.bounds_px[3])/2-cam.cy);
      return dist(a)-dist(b)||key(a).localeCompare(key(b));
    });
    return {wanted:selected,visible:visible.length,reason:'detail'};
  }
  function wanted(tiles,cam,owners=tiles){return plan(tiles,cam,owners).wanted}
  function create(onChange){
    const cache=new Map(),pending=new Map(),failed=new Set();let desired=[],epoch=0,activeLoads=0,visible=0,reason="overview";
    function diagnostics(){
      const ready=desired.filter(e=>cache.has(key(e))).length;
      const raster=desired.length>0&&ready===desired.length&&desired.length===visible;
      return {wanted:desired.length,visible,ready,pending:activeLoads,decoded:cache.size,mode:raster?'raster':'vector',reason:raster?'complete':desired.some(e=>failed.has(key(e)))?'failure':desired.length?'loading':reason};
    }
    function notify(){onChange(diagnostics())}
    function release(){
      epoch++;desired=[];visible=0;reason="overview";for(const req of pending.values())req.controller.abort();pending.clear();
      for(const im of cache.values())im.close?.();cache.clear();failed.clear();notify();
    }
    function pump(){
      for(const e of desired){
        if(activeLoads>=CONCURRENCY)break;
        const k=key(e);if(cache.has(k)||pending.has(k)||failed.has(k))continue;
        if(typeof createImageBitmap!=='function'||!globalThis.crypto?.subtle){failed.add(k);continue}
        const controller=new AbortController(),ticket=epoch,req={controller,ticket};pending.set(k,req);activeLoads++;
        (async()=>{
          const timeout=setTimeout(()=>controller.abort(),4000);
          try{
            const url=new URL('./ground/'+e.path,document.baseURI);url.searchParams.set('v',e.sha256);
            if(!Number.isInteger(e.bytes)||e.bytes<=0||e.bytes>4*1024*1024)throw Error('Ground size');
            const res=await fetch(url,{cache:'force-cache',signal:controller.signal});if(!res.ok)throw Error('HTTP '+res.status);
            const length=res.headers.get('content-length'),encoding=res.headers.get('content-encoding');
            if(length!==null&&(!encoding||encoding==='identity')&&Number(length)!==e.bytes)throw Error('Ground length');
            const bytes=await res.arrayBuffer();if(bytes.byteLength!==e.bytes)throw Error('Ground length');
            const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');if(hash!==e.sha256)throw Error('Ground revision');
            if(ticket!==epoch||pending.get(k)!==req||!desired.some(x=>key(x)===k))return;
            if(controller.signal.aborted)throw Error('Ground timeout');
            const image=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
            if(image.width!==e.width_px||image.height!==e.height_px||ticket!==epoch||controller.signal.aborted||pending.get(k)!==req||!desired.some(x=>key(x)===k)){image.close();if(ticket===epoch&&pending.get(k)===req&&desired.some(x=>key(x)===k))failed.add(k);return}
            cache.set(k,image);
          }catch(err){if(ticket===epoch&&pending.get(k)===req&&desired.some(x=>key(x)===k))failed.add(k)}
          finally{
            clearTimeout(timeout);activeLoads--;
            if(pending.get(k)===req)pending.delete(k);
            notify();pump(); // stale decode also releases the shared global slot
          }
        })();
      }
    }
    function update(tiles,cam,owners=tiles){
      const selection=plan(tiles,cam,owners),next=selection.wanted,keys=new Set(next.map(key));desired=next;visible=selection.visible;reason=selection.reason;
      for(const [k,req] of pending)if(!keys.has(k)){req.controller.abort();pending.delete(k)}
      for(const [k,im] of cache)if(!keys.has(k)){im.close?.();cache.delete(k)}
      for(const k of failed)if(!keys.has(k))failed.delete(k);
      pump();
      return diagnostics();
    }
    function draw(c,z){
      if(diagnostics().mode!=='raster')return;
      for(const e of desired)if(e.zone_id===z.id){
        const im=cache.get(key(e));if(!im)continue;
        const [x,y,r,b]=e.bounds_px;c.drawImage(im,x-z.origin_px[0],y-z.origin_px[1],r-x,b-y);
      }
    }
    return {update,draw,release,diagnostics};
  }
  return {wanted,plan,create,LIMIT,CONCURRENCY};
})();
