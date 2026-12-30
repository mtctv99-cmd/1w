//! Ownership transfer of the real worn storage artifact on player death.
//! Held inventory/equipment projection is authoritative; a dropped artifact
//! encloses the moved stacks/instances. Never keep a duplicate inside a held bag.
use super::{Game,Player};
use super::loot::{EquipmentInstance,LootPayload,StorageArtifact,StorageKind};
use serde::{Deserialize,Serialize};
use std::collections::BTreeMap;

impl StorageKind {
    pub(super) fn nominal_capacity(self)->u32{match self{Self::Pouch=>24,Self::Ring=>96,Self::Space=>256}}
    pub(super) fn name(self)->&'static str{match self{Self::Pouch=>"Túi trữ vật",Self::Ring=>"Nhẫn trữ vật",Self::Space=>"Không gian trữ vật"}}
    fn price(self)->u32{match self{Self::Pouch=>2,Self::Ring=>8,Self::Space=>20}}
    pub(super) fn must_bind(self)->bool{matches!(self,Self::Space)}
    fn order(self)->u8{match self{Self::Pouch=>0,Self::Ring=>1,Self::Space=>2}}
}
fn artifact(id:String,kind:StorageKind,capacity:u32)->StorageArtifact {
    StorageArtifact{id,kind,bound:kind.must_bind(),capacity,contents:BTreeMap::new(),equipment:vec![]}
}
pub(super) fn starter_storage()->Option<StorageArtifact>{
    Some(artifact("storage:starter".into(),StorageKind::Pouch,StorageKind::Pouch.nominal_capacity()))
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct StorageLoss {
    pub artifact_id:String,pub drop_id:u64,pub zone_id:String,pub x:f32,pub y:f32,pub cause:String,
}
#[derive(Debug,Clone,Serialize)]
pub struct StorageArtifactView {pub id:String,pub kind:StorageKind,pub bound:bool,pub capacity:u32}
#[derive(Debug,Clone,Serialize)]
pub struct StorageOffer {pub kind:StorageKind,pub name:&'static str,pub capacity:u32,pub bound:bool,pub price:u32,pub can_buy:bool}
#[derive(Debug,Clone,Serialize)]
pub struct StorageView {
    pub artifact:Option<StorageArtifactView>,
    pub used_units:u64,
    pub capacity:u32,
    pub can_buy:bool,
    pub can_drop:bool,
    pub offers:Vec<StorageOffer>,
    #[serde(skip_serializing_if="Option::is_none")]
    pub last_drop:Option<StorageLoss>,
}
fn protected_gear(p:&Player,e:&EquipmentInstance)->bool{
    e.id=="equipment:starter-sword" || e.item_id==p.equipped_weapon
}
// Domain catalog has no quest-exclusive physical stack in this revision.
// Ordinary herb/ore are real tradable ingredients even when a task needs
// them. Keep any future explicitly catalogued protected stack via shared flag.
fn protected_stack(id:&str)->bool{super::loot::stack_is_protected(id)}

impl Player {
    pub(super) fn storage_units(&self)->u64 {
        let items=self.inventory.iter().filter(|(id,_)|!protected_stack(id)).map(|(_,n)|u64::from(*n)).sum::<u64>();
        let gear=self.equipment_instances.iter().filter(|e|!protected_gear(self,e)).count() as u64;
        items.saturating_add(gear)
    }
    pub(super) fn check_storage_add(&self,units:u32)->Result<(),String>{
        self.check_storage_after(0,units)
    }
    pub(super) fn check_storage_after(&self,remove:u32,add:u32)->Result<(),String>{
        if add==0{return Ok(())}
        let a=self.storage.as_ref().ok_or("Không có trữ vật. Nhặt lại túi đã rơi hoặc mua túi mới.")?;
        let projected=self.storage_units().saturating_sub(u64::from(remove)).saturating_add(u64::from(add));
        if projected>u64::from(a.capacity){return Err("Trữ vật đã đầy.".into())}
        Ok(())
    }
    pub(super) fn restore_storage(&mut self){
        let used=self.storage_units().min(u64::from(u32::MAX)) as u32;
        if let Some(a)=self.storage.as_mut(){
            // Backward compatible serde default creates starter artifact only for
            // missing field. A serialized null means truly no carried artifact.
            a.bound=a.kind.must_bind();
            a.capacity=a.capacity.max(a.kind.nominal_capacity());
            if a.id=="storage:starter" {a.capacity=a.capacity.max(used);}
            // Held payload is never authoritative. Valid saves already empty.
            a.contents.clear();a.equipment.clear();
        }
    }
    pub(super) fn receive_storage_container(&mut self,a:&StorageArtifact)->Result<(),String>{
        if self.storage.is_some(){return Err("Đang mang trữ vật. Hãy tháo túi/nhẫn chưa nhận chủ trước khi nhặt lại.".into())}
        if a.bound || a.capacity<a.kind.nominal_capacity() || a.id.is_empty(){return Err("Trữ vật không hợp lệ.".into())}
        LootPayload{containers:vec![a.clone()],..Default::default()}.validate()?;
        let mut next=self.clone();
        // Retain previously protected items and starter/equipped weapon.
        for (id,n) in &a.contents{
            let total=next.inventory.get(id).copied().unwrap_or(0).checked_add(*n).ok_or("Số lượng vật phẩm vượt giới hạn.")?;
            next.inventory.insert(id.clone(),total);
        }
        next.receive_equipment_instances(&a.equipment)?;
        let meta=artifact(a.id.clone(),a.kind,a.capacity);
        next.storage=Some(meta);
        if next.storage_units()>u64::from(a.capacity){return Err("Không đủ chỗ trữ vật để nhận lại.".into())}
        if next.last_storage_drop.as_ref().is_some_and(|d|d.artifact_id==a.id){next.last_storage_drop=None;}
        *self=next;Ok(())
    }
    fn prepare_storage_drop(&self)->Result<(LootPayload,Self),String>{
        let mut container=self.storage.clone().ok_or("Không có túi/nhẫn để tháo.")?;
        if container.bound{return Err("Trữ vật đã nhận chủ, không thể rơi hoặc tháo.".into())}
        let mut next=self.clone();
        container.contents.clear();container.equipment.clear();
        for (id,n) in &mut next.inventory{
            if *n>0&&!protected_stack(id){container.contents.insert(id.clone(),*n);*n=0;}
        }
        let protected_ids=self.equipment_instances.iter().filter(|e|protected_gear(self,e)).map(|e|e.id.as_str()).collect::<std::collections::BTreeSet<_>>();
        next.equipment_instances.retain(|e|{
            if protected_ids.contains(e.id.as_str()){true}else{container.equipment.push(e.clone());false}
        });
        next.rebuild_weapon_projection();
        next.storage=None;
        Ok((LootPayload{containers:vec![container],..Default::default()},next))
    }
}
impl Game {
    fn near_storage_trader(&self)->bool{
        self.player.alive && self.world.nearby(self.player.x,self.player.y,Some("trader"),42.).is_some()
    }
    fn storage_offer_ok(&self,kind:StorageKind)->bool{
        if !self.near_storage_trader()||self.player.spirit_stones<kind.price()||self.player.storage_units()>u64::from(kind.nominal_capacity()){return false;}
        self.player.storage.as_ref().is_none_or(|a|!a.bound&&kind.order()>a.kind.order())
    }
    pub(super) fn storage_view(&self)->StorageView{
        let a=self.player.storage.as_ref();
        let can_buy=self.near_storage_trader();
        StorageView{
            artifact:a.map(|a|StorageArtifactView{id:a.id.clone(),kind:a.kind,bound:a.bound,capacity:a.capacity}),
            used_units:self.player.storage_units(), capacity:a.map_or(0,|a|a.capacity),
            can_buy,can_drop:self.player.alive&&a.is_some_and(|a|!a.bound),
            offers:[StorageKind::Pouch,StorageKind::Ring,StorageKind::Space].into_iter().map(|k|StorageOffer{
                kind:k,name:k.name(),capacity:k.nominal_capacity(),bound:k.must_bind(),price:k.price(),can_buy:self.storage_offer_ok(k),
            }).collect(),
            last_drop:self.player.last_storage_drop.clone(),
        }
    }
    pub(super) fn buy_storage(&mut self,kind:StorageKind)->Result<(),String>{
        if !self.near_storage_trader(){return Err("Cần đứng gần thương nhân.".into())}
        if !self.storage_offer_ok(kind){return Err("Không đủ linh thạch/chỗ chứa, hoặc loại trữ vật này không phải nâng cấp hợp lệ.".into())}
        self.next_id=self.next_id.checked_add(1).ok_or("Hết mã vật phẩm.")?;
        let id=format!("storage:{}",self.next_id);
        self.player.storage=Some(artifact(id,kind,kind.nominal_capacity()));
        self.player.spirit_stones-=kind.price();
        self.note(&format!("Đổi/mua {} · {} đơn vị chứa. Vật phẩm đang mang được giữ nguyên.",kind.name(),kind.nominal_capacity()),"trade");
        Ok(())
    }
    pub(super) fn drop_active_storage(&mut self,cause:&str)->Result<(),String>{
        let (payload,mut next)=self.player.prepare_storage_drop()?;
        let id=payload.containers[0].id.clone();let name=payload.containers[0].kind.name();
        let (x,y,zone)=(self.player.x,self.player.y,self.world.id.clone());
        // Commit ownership only if shared drop validated and inserted.
        let drop_id=self.drop_payload(payload,x,y,Some("player".into()),8.)?;
        next.last_storage_drop=Some(StorageLoss{artifact_id:id,drop_id,zone_id:zone,x,y,cause:cause.into()});
        self.player=next;
        self.note(&format!("{} đã rơi cùng vật phẩm bên trong. Nhặt lại theo vị trí rơi; trang bị đang dùng vẫn được giữ.",name),"danger");
        Ok(())
    }
    pub(super) fn storage_on_death(&mut self){
        if self.player.storage.as_ref().is_some_and(|a|a.bound){
            self.note("Trữ vật đã nhận chủ: không gian và vật phẩm được giữ nguyên khi tử vong.","danger");
        }else if self.player.storage.is_some(){
            if let Err(e)=self.drop_active_storage("death"){
                self.note(&format!("Chưa đặt được trữ vật đã rơi; vật phẩm được giữ nguyên. {e}"),"danger");
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::{Command,World,TOWN_ID,FIELD_ID};
    fn walk(g:&mut Game,x:f32,y:f32){
        for _ in 0..1500 {
            let dx=x-g.player.x;let dy=y-g.player.y;let d=dx.hypot(dy);
            if d<0.23{g.command(Command::Input{dx:0.,dy:0.}).unwrap();return;}
            g.command(Command::Input{dx,dy}).unwrap();g.tick((d/(92.+g.player.realm as f32*7.)).min(0.1));
        }
        panic!("actual walk blocked at {},{} to {},{}",&g.player.x,&g.player.y,x,y)
    }
    fn wait(g:&mut Game,s:f32){for _ in 0..(s*5.).ceil() as u32{g.tick(0.2)}}
    fn field(g:&mut Game){
        walk(g,519.,281.);walk(g,990.,281.);
        for _ in 0..150 {let p=g.snapshot().exterior.unwrap().player_global;if (p[0]-1096.).abs()<0.25{break}g.command(Command::Input{dx:1096.-p[0],dy:281.-p[1]}).unwrap();g.tick(((1096.-p[0]).hypot(281.-p[1])/92.).min(0.1));}
        g.command(Command::Input{dx:0.,dy:0.}).unwrap();assert_eq!(g.world.id,FIELD_ID);
    }
    #[test]
    fn actual_drop_pickup_capacity_and_shop_storage(){
        let mut g=Game::new(World::load(),None);
        let id=g.player.storage.as_ref().unwrap().id.clone();let pill=g.player.inventory["pill"];
        assert_eq!(g.player.storage.as_ref().unwrap().kind,StorageKind::Pouch);
        g.command(Command::DropStorage).unwrap();
        assert!(g.player.storage.is_none());assert_eq!(g.player.inventory["pill"],0);
        let drop=g.ground_loot.iter().find(|d| d.payload.containers.iter().any(|a|a.id==id)).unwrap().clone();
        assert_eq!(drop.payload.containers[0].contents["pill"],pill);
        assert_eq!(g.player.weapons["sword"],1);
        assert!(g.player.check_storage_add(1).is_err());
        g.command(Command::PickupLoot{drop_id:drop.id}).unwrap();
        assert_eq!(g.player.storage.as_ref().unwrap().id,id);assert_eq!(g.player.inventory["pill"],pill);
        assert!(g.command(Command::PickupLoot{drop_id:drop.id}).is_err());assert!(g.player.last_storage_drop.is_none());
        assert!(g.command(Command::BuyStorage{kind:StorageKind::Ring}).is_err());
        walk(&mut g,519.,281.);walk(&mut g,504.,281.);walk(&mut g,504.,218.);
        let old_stones=g.player.spirit_stones;
        g.command(Command::BuyStorage{kind:StorageKind::Ring}).unwrap();
        assert_eq!(g.player.spirit_stones,old_stones-8);
        assert_eq!(g.player.storage.as_ref().unwrap().capacity,96);
        assert!(g.player.check_storage_add(95).is_ok());
        assert!(g.player.check_storage_add(96).is_err());
        assert!(g.command(Command::BuyStorage{kind:StorageKind::Pouch}).is_err());
    }
    #[test]
    fn actual_unequip_nonstarter_requires_storage_and_is_atomic(){
        let mut g=Game::new(World::load(),None);
        walk(&mut g,519.,281.);walk(&mut g,959.,281.);walk(&mut g,959.,180.);
        g.command(Command::Interact).unwrap();wait(&mut g,19.);g.command(Command::Interact).unwrap();
        walk(&mut g,959.,281.);walk(&mut g,855.,281.);walk(&mut g,855.,218.);
        g.command(Command::Craft{recipe:"blade".into()}).unwrap();
        g.command(Command::EquipWeapon{weapon:"blade".into()}).unwrap();
        g.command(Command::DropStorage).unwrap();
        assert!(g.player.storage.is_none());
        let before=g.player.equipment_instances.clone();
        assert!(g.command(Command::EquipWeapon{weapon:"unarmed".into()}).is_err());
        assert!(g.command(Command::EquipWeapon{weapon:"sword".into()}).is_err());
        assert_eq!(g.player.equipped_weapon,"blade");assert_eq!(g.player.equipment_instances,before);
        let id=g.ground_loot.iter().find(|d|!d.payload.containers.is_empty()).unwrap().id;
        g.command(Command::PickupLoot{drop_id:id}).unwrap();
        g.command(Command::EquipWeapon{weapon:"unarmed".into()}).unwrap();
        assert_eq!(g.player.equipped_weapon,"unarmed");assert_eq!(g.player.equipment_instances,before);
        assert!(g.player.storage_units()<=u64::from(g.player.storage.as_ref().unwrap().capacity));
    }
    #[test]
    fn actual_pve_death_moves_bag_once_respawn_and_recovery(){
        let mut g=Game::new(World::load(),None);
        // Real harvest and forge commands produce an unequipped weapon.
        walk(&mut g,519.,281.);walk(&mut g,959.,281.);walk(&mut g,959.,180.);
        g.command(Command::Interact).unwrap();wait(&mut g,19.);g.command(Command::Interact).unwrap();
        walk(&mut g,959.,281.);walk(&mut g,855.,281.);walk(&mut g,855.,218.);
        g.command(Command::Craft{recipe:"blade".into()}).unwrap();
        let blade=g.player.equipment_instances.iter().find(|e|e.item_id=="blade").unwrap().clone();
        walk(&mut g,855.,281.);walk(&mut g,952.,281.);walk(&mut g,952.,384.);g.command(Command::Interact).unwrap();
        walk(&mut g,952.,281.);walk(&mut g,519.,281.);
        let id=g.player.storage.as_ref().unwrap().id.clone();let before=g.player.inventory.clone();let balance=g.player.spirit_stones;
        field(&mut g);walk(&mut g,660.,416.);
        for _ in 0..250{if !g.player.alive{break}g.tick(0.2)}
        assert!(!g.player.alive);assert!(g.player.storage.is_none());
        assert_eq!(g.player.inventory["herb"],0);assert_eq!(g.player.inventory["pill"],0);
        assert_eq!(g.player.spirit_stones,balance);assert_eq!(g.player.weapons["sword"],1);
        assert!(!g.player.weapons.contains_key("blade"));
        let d=g.ground_loot.iter().find(|d|d.payload.containers.iter().any(|a|a.id==id)).unwrap().clone();
        assert_eq!(d.payload.containers[0].contents["herb"],before["herb"]);
        assert_eq!(d.payload.containers[0].contents["pill"],before["pill"]);
        assert_eq!(d.payload.containers[0].equipment,vec![blade.clone()]);
        wait(&mut g,0.4);assert_eq!(g.ground_loot.iter().filter(|q|q.payload.containers.iter().any(|a|a.id==id)).count(),1);
        let save=g.save_data();let mut g=Game::new(World::load(),Some(serde_json::from_slice(&serde_json::to_vec(&save).unwrap()).unwrap()));
        assert!(!g.player.alive&&g.player.storage.is_none());
        // Let the real monster take the now-unprotected bag while the player is
        // dead. It must carry exactly this instance (including equipment), not
        // receive a duplicate copy. Save/reload the carrier before recovery.
        wait(&mut g,10.);
        assert!(!g.ground_loot.iter().any(|q|q.payload.containers.iter().any(|a|a.id==id)));
        let carried=g.mobs.iter().filter_map(|m|m.carried_loot.as_ref()).flat_map(|p|p.containers.iter()).filter(|a|a.id==id).collect::<Vec<_>>();
        assert_eq!(carried.len(),1);assert_eq!(carried[0],&d.payload.containers[0]);
        let stolen_save=g.save_data();let mut g=Game::new(World::load(),Some(serde_json::from_slice(&serde_json::to_vec(&stolen_save).unwrap()).unwrap()));
        assert_eq!(g.mobs.iter().filter_map(|m|m.carried_loot.as_ref()).flat_map(|p|p.containers.iter()).filter(|a|a.id==id).count(),1);
        g.command(Command::Respawn).unwrap();assert_eq!(g.world.id,TOWN_ID);
        // Without a container, real harvest fails atomically (no cooldown or inventory mutation).
        walk(&mut g,519.,281.);walk(&mut g,952.,281.);walk(&mut g,952.,384.);
        assert!(g.command(Command::Interact).is_err());assert!(!g.resource_timers.contains_key("herb_b"));
        walk(&mut g,952.,281.);walk(&mut g,519.,281.);
        field(&mut g);walk(&mut g,660.,416.);
        // Actual boar may take the complete container after grace. If so,
        // attack the live carrier; the same instance drops with its contents.
        for _ in 0..8 {
            if g.ground_loot.iter().any(|q|q.payload.containers.iter().any(|a|a.id==id)){break;}
            let mob=g.mobs.iter().find(|m|m.hp>0.&&m.kind=="boar"&&distance2(m.x,m.y,g.player.x,g.player.y)<170.).unwrap();
            let (x,y)=(mob.x,mob.y);
            g.command(Command::Skill{slot:"q".into(),x,y}).unwrap();wait(&mut g,1.5);
        }
        let drop=g.ground_loot.iter().find(|q|q.payload.containers.iter().any(|a|a.id==id)).unwrap().clone();
        walk(&mut g,drop.x,drop.y);
        g.command(Command::PickupLoot{drop_id:drop.id}).unwrap();
        assert_eq!(g.player.storage.as_ref().unwrap().id,id);
        assert_eq!(g.player.inventory["herb"],before["herb"]);assert_eq!(g.player.inventory["pill"],before["pill"]);
        assert_eq!(g.player.equipment_instances.iter().filter(|e|e.id==blade.id).count(),1);
        assert!(g.command(Command::PickupLoot{drop_id:drop.id}).is_err());assert!(g.player.last_storage_drop.is_none());
    }
    #[test]
    fn real_bound_space_purchase_retains_items_on_pve_death(){
        let mut g=Game::new(World::load(),None);
        // Earn the space legitimately at the trader: three real herbs sold.
        walk(&mut g,519.,281.);walk(&mut g,952.,281.);walk(&mut g,952.,384.);
        for i in 0..3 {if i>0{wait(&mut g,19.)}g.command(Command::Interact).unwrap();}
        walk(&mut g,952.,281.);walk(&mut g,504.,281.);walk(&mut g,504.,218.);
        for _ in 0..3{g.command(Command::Trade{action:"sell_herb".into()}).unwrap();}
        let money=g.player.spirit_stones;g.command(Command::BuyStorage{kind:StorageKind::Space}).unwrap();
        let id=g.player.storage.as_ref().unwrap().id.clone();
        assert_eq!(g.player.spirit_stones,money-20);
        assert!(g.player.storage.as_ref().unwrap().bound);
        assert!(g.command(Command::DropStorage).is_err());
        walk(&mut g,504.,281.);walk(&mut g,952.,281.);walk(&mut g,952.,384.);wait(&mut g,19.);
        g.command(Command::Interact).unwrap();
        let inventory=g.player.inventory.clone();walk(&mut g,952.,281.);walk(&mut g,519.,281.);
        field(&mut g);walk(&mut g,660.,416.);
        for _ in 0..250{if !g.player.alive{break;}g.tick(0.2);}
        assert!(!g.player.alive);assert_eq!(g.player.storage.as_ref().unwrap().id,id);
        assert_eq!(g.player.inventory,inventory);
        assert!(!g.ground_loot.iter().any(|d|d.payload.containers.iter().any(|a|a.id==id)));
        let save=g.save_data();let mut g=Game::new(World::load(),Some(serde_json::from_slice(&serde_json::to_vec(&save).unwrap()).unwrap()));
        g.command(Command::Respawn).unwrap();assert_eq!(g.player.storage.as_ref().unwrap().id,id);
        assert_eq!(g.player.inventory,inventory);assert!(g.player.last_storage_drop.is_none());
    }
    fn distance2(x:f32,y:f32,a:f32,b:f32)->f32{(x-a).hypot(y-b)}
}
