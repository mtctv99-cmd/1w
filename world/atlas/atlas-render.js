const WW=GEO.dimensions.width,HH=GEO.dimensions.height,ALL_LOCATIONS=GEO.locations,
  loc=Object.fromEntries(ALL_LOCATIONS.map(l=>[l.id,l])),reg=Object.fromEntries(WORLD.regions.map(r=>[r.id,r]));
const $=id=>document.getElementById(id), canvas=$('map'),ctx=canvas.getContext('2d'),mini=$('minimap'),mx=mini.getContext('2d');
const art=new Image();art.src=ART;
let artMode=true, width=1,height=1,dpr=1,fitScale=.05,zoom=1,cx=WW/2,cy=HH/2,selected=null,selectedRegion=null,
 showRegion=true,showRoute=false,hitMarkers=[],pressed=false,dragMoved=false,lastPointer={x:0,y:0},startPointer={x:0,y:0},frame=0;
const pointers=new Map();let pinch=null;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),scale=()=>fitScale*zoom, view=()=>({width,height,cx,cy,scale:scale()});
function worldTo(x,y){return GEO.project([x,y],view())}
function screenTo(x,y){return GEO.unproject([x,y],view())}
function clampCam(){let hw=width/(2*scale()),hh=height/(2*scale());cx=hw>=WW/2?WW/2:clamp(cx,hw,WW-hw);cy=hh>=HH/2?HH/2:clamp(cy,hh,HH-hh)}
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
function resize(){const r=canvas.getBoundingClientRect();width=Math.max(1,r.width);height=Math.max(1,r.height);dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);fitScale=Math.min(width/WW,height/HH)*.98;const mr=mini.getBoundingClientRect();mini.width=Math.round(mr.width*dpr);mini.height=Math.round(mr.height*dpr);clampCam();schedule()}
function addPoly(path,pts){pts.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath()}
function singlePath(poly){const p=new Path2D();addPoly(p,poly);return p}
const landPath=new Path2D();GEO.canonicalLand.forEach(poly=>addPoly(landPath,poly));
const islandPaths=WORLD.islands.map(i=>({island:i,path:singlePath(i.polygon)}));
const regionPaths=WORLD.regions.filter(r=>r.id!=='dong_hai').map(r=>({region:r,path:singlePath(r.polygon)}));
const landFill='#738d69',waterFill='#264c54',coastColor='#c5b58c';
const cellMap={water:0,bac_han:1,tay_hoang:2,trung_chau:3,dong_vuc:4,nam_moc:5,dong_hai:4,reserved:3};
const textures={};
function prepareTextures(){
  if (!art.complete || !art.naturalWidth) return;
  // The generated sheet contains only textures, not geography. Cropping creates
  // equal cells; no baked text, map boundary, river, labels or coordinates.
  const aw=art.naturalWidth/3,ah=art.naturalHeight/2;
  for(const [id, n] of Object.entries(cellMap)){
    const tile=document.createElement('canvas');tile.width=128;tile.height=128;
    const c=tile.getContext('2d');c.imageSmoothingEnabled=false;
    const margin=Math.min(aw,ah)*0.035;
    c.drawImage(art,(n%3)*aw+margin,Math.floor(n/3)*ah+margin,aw-2*margin,ah-2*margin,0,0,tile.width,tile.height);
    textures[id]=tile;
  }
}
let bases={};
const BUFFW=2400, BUFFH=1600, Bscale=BUFFW/WW;
function texturedFill(c,id,color){
  c.fillStyle=color;c.fillRect(0,0,WW,HH);
  if(!textures[id]) return;
  const p=c.createPattern(textures[id],'repeat');if(!p) return;
  // Texture tiles scaled consistently across regions in macro coordinates.
  p.setTransform(new DOMMatrix().scale(7));
  c.save();c.globalAlpha=id==='water'?.55:.68;c.fillStyle=p;c.fillRect(0,0,WW,HH);c.restore();
}
function buildSurface(textured){
  const buf=document.createElement('canvas');buf.width=BUFFW;buf.height=BUFFH;
  const c=buf.getContext('2d');c.imageSmoothingEnabled=false;c.scale(Bscale,Bscale);
  if(textured)texturedFill(c,'water',waterFill);else{c.fillStyle=waterFill;c.fillRect(0,0,WW,HH)}
  c.save();c.clip(landPath);c.fillStyle=landFill;c.fillRect(0,0,WW,HH);
  for(const {region,path} of regionPaths){
    c.save();c.clip(path);
    if(textured)texturedFill(c,region.id,region.color);else {c.fillStyle=region.color;c.fillRect(0,0,WW,HH)}
    c.restore();
  }
  for(const {island,path} of islandPaths){
    c.save();c.clip(path);if(textured)texturedFill(c,island.region_id,landFill);else{c.fillStyle=landFill;c.fillRect(0,0,WW,HH)}c.restore()
  }
  c.restore();
  // Coast outline uses the exact canonical polygon vertices, not a generated image.
  c.strokeStyle='#294f50';c.lineWidth=30;c.lineJoin='round';c.lineCap='round';c.stroke(landPath);
  c.strokeStyle=coastColor;c.lineWidth=13;c.stroke(landPath);
  return buf;
}
function rebuildSurfaces(){bases.plain=buildSurface(false);bases.textured=buildSurface(true)}
function drawGeoPath(c,points,project,close=false){c.beginPath();points.forEach((p,i)=>{const [x,y]=project(p);if(i)c.lineTo(x,y);else c.moveTo(x,y)});if(close)c.closePath()}
function strokeLabel(text,x,y,size=13,fill='#eee8d4',align='center',weight='600'){
  ctx.font=`${weight} ${size}px Georgia,serif`;ctx.textAlign=align;ctx.textBaseline='middle';
  ctx.lineJoin='round';ctx.strokeStyle='#233c35';ctx.lineWidth=3.6;ctx.strokeText(text,x,y);ctx.fillStyle=fill;ctx.fillText(text,x,y)
}
function drawGeography(c,project,micro=false){
  c.save();c.lineJoin='round';c.lineCap='round';
  if(showRegion){
    c.save();c.globalAlpha=.8;c.strokeStyle='#d0cdb0';c.lineWidth=micro?.45:1.15;c.setLineDash(micro?[2,2]:[4,5]);
    // The region outlines are clipped to the true mainland. This is geographical
    // demarcation only. It never represents political ownership.
    const lp=new Path2D();addPoly(lp,WORLD.continent.coastline.map(project));
    c.clip(lp);
    for(const {region} of regionPaths){drawGeoPath(c,region.polygon,project,true);c.stroke()}
    c.restore();
  }
  for(const range of WORLD.mountain_ranges){
    drawGeoPath(c,range.points,project);c.strokeStyle='#45584b';c.lineWidth=micro?1.8:6;c.stroke();
    c.strokeStyle='#adafa0';c.lineWidth=micro?.7:2;c.stroke();
    if(!micro){
      // Each peak symbol is indexed by a canonical mountain range point.
      for(const p of range.points){
        const [x,y]=project(p); const r=clamp(4+zoom*.3,4,7)*range.height;
        c.beginPath();c.moveTo(x-r,y+2);c.lineTo(x,y-r);c.lineTo(x+r,y+2);c.closePath();c.fillStyle='#65796a';c.strokeStyle='#30473c';c.lineWidth=1;c.fill();c.stroke();
        c.beginPath();c.moveTo(x-r*.56,y-r*.02);c.lineTo(x,y-r);c.lineTo(x+r*.48,y-r*.05);c.fillStyle='#d1d6ce';c.fill();
      }
    }
  }
  // Draw after mountain ridges so headwaters remain visible.
  for(const river of WORLD.rivers){
    drawGeoPath(c,river.points,project);c.strokeStyle='#335b61';c.lineWidth=micro?1.6:4.3;c.stroke();c.strokeStyle='#8ab9c3';c.lineWidth=micro?.7:2.1;c.stroke();
  }
  if(showRoute){
    c.strokeStyle='#dfc58d';c.lineWidth=micro?.7:1.6;c.setLineDash(micro?[1,3]:[4,6]);
    for(const path of WORLD.proposed_trade_routes){
      drawGeoPath(c,path.map(id=>loc[id].world_position),project);c.stroke()
    }
  }
  c.restore();
}
function marker(p,x,y){
  const sel=selected?.id===p.id,t=p.type,r=sel?7:t==='capital'?6:4;ctx.save();ctx.translate(x,y);
  ctx.lineWidth=1.5;ctx.strokeStyle='#203e34';
  if(GEO.active.some(a=>a.id===p.id)){
    ctx.strokeStyle='#ead19b';ctx.fillStyle=t==='field'?'#acc7b1':'#fff0c2';ctx.beginPath();ctx.arc(0,0,t==='field'?5:7,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill()
  } else if(t==='sect'){
    ctx.fillStyle='#b3d4b2';ctx.beginPath();ctx.moveTo(0,-r-1);ctx.lineTo(r+1,0);ctx.lineTo(0,r+1);ctx.lineTo(-r-1,0);ctx.closePath();ctx.fill();ctx.stroke()
  } else if(t==='forbidden'){
    ctx.fillStyle='#ceae93';ctx.beginPath();ctx.moveTo(0,-r-1);ctx.lineTo(r+2,r);ctx.lineTo(-r-2,r);ctx.closePath();ctx.fill();ctx.stroke()
  } else if(t==='town'){
    ctx.fillStyle='#d7c49a';ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill();ctx.stroke()
  } else {
    ctx.fillStyle='#d9c5a1';ctx.fillRect(-r,-r,r*2,r*2);ctx.strokeRect(-r,-r,r*2,r*2);
    if(t==='capital'){ctx.fillStyle='#f3e0af';ctx.beginPath();ctx.moveTo(-r-2,-r);ctx.lineTo(0,-r-6);ctx.lineTo(r+2,-r);ctx.closePath();ctx.fill();ctx.stroke()}
  }
  if(sel){ctx.strokeStyle='#ffecb2';ctx.beginPath();ctx.arc(0,0,r+5,0,Math.PI*2);ctx.stroke()}
  ctx.restore();
}
function priority(p){return p.id===selected?.id?12:p.type==='village'?10:p.type==='field'?9:p.type==='capital'?8:p.type==='city'?6:p.type==='sect'?4:p.type==='port'?3:2}
function draw(){
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=waterFill;ctx.fillRect(0,0,width,height);
  const [ox,oy]=worldTo(0,0),s=scale();ctx.imageSmoothingEnabled=false;
  const surface=artMode?bases.textured:bases.plain;if(surface)ctx.drawImage(surface,ox,oy,WW*s,HH*s);
  const project=p=>worldTo(...p);drawGeography(ctx,project);
  // Field is only 60 macro units from the village. At small scale its
  // overlapping marker is intentionally suppressed; sidebar/search always work.
  const distinguishField=Math.abs(loc.thanh_khe_ngoai_vuc.world_position[0]-loc.thanh_khe_thon.world_position[0])*s>=18;
  const visible=ALL_LOCATIONS.filter(p=>(p.type!=='town'||zoom>=2||selected?.id===p.id)&&(p.type!=='field'||distinguishField||selected?.id===p.id));
  const names=[];hitMarkers=[];const boxes=[];
  for(const p of visible){
    const [x,y]=project(p.world_position);if(x<-12||x>width+12||y<-12||y>height+12)continue;
    marker(p,x,y);hitMarkers.push({p,x,y});names.push({p,x,y});
    boxes.push([x-9,y-8,x+9,y+8]);
  }
  function putLabel(text,x,y,size,color,options,weight='600'){
    ctx.font=`${weight} ${size}px Georgia,serif`;const tw=ctx.measureText(text).width+9,hh=size/2+3;
    for(const [dx,dy] of options){
      const lx=x+dx(tw),ly=y+dy,box=[lx-tw/2,ly-hh,lx+tw/2,ly+hh];
      if(box[0]<3||box[2]>width-3||box[1]<2||box[3]>height-2)continue;
      if(boxes.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1]))continue;
      boxes.push(box);strokeLabel(text,lx,ly,size,color,'center',weight);return true;
    }
    return false;
  }
  const below=[[()=>0,18],[()=>0,-18],[w=>w/2+11,0],[w=>-w/2-11,0]];
  // Major geography first, but labels never cover location markers.
  if(showRegion&&zoom<3.3){
    for(const r of WORLD.regions){
      const [x,y]=project(r.center);const sz=clamp(width/66,12,18);
      putLabel(r.name,x,y,sz,'#f1e1ba',[[()=>0,-31],[()=>0,31],[()=>0,-50],[()=>0,50]],'700')
    }
  }
  names.sort((a,b)=>priority(b.p)-priority(a.p));
  const fontSize=width<570?11:13;
  for(const {p,x,y} of names){
    if(zoom<1.2&&width<690&&p.type==='forbidden'&&selected?.id!==p.id)continue;
    const ready=GEO.active.some(a=>a.id===p.id);
    putLabel(p.name,x,y,fontSize,ready||selected?.id===p.id?'#fbe5b5':'#ede8d9',below)
  }
  if(zoom>=1.6||width>=950){
    for(const range of WORLD.mountain_ranges){
      const [x,y]=project(range.points[Math.floor(range.points.length/2)]);
      putLabel(range.name,x,y,10,'#d9dcd1',[[()=>0,-14],[()=>0,14]],'500')
    }
    for(const river of WORLD.rivers){
      const [x,y]=project(river.points[Math.floor(river.points.length/2)]);
      putLabel(river.name,x,y,11,'#b7dce1',[[()=>0,-10],[()=>0,10],[w=>w/2+5,0]],'500')
    }
  }
  $('zoomRead').textContent=Math.round(zoom*100)+'%';drawMini();
}
function drawMini(){
  const mw=mini.width/dpr,mh=mini.height/dpr;
  mx.setTransform(dpr,0,0,dpr,0,0);mx.fillStyle=waterFill;mx.fillRect(0,0,mw,mh);mx.imageSmoothingEnabled=false;
  const base=artMode?bases.textured:bases.plain;if(base)mx.drawImage(base,0,0,mw,mh);
  drawGeography(mx,p=>GEO.toMini(p,mw,mh),true);
  const [a,b]=screenTo(0,0),[c,d]=screenTo(width,height);
  const x=clamp(a/WW*mw,0,mw),y=clamp(b/HH*mh,0,mh),w=clamp(c/WW*mw,0,mw)-x,h=clamp(d/HH*mh,0,mh)-y;
  mx.fillStyle='#f0d79620';mx.fillRect(x,y,w,h);mx.strokeStyle='#fbe2a0';mx.lineWidth=1.25;mx.strokeRect(x+.6,y+.6,Math.max(0,w-1.2),Math.max(0,h-1.2));
  const target=selected??loc[WORLD.spawn.location_id],[px,py]=GEO.toMini(target.world_position,mw,mh);mx.fillStyle='#ffedb4';mx.beginPath();mx.arc(px,py,2.5,0,Math.PI*2);mx.fill();
}
function zoomAt(factor,x=width/2,y=height/2){const p=screenTo(x,y);zoom=clamp(zoom*factor,1,12);const q=screenTo(x,y);cx+=p[0]-q[0];cy+=p[1]-q[1];clampCam();schedule()}
function focusDisplay(x,y,z){cx=x;cy=y;zoom=clamp(z,1,12);clampCam();schedule()}
function focus(x,y,z){focusDisplay(x,y,z)}
const types={capital:'Đô thành',city:'Thành trì',town:'Trấn',village:'Thôn',field:'Ngoại vực',sect:'Tông môn',forbidden:'Cấm địa / bí cảnh',port:'Bến cảng'};
function fit(){selected=null;selectedRegion=null;focusDisplay(WW/2,HH/2,1);$('detail').innerHTML='<div class="label">KHU VỰC TRỌNG TÂM</div><div class="detailtitle">Nhân Giới</div><p class="detaildesc">6 đại vực, 19 địa danh đã quy hoạch, 10 đảo. Hai bản đồ Thanh Khê đang chơi được; địa lý giữ nguyên khi thế giới mở rộng.</p><div class="coords">0–12.000 · 0–8.000</div><span class="pill">Dữ liệu tọa độ gốc</span>';updateRegions()}
function selectLocation(p,doFocus=false){
  selected=p;selectedRegion=p.region_id;const r=reg[p.region_id],isStart=p.id===WORLD.spawn.location_id,isField=p.id===FIELD.id,ready=isStart||isField;
  const desc=isStart?'Thôn làng xuất phát. Có đường làng, nhà dân, hiệu thuốc, lò rèn; Cổng Đông dẫn sang Thanh Khê Ngoại Vực.':isField?'Khu vực phía đông thôn, có thảo dược, khoáng sản, yêu thú, đường mòn và nơi tu luyện. Cổng tây trở về làng.':`${p.name} là địa điểm cố định trên bản đồ Nhân Giới. Đang quy hoạch, chưa mở gameplay.`;
  $('detail').innerHTML=`<div class="label">${types[p.type]||p.type} · ${r.name}</div><div class="detailtitle">${p.name}</div><span class="pill ${ready?'ready':''}">${ready?'Đang chơi được':'Đang quy hoạch'}</span><p class="detaildesc">${desc}</p>${p.starting_faction?'<div class="label">THẾ LỰC DỰ KIẾN</div><p style="margin:4px 0 8px">'+p.starting_faction+'</p>':''}<div class="coords">X ${p.world_position[0].toLocaleString('vi-VN')} · Y ${p.world_position[1].toLocaleString('vi-VN')}</div><div class="detailactions"><button id="focusSelected">Định vị</button><button id="viewRegion">Xem đại vực</button></div>`;
  $('focusSelected').onclick=()=>focus(...p.world_position,ready?12:5);$('viewRegion').onclick=()=>selectRegion(r);
  if(doFocus)focus(...p.world_position,ready?12:4.5);updateRegions();schedule();
}
function selectRegion(r){selected=null;selectedRegion=r.id;let entries=ALL_LOCATIONS.filter(p=>p.region_id===r.id);$('detail').innerHTML=`<div class="label">ĐẠI VỰC</div><div class="detailtitle">${r.name}</div><span class="pill ${r.status==='starter_slice'?'ready':''}">${r.status==='starter_slice'?'Có 2 vùng đang chơi':'Đang quy hoạch'}</span><p class="detaildesc">${r.desc}. ${entries.length} địa danh đã định vị. Có thể tiếp tục thêm thành, thôn, động phủ và tông môn mà không thay đổi tọa độ hiện tại.</p><div class="coords">X ${r.center[0]} · Y ${r.center[1]}</div><div class="results show" id="regionPlaces"></div>`;for(const p of entries){const b=document.createElement('button');b.className='result';b.textContent=p.name;b.onclick=()=>selectLocation(p,true);$('regionPlaces').append(b)}focus(...r.center,2.7);updateRegions()}
function updateRegions(){document.querySelectorAll('.region').forEach(el=>el.classList.toggle('active',el.dataset.id===selectedRegion||el.dataset.id===selected?.id))}
for(const p of GEO.active){const b=document.createElement('button');b.className='region';b.dataset.id=p.id;b.innerHTML=`<i></i><span>${p.name}</span><small>Đã mở</small>`;b.onclick=()=>selectLocation(p,true);$('playable').append(b)}
for(const r of WORLD.regions){const b=document.createElement('button');b.className='region';b.dataset.id=r.id;b.innerHTML=`<i style="background:${r.color}"></i><span>${r.name}</span><small>${ALL_LOCATIONS.filter(p=>p.region_id===r.id).length} điểm</small>`;b.onclick=()=>selectRegion(r);$('regions').append(b)}
function findMarker(x,y){return hitMarkers.slice().sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y)).find(m=>Math.hypot(x-m.x,y-m.y)<=15)}
function getRegion(p){return GEO.regionAt(p)}
