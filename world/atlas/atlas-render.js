const WW=GEO.dimensions.width,HH=GEO.dimensions.height,ALL_LOCATIONS=GEO.locations,
  loc=Object.fromEntries(ALL_LOCATIONS.map(l=>[l.id,l])),reg=Object.fromEntries(WORLD.regions.map(r=>[r.id,r]));
const $=id=>document.getElementById(id), canvas=$('map'),ctx=canvas.getContext('2d'),mini=$('minimap'),mx=mini.getContext('2d');
const tileLayer=new TileLayer(TILES,new URL("./atlas-tiles/",document.baseURI),()=>schedule());
let masterMode="off";
let artMode=true, width=1,height=1,dpr=1,fitScale=GEO.makeCamera(1,1).fitScale,zoom=1,cx=GEO.worldCenter[0],cy=GEO.worldCenter[1],selected=null,selectedRegion=null,
 showRegion=true,showRoute=false,hitMarkers=[],pressed=false,dragMoved=false,lastPointer={x:0,y:0},startPointer={x:0,y:0},frame=0;
const pointers=new Map();let pinch=null;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),scale=()=>fitScale*zoom, camera=()=>({width,height,cx,cy,fitScale,zoom}),view=()=>GEO.cameraView(camera());
function setCamera(c){({width,height,cx,cy,fitScale,zoom}=c)}
function worldTo(x,y){return GEO.project([x,y],view())}
function screenTo(x,y){return GEO.unproject([x,y],view())}
function clampCam(){setCamera(GEO.clampCamera(camera()))}
function panBy(dx,dy){setCamera(GEO.panCamera(camera(),dx,dy));schedule()}
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
function resize(){const r=canvas.getBoundingClientRect();if(r.width<1||r.height<1)return;setCamera(GEO.resizeCamera(camera(),r.width,r.height));dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);const mr=mini.getBoundingClientRect();mini.width=Math.round(mr.width*dpr);mini.height=Math.round(mr.height*dpr);schedule()}
function addPoly(path,pts){pts.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath()}
function singlePath(poly){const p=new Path2D();addPoly(p,poly);return p}
const landPath=new Path2D();GEO.canonicalLand.forEach(poly=>addPoly(landPath,poly));
const islandPaths=WORLD.islands.map(i=>({island:i,path:singlePath(i.polygon)}));
const regionPaths=WORLD.regions.filter(r=>r.id!=='dong_hai').map(r=>({region:r,path:singlePath(r.polygon)}));
const landFill='#859579',waterFill='#264c54',coastColor='#b9b39a';
const [OX,OY]=GEO.bounds;
const baseWater='#264c54',baseLand='#859579';
// Muted neutral geographic fills based on canonical region colors.
// No synthetic local detail is invented at unsupported magnification.
function inkColor(hex,lowNoise){
  if(!lowNoise)return hex;
  const n=parseInt(hex.slice(1),16),rgb=[n>>16,(n>>8)&255,n&255],gray=Math.round(rgb[0]*.2+rgb[1]*.6+rgb[2]*.2);
  return '#'+rgb.map(v=>Math.round((v*.46+gray*.54)*.80+12).toString(16).padStart(2,'0')).join('');
}
function paintTerrain(c,lowNoise){
  c.fillStyle=inkColor(baseWater,lowNoise);c.fillRect(OX,OY,WW,HH);
  c.save();c.clip(landPath);c.fillStyle=inkColor(baseLand,lowNoise);c.fillRect(OX,OY,WW,HH);
  c.restore();
}
function drawCoast(c,project,micro=false){
  c.save();c.lineJoin='round';c.lineCap='round';const paths=new Path2D();
  for(const poly of GEO.canonicalLand)addPoly(paths,poly.map(project));
  c.strokeStyle='#344d48';c.lineWidth=micro?.9:1.9;c.stroke(paths);
  c.strokeStyle=coastColor;c.lineWidth=micro?.35:.7;c.stroke(paths);c.restore();
}

