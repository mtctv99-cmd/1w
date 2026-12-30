/** UI projections of Rust DTOs. No client-side allocation, grants, or looting. */
export type Stack = Record<string,number>;
export type GearInstance = {id:string;item_id:string;rank:number};
export type StorageKind = "pouch"|"ring"|"space";
export type DroppedContainer = {
  id:string;kind:StorageKind;bound:boolean;capacity:number;contents:Stack;equipment:GearInstance[];
};
export type LootPayload = {stacks:Stack;equipment:GearInstance[];containers:DroppedContainer[]};
export type GroundLoot = {
  id:number;zone_id:string;x:number;y:number;owner_id:string|null;exclusive_remaining:number;expires_in:number;
  payload:LootPayload;can_pickup:boolean;
};
export type Corpse = {
  id:number;zone_id:string;mob_id:string;species_id:string;x:number;y:number;expires_in:number;harvested:boolean;
  materials:Stack;can_harvest:boolean;
};
export type ItemDefinition = {id:string;name:string;kind:string;icon_key:string;quest_exclusive?:boolean;quick_action?:"use_item"};
export type StorageArtifact = {id:string;kind:StorageKind;bound:boolean;capacity:number};
export type StorageState = {
  artifact:StorageArtifact|null;used_units:number;capacity:number;can_buy:boolean;can_drop:boolean;
  offers:{kind:StorageKind;name:string;capacity:number;bound:boolean;price:number;can_buy:boolean}[];
  last_drop?:{artifact_id:string;drop_id:number;zone_id:string;x:number;y:number;cause:"death"|"manual"}|null;
};
export type PotentialAttribute="constitution"|"strength"|"agility"|"spirit"|"insight";
export type PotentialState={
  unspent_points:number;total_earned:number;
  attributes:Record<PotentialAttribute,number>;stat_cap:number;points_per_breakthrough:number;
  derived:{max_hp:number;max_qi:number;max_stamina:number;physical_bonus:number;mastery_bonus:number};
};
export const potentialLabels:Record<PotentialAttribute,string>={
  constitution:"Thể chất",strength:"Sức mạnh",agility:"Thân pháp",spirit:"Linh lực",insight:"Ngộ tính",
};
export const storageNames:Record<StorageKind,string>={pouch:"Túi trữ vật",ring:"Nhẫn trữ vật",space:"Không gian trữ vật"};
export type GroundTarget={kind:"loot";object:GroundLoot}|{kind:"corpse";object:Corpse};
type SceneItems={
  world_id:string;player:{x:number;y:number;alive:boolean};ground_loot?:GroundLoot[];corpses?:Corpse[];
  exterior?:{visible_zones:{zone_id:string;origin_px:[number,number];ground_loot?:GroundLoot[];corpses?:Corpse[]}[]}|null;
};
export function localGroundTarget(s:SceneItems):GroundTarget|undefined{
  if(!s.player.alive)return;
  const valid=(o:{x:number;y:number;zone_id:string})=>o.zone_id===s.world_id&&
    Math.hypot(o.x-s.player.x,o.y-s.player.y)<=34;
  const nearest=<T extends {x:number;y:number;id:number}>(list:T[])=>list.sort((a,b)=>
    Math.hypot(a.x-s.player.x,a.y-s.player.y)-Math.hypot(b.x-s.player.x,b.y-s.player.y)||a.id-b.id)[0];
  const loot=nearest((s.ground_loot??[]).filter(l=>l.can_pickup&&valid(l)));
  if(loot)return {kind:"loot",object:loot};
  const corpse=nearest((s.corpses??[]).filter(c=>!c.harvested&&c.can_harvest&&valid(c)));
  if(corpse)return {kind:"corpse",object:corpse};
}
export function renderedGround(s:SceneItems):{loot:GroundLoot[];corpses:Corpse[]}{
  const loot:GroundLoot[]=[],corpses:Corpse[]=[],seenLoot=new Set<number>(),seenCorpse=new Set<number>();
  const zones=s.exterior?.visible_zones??[{zone_id:s.world_id,origin_px:[0,0] as [number,number],
    ground_loot:s.ground_loot,corpses:s.corpses}];
  for(const z of zones){
    for(const l of z.ground_loot??(z.zone_id===s.world_id?s.ground_loot:[])??[]){
      if(l.zone_id!==z.zone_id||seenLoot.has(l.id))continue;
      seenLoot.add(l.id);loot.push({...l,x:l.x+z.origin_px[0],y:l.y+z.origin_px[1]});
    }
    for(const c of z.corpses??(z.zone_id===s.world_id?s.corpses:[])??[]){
      if(c.zone_id!==z.zone_id||seenCorpse.has(c.id))continue;
      seenCorpse.add(c.id);corpses.push({...c,x:c.x+z.origin_px[0],y:c.y+z.origin_px[1]});
    }
  }
  return {loot,corpses};
}
const itemName=(catalog:ItemDefinition[],id:string)=>catalog.find(v=>v.id===id)?.name??id;
export function describeLoot(payload:LootPayload,catalog:ItemDefinition[]):string{
  const items:string[]=[];
  for(const [id,n]of Object.entries(payload.stacks??{}))if(n>0)items.push(`${itemName(catalog,id)} ×${n}`);
  for(const gear of payload.equipment??[])items.push(`${itemName(catalog,gear.item_id)} · phẩm ${gear.rank}`);
  for(const c of payload.containers??[])items.push(storageNames[c.kind]??c.kind);
  return items.length>2?`${items.slice(0,2).join(" · ")} +${items.length-2} loại`:items.join(" · ");
}
export function describeCorpse(c:Corpse,catalog:ItemDefinition[]):string{
  return describeLoot({stacks:c.materials,equipment:[],containers:[]},catalog);
}
export function lootAsset(l:GroundLoot):string{
  const payload=l.payload;
  if(payload.containers?.length)return "ground-loot";
  const keys=Object.keys(payload.stacks??{}).filter(k=>payload.stacks[k]>0);
  if(!payload.equipment?.length&&keys.length===1&&keys[0]==="spirit_stone")return "ground-spirit-stone";
  if(payload.equipment?.length&&!keys.length)return "ground-equipment";
  return "ground-loot";
}
export function canAllocate(p:PotentialState|undefined,key:PotentialAttribute,alive:boolean){
  return !!p&&alive&&p.unspent_points>=1&&p.attributes[key]<p.stat_cap;
}
