// Pure local-plane camera; deliberately independent of macro map scale/anchor.
const LOCAL_GEO=(()=>{
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  // Keep the local-scale detail reachable as the authored plane grows.
  const zoomLimit=fit=>Math.max(12,2/fit);
  const view=c=>({...c,scale:c.fit*c.zoom});
  const project=(p,c)=>{const s=c.fit*c.zoom;return [c.width/2+(p[0]-c.cx)*s,c.height/2+(p[1]-c.cy)*s]};
  const unproject=(p,c)=>{const s=c.fit*c.zoom;return [c.cx+(p[0]-c.width/2)/s,c.cy+(p[1]-c.height/2)/s]};
  const constrained=c=>{
    const [x0,y0,x1,y1]=c.bounds,s=c.fit*c.zoom,hw=c.width/(s*2),hh=c.height/(s*2);
    return {...c,cx:2*hw>=x1-x0?(x0+x1)/2:clamp(c.cx,x0+hw,x1-hw),cy:2*hh>=y1-y0?(y0+y1)/2:clamp(c.cy,y0+hh,y1-hh)};
  };
  const make=(bounds,width,height,cx=(bounds[0]+bounds[2])/2,cy=(bounds[1]+bounds[3])/2,zoom=1)=>{const fit=Math.min(width/(bounds[2]-bounds[0]),height/(bounds[3]-bounds[1]))*.94;return constrained({bounds,width,height,cx,cy,zoom:clamp(zoom,1,zoomLimit(fit)),fit})};
  const resize=(c,width,height)=>{if(width<1||height<1)return c;const next=make(c.bounds,width,height,c.cx,c.cy);return constrained({...next,cx:c.cx,cy:c.cy,zoom:c.zoom===1?1:clamp(c.fit*c.zoom/next.fit,1,zoomLimit(next.fit))})};
  const pan=(c,dx,dy)=>constrained({...c,cx:c.cx-dx/(c.fit*c.zoom),cy:c.cy-dy/(c.fit*c.zoom)});
  const zoomAt=(c,factor,anchor,oldAnchor=anchor)=>{if(!Number.isFinite(factor)||factor<=0)return c;const p=unproject(oldAnchor,c),next={...c,zoom:clamp(c.zoom*factor,1,zoomLimit(c.fit))},q=unproject(anchor,next);return constrained({...next,cx:next.cx+p[0]-q[0],cy:next.cy+p[1]-q[1]})};
  const global=(zone,p)=>[zone.origin_px[0]+p[0],zone.origin_px[1]+p[1]];
  const local=(zone,p)=>[p[0]-zone.origin_px[0],p[1]-zone.origin_px[1]];
  const zoneAt=(zones,p)=>zones.find(z=>{const [x,y]=local(z,p);return x>=0&&y>=0&&x<z.size_px[0]&&y<z.size_px[1]});
  return {zoomLimit,make,resize,pan,zoomAt,view,project,unproject,global,local,zoneAt};
})();