// Master geography is an authored relative relief grid, not a gameplay DEM.
// Clip the categorical raster to canonical coastline; exact vectors remain above.
const reliefPalette=['#a9b694','#91a586','#788e76','#68766b','#a8ada3','#e5e8df'];
const reliefNames=['1–110','111–249','250–419','420–649','650–799','800–1000'];
const biomePalette=['#264c54','#c5b9a0','#dde3dc','#a6aaa0','#b8a480','#baa879','#7ea4a5','#537a68','#68836b','#a0afa6','#a8b692'];
const biomeNames=['Biển','Ven biển','Tuyết','Núi cao','Thảo nguyên khô','Sa mạc','Ven sông','Rừng ẩm','Rừng','Thảo nguyên lạnh','Đồng cỏ'];
function reliefBand(h){return h<=110?0:h<250?1:h<420?2:h<650?3:h<800?4:5}
const masterRaster={};
// Hillshade derives solely from neighboring relief samples. Keep contrast
// subtle so legend classes retain meaning; no additional samples are invented.
function shadedMaster(hex,i,mode){
  const h=MASTER.heights[i],x=i%MASTER.width,w=MASTER.width;
  const sample=j=>j>=0&&j<MASTER.heights.length&&MASTER.heights[j]>=0?MASTER.heights[j]:h;
  const west=sample(x>0?i-1:i),east=sample(x<w-1?i+1:i),north=sample(i-w),south=sample(i+w);
  const shade=clamp((west-east+north-south)/220,-.20,.20)*(mode==='relief'?1:.55);
  const n=parseInt(hex.slice(1),16);
  return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(clamp(v*(1+shade),0,255)).toString(16).padStart(2,'0')).join('');
}
function masterImage(mode){
  if(masterRaster[mode])return masterRaster[mode];
  const image=document.createElement('canvas');image.width=MASTER.width;image.height=MASTER.height;
  const c=image.getContext('2d');
  for(let i=0;i<MASTER.heights.length;i++){
    const h=MASTER.heights[i];if(h<0)continue;
    c.fillStyle=shadedMaster(mode==='relief'?reliefPalette[reliefBand(h)]:biomePalette[MASTER.biomes[i]],i,mode);
    c.fillRect(i%MASTER.width,Math.floor(i/MASTER.width),1,1);
  }
  return masterRaster[mode]=image;
}
function drawMaster(c,ox,oy,s,layer=masterMode,opacity=1,soft=false){
  c.save();c.translate(ox,oy);c.scale(s,s);c.translate(-OX,-OY);c.clip(landPath);
  c.globalAlpha=opacity;c.imageSmoothingEnabled=soft;c.drawImage(masterImage(layer),OX,OY,WW,HH);c.restore();
}
function masterSample(x,y){
  const i=Math.floor((x-OX)/MASTER.cell_size_macro),j=Math.floor((y-OY)/MASTER.cell_size_macro);
  if(i<0||i>=MASTER.width||j<0||j>=MASTER.height)return 'Ngoài khung';
  const k=j*MASTER.width+i,h=MASTER.heights[k];
  return h<0?'Biển / ô không có mẫu':masterMode==='relief'?('Cao độ tương đối '+h+'/1000'):biomeNames[MASTER.biomes[k]];
}
function exactCoord(v){if(typeof v==='number')return v;const [n,d]=v.split('/').map(Number);return n/d}
function drawTerrain(c,mode,ox,oy,s){
  // Canonical vector fills provide instant background on cold loads and
  // definitive low-noise cartography where no finer texture/terrain exists.
  c.save();c.translate(ox,oy);c.scale(s,s);c.translate(-OX,-OY);paintTerrain(c,mode==='vector-detail');c.restore();
  let stats={level:-1,visible:0,ready:0,fallback:0};
  if(masterMode!=='off'){tileLayer.suspend();drawMaster(c,ox,oy,s)}
  else {
    // The tile compositor already combines original ImageGen textures with
    // master biome/relief. Use an uninterrupted matching background while
    // tiles load (and at survey zoom); never double-wash the streamed art.
    if(artMode){drawMaster(c,ox,oy,s,'biome',.65,true);drawMaster(c,ox,oy,s,'relief',.20,true)}
    if(mode==='tiles')stats=tileLayer.draw(c,view(),dpr);else tileLayer.suspend();
  }
  canvas.dataset.masterMode=masterMode;
  const diag=tileLayer.diagnostics();
  for(const [key,value] of Object.entries({terrainMode:mode,tileLod:stats.level,tileVisible:stats.visible,tileReady:stats.ready,tileFallback:stats.fallback,tileDecoded:diag.decoded,tilePending:diag.pending,tileErrors:diag.errors}))canvas.dataset[key]=String(value);
  const hint=masterMode!=='off'?'Lớp quy hoạch hư cấu: ô 80 macro, không tăng độ chi tiết khi zoom':mode==='vector-detail'?'Đã đạt độ chi tiết địa hình hiện có · Hiển thị địa lý gốc, chưa khảo sát chi tiết khu vực':mode==='tiles'&&stats.ready+stats.fallback<stats.visible?'Đang tải họa tiết · Tọa độ gốc giữ nguyên':'Tọa độ chuẩn · Cuộn để zoom · Kéo để di chuyển · Chọn địa danh để xem thông tin';
  const hintEl=$('hint');hintEl.dataset.terrainMode=masterMode!=='off'?'vector-detail':mode;if(hintEl.textContent!==hint)hintEl.textContent=hint;
}
function drawGeoPath(c,points,project,close=false){c.beginPath();points.forEach((p,i)=>{const [x,y]=project(p);if(i)c.lineTo(x,y);else c.moveTo(x,y)});if(close)c.closePath()}
function strokeLabel(text,x,y,size=13,fill='#eee8d4',align='center',weight='600'){
  ctx.font=`${weight} ${size}px "1W Viet Serif",Georgia,serif`;ctx.textAlign=align;ctx.textBaseline='middle';
  ctx.lineJoin='round';ctx.strokeStyle='#314640';ctx.lineWidth=2.7;ctx.strokeText(text,x,y);ctx.fillStyle=fill;ctx.fillText(text,x,y)
}
function drawGeography(c,project,micro=false){
  c.save();c.lineJoin='round';c.lineCap='round';
  if(showRegion){
    c.save();c.globalAlpha=.48;c.strokeStyle='#d0d2c6';c.lineWidth=micro?.35:.75;c.setLineDash(micro?[1,3]:[2,6]);
    // The region outlines are clipped to the true mainland. This is geographical
    // demarcation only. It never represents political ownership.
    const lp=new Path2D();addPoly(lp,WORLD.continent.coastline.map(project));
    c.clip(lp);
    for(const {region} of regionPaths){drawGeoPath(c,region.polygon,project,true);c.stroke()}
    c.restore();
  }
  for(const range of WORLD.mountain_ranges){
    // The default art already depicts relief; a thick straight line incorrectly
    // reads as a road. Exact reference centerlines are still visible as a thin
    // dotted line, with more contrast in explicit thematic/vector layers.
    c.save();c.globalAlpha=masterMode!=='off'||!artMode?.78:.38;
    c.strokeStyle='#d6d8ca';c.lineWidth=micro?.45:.85;c.setLineDash(micro?[1,2]:[2,4]);
    drawGeoPath(c,range.points,project);c.stroke();c.restore();
  }
  // Draw after mountain ridges so headwaters remain visible.
  for(const river of WORLD.rivers){
    drawGeoPath(c,river.points,project);c.strokeStyle='#385f64';c.lineWidth=micro?1.25:2.6;c.stroke();c.strokeStyle='#9cbfc2';c.lineWidth=micro?.55:1.3;c.stroke();
  }
  if(showRoute){
    c.strokeStyle='#dfc58d';c.lineWidth=micro?.7:1.6;c.setLineDash(micro?[1,3]:[4,6]);
    for(const route of MASTER.routes){
      c.strokeStyle=route.mode==='marine_corridor'?'#9bc7c9':'#dfc58d';
      drawGeoPath(c,route.points,project);c.stroke();
      if(!micro&&zoom>=3){c.save();c.setLineDash([]);c.fillStyle='#e0a580';for(const e of route.events){const [x,y]=project(e.position_exact.map(exactCoord));c.fillRect(x-2,y-2,4,4)}c.restore()}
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
  const [ox,oy]=worldTo(OX,OY),s=scale();ctx.imageSmoothingEnabled=false;
  const mode=terrainMode(TILES,s,dpr,artMode,zoom);drawTerrain(ctx,mode,ox,oy,s);
  const project=p=>worldTo(...p);drawCoast(ctx,project);drawGeography(ctx,project);
  // Field is only 60 macro units from the village. At small scale its
  // overlapping marker is intentionally suppressed; sidebar/search always work.
  const visible=visibleLocations();
  const names=[];hitMarkers=[];const boxes=[];
  for(const p of visible){
    const [x,y]=project(p.world_position);if(x<-12||x>width+12||y<-12||y>height+12)continue;
    marker(p,x,y);hitMarkers.push({p,x,y});names.push({p,x,y});
    boxes.push([x-9,y-8,x+9,y+8]);
  }
  function putLabel(text,x,y,size,color,options,weight='600'){
    ctx.font=`${weight} ${size}px "1W Viet Serif",Georgia,serif`;const tw=ctx.measureText(text).width+9,hh=size/2+3;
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
  mx.save();mx.scale(mw/WW,mh/HH);mx.translate(-OX,-OY);paintTerrain(mx,true);mx.clip(landPath);mx.globalAlpha=.78;mx.imageSmoothingEnabled=true;mx.drawImage(masterImage('biome'),OX,OY,WW,HH);mx.restore();
  const project=p=>GEO.toMini(p,mw,mh);drawCoast(mx,project,true);drawGeography(mx,project,true);
  const [a,b]=GEO.toMini(screenTo(0,0),mw,mh),[c,d]=GEO.toMini(screenTo(width,height),mw,mh);
  const x=clamp(a,0,mw),y=clamp(b,0,mh),w=clamp(c,0,mw)-x,h=clamp(d,0,mh)-y;
  mx.fillStyle='#f0d79620';mx.fillRect(x,y,w,h);mx.strokeStyle='#fbe2a0';mx.lineWidth=1.25;mx.strokeRect(x+.6,y+.6,Math.max(0,w-1.2),Math.max(0,h-1.2));
  const target=selected??loc[WORLD.spawn.location_id],[px,py]=GEO.toMini(target.world_position,mw,mh);mx.fillStyle='#ffedb4';mx.beginPath();mx.arc(px,py,2.5,0,Math.PI*2);mx.fill();
}
function zoomAt(factor,x=width/2,y=height/2,oldX=x,oldY=y){setCamera(GEO.zoomCamera(camera(),factor,[x,y],[oldX,oldY]));schedule()}
function focusDisplay(x,y,z){setCamera(GEO.focusCamera(camera(),[x,y],z));schedule()}
function focus(x,y,z){focusDisplay(x,y,z)}
function focusPlace(p,z){const distance=a=>Math.hypot(...a.world_position.map((v,i)=>v-p.world_position[i]));const other=GEO.active.filter(a=>a.id!==p.id).sort((a,b)=>distance(a)-distance(b))[0];if(GEO.active.some(a=>a.id===p.id)&&other){setCamera(GEO.focusClosePair(camera(),p.world_position,other.world_position,z));schedule()}else focus(...p.world_position,z)}
const types={capital:'Đô thành',city:'Thành trì',town:'Trấn',village:'Thôn',field:'Ngoại vực',sect:'Tông môn',forbidden:'Cấm địa / bí cảnh',port:'Bến cảng'};
function fit(){if(typeof LOCAL_ATLAS!=='undefined'&&LOCAL_ATLAS.isOpen())LOCAL_ATLAS.close();selected=null;selectedRegion=null;focusDisplay(...GEO.worldCenter,1);$('detail').innerHTML='<div class="label">KHU VỰC TRỌNG TÂM</div><div class="detailtitle">Nhân Giới</div><p class="detaildesc">'+WORLD.regions.length+' đại vực, '+WORLD.locations.length+' địa danh đã quy hoạch, '+WORLD.islands.length+' đảo. '+GEO.playableZones.length+' vùng đang chơi được; địa lý giữ nguyên khi thế giới mở rộng.</p><div class="coords">0–12.000 · 0–8.000</div><span class="pill">Dữ liệu tọa độ gốc</span>';updateRegions()}
function selectLocation(p,doFocus=false){
  if(typeof LOCAL_ATLAS!=='undefined'&&LOCAL_ATLAS.isOpen())LOCAL_ATLAS.close();
  selected=p;selectedRegion=p.region_id;const r=reg[p.region_id],isStart=p.id===WORLD.spawn.location_id,isField=p.id==='thanh_khe_ngoai_vuc',ready=GEO.active.some(z=>z.id===p.id);
  const localZone=GEO.playableZones.find(z=>(z.location_id||z.id)===p.id&&LOCAL_ATLAS_META.zone_ids.includes(z.id));
  const partial=localZone&&localZone.name!==p.name&&localZone.location_id===p.id;
  const desc=partial?('Đã mở '+localZone.name+'; những khu khác vẫn đang quy hoạch.'):isStart?'Thôn làng xuất phát. Có đường làng, nhà dân, hiệu thuốc, lò rèn; Đường phía đông nối liền Thanh Khê Ngoại Vực.':isField?'Khu vực phía đông thôn, có thảo dược, khoáng sản, yêu thú, đường mòn và nơi tu luyện. Đường phía tây nối liền thôn làng.':`${p.name} là địa điểm cố định trên bản đồ Nhân Giới. ${ready?'Đã mở gameplay.':'Đang quy hoạch, chưa mở gameplay.'}`;
  $('detail').innerHTML=`<div class="label">${types[p.type]||p.type} · ${r.name}</div><div class="detailtitle">${p.name}</div><span class="pill ${ready?'ready':''}">${partial?'Đã mở một khu':ready?'Đang chơi được':'Đang quy hoạch'}</span><p class="detaildesc">${desc}</p>${p.starting_faction?'<div class="label">THẾ LỰC DỰ KIẾN</div><p style="margin:4px 0 8px">'+p.starting_faction+'</p>':''}<div class="coords">X ${p.world_position[0].toLocaleString('vi-VN')} · Y ${p.world_position[1].toLocaleString('vi-VN')}</div><div class="detailactions"><button id="focusSelected">Định vị</button><button id="viewRegion">Xem đại vực</button></div>`;
  $('focusSelected').onclick=()=>focusPlace(p,ready?12:5);$('viewRegion').onclick=()=>selectRegion(r);
  if(ready&&localZone){
    const row=document.createElement('div'),btn=document.createElement('button');row.className='local-detail-entry';
    btn.textContent='Xem địa đồ địa phương';btn.onclick=()=>LOCAL_ATLAS.open(localZone.id,btn,true);row.append(btn);$('detail').append(row);
  }

  if(doFocus)focusPlace(p,ready?12:4.5);updateRegions();schedule();
}
function selectRegion(r){if(typeof LOCAL_ATLAS!=='undefined'&&LOCAL_ATLAS.isOpen())LOCAL_ATLAS.close();selected=null;selectedRegion=r.id;let entries=ALL_LOCATIONS.filter(p=>p.region_id===r.id);$('detail').innerHTML=`<div class="label">ĐẠI VỰC</div><div class="detailtitle">${r.name}</div><span class="pill ${GEO.active.some(z=>z.region_id===r.id)?'ready':''}">${GEO.active.some(z=>z.region_id===r.id)?'Có vùng đang chơi':'Đang quy hoạch'}</span><p class="detaildesc">${r.desc}. ${entries.length} địa danh đã định vị. Có thể tiếp tục thêm thành, thôn, động phủ và tông môn mà không thay đổi tọa độ hiện tại.</p><div class="coords">X ${r.center[0]} · Y ${r.center[1]}</div><div class="results show" id="regionPlaces"></div>`;for(const p of entries){const b=document.createElement('button');b.className='result';b.textContent=p.name;b.onclick=()=>selectLocation(p,true);$('regionPlaces').append(b)}focus(...r.center,2.7);updateRegions()}
function updateRegions(){document.querySelectorAll('.region').forEach(el=>el.classList.toggle('active',el.dataset.id===selectedRegion||el.dataset.id===selected?.id))}
for(const z of GEO.playableZones){const p=loc[z.location_id||z.id],b=document.createElement('button');b.className='region';b.dataset.id=z.location_id||z.id;b.innerHTML=`<i></i><span>${z.name}</span><small>Đã mở</small>`;b.onclick=()=>p?selectLocation(p,true):LOCAL_ATLAS.open(z.id,b,true);$('playable').append(b)}
for(const r of WORLD.regions){const b=document.createElement('button');b.className='region';b.dataset.id=r.id;b.innerHTML=`<i style="background:${r.color}"></i><span>${r.name}</span><small>${ALL_LOCATIONS.filter(p=>p.region_id===r.id).length} điểm</small>`;b.onclick=()=>selectRegion(r);$('regions').append(b)}
function visibleLocations(){return ALL_LOCATIONS.filter(p=>{if(selected?.id===p.id)return true;if(p.type==='town')return zoom>=2;if(p.type==='field'&&loc[p.parent_id])return Math.hypot(...p.world_position.map((v,i)=>v-loc[p.parent_id].world_position[i]))*scale()>=18;return true})}
function findMarker(x,y){return visibleLocations().map(p=>{const [x,y]=worldTo(...p.world_position);return {p,x,y}}).filter(m=>m.x>=-12&&m.y>=-12&&m.x<=width+12&&m.y<=height+12).sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y)||priority(b.p)-priority(a.p)).find(m=>Math.hypot(x-m.x,y-m.y)<=15)}
function getRegion(p){return GEO.regionAt(p)}
