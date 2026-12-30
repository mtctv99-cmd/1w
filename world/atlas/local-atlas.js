// Static exterior geography, not minimap runtime entities or travel authority.
const LOCAL_ATLAS=(()=>{
  const panel=document.getElementById('localAtlas'),cv=document.getElementById('localCanvas'),c=cv.getContext('2d');
  const status=document.getElementById('localStatus'),coord=document.getElementById('localCoord'),read=document.getElementById('localZoom');
  const back=document.getElementById('localBack'),detail=document.getElementById('localDetail'),trigger=document.getElementById('localRetry');
  let data=null,loading=null,cam=null,raf=0,epoch=0,returnFocus=null,selected=null,entryZone=null;
  let dpr=1,pointers=new Map(),start=null,pinch=null,drag=false;
  const art=new Map(),macroSiblings=[...document.querySelectorAll('header,.layout')];
  let priorScroll=[0,0];
  const playerLegend=document.getElementById('localPlayerLegend');
  const ground=LOCAL_GROUND.create(schedule);
  const setMacroInert=on=>{for(const el of macroSiblings)el.inert=on};
  const requestArt=path=>{
    if(art.has(path))return art.get(path);
    const im=new Image();art.set(path,im);im.onload=schedule;const u=new URL(path,document.baseURI),hash=data?.texture_sources?.[path];if(hash)u.searchParams.set('v',hash);im.src=u.href;return im;
  };
  function fetchData(){
    if(data)return Promise.resolve(data);if(loading)return loading;
    const u=new URL('./local-atlas.json',document.baseURI);u.searchParams.set('v',LOCAL_ATLAS_META.sha256);
    loading=fetch(u,{cache:'force-cache'}).then(async r=>{
      if(!r.ok)throw Error('HTTP '+r.status);
      const bytes=await r.arrayBuffer();
      if(globalThis.crypto?.subtle){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');if(hash!==LOCAL_ATLAS_META.sha256)throw Error('Revision mismatch')}
      const d=JSON.parse(new TextDecoder().decode(bytes));
      if(d.schema_version!==1||d.space_id!=='thanh_khe_exterior'||JSON.stringify(d.zones.map(z=>z.id))!==JSON.stringify(LOCAL_ATLAS_META.zone_ids)||d.macro_scale!==null||d.chunk_manifest_sha256!==LOCAL_ATLAS_META.chunk_manifest_sha256)throw Error('Local map revision mismatch');
      data=d;return d;
    }).finally(()=>loading=null);
    return loading;
  }
  function visible(){return !panel.hidden&&document.body.dataset.localMapVisible!=='false'&&(!window.frameElement?.closest('dialog')||window.frameElement.closest('dialog').open)}
  function schedule(){if(!visible()||!cam||raf)return;raf=requestAnimationFrame(()=>{raf=0;draw()})}
  function size(){
    if(!visible()||!data)return;
    const r=cv.getBoundingClientRect();if(r.width<1||r.height<1)return;
    cam=cam?LOCAL_GEO.resize(cam,r.width,r.height):LOCAL_GEO.make(data.bounds_px,r.width,r.height);
    dpr=Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);schedule();
  }
  function clearSelection(){selected=null;detail.textContent='Chạm điểm địa danh để xem tên · chỉ hiển thị địa hình tĩnh đã xây.'}
  function close(){if(panel.hidden)return;epoch++;panel.hidden=true;setMacroInert(false);ground.release();window.scrollTo(...priorScroll);cam=null;pointers.clear();pinch=null;start=null;drag=false;if(raf)cancelAnimationFrame(raf);raf=0;(returnFocus?.isConnected?returnFocus:document.getElementById('map')).focus({preventScroll:true});}
  async function open(zone,source,focus=false){
    if(!LOCAL_ATLAS_META.zone_ids.includes(zone))return;
    const ticket=++epoch;entryZone=zone;if(panel.hidden){priorScroll=[window.scrollX,window.scrollY];returnFocus=source||document.activeElement;}panel.hidden=false;setMacroInert(true);back.focus({preventScroll:true});
    status.textContent='Đang đọc địa hình đã xây…';trigger.hidden=true;clearSelection();
    try{await fetchData();if(ticket!==epoch||panel.hidden)return;cam=null;size();
      status.textContent='Đã xây · '+data.zones.length+' vùng ngoại cảnh liền nhau · đơn vị px địa phương';populateZonePicker(zone);
      if(focus)focusZone(zone);cv.focus({preventScroll:true});schedule();
    }catch(e){if(ticket!==epoch||panel.hidden)return;status.textContent='Không tải được bản đồ địa phương.';trigger.hidden=false;}
  }
  function preferred(){const zone=document.body.dataset.localMapZone;return LOCAL_ATLAS_META.zone_ids.includes(zone)?zone:'thanh_khe_thon'}
  function openPreferred(source){return open(preferred(),source,true)}
  function playerSnapshot(){try{const p=JSON.parse(document.body.dataset.localMapPosition||'null'),zone=document.body.dataset.localMapZone;return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&LOCAL_GEO.zoneAt(data.zones,p)?.id===zone?p:null}catch{return null}}
  document.addEventListener('local-map-context',()=>{
    if(document.body.dataset.localMapVisible==='false'){
      if(raf)cancelAnimationFrame(raf);raf=0;ground.release();pointers.clear();pinch=null;start=null;drag=false;
      return; // Preserve the local camera/selection but release hidden detail images.
    }
    size();schedule();
  });
  window.addEventListener('pagehide',()=>ground.release());
  // Fixed layer preserves macro dimensions/scrollbar and exact camera; block
  // scroll gestures that would otherwise move the hidden macro page.
  panel.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
  panel.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
  function canvasPoint(e){const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cam.width/r.width,(e.clientY-r.top)*cam.height/r.height]}
  const zonePicker=document.getElementById('localZone');
  function populateZonePicker(id){zonePicker.replaceChildren(...data.zones.map(z=>{const option=document.createElement('option');option.value=z.id;option.textContent=z.name;return option}));zonePicker.value=id}
  function focusZone(id){if(!cam)return;const z=data.zones.find(z=>z.id===id);if(!z)return;const [w,h]=z.size_px,p=LOCAL_GEO.global(z,[w/2,h/2]);const fit=Math.min(cam.width/w,cam.height/h)*.9;cam=LOCAL_GEO.make(data.bounds_px,cam.width,cam.height,...p,Math.max(1,fit/cam.fit));entryZone=id;zonePicker.value=id;schedule()}
  const surfaceColors={forest_floor:'#71866a',shrine_ground:'#b3a58b',grass:'#a0ad80',rocky_ground:'#a6a399',scree:'#a7a18e',riparian_grass:'#93aa8c',natural_grass:'#9bad80',natural_meadow:'#a5b481',natural_earth:'#bfab87',natural_forest:'#809374',meadow:'#a9b58a',stone:'#b9b19d',packed_earth:'#c2ae8d',stone_wear:'#b8b29e',water:'#739ea1'};
  function outline(r){if(r.surface_outline?.length)return r.surface_outline;const [x,y,w,h]=r.bounds;return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}
  function polygon(points){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
  function fillTexture(path,alpha){
    const im=requestArt(path);if(!im.complete||!im.naturalWidth)return;
    const pattern=c.createPattern(im,'repeat');if(!pattern)return;c.save();c.globalAlpha=alpha;c.fillStyle=pattern;c.fill();c.restore();
  }
  // Only the authored local height grid supplies relief. A zone without a
  // heightfield remains flat; never infer elevations from terrain decoration.
  // Cache the small grid-sized texture, not a full-world image. Smooth
  // interpolation when drawing is cartographic hillshade, not simulated height.
  const reliefCache=new Map();
  function reliefImage(z){
    const h=z.elevation;if(!h)return null;
    const {columns,rows,spacing_px:spacing,heights_px:values}=h;
    if(!Number.isInteger(columns)||!Number.isInteger(rows)||columns<2||rows<2||
       columns*rows>16384||!Number.isFinite(spacing)||spacing<=0||
       !Array.isArray(values)||values.length!==columns*rows||!values.every(Number.isFinite))return null;
    const cached=reliefCache.get(z.id);if(cached?.source===h)return cached.canvas;
    const canvas=document.createElement('canvas');canvas.width=columns;canvas.height=rows;
    const ctx=canvas.getContext('2d'),im=ctx.createImageData(columns,rows);
    const at=(x,y)=>values[y*columns+x];
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
      const left=Math.max(0,x-1),right=Math.min(columns-1,x+1),
        top=Math.max(0,y-1),bottom=Math.min(rows-1,y+1);
      const gx=(at(right,y)-at(left,y))/((right-left)*spacing),
        gy=(at(x,bottom)-at(x,top))/((bottom-top)*spacing);
      // NW shaded-light direction; level land is transparent. RGBA overlay
      // preserves the authored terrain colors and exact hydro/road masks.
      const v=Math.max(-1,Math.min(1,(gx+gy)*.85));
      const i=(y*columns+x)*4,shade=v>0?255:24;
      im.data[i]=shade;im.data[i+1]=v>0?247:36;im.data[i+2]=v>0?221:29;
      im.data[i+3]=Math.round(Math.abs(v)*100);
    }
    ctx.putImageData(im,0,0);reliefCache.set(z.id,{source:h,canvas});return canvas;
  }
  function paintWorld(z,rasterMode){
    const [ox,oy]=z.origin_px,[w,h]=z.size_px,s=cam.fit*cam.zoom,r=z.records;
    c.save();c.translate(ox,oy);c.beginPath();c.rect(0,0,w,h);c.clip();
    if(rasterMode){ground.draw(c,z)}else{
    c.fillStyle='#a0ad83';c.fillRect(0,0,w,h);
    c.beginPath();c.rect(0,0,w,h);fillTexture('./assets/terrain/natural-grass.png',.24);
    for(const p of [...(r.ground_patches||[]),...(r.field_habitats||[])]){
      polygon(outline(p));c.fillStyle=surfaceColors[p.surface]||'#a5ad89';c.fill();
      const tex=p.surface?.includes('forest')?'./assets/terrain/natural-forest.png':p.surface?.includes('earth')?'./assets/terrain/natural-earth.png':null;
      if(tex)fillTexture(tex,.23);
    }
    const relief=reliefImage(z);if(relief){c.save();c.imageSmoothingEnabled=true;c.drawImage(relief,0,0,w,h);c.restore()}
    for(const p of r.paths||[]){c.fillStyle=p.kind==='stone'?'#bfb8a2':'#c8b395';c.fillRect(p.x,p.y,p.w,p.h)}
    // River is the exact gameplay stripe and bridge intervals. The two separate
    // rivers are not assumed to connect merely because local maps touch.
    const rv=z.river;if(rv.width>0){c.fillStyle='#739ea1';c.fillRect(rv.x,0,rv.width,h);c.beginPath();c.rect(rv.x,0,rv.width,h);fillTexture('./assets/terrain/water.png',.22);
    c.strokeStyle='#b9cdca';c.lineWidth=Math.max(1,1/s);c.beginPath();c.moveTo(rv.x,0);c.lineTo(rv.x,h);c.moveTo(rv.x+rv.width,0);c.lineTo(rv.x+rv.width,h);c.stroke();
    for(const [a,b] of rv.bridges){c.fillStyle='#ab9472';c.fillRect(rv.x,a,rv.width,b-a);c.strokeStyle='#e0c7a2';c.lineWidth=Math.max(1,1/s);c.strokeRect(rv.x,a,rv.width,b-a)}}
    for(const water of z.elevation?.water||[]){polygon(water.outline);c.fillStyle='#739ea1';c.fill();fillTexture('./assets/terrain/water.png',.22);c.strokeStyle='#b9cdca';c.lineWidth=Math.max(1,1/s);c.stroke()}
    } // Never blend an incomplete set of raster chunks over schematic ground.
    // Footprints and symbols remain the same actual owner geometry in both modes.
    for(const p of [...(r.trees||[]),...(r.props||[])]){
      const rock=p.kind?.includes('rock')||p.kind?.includes('boulder');const radius=Math.max(3,Math.min(15,p.radius||6));
      c.fillStyle=rock?'#777b74':'#617c5c';c.strokeStyle=rock?'#a3a298':'#445e49';c.lineWidth=Math.max(.5,.55/s);
      c.beginPath();c.arc(p.x,p.y,radius,0,Math.PI*2);c.fill();c.stroke();
    }
    for(const b of r.buildings||[]){c.fillStyle=b.kind==='home'?'#8b8170':'#a18f78';c.fillRect(b.x,b.y,b.w,b.h);c.lineWidth=Math.max(1,1/s);c.strokeStyle='#4b514b';c.strokeRect(b.x,b.y,b.w,b.h);c.beginPath();c.moveTo(b.x,b.y+b.h/2);c.lineTo(b.x+b.w,b.y+b.h/2);c.strokeStyle='#c5b4a0';c.stroke()}
    c.restore();
    c.save();c.strokeStyle='#939b8b';c.lineWidth=1/s;c.beginPath();
    c.moveTo(ox,oy);c.lineTo(ox+w,oy);c.moveTo(ox,oy+h);c.lineTo(ox+w,oy+h);
    for(const x of [ox,ox+w]){
      const openings=data.links.filter(l=>l.global_seam_x===x&&l.ends.some(e=>e.zone_id===z.id)).map(l=>l.corridor_y).sort((a,b)=>a[0]-b[0]);let y=oy;for(const [a,b] of openings){c.moveTo(x,y);c.lineTo(x,a);y=b}c.moveTo(x,y);c.lineTo(x,oy+h);
    }c.stroke();c.restore();
  }
  function label(text,x,y,color='#e6e0cf',size=11){
    c.font='600 '+size+'px "1W Viet Serif",Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.strokeStyle='#293c36';c.lineWidth=2.8;c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y)
  }
  function draw(){
    if(!visible()||!cam||!data)return;const s=cam.fit*cam.zoom;
    const owners=data.zones.flatMap(z=>z.chunks.map(q=>({zone_id:z.id,cx:q.cx,cy:q.cy,bounds_px:q.bounds_px.map((v,i)=>v+z.origin_px[i%2])})));
    const gs=ground.update(data.ground_tiles||[],cam,owners);
    for(const [k,v] of Object.entries(gs))cv.dataset['ground'+k[0].toUpperCase()+k.slice(1)]=String(v);
    cv.dataset.cameraWorldX=cam.cx.toFixed(4);cv.dataset.cameraWorldY=cam.cy.toFixed(4);cv.dataset.cameraScale=s.toFixed(6);
    status.textContent='Đã xây · '+(gs.mode==='raster'?'Địa hình chi tiết':gs.reason==='loading'?'Địa đồ · đang tải chi tiết':'Địa đồ tổng quan')+' · px địa phương';
    c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#26332e';c.fillRect(0,0,cam.width,cam.height);
    c.save();c.translate(cam.width/2-cam.cx*s,cam.height/2-cam.cy*s);c.scale(s,s);c.imageSmoothingEnabled=false;
    const [l,t]=LOCAL_GEO.unproject([0,0],cam),[right,bottom]=LOCAL_GEO.unproject([cam.width,cam.height],cam);
    for(const z of data.zones){const [x,y]=z.origin_px,[w,h]=z.size_px;if(x<right&&x+w>l&&y<bottom&&y+h>t)paintWorld(z,gs.mode==='raster')}
    // Mark only the known continuous walk aperture, no portal or route jump.
    for(const l of data.links){const x=l.global_seam_x,[a,b]=l.corridor_y;c.strokeStyle='#f0dfb8';c.lineWidth=1.6/s;c.setLineDash([3/s,3/s]);c.beginPath();c.moveTo(x,a);c.lineTo(x,b);c.stroke();c.setLineDash([])}
    c.restore();
    const occupied=[];
    for(const z of data.zones){
      const [w,h]=z.size_px,[zx,zy]=LOCAL_GEO.project(LOCAL_GEO.global(z,[w/2,Math.min(18,h/2)]),cam);
      if(zx>10&&zx<cam.width-10&&zy>16&&zy<cam.height-16)label(z.name,zx,zy,'#f0e1c3',cam.width<600?12:14);
      for(const b of z.records.buildings||[]){
        if(s<.42)continue;
        const [x,y]=LOCAL_GEO.project(LOCAL_GEO.global(z,[b.x+b.w/2,b.y+b.h/2]),cam);
        if(x<0||y<0||x>cam.width||y>cam.height||b.kind==='home'&&s<.75)continue;
        label(b.name,x,y,'#f0e3cd',10);
      }
      for(const p of z.records.pois||[]){
        // Gate is a legacy anchor, not a separate teleport; interior entries
        // and services share physical door/yard positions.
        if(p.kind==='gate'||s<.65&&p.kind==='door')continue;
        const [x,y]=LOCAL_GEO.project(LOCAL_GEO.global(z,[p.x,p.y]),cam);if(x<-8||y<-8||x>cam.width+8||y>cam.height+8)continue;
        if(s<.55&&occupied.some(q=>Math.hypot(q[0]-x,q[1]-y)<12))continue;occupied.push([x,y]);
        const active=selected?.key===p.key&&selected?.zone===z.id;
        c.fillStyle=p.kind==='herb'?'#d5e4b9':p.kind==='ore'?'#cad5d5':p.kind==='altar'?'#eed6a4':'#e1c7a6';c.strokeStyle='#344b42';c.lineWidth=1.4;c.beginPath();c.arc(x,y,active?5:3.2,0,Math.PI*2);c.fill();c.stroke();
        if(active)label(p.name,x,y-13,'#fff0d2',12);
      }
    }
    const snapshot=playerSnapshot();playerLegend.hidden=!snapshot;
    if(snapshot){const [x,y]=LOCAL_GEO.project(snapshot,cam);if(x>=0&&x<=cam.width&&y>=0&&y<=cam.height){c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fillStyle='#f8e8a9';c.fill();c.lineWidth=1.7;c.strokeStyle='#36463f';c.stroke();label('Bạn',x,y-12,'#fff0c6',11)}}
    const targetLen=Math.min(90,cam.width/3)/s;const pow=10**Math.floor(Math.log10(targetLen));const maxLen=[5,2,1].map(n=>n*pow).find(n=>n<=targetLen)??pow;const px=maxLen*s;
    c.strokeStyle='#dad9c9';c.lineWidth=1.5;c.beginPath();c.moveTo(12,cam.height-15);c.lineTo(12+px,cam.height-15);c.moveTo(12,cam.height-19);c.lineTo(12,cam.height-11);c.moveTo(12+px,cam.height-19);c.lineTo(12+px,cam.height-11);c.stroke();
    label(maxLen+' px',12+px/2,cam.height-26,'#e1dfcd',10);read.textContent=Math.round(cam.zoom*100)+'%';
  }
  function setCoord(p){const w=LOCAL_GEO.unproject(p,cam),z=LOCAL_GEO.zoneAt(data.zones,w);coord.textContent=z?z.name+' · X '+Math.round(w[0])+' / Y '+Math.round(w[1])+' px':'Ngoài vùng đã xây'}
  function selectAt(p){
    let best=null;for(const z of data.zones)for(const r of z.records.pois||[]){
      if(r.kind==='gate')continue;
      const q=LOCAL_GEO.project(LOCAL_GEO.global(z,[r.x,r.y]),cam),d=Math.hypot(q[0]-p[0],q[1]-p[1]);
      if(d<=12&&(!best||d<best.d))best={r,z,d}
    }
    if(best){selected={key:best.r.key,zone:best.z.id};const [x,y]=LOCAL_GEO.global(best.z,[best.r.x,best.r.y]);detail.textContent=best.r.name+' · '+best.z.name+' · X '+x+' / Y '+y+' px (điểm tĩnh, không phải trạng thái hiện tại)';}
    else{const w=LOCAL_GEO.unproject(p,cam),z=LOCAL_GEO.zoneAt(data.zones,w);if(z){const [x,y]=LOCAL_GEO.local(z,w),b=(z.records.buildings||[]).find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);if(b){selected=null;detail.textContent=b.name+' · '+z.name+' · mặt bằng tĩnh';schedule();return}}clearSelection()}
    schedule();
  }
  function pinchState(){const [a,b]=pointers.values();return {distance:Math.hypot(a[0]-b[0],a[1]-b[1]),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]}}
  cv.addEventListener('wheel',e=>{if(!cam)return;e.preventDefault();const p=canvasPoint(e);cam=LOCAL_GEO.zoomAt(cam,GEO.wheelFactor(e.deltaY,e.deltaMode,cam.height),p);schedule()},{passive:false});
  cv.addEventListener('pointerdown',e=>{if(!cam||e.button!==0||pointers.size>=2)return;const p=canvasPoint(e);cv.setPointerCapture(e.pointerId);pointers.set(e.pointerId,p);if(pointers.size===2){pinch=pinchState();drag=true}else{start=p;drag=false}});
  cv.addEventListener('pointermove',e=>{if(!cam)return;const p=canvasPoint(e);setCoord(p);if(!pointers.has(e.pointerId))return;const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,p);if(pointers.size===2&&pinch){const next=pinchState();if(next.distance>2&&pinch.distance>2)cam=LOCAL_GEO.zoomAt(cam,next.distance/pinch.distance,next.mid,pinch.mid);pinch=next;drag=true;schedule();return}if(start&&(drag||Math.hypot(p[0]-start[0],p[1]-start[1])>4)){drag=true;cam=LOCAL_GEO.pan(cam,p[0]-prev[0],p[1]-prev[1]);schedule()}});
  function end(e){if(!cam||!pointers.has(e.pointerId))return;const p=canvasPoint(e),wasPinch=!!pinch;pointers.delete(e.pointerId);pinch=null;if(pointers.size){start=[...pointers.values()][0];drag=true;return}if(e.type==='pointerup'&&!drag&&!wasPinch)selectAt(p);start=null;drag=false}
  for(const name of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(name,end);
  cv.addEventListener('keydown',e=>{if(!cam)return;const k=e.key;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home'].includes(k)){e.preventDefault();if(k==='Home')cam=LOCAL_GEO.make(data.bounds_px,cam.width,cam.height);else if(k==='+'||k==='-')cam=LOCAL_GEO.zoomAt(cam,k==='+'?1.3:1/1.3,[cam.width/2,cam.height/2]);else cam=LOCAL_GEO.pan(cam,k==='ArrowLeft'?60:k==='ArrowRight'?-60:0,k==='ArrowUp'?60:k==='ArrowDown'?-60:0);schedule()}});
  document.getElementById('localIn').onclick=()=>{if(cam){cam=LOCAL_GEO.zoomAt(cam,1.4,[cam.width/2,cam.height/2]);schedule()}};
  document.getElementById('localOut').onclick=()=>{if(cam){cam=LOCAL_GEO.zoomAt(cam,1/1.4,[cam.width/2,cam.height/2]);schedule()}};
  document.getElementById('localFit').onclick=()=>{if(cam){cam=LOCAL_GEO.make(data.bounds_px,cam.width,cam.height);schedule()}};
  zonePicker.onchange=()=>focusZone(zonePicker.value);
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();close()}else if(e.target!==cv&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))e.preventDefault()});
  back.onclick=close;trigger.onclick=()=>open(entryZone,returnFocus,true);
  if(document.fonts) void document.fonts.load('700 12px "1W Viet Serif"').then(schedule).catch(()=>{});
  new ResizeObserver(size).observe(cv);
  return {open,openPreferred,close,isOpen:()=>!panel.hidden};
})();
