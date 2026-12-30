//! Authoritative loot records: stack transfers, unique equipment, ground ownership,
//! and a separate anatomical corpse harvest. All clocks are remaining active seconds.
use super::{Player,World};
use serde::{Deserialize,Serialize};
use std::{collections::{BTreeMap,BTreeSet},sync::OnceLock};

pub const PICKUP_RANGE:f32=34.;
pub const MONSTER_PICKUP_RANGE:f32=20.;
pub const DROP_TTL:f32=90.;
pub const CONTAINER_TTL:f32=300.;
pub const CORPSE_TTL:f32=45.;
pub const KILL_GRACE:f32=5.;
const MAX_MONSTER_UNITS:u64=64;

#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct ItemDefinition {
    pub id:String,pub name:String,pub kind:String,pub icon_key:String,
    pub weight_grams:u32,pub stack_limit:u32,
    #[serde(default)]pub quest_exclusive:bool,
    #[serde(default,skip_serializing_if="Option::is_none")]pub quick_action:Option<String>,
}
pub fn catalog()->&'static [ItemDefinition]{
    static ITEMS:OnceLock<Vec<ItemDefinition>>=OnceLock::new();
    ITEMS.get_or_init(||{
        let items:Vec<ItemDefinition>=serde_json::from_str(include_str!("../content/items.json")).expect("valid item definitions");
        let mut ids=BTreeSet::new();
        for i in &items {assert!(!i.id.is_empty()&&ids.insert(&i.id)&&matches!(i.kind.as_str(),"material"|"consumable"|"currency"|"equipment"|"mount"));assert!(i.quick_action.as_deref().is_none()||(i.id=="pill"&&i.quick_action.as_deref()==Some("use_item")));assert!(if i.kind=="currency"{i.id=="spirit_stone"&&i.weight_grams==5&&i.stack_limit==100}else{i.weight_grams>0&&i.stack_limit>0&&((i.kind!="equipment"&&i.kind!="mount")||i.stack_limit==1)});}
        items
    })
}
pub fn item(id:&str)->Option<&'static ItemDefinition>{catalog().iter().find(|i|i.id==id)}
pub fn stack_item(id:&str)->bool{item(id).is_some_and(|i|i.kind!="equipment")}
pub fn stack_is_protected(id:&str)->bool{item(id).is_none_or(|i|i.quest_exclusive)}
pub fn weapon_item(id:&str)->bool{matches!(id,"sword"|"blade"|"fan"|"seal")}
pub fn equipment_item(id:&str)->bool{item(id).is_some_and(|i|i.kind=="equipment")}

