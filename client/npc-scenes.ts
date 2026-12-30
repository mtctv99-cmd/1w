/** Current Rust scene membership is authoritative. Directory/ledger residents
 * are never input to the visual actor list. */
type SceneNpc = { id:string; world_id?:string; indoors?:boolean; x:number;y:number };
type Exterior<T extends SceneNpc> = {
  visible_zones: {zone_id:string;origin_px:[number,number];npcs:T[]}[];
};
type SceneState<T extends SceneNpc> = {
  world_id:string; exterior?:Exterior<T>|null; npcs?:T[];
};
/** Render-space positions are translated once; interaction stays local. */
export function visibleSceneNpcs<T extends SceneNpc>(s:SceneState<T>):T[]{
  const seen=new Set<string>(), result:T[]=[];
  if(s.exterior){
    for(const z of s.exterior.visible_zones)for(const n of z.npcs){
      if(seen.has(n.id)||n.indoors||(n.world_id&&n.world_id!==z.zone_id))continue;
      seen.add(n.id);
      result.push({...n,x:n.x+z.origin_px[0],y:n.y+z.origin_px[1]});
    }
  } else {
    for(const n of s.npcs??[]){
      if(seen.has(n.id)||(n.world_id&&n.world_id!==s.world_id))continue;
      // indoors means INSIDE this actual room, not invisible.
      seen.add(n.id);result.push(n);
    }
  }
  return result;
}
export function currentSceneNpc(n:SceneNpc,worldId:string){
  return !n.world_id||n.world_id===worldId;
}
