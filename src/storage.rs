//! Storage artifacts, exact transfer, and authoritative carry-capacity DTO.
//! Active artifact has an empty envelope. Flat inventory/unique gear remain
//! the one ownership authority; a dropped artifact seals the moved payload.
use super::{Game,Player,carry,equipment_layout};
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
    StorageArtifact{id,kind,bound:kind.must_bind(),capacity,contents:BTreeMap::new(),equipment:vec![],payload_revision:2,sealed_slots:0,sealed_weight_grams:0}
}
pub(super) fn starter_storage()->Option<StorageArtifact>{
    Some(artifact("storage:starter".into(),StorageKind::Pouch,StorageKind::Pouch.nominal_capacity()))
}
fn is_false(b:&bool)->bool{!*b}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct StorageLoss {
    pub artifact_id:String,pub drop_id:u64,pub zone_id:String,pub x:f32,pub y:f32,pub cause:String,
    #[serde(default,skip_serializing_if="is_false")]pub allow_legacy_overflow_recovery:bool,
    #[serde(default,skip_serializing_if="Option::is_none")]pub recovery_max_usage:Option<carry::Usage>,
}
#[derive(Debug,Clone,Serialize)]
pub struct StorageArtifactView {pub id:String,pub kind:StorageKind,pub bound:bool,pub capacity:u32,pub bonus_slots:u64,pub bonus_weight_grams:u64}
#[derive(Debug,Clone,Serialize)]
pub struct StorageOffer {pub kind:StorageKind,pub name:&'static str,pub capacity:u32,pub bound:bool,pub price:u32,pub can_buy:bool,pub bonus_slots:u64,pub bonus_weight_grams:u64}
#[derive(Debug,Clone,Serialize)]
pub struct StorageView {
    pub artifact:Option<StorageArtifactView>,
    pub capacity_revision:u32,
    pub base_slots:u64,pub base_weight_grams:u64,pub cultivation_bonus_grams:u64,
    pub bonus_slots:u64,pub bonus_weight_grams:u64,
    pub slot_capacity:u64,pub weight_capacity_grams:u64,
    pub used_slots:u64,pub used_weight_grams:u64,pub overflow_slots:u64,pub overflow_weight_grams:u64,
    pub active_equipment_id:Option<String>,pub equipped_instance_ids:Vec<String>,pub slot_runs:Vec<carry::SlotRun>,
    pub action_checks:BTreeMap<String,String>,
    pub can_buy:bool,
    pub can_drop:bool,
    pub offers:Vec<StorageOffer>,
    #[serde(skip_serializing_if="Option::is_none")]
    pub last_drop:Option<StorageLoss>,
}
pub(super) fn protected_gear(p:&Player,e:&EquipmentInstance)->bool{
    e.id=="equipment:starter-sword" || equipment_layout::equipped(p,&e.id)
}
// Ordinary quest ingredients remain tradable; explicitly protected/unknown
// legacy stacks are retained but not introduced by gameplay.
fn protected_stack(id:&str)->bool{super::loot::stack_is_protected(id)}

impl Player {
    pub(super) fn restore_storage(&mut self, inventory_revision:u32)->Result<(),String>{
        // Old held envelopes should always be empty. Don't erase potentially
        // real ambiguous old contents: fail closed, keeping the raw save.
        if let Some(a)=self.storage.as_mut(){
            if a.id.is_empty()||a.id.len()>128||a.payload_revision>2||!a.contents.is_empty()||!a.equipment.is_empty()||a.sealed_slots!=0||a.sealed_weight_grams!=0{return Err("Bản lưu trữ vật đang mang không hợp lệ; sẽ giữ nguyên dữ liệu cũ.".into())}
            a.bound=a.kind.must_bind();
            a.capacity=a.capacity.max(a.kind.nominal_capacity());
            a.payload_revision=2;
        }
        // A malformed/ancient wallet stack is consolidated without duplication.
        if let Some(stones)=self.inventory.remove("spirit_stone"){
            if inventory_revision>=2{return Err("Bản lưu linh thạch có hai nguồn sở hữu; giữ nguyên dữ liệu.".into())}
            self.spirit_stones=self.spirit_stones.checked_add(stones).ok_or("Không thể chuyển đầy đủ linh thạch cũ.")?;
        }
        // Merely calculate usage. No limit check here: legitimate legacy
        // overfull inventory remains exact, and admissions enforce relief.
        carry::usage(self)?;
        Ok(())
    }
    pub(super) fn receive_storage_container(&mut self,a:&StorageArtifact)->Result<(),String>{
        if self.storage.is_some(){return Err("Đang mang trữ vật. Hãy tháo túi/nhẫn chưa nhận chủ trước khi nhặt lại.".into())}
        if a.bound || a.capacity<a.kind.nominal_capacity() || a.id.is_empty(){return Err("Trữ vật không hợp lệ.".into())}
        LootPayload{containers:vec![a.clone()],..Default::default()}.validate()?;
        let mut next=self.clone();
        for (id,n) in &a.contents{next.add_stack(id,*n)?;}
        next.receive_equipment_instances(&a.equipment)?;
        next.storage=Some(artifact(a.id.clone(),a.kind,a.capacity));
        let own=self.last_storage_drop.as_ref().filter(|d|d.artifact_id==a.id);
        // Restore the exact sealed legacy loss for its prior owner, not
        // someone else's overflowing container. Other loose loot will be
        // separately admitted after this complete container transfer.
        let mode=own.and_then(|d|d.recovery_max_usage).map(carry::Admission::RecoverOwn).unwrap_or(carry::Admission::Acquire);
        carry::validate(self,&next,mode)?;
        if own.is_some(){next.last_storage_drop=None;}
        *self=next;Ok(())
    }
    pub(super) fn capture_legacy_recovery_limit(&mut self,a:&StorageArtifact)->Result<(),String>{
        if self.storage.is_some()||a.payload_revision>=2{return Ok(())}
        let Some(loss)=self.last_storage_drop.as_ref() else{return Ok(())};
        if loss.artifact_id!=a.id{return Ok(())}
        LootPayload{containers:vec![a.clone()],..Default::default()}.validate()?;
        let mut recovered=self.clone();
        for(id,n) in &a.contents{recovered.add_stack(id,*n)?;}
        recovered.receive_equipment_instances(&a.equipment)?;
        recovered.storage=Some(artifact(a.id.clone(),a.kind,a.capacity));
        let max=carry::usage(&recovered)?;let cap=carry::capacity(&recovered);
        if max.slots>cap.slots||max.weight_grams>cap.weight_grams{
            let loss=self.last_storage_drop.as_mut().unwrap();loss.allow_legacy_overflow_recovery=true;loss.recovery_max_usage=Some(loss.recovery_max_usage.map_or(max,|old|carry::Usage{slots:old.slots.max(max.slots),weight_grams:old.weight_grams.max(max.weight_grams)}));
        }
        Ok(())
    }
    fn move_ordinary_contents(&self)->(BTreeMap<String,u32>,Vec<EquipmentInstance>,Self){
        let mut next=self.clone();let mut contents=BTreeMap::new();let mut equipment=Vec::new();
        if next.spirit_stones>0{contents.insert("spirit_stone".into(),next.spirit_stones);next.spirit_stones=0;}
        for (id,n) in &mut next.inventory{
            if *n>0&&!protected_stack(id){contents.insert(id.clone(),*n);*n=0;}
        }
        let protected_ids=self.equipment_instances.iter().filter(|e|protected_gear(self,e)).map(|e|e.id.as_str()).collect::<std::collections::BTreeSet<_>>();
        next.equipment_instances.retain(|e|{
            if protected_ids.contains(e.id.as_str()){true}else{equipment.push(e.clone());false}
        });
        next.rebuild_weapon_projection();
        (contents,equipment,next)
    }
    fn prepare_storage_drop(&self)->Result<(LootPayload,Self),String>{
        let mut container=self.storage.clone().ok_or("Không có túi/nhẫn để tháo.")?;
        if container.bound{return Err("Trữ vật đã nhận chủ, không thể rơi hoặc tháo.".into())}
        let(contents,equipment,mut next)=self.move_ordinary_contents();
        container.contents=contents;container.equipment=equipment;container.payload_revision=2;
        let sealed=carry::payload_usage(&container.contents,&container.equipment,None)?;
        container.sealed_slots=sealed.slots;container.sealed_weight_grams=sealed.weight_grams;
        next.storage=None;
        Ok((LootPayload{containers:vec![container],..Default::default()},next))
    }
}
impl Game {
    fn near_storage_trader(&self)->bool{
        self.player.alive && self.player.active_mount().is_none() && self.world.nearby(self.player.x,self.player.y,Some("trader"),42.).is_some()
    }
    fn storage_offer_ok(&self,kind:StorageKind)->bool{
        if !self.near_storage_trader()||self.player.spirit_stones<kind.price()||!self.player.storage.as_ref().is_none_or(|a|!a.bound&&kind.order()>a.kind.order()){return false}
        let mut next=self.player.clone();
        next.storage=Some(artifact("storage:preview".into(),kind,kind.nominal_capacity()));
        next.spirit_stones-=kind.price();
        carry::validate(&self.player,&next,carry::Admission::Transform).is_ok()
    }
    pub(super) fn storage_view(&self)->StorageView{
        let a=self.player.storage.as_ref();
        let cap=carry::capacity(&self.player);
        let used=carry::usage(&self.player).expect("valid carry catalog and held equipment");
        StorageView{
            artifact:a.map(|a|{let b=carry::bonus(a.kind);StorageArtifactView{id:a.id.clone(),kind:a.kind,bound:a.bound,capacity:a.capacity,bonus_slots:b.slots,bonus_weight_grams:b.weight_grams}}),
            capacity_revision:carry::CURRENT_INVENTORY_REVISION,base_slots:cap.base_slots,base_weight_grams:cap.base_weight_grams,cultivation_bonus_grams:cap.cultivation_bonus_grams,
            bonus_slots:cap.bonus_slots,bonus_weight_grams:cap.bonus_weight_grams,slot_capacity:cap.slots,weight_capacity_grams:cap.weight_grams,
            used_slots:used.slots,used_weight_grams:used.weight_grams,overflow_slots:used.slots.saturating_sub(cap.slots),overflow_weight_grams:used.weight_grams.saturating_sub(cap.weight_grams),
            active_equipment_id:carry::active_equipment_id(&self.player).map(str::to_owned),equipped_instance_ids:self.player.gear_slots.values().cloned().collect(),slot_runs:carry::slot_runs(&self.player),
            action_checks:self.inventory_action_checks(),
            can_buy:self.near_storage_trader(),can_drop:self.player.alive&&self.player.active_mount().is_none()&&a.is_some_and(|a|!a.bound),
            offers:[StorageKind::Pouch,StorageKind::Ring,StorageKind::Space].into_iter().map(|k|{
                let b=carry::bonus(k);StorageOffer{kind:k,name:k.name(),capacity:k.nominal_capacity(),bound:k.must_bind(),price:k.price(),can_buy:self.storage_offer_ok(k),bonus_slots:b.slots,bonus_weight_grams:b.weight_grams}
            }).collect(),
            last_drop:self.player.last_storage_drop.clone(),
        }
    }
    pub(super) fn buy_storage(&mut self,kind:StorageKind)->Result<(),String>{
        if !self.near_storage_trader(){return Err("Cần đứng gần thương nhân.".into())}
        if !self.storage_offer_ok(kind){return Err("Không đủ linh thạch/chỗ chứa, hoặc loại trữ vật này không phải nâng cấp hợp lệ.".into())}
        let next_id=self.next_id.checked_add(1).ok_or("Hết mã vật phẩm.")?;
        let mut next=self.player.clone();
        next.storage=Some(artifact(format!("storage:{next_id}"),kind,kind.nominal_capacity()));
        next.spirit_stones-=kind.price();
        carry::validate(&self.player,&next,carry::Admission::Transform)?;
        self.player=next;self.next_id=next_id;
        let b=carry::bonus(kind);
        self.note(&format!("Đổi/mua {} · hỗ trợ +{} ô và +{} g. Vật phẩm đang mang giữ nguyên.",kind.name(),b.slots,b.weight_grams),"trade");
        Ok(())
    }
    pub(super) fn drop_active_storage(&mut self,cause:&str)->Result<(),String>{
        let (payload,mut next)=self.player.prepare_storage_drop()?;
        let id=payload.containers[0].id.clone();let name=payload.containers[0].kind.name();
        let cap=carry::capacity(&self.player);let used=carry::usage(&self.player)?;
        let over=used.slots>cap.slots||used.weight_grams>cap.weight_grams;
        let (x,y,zone)=(self.player.x,self.player.y,self.world.id.clone());
        let drop_id=self.drop_payload(payload,x,y,Some("player".into()),8.)?;
        next.last_storage_drop=Some(StorageLoss{artifact_id:id,drop_id,zone_id:zone,x,y,cause:cause.into(),allow_legacy_overflow_recovery:over,recovery_max_usage:over.then_some(used)});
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
        }else{
            // A legacy excess with no artifact could not be recovered as loose
            // loot under the new limits. Retain it until the user reduces it.
            let cap=carry::capacity(&self.player);
            if carry::usage(&self.player).is_ok_and(|u|u.slots>cap.slots||u.weight_grams>cap.weight_grams){
                self.note("Hành trang cũ đang quá tải; giữ nguyên vật phẩm để tránh mất dữ liệu khi hồi sinh.","danger");return
            }
            let(stacks,equipment,next)=self.player.move_ordinary_contents();
            let payload=LootPayload{stacks,equipment,..Default::default()};
            if payload.empty(){return}
            if let Err(e)=self.drop_payload(payload,self.player.x,self.player.y,Some("player".into()),8.){
                self.note(&format!("Chưa đặt được vật phẩm đã rơi; giữ nguyên hành trang. {e}"),"danger");
            }else{self.player=next;self.note("Vật phẩm hành trang và linh thạch đã rơi; trang bị đang dùng được giữ.","danger");}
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
            if d<0.23{g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();return;}
            g.command(Command::Input{dx,dy,sprint:false}).unwrap();g.tick((d/(92.+g.player.realm as f32*7.)).min(0.1));
        }
        panic!("actual walk blocked at {},{} to {},{}",&g.player.x,&g.player.y,x,y)
    }
    fn wait(g:&mut Game,s:f32){for _ in 0..(s*5.).ceil() as u32{g.tick(0.2)}}
    fn field(g:&mut Game){
        walk(g,519.,281.);walk(g,990.,281.);
        for _ in 0..150 {let p=g.snapshot().exterior.unwrap().player_global;if (p[0]-1096.).abs()<0.25{break}g.command(Command::Input{dx:1096.-p[0],dy:281.-p[1],sprint:false}).unwrap();g.tick(((1096.-p[0]).hypot(281.-p[1])/92.).min(0.1));}
        g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();assert_eq!(g.world.id,FIELD_ID);
    }
    #[test]
    fn actual_drop_pickup_capacity_and_shop_storage(){
        let mut g=Game::new(World::load(),None);
        let id=g.player.storage.as_ref().unwrap().id.clone();let pill=g.player.inventory["pill"];let balance=g.player.spirit_stones;
        assert_eq!(g.player.storage.as_ref().unwrap().kind,StorageKind::Pouch);
        g.command(Command::DropStorage).unwrap();
        assert!(g.player.storage.is_none());assert_eq!(g.player.inventory["pill"],0);
        let drop=g.ground_loot.iter().find(|d| d.payload.containers.iter().any(|a|a.id==id)).unwrap().clone();
        assert_eq!(drop.payload.containers[0].contents["pill"],pill);assert_eq!(drop.payload.containers[0].contents["spirit_stone"],balance);assert_eq!(g.player.spirit_stones,0);
        assert_eq!(g.player.weapons["sword"],1);
        assert_eq!(g.storage_view().slot_capacity,10);assert_eq!(g.storage_view().weight_capacity_grams,5000);
        g.command(Command::PickupLoot{drop_id:drop.id}).unwrap();
        assert_eq!(g.player.storage.as_ref().unwrap().id,id);assert_eq!(g.player.inventory["pill"],pill);assert_eq!(g.player.spirit_stones,balance);
        assert!(g.command(Command::PickupLoot{drop_id:drop.id}).is_err());assert!(g.player.last_storage_drop.is_none());
        assert!(g.command(Command::BuyStorage{kind:StorageKind::Ring}).is_err());
        walk(&mut g,519.,281.);walk(&mut g,504.,281.);walk(&mut g,504.,218.);
        let old_stones=g.player.spirit_stones;
        g.command(Command::BuyStorage{kind:StorageKind::Ring}).unwrap();
        assert_eq!(g.player.spirit_stones,old_stones-8);
        assert_eq!(g.player.storage.as_ref().unwrap().capacity,96);
        let v=g.storage_view();assert_eq!((v.slot_capacity,v.weight_capacity_grams),(40,20000));
        let mut candidate=g.player.clone();candidate.add_stack("ore",37).unwrap();
        assert!(carry::validate(&g.player,&candidate,carry::Admission::Acquire).is_ok());
        candidate.add_stack("ore",1).unwrap();
        assert!(carry::validate(&g.player,&candidate,carry::Admission::Acquire).is_err());
        assert!(g.command(Command::BuyStorage{kind:StorageKind::Pouch}).is_err());
    }
    #[test]
    fn actual_unequip_nonstarter_without_artifact_uses_base_slots(){
        let mut g=Game::new(World::load(),None);
        crate::domain::tests::walk_poi(&mut g,"ore_a");
        g.command(Command::Interact).unwrap();wait(&mut g,19.);g.command(Command::Interact).unwrap();
        crate::domain::tests::walk_poi(&mut g,"forge_npc");
        crate::domain::tests::learn_at(&mut g,"smithing","forge_npc");
        g.command(Command::Craft{recipe:"blade".into()}).unwrap();
        g.command(Command::EquipWeapon{weapon:"blade".into()}).unwrap();
        g.command(Command::DropStorage).unwrap();
        assert!(g.player.storage.is_none());
        let before=g.player.equipment_instances.clone();
        g.command(Command::EquipWeapon{weapon:"unarmed".into()}).unwrap();
        assert_eq!(g.storage_view().used_slots,2);
        g.command(Command::EquipWeapon{weapon:"sword".into()}).unwrap();
        assert_eq!(g.storage_view().used_slots,1);
        assert_eq!(g.player.equipped_weapon,"sword");assert_eq!(g.player.equipment_instances,before);
        let id=g.ground_loot.iter().find(|d|!d.payload.containers.is_empty()).unwrap().id;
        g.command(Command::PickupLoot{drop_id:id}).unwrap();
        g.command(Command::EquipWeapon{weapon:"unarmed".into()}).unwrap();
        assert_eq!(g.player.equipped_weapon,"unarmed");assert_eq!(g.player.equipment_instances,before);
        assert!(g.storage_view().used_slots<=g.storage_view().slot_capacity);
    }
    #[test]
    fn actual_pve_death_moves_bag_once_respawn_and_recovery(){
        let mut g=Game::new(World::load(),None);
        crate::domain::skill_learning::train_fixture(&mut g,"q");
        // Real harvest and forge commands produce an unequipped weapon.
        crate::domain::tests::walk_poi(&mut g,"ore_a");
        g.command(Command::Interact).unwrap();wait(&mut g,19.);g.command(Command::Interact).unwrap();
        crate::domain::tests::walk_poi(&mut g,"forge_npc");
        crate::domain::tests::learn_at(&mut g,"smithing","forge_npc");
        g.command(Command::Craft{recipe:"blade".into()}).unwrap();
        let blade=g.player.equipment_instances.iter().find(|e|e.item_id=="blade").unwrap().clone();
        crate::domain::tests::walk_poi(&mut g,"herb_b");g.command(Command::Interact).unwrap();
        walk(&mut g,952.,281.);walk(&mut g,519.,281.);
        let id=g.player.storage.as_ref().unwrap().id.clone();let before=g.player.inventory.clone();let balance=g.player.spirit_stones;
        field(&mut g);walk(&mut g,660.,416.);
        for _ in 0..250{if !g.player.alive{break}g.tick(0.2)}
        assert!(!g.player.alive);assert!(g.player.storage.is_none());
        assert_eq!(g.player.inventory["herb"],0);assert_eq!(g.player.inventory["pill"],0);
        assert_eq!(g.player.spirit_stones,0);assert_eq!(g.player.weapons["sword"],1);
        assert!(!g.player.weapons.contains_key("blade"));
        let d=g.ground_loot.iter().find(|d|d.payload.containers.iter().any(|a|a.id==id)).unwrap().clone();
        assert_eq!(d.payload.containers[0].contents["herb"],before["herb"]);
        assert_eq!(d.payload.containers[0].contents["pill"],before["pill"]);
        assert_eq!(d.payload.containers[0].contents["spirit_stone"],balance);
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
        // Base carry remains functional without a container.
        walk(&mut g,519.,281.);walk(&mut g,952.,281.);walk(&mut g,952.,384.);
        g.command(Command::Interact).unwrap();assert!(g.resource_timers.contains_key("herb_b"));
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
        let prior_stones=g.player.spirit_stones;let loose=drop.payload.stacks.get("spirit_stone").copied().unwrap_or(0);
        g.command(Command::PickupLoot{drop_id:drop.id}).unwrap();
        assert_eq!(g.player.storage.as_ref().unwrap().id,id);
        assert_eq!(g.player.inventory["herb"],before["herb"]+1);assert_eq!(g.player.inventory["pill"],before["pill"]);assert_eq!(g.player.spirit_stones,prior_stones+balance+loose);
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
        let inventory=g.player.inventory.clone();let stones=g.player.spirit_stones;walk(&mut g,952.,281.);walk(&mut g,519.,281.);
        field(&mut g);walk(&mut g,660.,416.);
        for _ in 0..250{if !g.player.alive{break;}g.tick(0.2);}
        assert!(!g.player.alive);assert_eq!(g.player.storage.as_ref().unwrap().id,id);
        assert_eq!(g.player.inventory,inventory);assert_eq!(g.player.spirit_stones,stones);
        assert!(!g.ground_loot.iter().any(|d|d.payload.containers.iter().any(|a|a.id==id)));
        let save=g.save_data();let mut g=Game::new(World::load(),Some(serde_json::from_slice(&serde_json::to_vec(&save).unwrap()).unwrap()));
        g.command(Command::Respawn).unwrap();assert_eq!(g.player.storage.as_ref().unwrap().id,id);
        assert_eq!(g.player.inventory,inventory);assert_eq!(g.player.spirit_stones,stones);assert!(g.player.last_storage_drop.is_none());
    }
    #[test]
    fn independent_slot_mass_and_equipped_instance_boundaries(){
        let mut g=Game::new(World::load(),None);
        let start=g.storage_view();assert_eq!((start.used_slots,start.used_weight_grams),(2,1310));
        // Mathematical boundary fixtures use real Player candidate/admission, not a
        // mocked transport. E2E separately earns actual items through commands.
        let mut p=g.player.clone();p.add_stack("pill",73).unwrap();assert_eq!(carry::usage(&p).unwrap().weight_grams,4960);
        carry::validate(&g.player,&p,carry::Admission::Acquire).unwrap();
        p.add_stack("pill",1).unwrap();assert!(carry::validate(&g.player,&p,carry::Admission::Acquire).unwrap_err().contains("cân nặng"));
        let mut p=g.player.clone();p.add_stack("mount_horse",8).unwrap();assert_eq!(carry::usage(&p).unwrap().slots,10);
        carry::validate(&g.player,&p,carry::Admission::Acquire).unwrap();
        p.add_stack("mount_horse",1).unwrap();assert!(carry::validate(&g.player,&p,carry::Admission::Acquire).unwrap_err().contains("Hết ô"));
        let mut p=g.player.clone();p.add_stack("herb",20).unwrap();assert_eq!(carry::usage(&p).unwrap().slots,3);
        p.add_stack("herb",1).unwrap();assert_eq!(carry::usage(&p).unwrap().slots,4);
        g.player.receive_equipment_instances(&[EquipmentInstance{id:"equipment:a".into(),item_id:"sword".into(),rank:2},EquipmentInstance{id:"equipment:b".into(),item_id:"sword".into(),rank:2}]).unwrap();
        let v=g.storage_view();assert_eq!(v.active_equipment_id.as_deref(),Some("equipment:a"));assert_eq!((v.used_slots,v.used_weight_grams),(4,3710));
        g.command(Command::DropEquipment{instance_id:"equipment:a".into()}).unwrap_err();
        g.command(Command::DropEquipment{instance_id:"equipment:b".into()}).unwrap();
        assert_eq!((g.storage_view().used_slots,g.storage_view().used_weight_grams),(3,2510));
        // Currency counts once in actual bag capacity and never mirrors inventory.
        let mut p=g.player.clone();p.add_stack("spirit_stone",100).unwrap();assert_eq!(carry::usage(&p).unwrap().slots,carry::usage(&g.player).unwrap().slots+1);assert_eq!(carry::usage(&p).unwrap().weight_grams,carry::usage(&g.player).unwrap().weight_grams+500);assert!(!p.inventory.contains_key("spirit_stone"));
    }
    #[test]
    fn actual_death_without_artifact_drops_loose_items_once(){
        let mut g=Game::new(World::load(),None);
        let balance=g.player.spirit_stones;
        g.command(Command::DropItem{item_id:"spirit_stone".into(),quantity:balance}).unwrap();
        let money=g.ground_loot.iter().find(|d|d.payload.stacks.get("spirit_stone")==Some(&balance)).unwrap().id;
        g.command(Command::DropStorage).unwrap();
        g.command(Command::PickupLoot{drop_id:money}).unwrap();
        assert_eq!(g.player.spirit_stones,balance);
        crate::domain::tests::walk_poi(&mut g,"herb_b");
        g.command(Command::Interact).unwrap();assert_eq!(g.player.inventory["herb"],1);
        walk(&mut g,952.,281.);walk(&mut g,519.,281.);
        field(&mut g);walk(&mut g,660.,416.);
        for _ in 0..250 {if !g.player.alive{break}g.tick(0.2)}
        assert!(!g.player.alive);assert!(g.player.storage.is_none());assert_eq!(g.player.inventory["herb"],0);
        assert_eq!(g.ground_loot.iter().filter(|d|d.payload.stacks.get("herb")==Some(&1)&&d.payload.containers.is_empty()&&d.payload.stacks.get("spirit_stone")==Some(&balance)).count(),1);assert_eq!(g.player.spirit_stones,0);
        assert_eq!(g.player.weapons["sword"],1);
        g.tick(0.2);assert_eq!(g.ground_loot.iter().filter(|d|d.payload.stacks.get("herb")==Some(&1)).count(),1);
    }
    #[test]
    fn actual_failed_heavier_recipe_preserves_everything(){
        let mut g=Game::new(World::load(),None);
        crate::domain::tests::walk_poi(&mut g,"ore_a");
        for i in 0..7 {if i>0{wait(&mut g,19.)}g.command(Command::Interact).unwrap();}
        assert_eq!(g.storage_view().used_weight_grams,4810);
        crate::domain::tests::walk_poi(&mut g,"forge_npc");
        // Both readiness and execution are locked before profession study, then
        // actual carry validation must still reject the heavier recipe without XP.
        assert!(g.inventory_action_checks()["craft:blade"].contains("học nghề"));
        let unlearned=serde_json::to_value(&g.player).unwrap();
        assert!(g.command(Command::Craft{recipe:"blade".into()}).is_err());
        assert_eq!(serde_json::to_value(&g.player).unwrap(),unlearned);
        crate::domain::tests::learn_at(&mut g,"smithing","forge_npc");
        let prior=serde_json::to_value(&g.player).unwrap();let next_id=g.next_id;
        assert!(g.inventory_action_checks()["craft:blade"].contains("cân nặng"));
        assert!(g.command(Command::Craft{recipe:"blade".into()}).is_err());
        assert_eq!(serde_json::to_value(&g.player).unwrap(),prior);assert_eq!(g.next_id,next_id);
        g.command(Command::DropItem{item_id:"ore".into(),quantity:1}).unwrap();
        g.command(Command::DropItem{item_id:"spirit_stone".into(),quantity:2}).unwrap();
        g.command(Command::Craft{recipe:"blade".into()}).unwrap();
        assert_eq!(g.storage_view().used_weight_grams,5000);assert_eq!(g.player.profession_xp["smithing"],3);
    }
    #[test]
    fn actual_currency_trade_stack_boundary_and_spend_freed_slot(){
        let mut g=Game::new(World::load(),None);
        crate::domain::tests::walk_poi(&mut g,"herb_b");
        for i in 0..33 {if i>0{wait(&mut g,19.)}g.command(Command::Interact).unwrap();}
        crate::domain::tests::walk_poi(&mut g,"trader");
        for _ in 0..31 {g.command(Command::Trade{action:"sell_herb".into()}).unwrap();}
        assert_eq!(g.player.spirit_stones,105);
        for _ in 0..7{g.command(Command::BuyGear{item_id:"copper_ring".into()}).unwrap();}
        assert_eq!(g.player.spirit_stones,98);
        assert_eq!(g.storage_view().used_slots,10);
        let before=serde_json::to_value(&g.player).unwrap();let next_id=g.next_id;
        assert!(g.command(Command::Trade{action:"sell_herb".into()}).unwrap_err().contains("Hết ô"));
        assert_eq!(serde_json::to_value(&g.player).unwrap(),before);assert_eq!(g.next_id,next_id);
        let ring=g.player.equipment_instances.iter().find(|e|e.item_id=="copper_ring").unwrap().id.clone();
        g.command(Command::DropEquipment{instance_id:ring}).unwrap();
        g.command(Command::Trade{action:"sell_herb".into()}).unwrap();
        assert_eq!(g.player.spirit_stones,101);assert_eq!(g.storage_view().used_slots,10);
        let v=g.storage_view();let r=v.slot_runs.iter().find(|r|r.item_id=="spirit_stone").unwrap();
        assert_eq!((r.quantity,r.stack_limit,r.occupied_slots,r.unit_weight_grams),(101,100,2,5));
        assert!(!g.player.inventory.contains_key("spirit_stone"));
        // Reduce to one stone, fill freed slot, then spend last stone:
        // exactly one physical slot freed by purchase and replaced by gear.
        g.command(Command::DropItem{item_id:"spirit_stone".into(),quantity:100}).unwrap();
        let id=g.ground_loot.iter().find(|d|d.payload.equipment.iter().any(|e|e.item_id=="copper_ring")).unwrap().id;
        g.command(Command::PickupLoot{drop_id:id}).unwrap();
        assert_eq!(g.storage_view().used_slots,10);
        g.command(Command::BuyGear{item_id:"copper_ring".into()}).unwrap();
        assert_eq!(g.player.spirit_stones,0);assert_eq!(g.storage_view().used_slots,10);
        assert!(!g.storage_view().slot_runs.iter().any(|r|r.item_id=="spirit_stone"));
        let money=g.ground_loot.iter().find(|d|d.payload.stacks.get("spirit_stone")==Some(&100)).unwrap().id;
        let before=serde_json::to_value(&g.player).unwrap();
        assert!(g.command(Command::PickupLoot{drop_id:money}).unwrap_err().contains("Hết ô"));
        assert_eq!(serde_json::to_value(&g.player).unwrap(),before);
        assert!(g.ground_loot.iter().any(|d|d.id==money));
    }
    #[test]
    fn inventory_v2_migration_preserves_old_debt_and_has_one_currency_authority(){
        let g=Game::new(World::load(),None);
        for revision in [0,1]{
            let mut old=g.save_data();old.inventory_revision=revision;
            old.player.spirit_stones=1000;old.player.inventory.insert("spirit_stone".into(),3);
            let migrated=Game::try_new(World::load(),Some(old)).unwrap();
            assert_eq!(migrated.player.spirit_stones,1003);
            assert!(!migrated.player.inventory.contains_key("spirit_stone"));
            assert_eq!(migrated.save_data().inventory_revision,2);
            let v=migrated.storage_view();assert!(v.used_slots>v.slot_capacity&&v.used_weight_grams>v.weight_capacity_grams);
            let roundtrip=Game::try_new(World::load(),Some(migrated.save_data())).unwrap();
            assert_eq!(roundtrip.player.spirit_stones,1003);
            let mut invalid=roundtrip.save_data();invalid.player.inventory.insert("spirit_stone".into(),1);
            assert!(Game::try_new(World::load(),Some(invalid)).is_err());
        }
        let mut future=g.save_data();future.inventory_revision=3;
        assert!(Game::try_new(World::load(),Some(future)).is_err());
    }
    #[test]
    fn cultivation_carry_increase_is_continuous_across_breakthrough(){
        let mut g=Game::new(World::load(),None);let mut prev=5000;
        for n in 0..=40 {g.player.cultivation=n as f32;let now=g.storage_view().weight_capacity_grams;assert!(now>=prev);prev=now;}
        assert_eq!(prev,7000);g.command(Command::Breakthrough).unwrap();assert_eq!(g.storage_view().weight_capacity_grams,7000);
    }
    fn distance2(x:f32,y:f32,a:f32,b:f32)->f32{(x-a).hypot(y-b)}
}