#[derive(Debug,Clone,PartialEq,Eq,Serialize,Deserialize)]
pub struct EquipmentInstance {pub id:String,pub item_id:String,pub rank:u8}
impl EquipmentInstance {
    pub fn valid(&self)->bool{!self.id.is_empty()&&self.id.len()<=128&&equipment_item(&self.item_id)&&(1..=3).contains(&self.rank)}
}
#[derive(Debug,Clone,Copy,PartialEq,Eq,Serialize,Deserialize)]
#[serde(rename_all="snake_case")]
pub enum StorageKind{Pouch,Ring,Space}
#[derive(Debug,Clone,PartialEq,Eq,Serialize,Deserialize)]
pub struct StorageArtifact {
    pub id:String,pub kind:StorageKind,pub bound:bool,pub capacity:u32,
    #[serde(default)]pub contents:BTreeMap<String,u32>,
    #[serde(default)]pub equipment:Vec<EquipmentInstance>,
    // Legacy unit capacity is retained in old saves; new sealed payloads use
    // actual dual-metric metadata, not the artifact bonus alone.
    #[serde(default,skip_serializing_if="is_zero_revision")]pub payload_revision:u32,
    #[serde(default,skip_serializing_if="is_zero_u64")]pub sealed_slots:u64,
    #[serde(default,skip_serializing_if="is_zero_u64")]pub sealed_weight_grams:u64,
}
fn is_zero_revision(n:&u32)->bool{*n==0}
fn is_zero_u64(n:&u64)->bool{*n==0}
#[derive(Debug,Clone,Default,PartialEq,Eq,Serialize,Deserialize)]
pub struct LootPayload {
    #[serde(default)]pub stacks:BTreeMap<String,u32>,
    #[serde(default)]pub equipment:Vec<EquipmentInstance>,
    #[serde(default)]pub containers:Vec<StorageArtifact>,
}
impl LootPayload {
    pub fn empty(&self)->bool{self.stacks.is_empty()&&self.equipment.is_empty()&&self.containers.is_empty()}
    pub fn single(item_id:&str,n:u32)->Self{
        Self{stacks:BTreeMap::from([(item_id.to_owned(),n)]),..Self::default()}
    }
    pub fn units(&self)->u64{
        self.stacks.values().map(|&n|n as u64).sum::<u64>()+self.equipment.len() as u64+self.containers.len() as u64
    }
    pub fn validate(&self)->Result<(),String>{
        let mut ids=BTreeSet::new();
        for (id,n) in &self.stacks {if !stack_item(id)||stack_is_protected(id)||*n==0{return Err("Vật phẩm hoặc số lượng không hợp lệ.".into())}}
        for e in &self.equipment {if !e.valid()||!ids.insert(&e.id){return Err("Trang bị không hợp lệ hoặc trùng ID.".into())}}
        for c in &self.containers {
            let nominal=match c.kind{StorageKind::Pouch=>24,StorageKind::Ring=>96,StorageKind::Space=>256};
            if c.id.is_empty()||c.id.len()>128||!ids.insert(&c.id)||c.bound||c.kind==StorageKind::Space||c.capacity<nominal{return Err("Túi vật phẩm không hợp lệ hoặc bị ràng buộc.".into())}
            let mut units=c.equipment.len() as u64;
            for (id,n) in &c.contents{
                if !stack_item(id)||stack_is_protected(id)||*n==0{return Err("Vật phẩm trong túi không hợp lệ.".into())}
                units+=*n as u64;
            }
            for e in &c.equipment{if !e.valid()||!ids.insert(&e.id){return Err("Trang bị trong túi trùng ID.".into())}}
            match c.payload_revision {
                0=>{if units>c.capacity as u64||c.sealed_slots!=0||c.sealed_weight_grams!=0{return Err("Túi cũ vượt sức chứa hoặc không hợp lệ.".into())}},
                1|2=>{let sealed=if c.payload_revision==1{super::carry::payload_usage_legacy(&c.contents,&c.equipment,None)?}else{super::carry::payload_usage(&c.contents,&c.equipment,None)?};
                    if sealed.slots!=c.sealed_slots||sealed.weight_grams!=c.sealed_weight_grams{return Err("Dữ liệu chứa trong trữ vật không khớp.".into())}}
                _=>return Err("Phiên bản trữ vật chưa hỗ trợ.".into()),
            }
        }
        Ok(())
    }
    pub fn try_merge_monster(&mut self,other:&Self)->bool{
        if self.units()+other.units()>MAX_MONSTER_UNITS||self.containers.len()+other.containers.len()>1{return false}
        let mut next=self.clone();
        for (id,n) in &other.stacks{
            let Some(v)=next.stacks.get(id).copied().unwrap_or(0).checked_add(*n)else{return false};
            next.stacks.insert(id.clone(),v);
        }
        next.equipment.extend(other.equipment.clone());next.containers.extend(other.containers.clone());
        if next.validate().is_err(){return false}
        *self=next;true
    }
    pub fn label(&self)->String{
        let mut labels=self.stacks.iter().map(|(id,n)|format!("{} × {}",item(id).map_or(id.as_str(),|i|i.name.as_str()),n)).collect::<Vec<_>>();
        labels.extend(self.equipment.iter().map(|e|format!("{} · phẩm {}",item(&e.item_id).map_or(e.item_id.as_str(),|i|i.name.as_str()),e.rank)));
        if !self.containers.is_empty(){labels.push(format!("Pháp khí trữ vật × {}",self.containers.len()));}
        labels.join(", ")
    }
}

