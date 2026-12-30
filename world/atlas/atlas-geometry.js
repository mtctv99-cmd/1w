// This exact geometry core is embedded in the runtime page and tested unchanged.
const GEO = (() => {
  const polygonContains = (p, poly) => {
    let [x,y]=p, inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
      const [a,b]=poly[i], [c,d]=poly[j];
      if ((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) inside=!inside;
    }
    return inside;
  };
  const bounds = WORLD.coordinate_system.bounds;
  const dimensions = {width:bounds[2]-bounds[0],height:bounds[3]-bounds[1]};
  const canonicalLand = [WORLD.continent.coastline,...WORLD.islands.map(i=>i.polygon)];
  const landContains=p=>canonicalLand.some(poly=>polygonContains(p,poly));
  const regionAt=p=> {
    const island=WORLD.islands.find(i=>polygonContains(p,i.polygon));
    if (island) return WORLD.regions.find(r=>r.id===island.region_id)||null;
    if (!polygonContains(p,WORLD.continent.coastline)) return null;
    return WORLD.regions.filter(r=>r.id!=='dong_hai').find(r=>polygonContains(p,r.polygon))||null;
  };
  const project=(p,view)=>[view.width/2+(p[0]-view.cx)*view.scale,view.height/2+(p[1]-view.cy)*view.scale];
  const unproject=(p,view)=>[view.cx+(p[0]-view.width/2)/view.scale,view.cy+(p[1]-view.height/2)/view.scale];
  // Bounds and all points are world units; screen points and view dimensions
  // are CSS pixels. DPR is a renderer-only concern, never a camera input.
  const toMini=(p,w,h)=>[(p[0]-bounds[0])/dimensions.width*w,(p[1]-bounds[1])/dimensions.height*h];
  const fromMini=(p,w,h)=>[bounds[0]+p[0]/w*dimensions.width,bounds[1]+p[1]/h*dimensions.height];
  const worldCenter=[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2];
  const MAX_ZOOM=32;
  const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
  const fitScale=(width,height)=>Math.min(width/dimensions.width,height/dimensions.height)*.98;
  const viewBounds=v=>[...unproject([0,0],v),...unproject([v.width,v.height],v)];
  const cameraView=c=>({width:c.width,height:c.height,cx:c.cx,cy:c.cy,scale:c.fitScale*c.zoom});
  const clampCamera=c=>{
    const v=cameraView(c),hw=v.width/(2*v.scale),hh=v.height/(2*v.scale);
    return {...c,cx:hw>=dimensions.width/2?worldCenter[0]:clamp(c.cx,bounds[0]+hw,bounds[2]-hw),
      cy:hh>=dimensions.height/2?worldCenter[1]:clamp(c.cy,bounds[1]+hh,bounds[3]-hh)};
  };
  const makeCamera=(width,height,cx=worldCenter[0],cy=worldCenter[1],zoom=1)=>
    clampCamera({width,height,cx,cy,zoom:clamp(zoom,1,MAX_ZOOM),fitScale:fitScale(width,height)});
  const resizeCamera=(c,width,height)=>{
    if(width<1||height<1)return c;
    const fs=fitScale(width,height);
    return clampCamera({...c,width,height,fitScale:fs,zoom:c.zoom===1?1:clamp(c.fitScale*c.zoom/fs,1,MAX_ZOOM)});
  };
  const zoomCamera=(c,factor,anchor=[c.width/2,c.height/2],oldAnchor=anchor)=>{
    if(!Number.isFinite(factor)||factor<=0)return c;
    const p=unproject(oldAnchor,cameraView(c)),next={...c,zoom:clamp(c.zoom*factor,1,MAX_ZOOM)},
      q=unproject(anchor,cameraView(next));
    return clampCamera({...next,cx:next.cx+p[0]-q[0],cy:next.cy+p[1]-q[1]});
  };
  const panCamera=(c,dx,dy)=>{
    const s=cameraView(c).scale;
    return clampCamera({...c,cx:c.cx-dx/s,cy:c.cy-dy/s});
  };
  const focusCamera=(c,p,z)=>clampCamera({...c,cx:p[0],cy:p[1],zoom:clamp(z,1,MAX_ZOOM)});
  const focusClosePair=(c,p,neighbor,minZoom=12,minPixels=36)=>{
    const separation=Math.hypot(p[0]-neighbor[0],p[1]-neighbor[1]);
    return focusCamera(c,p,separation>0?Math.max(minZoom,minPixels/(separation*c.fitScale)):minZoom);
  };
  const wheelFactor=(delta,mode,height)=>Math.exp(clamp(-delta*(mode===1?16:mode===2?height:1)*.002,-1.5,1.5));
  // Interior floors are playable spaces within a building, never independent macro landmarks.
  const macroZones=CATALOG.zones.filter(z=>z.kind!=="interior"&&!z.interior&&z.floor==null);
  const extra=macroZones.filter(z=>!z.location_id&&z.macro_visibility!=="parent_only").map(z=>({
    id:z.id,name:z.name,region_id:z.region_id,type:'field',world_position:z.macro_position,
    content_status:z.status==='active'?'playable':'planned',parent_id:z.parent_location_id
  }));
  const activeIds=new Set(macroZones.filter(z=>z.status==='active').map(z=>z.location_id||z.id));
  const locations=[...WORLD.locations,...extra];
  const active = locations.filter(l=>activeIds.has(l.id));
  const playableZones=macroZones.filter(z=>z.status==="active");
  return {polygonContains,landContains,regionAt,bounds,dimensions,worldCenter,canonicalLand,locations,active,playableZones,project,unproject,toMini,fromMini,MAX_ZOOM,viewBounds,cameraView,clampCamera,makeCamera,resizeCamera,zoomCamera,panCamera,focusCamera,focusClosePair,wheelFactor};
})();
