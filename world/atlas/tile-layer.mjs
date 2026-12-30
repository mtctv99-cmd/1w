// Real canvas tile layer, independent of the atlas UI. Coordinates are canonical macro units.
const tileClamp=(v,l,h)=>Math.min(h,Math.max(l,v));
export function selectLevel(manifest,screenScale,dpr=1){
  // Smallest level that supplies at least one source pixel per physical screen pixel.
  const target=screenScale*dpr;
  return manifest.levels.find(l=>l.width/(manifest.bounds[2]-manifest.bounds[0])>=target)?.level
    ?? manifest.levels.at(-1).level;
}
// Do not stretch texture past the native density: crisp exact geometry is
// the truthful representation of unsurveyed detail beyond that resolution.
export function terrainMode(manifest,scale,dpr,artMode,zoom=1){
  if(!artMode)return "vector-manual";
  const max=manifest.levels.at(-1),[x0,y0,x1,y1]=manifest.bounds;
  const sourceDensity=Math.min(max.width/(x1-x0),max.height/(y1-y0));
  return zoom>=10||scale*dpr>sourceDensity*1.2?"vector-detail":"tiles";
}
export function visibleTiles(manifest,level,view){
  const l=manifest.levels.find(x=>x.level===level);
  if(!l)throw Error("Unknown tile level");
  const [minX,minY,maxX,maxY]=manifest.bounds,s=manifest.tile_size;
  const unitX=(maxX-minX)/l.width,unitY=(maxY-minY)/l.height;
  const left=Math.max(minX,view.cx-view.width/2/view.scale);
  const right=Math.min(maxX,view.cx+view.width/2/view.scale);
  const top=Math.max(minY,view.cy-view.height/2/view.scale);
  const bottom=Math.min(maxY,view.cy+view.height/2/view.scale);
  if(right<=left||bottom<=top)return [];
  const x0=tileClamp(Math.floor((left-minX)/(s*unitX)),0,l.columns-1);
  const x1=tileClamp(Math.ceil((right-minX)/(s*unitX))-1,0,l.columns-1);
  const y0=tileClamp(Math.floor((top-minY)/(s*unitY)),0,l.rows-1);
  const y1=tileClamp(Math.ceil((bottom-minY)/(s*unitY))-1,0,l.rows-1);
  const result=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)result.push({level,x,y});
  return result;
}
export class TileLayer{
  constructor(manifest,baseURL,requestDraw,{limit=64,concurrency=6}={}){
    this.manifest=manifest; this.base=new URL(baseURL,globalThis.location?.href||"file:///");
    this.requestDraw=requestDraw;this.limit=limit;this.concurrency=concurrency;
    this.entries=new Map();this.index=new Map();this.wanted=new Set();
    this.active=0;this.queue=[];this.disposed=false;
    for(const l of manifest.levels)for(const t of l.tiles){
      this.index.set(this.id(l.level,t.x,t.y),t);
    }
  }
  id(l,x,y){return `${l}/${x}/${y}`;}
  get(l,x,y){
    const id=this.id(l,x,y),meta=this.index.get(id);if(!meta)return null;
    this.wanted.add(id);
    let item=this.entries.get(id);
    if(item){
      this.entries.delete(id);this.entries.set(id,item);
      if(item.state==="error"&&Date.now()-item.failedAt>5000)this.entries.delete(id);
      else return item;
    }
    item={id,meta,state:"queued"};this.entries.set(id,item);this.queue.push(item);
    return item;
  }
  pump(){
    if(this.disposed)return;
    // Cancel queued offscreen requests; do not interrupt active image decoding.
    this.queue=this.queue.filter(item=>{
      if(this.wanted.has(item.id))return true;
      this.entries.delete(item.id);return false;
    });
    while(this.active<this.concurrency&&this.queue.length){
      const item=this.queue.shift();item.state="loading";this.active++;
      // Content revision prevents stale persistent HTTP cache after art-only rebuild.
      const url=new URL(item.meta.path,this.base);url.searchParams.set("v",item.meta.sha256);
      fetch(url,{cache:"force-cache"})
        .then(r=>{if(!r.ok)throw Error(String(r.status));return r.blob();})
        .then(b=>createImageBitmap(b))
        .then(img=>{
          if(this.disposed){img.close();return;}
          item.image=img;item.state="ready";
        },()=>{item.state="error";item.failedAt=Date.now();})
        .finally(()=>{
          this.active--;this.trim();
          if(!this.disposed){this.pump();this.requestDraw();}
        });
    }
  }
  trim(){
    let count=[...this.entries.values()].filter(x=>x.state==="ready").length;
    for(const [id,e] of this.entries){
      if(count<=this.limit)break;
      if(e.state!=="ready")continue;
      if(this.wanted.has(id))continue;
      e.image.close();this.entries.delete(id);count--;
    }
    for(const [id,e] of this.entries){
      if(count<=this.limit)break;
      if(e.state!=="ready")continue;
      e.image.close();this.entries.delete(id);count--;
    }
  }
  rect(level,item){
    const l=this.manifest.levels.find(q=>q.level===level),[a,b,c,d]=this.manifest.bounds;
    const u=(c-a)/l.width,v=(d-b)/l.height;
    return {x:a+item.x*this.manifest.tile_size*u,y:b+item.y*this.manifest.tile_size*v,w:item.width*u,h:item.height*v,u,v};
  }
  paint(ctx,entry,level,view,clip){
    const g=this.manifest.gutter,r=this.rect(level,entry.meta);
    const pr=(x,y)=>[view.width/2+(x-view.cx)*view.scale,view.height/2+(y-view.cy)*view.scale];
    const [x,y]=pr(r.x,r.y),s=view.scale;
    // Render full gutter (overlap neighboring screen pixels); clip to the world
    // and child bounds when painting a fallback ancestor.
    if(clip){
      const [cx,cy]=pr(clip.x,clip.y);
      ctx.save();ctx.beginPath();ctx.rect(cx,cy,clip.w*s,clip.h*s);ctx.clip();
    }
    ctx.drawImage(entry.image,x-g*r.u*s,y-g*r.v*s,(r.w+2*g*r.u)*s,(r.h+2*g*r.v)*s);
    if(clip)ctx.restore();
  }
  draw(ctx,view,dpr=1){
    if(this.disposed)return {level:0,visible:0,ready:0,fallback:0};
    let lvl=selectLevel(this.manifest,view.scale,dpr);
    let visible=visibleTiles(this.manifest,lvl,view);
    // Keep the working set bounded even on a very high DPI or oversized monitor.
    while(lvl>0&&visible.length>Math.floor(this.limit*.7)){
      lvl--;visible=visibleTiles(this.manifest,lvl,view);
    }
    const draw=[];
    this.wanted=new Set();
    // Prioritize base tiles necessary for a fallback before requesting finest tiles.
    // Index and loaded images bounded independently from a large manifest.
    for(const tile of visible){
      const target=this.get(lvl,tile.x,tile.y);
      if(target?.state==="ready"){draw.push([target,lvl,null]);continue;}
      let fallback=null;
      for(let parent=lvl-1;parent>=0;parent--){
        const divider=2**(lvl-parent),a=this.get(parent,Math.floor(tile.x/divider),Math.floor(tile.y/divider));
        if(a?.state==="ready"){fallback=[a,parent,this.rect(lvl,target.meta)];break;}
      }
      if(fallback)draw.push(fallback);
    }
    this.queue.sort((a,b)=>+a.id.split("/")[0]-+b.id.split("/")[0]);
    const [x0,y0,x1,y1]=this.manifest.bounds;
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.beginPath();ctx.rect(view.width/2+(x0-view.cx)*view.scale,view.height/2+(y0-view.cy)*view.scale,(x1-x0)*view.scale,(y1-y0)*view.scale);ctx.clip();
    let fallback=0,ready=0;
    // Ancestor before high-resolution tiles, avoiding overpaint due to gutter.
    for(const [entry,level,clip] of draw)if(clip){this.paint(ctx,entry,level,view,clip);fallback++;}
    for(const [entry,level,clip] of draw)if(!clip){this.paint(ctx,entry,level,view,null);ready++;}
    ctx.restore();this.trim();this.pump();
    return {level:lvl,visible:visible.length,ready,fallback};
  }
  suspend(){this.wanted.clear();for(const item of this.queue)this.entries.delete(item.id);this.queue=[];}
  diagnostics(){
    const entries=[...this.entries.values()];
    return {decoded:entries.filter(e=>e.state==="ready").length,pending:this.active+this.queue.length,errors:entries.filter(e=>e.state==="error").length};
  }
  dispose(){this.disposed=true;for(const e of this.entries.values())e.image?.close();this.entries.clear();this.queue=[];}
}