#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct CreatureLootProfile {
    pub species_id:String,
    pub classification:String,
    pub cultivation_rank:u8,
    #[serde(default)]pub carried:LootPayload,
}
impl CreatureLootProfile {
    pub fn anatomical_materials(&self)->BTreeMap<String,u32>{
        let mut materials=match self.species_id.as_str(){
            "boar"=>BTreeMap::from([("boar_meat".to_string(),2),("boar_bone".to_string(),1),("boar_tusk".to_string(),1)]),
            _=>BTreeMap::new(),
        };
        // A true cultivated demon beast only. Existing ordinary boars never qualify.
        if !materials.is_empty()&&self.classification=="demon_beast"&&self.cultivation_rank>0{materials.insert("demon_core".into(),1);}
        materials
    }
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct GroundDrop {
    pub id:u64,pub zone_id:String,pub x:f32,pub y:f32,pub owner_id:Option<String>,
    pub exclusive_remaining:f32,pub expires_in:f32,pub payload:LootPayload,
}
impl GroundDrop{
    pub fn eligible(&self,w:&str,actor:&str)->bool{
        self.zone_id==w&&self.expires_in>0.&&(self.exclusive_remaining<=0.||self.owner_id.as_deref().is_none_or(|owner|owner==actor))
    }
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct Corpse {
    pub id:u64,pub zone_id:String,pub mob_id:String,pub species_id:String,
    pub x:f32,pub y:f32,pub expires_in:f32,pub harvested:bool,pub materials:BTreeMap<String,u32>,
    #[serde(default)]pub owner_id:Option<String>,
    #[serde(default)]pub exclusive_remaining:f32,
}
#[derive(Debug,Clone,Serialize)]
pub struct GroundDropView {#[serde(flatten)]pub drop:GroundDrop,pub can_pickup:bool}
#[derive(Debug,Clone,Serialize)]
pub struct CorpseView {#[serde(flatten)]pub corpse:Corpse,pub can_harvest:bool}

pub fn ground_views(drops:&[GroundDrop],world:&str,player:Option<&Player>)->Vec<GroundDropView>{
    drops.iter().map(|d|{
        let eligible=player.is_some_and(|p|p.alive&&d.eligible(world,"player"));
        // Visibility/ownership is independent of ability to act while mounted.
        // Match Game::command ground-action gating for both horse and flight.
        let can_pickup=eligible&&player.is_some_and(|p|p.active_mount().is_none()&&super::distance(p.x,p.y,d.x,d.y)<=PICKUP_RANGE&&p.clone().receive_loot(&d.payload).is_ok());
        let mut view=d.clone();
        if !eligible {for c in &mut view.payload.containers {c.contents.clear();c.equipment.clear();}}
        GroundDropView{drop:view,can_pickup}
    }).collect()
}
pub fn corpse_views(corpses:&[Corpse],world:&str,player:Option<&Player>)->Vec<CorpseView>{
    corpses.iter().map(|d|CorpseView{corpse:d.clone(),can_harvest:player.is_some_and(|p|p.alive&&p.active_mount().is_none()&&d.zone_id==world&&d.expires_in>0.&&!d.harvested&&!d.materials.is_empty()&&(d.exclusive_remaining<=0.||d.owner_id.as_deref().is_none_or(|a|a=="player"))&&super::distance(p.x,p.y,d.x,d.y)<=PICKUP_RANGE&&p.clone().receive_loot(&LootPayload{stacks:d.materials.clone(),..LootPayload::default()}).is_ok())}).collect()
}
pub fn tick_ground(drops:&mut Vec<GroundDrop>,corpses:&mut Vec<Corpse>,dt:f32){
    drops.retain_mut(|d|{d.expires_in-=dt;d.exclusive_remaining=(d.exclusive_remaining-dt).max(0.);d.expires_in>0.});
    corpses.retain_mut(|d|{d.expires_in-=dt;d.exclusive_remaining=(d.exclusive_remaining-dt).max(0.);d.expires_in>0.});
}
pub fn restore_ground(world:&World,drops:&mut Vec<GroundDrop>,corpses:&mut Vec<Corpse>){
    let valid_point=|x:f32,y:f32| x.is_finite()&&y.is_finite()&&x>=0.&&y>=0.&&x<world.width&&y<world.height&&!world.blocked_geometry(x,y)&&world.interior.as_ref().is_none_or(|i|{let[a,b,w,h]=i.floor_bounds;x>=a&&y>=b&&x<=a+w&&y<=b+h});
    let mut ids=BTreeSet::new();
    drops.retain(|d|d.zone_id==world.id&&d.id>0&&ids.insert(d.id)&&valid_point(d.x,d.y)&&d.expires_in.is_finite()&&d.expires_in>0.&&d.expires_in<=CONTAINER_TTL&&d.exclusive_remaining.is_finite()&&d.exclusive_remaining>=0.&&!d.payload.empty()&&d.payload.validate().is_ok());
    corpses.retain(|c|c.zone_id==world.id&&c.id>0&&ids.insert(c.id)&&valid_point(c.x,c.y)&&c.expires_in.is_finite()&&c.expires_in>0.&&c.expires_in<=CORPSE_TTL&&c.exclusive_remaining.is_finite()&&c.exclusive_remaining>=0.&&world.mobs.iter().any(|m|m.id==c.mob_id&&m.loot.as_ref().is_some_and(|p|p.species_id==c.species_id&&((c.harvested&&c.materials.is_empty())||(!c.harvested&&c.materials==p.anatomical_materials())))));
}

#[derive(Debug,Clone,Serialize)]
pub struct MobView {
    pub id:String,pub name:String,pub kind:String,pub x:f32,pub y:f32,pub hp:f32,pub max_hp:f32,
    pub respawn:f32,pub attack_cd:f32,pub visual:super::MobVisual,pub carried_units:u64,pub carried_container_count:usize,pub carried_equipment_count:usize,
}
impl MobView {
    pub fn from_mob(m:&super::Mob)->Self {
        let payload=m.carried_loot.as_ref();
        Self{id:m.id.clone(),name:m.name.clone(),kind:m.kind.clone(),x:m.x,y:m.y,hp:m.hp,max_hp:m.max_hp,respawn:m.respawn,attack_cd:m.attack_cd,visual:m.visual.clone(),
            carried_units:payload.map_or(0,LootPayload::units),carried_container_count:payload.map_or(0,|p|p.containers.len()),carried_equipment_count:payload.map_or(0,|p|p.equipment.len())}
    }
}

#[cfg(test)]
mod ground_action_projection_tests {
    use crate::domain::{Command,Game,World,traversal::MountKind};

