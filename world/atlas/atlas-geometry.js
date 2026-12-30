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
  const toMini=(p,w,h)=>[p[0]/dimensions.width*w,p[1]/dimensions.height*h];
  const fromMini=(p,w,h)=>[p[0]/w*dimensions.width,p[1]/h*dimensions.height];
  const field={id:FIELD.id,name:FIELD.name,region_id:'trung_chau',type:'field',world_position:FIELD.macro_position,content_status:'playable',parent_id:'thanh_khe_thon'};
  const locations=[...WORLD.locations,field];
  const active = locations.filter(l=>l.id===WORLD.spawn.location_id || l.id===field.id);
  return {polygonContains,landContains,regionAt,dimensions,canonicalLand,locations,active,project,unproject,toMini,fromMini};
})();