    #[test]
    fn actual_horse_pickup_preview_matches_command_and_reload() {
        let mut g=Game::new(World::load(),None);
        crate::domain::tests::walk_poi(&mut g,"trader");
        g.command(Command::Trade{action:"buy_horse".into()}).unwrap();
        g.command(Command::EquipMount{mount:MountKind::Horse}).unwrap();
        g.command(Command::DropItem{item_id:"pill".into(),quantity:1}).unwrap();
        let id=g.ground_loot[0].id;
        assert!(g.snapshot().ground_loot.iter().find(|d|d.drop.id==id).unwrap().can_pickup);
        g.command(Command::Mount).unwrap();
        assert!(!g.snapshot().ground_loot.iter().find(|d|d.drop.id==id).unwrap().can_pickup);
        let before=serde_json::to_value(g.save_data()).unwrap();
        assert!(g.command(Command::PickupLoot{drop_id:id}).is_err());
        assert_eq!(serde_json::to_value(g.save_data()).unwrap(),before);
        g=Game::try_new(World::load(),Some(serde_json::from_value(before).unwrap())).unwrap();
        assert!(!g.snapshot().ground_loot.iter().find(|d|d.drop.id==id).unwrap().can_pickup);
        g.command(Command::Mount).unwrap();
        assert!(g.snapshot().ground_loot.iter().find(|d|d.drop.id==id).unwrap().can_pickup);
        g.command(Command::PickupLoot{drop_id:id}).unwrap();
        assert!(g.command(Command::PickupLoot{drop_id:id}).is_err());
        assert_eq!(g.player.inventory["pill"],1);
    }
}
