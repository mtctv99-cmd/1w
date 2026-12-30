//! Authoritative unique-instance equipment layout and noncombat companion.
//! Item ownership stays in the existing inventory/loot authority; slot maps
//! reference those records, never clone them. No new combat stat balance.
use super::{Game,Player,World,carry,loot,distance,norm,player_dir};
use serde::{Deserialize,Serialize};
use std::{collections::{BTreeMap,BTreeSet},sync::OnceLock};

pub(super) const VERSION:u8=2;
pub(super) const RIGHT:&str="right_hand";
const BELT:&str="belt";
const ATTACHMENTS:[&str;3]=["belt_1","belt_2","belt_3"];
const PET:&str="pet";
#[derive(Debug,Deserialize)]
struct SlotRule {id:String,label:String,group:String,requires_belt:bool}
#[derive(Debug,Deserialize)]
struct ItemRule {item_id:String,slots:Vec<String>,price:Option<u32>}
#[derive(Debug,Deserialize)]
struct Rules {version:u8,slots:Vec<SlotRule>,items:Vec<ItemRule>}
fn rules()->&'static Rules{
    static RULES:OnceLock<Rules>=OnceLock::new();
    RULES.get_or_init(||{
        let r:Rules=serde_json::from_str(include_str!("../content/equipment_layout.json")).expect("valid equipment layout rules");
        assert_eq!(r.version,VERSION);
        let slots=r.slots.iter().map(|s|s.id.as_str()).collect::<BTreeSet<_>>();
        assert_eq!(slots.len(),22);assert_eq!(slots.len(),r.slots.len());
        assert!(r.slots.iter().all(|s|s.requires_belt==ATTACHMENTS.contains(&s.id.as_str())));
        let mut ids=BTreeSet::new();
        for i in &r.items{
            assert!(ids.insert(i.item_id.as_str())&&loot::item(&i.item_id).is_some_and(|d|d.kind=="equipment"));
            assert!(!i.slots.is_empty()&&i.slots.iter().all(|s|slots.contains(s.as_str())));
            assert!(i.price.is_none_or(|p|p>0));
        }
        assert!(loot::catalog().iter().filter(|i|i.kind=="equipment").all(|d|ids.contains(d.id.as_str())));
        r
    })
}
fn slot(id:&str)->Option<&'static SlotRule>{rules().slots.iter().find(|s|s.id==id)}
fn item_rule(id:&str)->Option<&'static ItemRule>{rules().items.iter().find(|i|i.item_id==id)}
fn compatible(slot:&str,item:&str)->bool{item_rule(item).is_some_and(|r|r.slots.iter().any(|s|s==slot))}
fn instance<'a>(player:&'a Player,id:&str)->Option<&'a loot::EquipmentInstance>{
    player.equipment_instances.iter().find(|e|e.id==id)
}
pub(super) fn right_instance(player:&Player)->Option<&loot::EquipmentInstance>{
    player.gear_slots.get(RIGHT).and_then(|id|instance(player,id))
}
pub(super) fn equipped(player:&Player,id:&str)->bool{
    player.gear_slots.values().any(|selected|selected==id)
}
pub(super) fn best_right<'a>(player:&'a Player,item_id:&str)->Option<&'a loot::EquipmentInstance>{
    player.equipment_instances.iter().filter(|e|{
        e.item_id==item_id&&loot::weapon_item(item_id)&&!player.gear_slots.iter().any(|(s,id)|s!=RIGHT&&id==&e.id)
    }).max_by(|a,b|a.rank.cmp(&b.rank).then_with(||b.id.cmp(&a.id)))
}
/// Legacy type-only controls can follow best-rank owned weapon as before.
/// The new instance-selecting command instead pins the exact chosen instance.
pub(super) fn refresh_right(player:&mut Player){
    if player.equipment_layout_version==0{return;}
    if !player.gear_right_hand_exact {
        let current=right_instance(player).map(|e|e.item_id.clone());
        if let Some(current)=current{
            if let Some(best)=best_right(player,&current).map(|e|e.id.clone()){
                player.gear_slots.insert(RIGHT.into(),best);
            }
        }
    }
    player.equipped_weapon=right_instance(player).map(|e|e.item_id.clone()).unwrap_or_else(||super::UNARMED.into());
}
/// Fail closed on invalid/newer layout instead of erasing ownership or slots.
pub(super) fn validate(player:&Player)->Result<(),String>{
    if ![1,VERSION].contains(&player.equipment_layout_version){return Err("Phiên bản trang bị chưa hỗ trợ.".into());}
    if player.equipment_layout_version==1 && (player.gear_slots.keys().any(|s|matches!(s.as_str(),"left_wrist_wrap"|"right_wrist_wrap"|"left_bracelet"|"right_bracelet")) || player.equipment_instances.iter().any(|e|matches!(e.item_id.as_str(),"cloth_wrist_wrap"|"copper_bracelet"))){
        return Err("Bản lưu trang bị v1 chứa vật phẩm/vị trí cổ tay chưa được hỗ trợ.".into());
    }
    let mut owned=BTreeSet::new();
    if player.equipment_instances.iter().any(|e|!e.valid()||!owned.insert(e.id.as_str())){
        return Err("Trang bị sở hữu không hợp lệ hoặc trùng ID.".into());
    }
    let mut seen=BTreeSet::new();
    for (slot_id,id) in &player.gear_slots{
        let s=slot(slot_id).ok_or("Vị trí trang bị không hợp lệ.")?;
        let e=instance(player,id).ok_or("Không sở hữu trang bị đã gắn.")?;
        if !seen.insert(id)||!compatible(slot_id,&e.item_id){
            return Err("Trang bị sai vị trí hoặc dùng trùng một vật phẩm.".into());
        }
        if s.requires_belt&&!player.gear_slots.contains_key(BELT){return Err("Cần đeo đai lưng trước.".into());}
    }
    Ok(())
}
/// Existing exact right-hand usage chosen by the former best-rank policy;
/// no other slot is granted, no other ownership is changed.
pub(super) fn migrate_legacy(player:&mut Player)->Result<(),String>{
    if player.equipment_layout_version!=0||!player.gear_slots.is_empty()||player.gear_right_hand_exact{
        return Err("Không thể chuyển bố cục trang bị không rõ phiên bản.".into());
    }
    if let Some(id)=best_right(player,&player.equipped_weapon).map(|e|e.id.clone()){
        player.gear_slots.insert(RIGHT.into(),id);
    }
    player.equipment_layout_version=VERSION;
    refresh_right(player);
    validate(player)
}
/// V1 already stores exact owned IDs; upgrading adds no physical items.
pub(super) fn migrate_v1(player:&mut Player)->Result<(),String>{
    if player.equipment_layout_version!=1{return Err("Không thể chuyển bố cục trang bị không rõ phiên bản.".into());}
    validate(player)?;
    player.equipment_layout_version=VERSION;
    validate(player)
}
fn final_candidate(before:&Player,mut next:Player)->Result<Player,String>{
    // All affected slots return to the same inventory authority; evaluate
    // BOTH capacity dimensions after the complete change, not incrementally.
    refresh_right(&mut next);validate(&next)?;
    carry::validate(before,&next,carry::Admission::Transform)?;
    Ok(next)
}
/// Actual explicit equip. Moving one instance between allowed slots frees its
/// previous slot; the displaced item is returned to the bag atomically.
fn equip_precheck(p:&Player,slot_id:&str,id:&str)->Result<(),String>{
    let s=slot(slot_id).ok_or("Vị trí trang bị không hợp lệ.")?;
    let e=instance(p,id).ok_or("Không sở hữu trang bị này.")?;
    if !compatible(slot_id,&e.item_id){return Err("Trang bị không phù hợp vị trí này.".into());}
    if s.requires_belt&&!p.gear_slots.contains_key(BELT){return Err("Trang bị đai lưng trước để mở thêm ba ô.".into());}
    Ok(())
}
fn equip_candidate(p:&Player,slot_id:&str,id:&str)->Result<Player,String>{
    equip_precheck(p,slot_id,id)?;
    let mut next=p.clone();
    if let Some(from)=next.gear_slots.iter().find_map(|(s,old)|(old==id).then(||s.clone())){
        // The multi-slot movable categories include rings, wrist gear, belt attachments
        // and weapons. A belt itself cannot be transferred outside belt.
        next.gear_slots.remove(&from);
    }
    next.gear_slots.insert(slot_id.into(),id.into());
    if slot_id==RIGHT{next.gear_right_hand_exact=true;}
    // If a selected main hand was moved to the off-hand, no automatic spare
    // attack weapon is created. Attack switches to the existing unarmed state.
    if !next.gear_slots.contains_key(RIGHT){next.gear_right_hand_exact=false;}
    next.meditating=false;final_candidate(p,next)
}
fn unequip_candidate(p:&Player,slot_id:&str)->Result<Player,String>{
    let _=slot(slot_id).ok_or("Vị trí trang bị không hợp lệ.")?;
    if !p.gear_slots.contains_key(slot_id){return Err("Ô trang bị đang trống.".into());}
    let mut next=p.clone();
    next.gear_slots.remove(slot_id);
    if slot_id==RIGHT{next.gear_right_hand_exact=false;}
    if slot_id==BELT{
        for s in ATTACHMENTS{next.gear_slots.remove(s);}
    }
    next.meditating=false;final_candidate(p,next)
}
/// Pure exact slot-count projection. Equipment only reallocates already-owned
/// instances: mass and carry capacity cannot change. With a valid source
/// Player, replacing or moving one instance cannot create an invalid map.
struct Projection<'a>{
    p:&'a Player, before:carry::Usage, cap:carry::Capacity,
    assigned:BTreeMap<&'a str,&'a str>,
}
impl<'a> Projection<'a>{
    fn new(p:&'a Player)->Self{
        Self{p,before:carry::usage(p).expect("valid carried equipment"),
            cap:carry::capacity(p),assigned:p.gear_slots.iter().map(|(s,id)|(id.as_str(),s.as_str())).collect()}
    }
    fn counts(&self,new_count:usize)->Result<(),String>{
        let old_count=self.p.gear_slots.len() as u64;
        let slots=self.before.slots.checked_add(old_count).and_then(|n|n.checked_sub(new_count as u64)).ok_or("Vượt số ô chứa.")?;
        let next=carry::Usage{slots,weight_grams:self.before.weight_grams};
        carry::validate_usage(self.before,self.cap,next,self.cap,carry::Admission::Transform)
    }
    fn equip_known_compatible(&self,s:&SlotRule,id:&str)->Result<(),String>{
        if s.requires_belt&&!self.p.gear_slots.contains_key(BELT){return Err("Trang bị đai lưng trước để mở thêm ba ô.".into());}
        let from=self.assigned.get(id).copied();
        let occupied=self.p.gear_slots.contains_key(&s.id);
        // Occupied current slot stays occupied. Moving from another slot frees
        // that slot; adding an unequipped item fills a previously empty slot.
        let count=self.p.gear_slots.len()-usize::from(from.is_some()&&from!=Some(s.id.as_str()))
            +usize::from(!occupied);
        self.counts(count)
    }
    fn unequip(&self,id:&str)->Result<(),String>{
        if !self.p.gear_slots.contains_key(id){return Err("Ô trang bị đang trống.".into());}
        let attachments=if id==BELT{ATTACHMENTS.iter().filter(|s|self.p.gear_slots.contains_key(**s)).count()}else{0};
        self.counts(self.p.gear_slots.len()-1-attachments)
    }
    fn buy(&self,item_id:&str,price:u32)->Result<(),String>{
        let d=loot::item(item_id).filter(|d|d.kind=="equipment").ok_or("Trang bị không hợp lệ.")?;
        let remaining=self.p.spirit_stones.checked_sub(price).ok_or("Không đủ linh thạch.")?;
        let before_stones=carry::currency_usage(self.p.spirit_stones);
        let after_stones=carry::currency_usage(remaining);
        let next=carry::Usage{
            slots:self.before.slots.checked_sub(before_stones.slots-after_stones.slots).and_then(|n|n.checked_add(1)).ok_or("Vượt số ô chứa.")?,
            weight_grams:self.before.weight_grams.checked_sub(before_stones.weight_grams-after_stones.weight_grams).and_then(|n|n.checked_add(u64::from(d.weight_grams))).ok_or("Vượt khối lượng chứa.")?
        };
        carry::validate_usage(self.before,self.cap,next,self.cap,carry::Admission::Acquire)
    }
}
/// Legacy API, exact old weapon-bag behaviour with best available right hand.
pub(super) fn legacy_equip_candidate(p:&Player,weapon:&str)->Result<Player,String>{
    if weapon==super::UNARMED {
        if !p.gear_slots.contains_key(RIGHT){return Ok(p.clone());}
        return unequip_candidate(p,RIGHT);
    }
    if !loot::weapon_item(weapon){return Err("Loại vũ khí không hợp lệ.".into());}
    // Legacy equip_weapon may legitimately move the only matching off-hand
    // weapon into the right hand. New instance API is always explicit.
    let e=best_right(p,weapon).or_else(||p.equipment_instances.iter().filter(|e|e.item_id==weapon)
        .max_by(|a,b|a.rank.cmp(&b.rank).then_with(||b.id.cmp(&a.id))))
        .ok_or("Chưa sở hữu vũ khí này.")?;
    if p.gear_slots.get(RIGHT)==Some(&e.id)&&!p.gear_right_hand_exact{return Ok(p.clone());}
    let mut next=equip_candidate(p,RIGHT,&e.id)?;
    next.gear_right_hand_exact=false;
    final_candidate(p,next)
}

#[derive(Debug,Clone,Serialize)]
pub struct CompatibleInstance {pub id:String,pub item_id:String,pub rank:u8,pub can_equip:bool,pub reason:Option<String>}
#[derive(Debug,Clone,Serialize)]
pub struct SlotView {pub id:String,pub label:String,pub group:String,pub unlocked:bool,pub instance_id:Option<String>,
    pub item_id:Option<String>,pub rank:Option<u8>,pub can_unequip:bool,pub reason:Option<String>,pub compatible_instances:Vec<CompatibleInstance>}
#[derive(Debug,Clone,Serialize)]
pub struct Offer {pub item_id:String,pub price:u32,pub can_buy:bool,pub reason:Option<String>}
#[derive(Debug,Clone,Serialize)]
pub struct PetView {pub instance_id:String,pub item_id:String,pub active:bool,pub x:f32,pub y:f32,pub facing:String}
#[derive(Debug,Clone,Serialize)]
pub struct EquipmentView {pub slots:Vec<SlotView>,pub offers:Vec<Offer>,pub near_trader:bool,pub pet:Option<PetView>}
#[derive(Debug,Clone)]
pub(super) struct PetMotion {instance_id:String,world_id:String,x:f32,y:f32,facing:String}
fn pet_bond(player:&Player)->Option<&loot::EquipmentInstance>{player.gear_slots.get(PET).and_then(|id|instance(player,id))}
fn can_follow(g:&Game)->bool{g.player.alive&&g.player.active_mount().is_none()&&pet_bond(&g.player).is_some()}
fn safe_spawn(world:&World,p:&Player)->[f32;2]{
    let (dx,dy)=super::player_facing_vector(&p.facing);
    for (ox,oy) in [(-dx*16.,-dy*16.),(0.,16.),(-16.,0.),(16.,0.),(0.,-16.),(0.,0.)]{
        let pos=[p.x+ox,p.y+oy];if !world.blocked(pos[0],pos[1]){return pos;}
    }
    [p.x,p.y]
}
fn motion(g:&Game)->Option<PetMotion>{
    let e=pet_bond(&g.player)?;
    let [x,y]=safe_spawn(&g.world,&g.player);
    Some(PetMotion{instance_id:e.id.clone(),world_id:g.world.id.clone(),x,y,facing:g.player.facing.clone()})
}
impl Game {
    fn near_equipment_trader(&self)->bool{
        self.inventory_ground_check().is_ok()&&self.world.nearby(self.player.x,self.player.y,Some("trader"),42.).is_some()
    }
    fn buy_gear_candidate(&self,item_id:&str)->Result<(Player,u64),String>{
        self.inventory_ground_check()?;
        if !self.near_equipment_trader(){return Err("Cần đứng gần thương nhân.".into());}
        let rule=item_rule(item_id).filter(|i|i.price.is_some()).ok_or("Trang bị không bán tại đây.")?;
        let price=rule.price.unwrap();
        if self.player.spirit_stones<price{return Err("Không đủ linh thạch.".into());}
        let (next_id,id)=self.next_gear_identity()?;
        let mut next=self.player.clone();
        next.receive_equipment_instances(&[loot::EquipmentInstance{id,item_id:item_id.into(),rank:1}])?;
        next.spirit_stones-=price;
        carry::validate(&self.player,&next,carry::Admission::Acquire)?;
        Ok((next,next_id))
    }
    fn next_gear_identity(&self)->Result<(u64,String),String>{
        // Unique across the existing ID authority; never reuse an active,
        // carried, sealed or monster-held equipment instance's ID.
        let next_id=self.next_id.checked_add(1).filter(|id|*id<u64::MAX).ok_or("Hết mã vật phẩm.")?;
        let id=format!("gear:{next_id}");
        let same_payload=|p:&loot::LootPayload|p.equipment.iter().any(|e|e.id==id)||p.containers.iter().any(|c|c.equipment.iter().any(|e|e.id==id));
        let same_zone=|z:&super::ZoneState|z.ground_loot.iter().any(|d|same_payload(&d.payload))||z.mobs.iter().filter_map(|m|m.carried_loot.as_ref()).any(&same_payload);
        if self.ground_loot.iter().any(|d|same_payload(&d.payload))||self.mobs.iter().filter_map(|m|m.carried_loot.as_ref()).any(&same_payload)||self.inactive_zones.values().any(same_zone){
            return Err("Mã trang bị đã có; thử lại sau.".into());
        }
        if self.player.equipment_instances.iter().any(|e|e.id==id){
            return Err("Trang bị không hợp lệ hoặc đã tồn tại.".into());
        }
        Ok((next_id,id))
    }
    pub(super) fn buy_gear(&mut self,id:&str)->Result<(),String>{
        let (next,next_id)=self.buy_gear_candidate(id)?;
        self.player=next;self.next_id=next_id;
        self.dodge_charge=None;self.dodge_pending=None;
        self.award_profession("commerce",1);
        self.note(&format!("Mua {}.",loot::item(id).unwrap().name),"trade");Ok(())
    }
    pub(super) fn equip_gear(&mut self,slot_id:&str,id:&str)->Result<(),String>{
        self.inventory_ground_check()?;
        self.player=equip_candidate(&self.player,slot_id,id)?;
        self.dodge_charge=None;self.dodge_pending=None;
        self.update_pet(0.);
        self.note("Đã gắn trang bị.","item");Ok(())
    }
    pub(super) fn unequip_gear(&mut self,slot_id:&str)->Result<(),String>{
        self.inventory_ground_check()?;
        self.player=unequip_candidate(&self.player,slot_id)?;
        self.dodge_charge=None;self.dodge_pending=None;
        self.update_pet(0.);
        self.note(if slot_id==BELT{"Đã tháo đai và các trang bị gắn trên đai."}else{"Đã tháo trang bị."},"item");Ok(())
    }
    pub(super) fn equipment_view(&self)->EquipmentView{
        let player=&self.player;
        let ground=self.inventory_ground_check();
        let projection=Projection::new(player);
        let slots=rules().slots.iter().map(|s|{
            let unlocked=!s.requires_belt||player.gear_slots.contains_key(BELT);
            let current=player.gear_slots.get(&s.id).and_then(|id|instance(player,id));
            let unequip=ground.clone().and_then(|_|projection.unequip(&s.id));
            let reason=if !unlocked{Some("Trang bị đai lưng trước để mở thêm ba ô.".into())}
                else if current.is_some(){unequip.as_ref().err().cloned()}else{ground.as_ref().err().cloned()};
            let choices=player.equipment_instances.iter().filter(|e|compatible(&s.id,&e.item_id)).map(|e|{
                let result=ground.clone().and_then(|_|projection.equip_known_compatible(s,&e.id));
                CompatibleInstance{id:e.id.clone(),item_id:e.item_id.clone(),rank:e.rank,can_equip:result.is_ok(),reason:result.err()}
            }).collect();
            SlotView{id:s.id.clone(),label:s.label.clone(),group:s.group.clone(),unlocked,instance_id:current.map(|e|e.id.clone()),
                item_id:current.map(|e|e.item_id.clone()),rank:current.map(|e|e.rank),can_unequip:unequip.is_ok(),reason,compatible_instances:choices}
        }).collect();
        let near_trader=self.near_equipment_trader();
        // Candidate acquisition uses the same unique ID for every offer, so
        // calculate the collision check at most once without reserving the ID.
        let identity=(near_trader&&player.spirit_stones>0).then(||self.next_gear_identity().map(|_|()));
        let offers=rules().items.iter().filter_map(|i|{
            let price=i.price?;
            let result=ground.clone().and_then(|_|{
                if !near_trader{return Err("Cần đứng gần thương nhân.".into());}
                if player.spirit_stones<price{return Err("Không đủ linh thạch.".into());}
                identity.as_ref().expect("affordable trader offer").clone()?;
                projection.buy(&i.item_id,price)
            });
            Some(Offer{item_id:i.item_id.clone(),price,can_buy:result.is_ok(),reason:result.err()})
        }).collect();
        let pet=pet_bond(player).map(|e|{
            let active=can_follow(self);
            let m=self.pet_motion.as_ref().filter(|m|m.world_id==self.world.id&&m.instance_id==e.id
                &&distance(m.x,m.y,player.x,player.y)<=90.&&!self.world.blocked(m.x,m.y)).cloned()
                .or_else(||motion(self)).expect("bond motion");
            PetView{instance_id:e.id.clone(),item_id:e.item_id.clone(),active,x:m.x,y:m.y,facing:m.facing}
        });
        EquipmentView{slots,offers,near_trader,pet}
    }
    /// The companion is noncombat. Its location is live, scene-local and
    /// collision-checked; only the bond in the pet slot persists.
    pub(super) fn update_pet(&mut self,dt:f32){
        if !can_follow(self){self.pet_motion=None;return;}
        let e=pet_bond(&self.player).unwrap();
        if self.pet_motion.as_ref().is_none_or(|m|m.world_id!=self.world.id||m.instance_id!=e.id
            ||distance(m.x,m.y,self.player.x,self.player.y)>90.||self.world.blocked(m.x,m.y)){
            self.pet_motion=motion(self);return;
        }
        let m=self.pet_motion.as_mut().unwrap();
        let d=distance(m.x,m.y,self.player.x,self.player.y);
        if d<=17.||dt<=0.{return;}
        let (dx,dy)=norm(self.player.x-m.x,self.player.y-m.y);
        let step=(d-17.).min(85.*dt);
        let n=(step/3.).ceil().max(1.) as u32;
        let old=[m.x,m.y];
        for _ in 0..n{
            let x=m.x+dx*step/n as f32;let y=m.y+dy*step/n as f32;
            if !self.world.blocked(x,m.y){m.x=x;}
            if !self.world.blocked(m.x,y){m.y=y;}
        }
        if distance(old[0],old[1],m.x,m.y)>0.01{m.facing=player_dir(m.x-old[0],m.y-old[1]);}
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use super::super::Command;
    fn walk_poi(g:&mut Game,id:&str){crate::domain::tests::walk_poi(g,id)}
    fn buy(g:&mut Game,item:&str)->String{
        let before=g.player.equipment_instances.len();
        g.command(Command::BuyGear{item_id:item.into()}).unwrap();
        assert_eq!(g.player.equipment_instances.len(),before+1);
        let e=g.player.equipment_instances.last().unwrap();
        assert_eq!(e.item_id,item);e.id.clone()
    }
    fn equip(g:&mut Game,slot:&str,id:&str){g.command(Command::EquipGear{slot:slot.into(),instance_id:id.into()}).unwrap();}
    fn unequip(g:&mut Game,slot:&str){g.command(Command::UnequipGear{slot:slot.into()}).unwrap();}
    fn earn(g:&mut Game,count:u32){
        walk_poi(g,"herb_b");
        for i in 0..count{
            if i>0{for _ in 0..95{g.tick(0.2);}}
            g.command(Command::Interact).unwrap();
        }
        walk_poi(g,"trader");
        for _ in 0..count{g.command(Command::Trade{action:"sell_herb".into()}).unwrap();}
    }
    fn verify_projected_flags(g:&Game){
        let actual=g.equipment_view();
        for row in &actual.slots{
            let expected=g.inventory_ground_check().and_then(|_|unequip_candidate(&g.player,&row.id).map(|_|()));
            assert_eq!(row.can_unequip,expected.is_ok(),"unequip projection {}",row.id);
            if row.instance_id.is_some(){
                assert_eq!(row.reason,expected.err(),"unequip reason {}",row.id);
            }
            for option in &row.compatible_instances{
                let expected=g.inventory_ground_check().and_then(|_|equip_candidate(&g.player,&row.id,&option.id).map(|_|()));
                assert_eq!(option.can_equip,expected.is_ok(),"equip projection {} {}",row.id,option.id);
                assert_eq!(option.reason,expected.err(),"equip reason {} {}",row.id,option.id);
            }
        }
        for offer in &actual.offers{
            let expected=g.buy_gear_candidate(&offer.item_id);
            assert_eq!(offer.can_buy,expected.is_ok(),"offer {}",offer.item_id);
            assert_eq!(offer.reason,expected.err(),"offer reason {}",offer.item_id);
        }
    }
    #[test]
    fn actual_all_eighteen_slots_belt_transaction_and_reload(){
        let mut g=Game::new(World::load(),None);
        assert_eq!(g.equipment_view().slots.len(),22);verify_projected_flags(&g);
        assert_eq!(g.player.gear_slots.len(),1);
        assert_eq!(g.storage_view().used_slots,2);
        assert_eq!(g.storage_view().used_weight_grams,1310);
        assert!(g.command(Command::BuyGear{item_id:"cloth_belt".into()}).is_err());
        earn(&mut g,11);
        let charm=buy(&mut g,"belt_jade");verify_projected_flags(&g);
        let before=serde_json::to_value(g.save_data()).unwrap();
        assert!(g.command(Command::EquipGear{slot:"belt_1".into(),instance_id:charm.clone()}).is_err());
        assert_eq!(serde_json::to_value(g.save_data()).unwrap(),before);
        let belt=buy(&mut g,"cloth_belt");equip(&mut g,BELT,&belt);equip(&mut g,"belt_1",&charm);
        for (slot,item) in [
            ("left_hand","wood_shield"),("left_foot","cloth_shoe_left"),("right_foot","cloth_shoe_right"),
            ("outer_top","cloth_robe"),("outer_bottom","cloth_trousers"),("inner_top","linen_inner_top"),("inner_bottom","linen_inner_bottom"),
            ("neck","copper_necklace"),("left_ring_1","copper_ring"),("left_ring_2","copper_ring"),
            ("right_ring_1","copper_ring"),("right_ring_2","copper_ring"),
            ("belt_2","belt_gourd"),("belt_3","belt_talisman"),("pet","pet_rabbit")
        ]{
            let id=buy(&mut g,item);
            let carried=g.storage_view();
            equip(&mut g,slot,&id);
            let after=g.storage_view();
            assert_eq!(after.used_slots,carried.used_slots-1, "{slot}");
            assert_eq!(after.used_weight_grams,carried.used_weight_grams, "{slot}");
        }
        verify_projected_flags(&g);let all=g.player.gear_slots.clone();
        assert_eq!(all.len(),18);
        assert_eq!(all.values().collect::<BTreeSet<_>>().len(),18);
        assert_eq!(g.player.weapons.len(),1);
        assert_eq!(g.storage_view().used_slots,2);
        // One identical-item instance may move, never be shown on two fingers.
        equip(&mut g,"right_ring_1",&all["left_ring_1"]);
        assert!(!g.player.gear_slots.contains_key("left_ring_1"));
        assert_eq!(g.player.gear_slots["right_ring_1"],all["left_ring_1"]);
        equip(&mut g,"left_ring_1",&all["right_ring_1"]);
        assert_eq!(g.player.gear_slots.len(),18);
        assert_eq!(g.player.gear_slots.values().collect::<BTreeSet<_>>().len(),18);
        // Replacement valid belt leaves all three attachments equipped.
        let replacement=buy(&mut g,"cloth_belt");equip(&mut g,BELT,&replacement);
        for s in ATTACHMENTS{assert_eq!(g.player.gear_slots[s],all[s]);}
        assert_eq!(g.storage_view().used_slots,3);
        let mut spare=vec![belt];for _ in 0..7{spare.push(buy(&mut g,"copper_ring"));}
        assert_eq!(g.storage_view().used_slots,10);verify_projected_flags(&g);
        let old=serde_json::to_value(g.save_data()).unwrap();
        assert!(g.command(Command::UnequipGear{slot:BELT.into()}).is_err());
        assert_eq!(serde_json::to_value(g.save_data()).unwrap(),old);
        assert!(!g.equipment_view().slots.iter().find(|s|s.id==BELT).unwrap().can_unequip);
        for id in spare.iter().take(4){g.command(Command::DropEquipment{instance_id:id.clone()}).unwrap();}
        assert_eq!(g.storage_view().used_slots,6);
        let before_mass=g.storage_view().used_weight_grams;
        unequip(&mut g,BELT);
        assert_eq!(g.storage_view().used_slots,10);
        assert_eq!(g.storage_view().used_weight_grams,before_mass);
        assert!(ATTACHMENTS.iter().all(|s|!g.player.gear_slots.contains_key(*s)));
        for s in ATTACHMENTS{assert!(g.player.equipment_instances.iter().any(|e|e.id==all[s]));}
        let original=serde_json::to_value(g.save_data()).unwrap();
        let mut g=Game::try_new(World::load(),Some(serde_json::from_value(original.clone()).unwrap())).unwrap();
        assert_eq!(serde_json::to_value(&g.player.equipment_instances).unwrap(),original["player"]["equipment_instances"]);
        assert_eq!(serde_json::to_value(&g.player.gear_slots).unwrap(),original["player"]["gear_slots"]);
        equip(&mut g,BELT,&replacement);
        for s in ATTACHMENTS{equip(&mut g,s,&all[s]);}
        assert_eq!(g.player.gear_slots.len(),18);verify_projected_flags(&g);
    }

    #[test]
    fn actual_wrist_slots_preserve_v1_and_independent_fingers(){
        let mut g=Game::new(World::load(),None);
        earn(&mut g,11);
        let baseline=[("left_hand","wood_shield"),("left_foot","cloth_shoe_left"),("right_foot","cloth_shoe_right"),
            ("outer_top","cloth_robe"),("outer_bottom","cloth_trousers"),("inner_top","linen_inner_top"),("inner_bottom","linen_inner_bottom"),
            ("neck","copper_necklace"),("left_ring_1","copper_ring"),("left_ring_2","copper_ring"),
            ("right_ring_1","copper_ring"),("right_ring_2","copper_ring"),("belt","cloth_belt"),
            ("belt_1","belt_jade"),("belt_2","belt_gourd"),("belt_3","belt_talisman"),("pet","pet_rabbit")];
        for (slot,item) in baseline{let id=buy(&mut g,item);equip(&mut g,slot,&id);}
        let old_slots=g.player.gear_slots.clone();
        let old_owned=g.player.equipment_instances.clone();
        assert_eq!(old_slots.len(),18);
        let mut old=serde_json::to_value(g.save_data()).unwrap();
        old["player"]["equipment_layout_version"]=1.into();
        let mut g=Game::try_new(World::load(),Some(serde_json::from_value(old).unwrap())).unwrap();
        assert_eq!(g.player.equipment_layout_version,2);
        assert_eq!(g.player.gear_slots,old_slots);assert_eq!(g.player.equipment_instances,old_owned);
        assert_eq!(g.equipment_view().slots.len(),22);
        for (slot,item,mass) in [("left_wrist_wrap","cloth_wrist_wrap",40),("right_wrist_wrap","cloth_wrist_wrap",40),
            ("left_bracelet","copper_bracelet",60),("right_bracelet","copper_bracelet",60)]{
            let before=g.storage_view();let id=buy(&mut g,item);let loose=g.storage_view();
            assert_eq!(loose.used_weight_grams,before.used_weight_grams+mass-carry::currency_usage(item_rule(item).unwrap().price.unwrap()).weight_grams);
            assert_eq!(loose.used_slots,before.used_slots+1);
            let wrong=serde_json::to_value(g.save_data()).unwrap();
            assert!(g.command(Command::EquipGear{slot:"left_ring_1".into(),instance_id:id.clone()}).is_err());
            assert_eq!(serde_json::to_value(g.save_data()).unwrap(),wrong);
            equip(&mut g,slot,&id);
            assert_eq!(g.storage_view().used_slots,before.used_slots);
            assert_eq!(g.storage_view().used_weight_grams,loose.used_weight_grams);
        }
        let all=g.player.gear_slots.clone();assert_eq!(all.len(),22);assert_eq!(all.values().collect::<BTreeSet<_>>().len(),22);
        for (slot,id) in old_slots{assert_eq!(all[&slot],id);}
        verify_projected_flags(&g);
        equip(&mut g,"right_bracelet",&all["left_bracelet"]);
        assert!(!g.player.gear_slots.contains_key("left_bracelet"));assert_eq!(g.player.gear_slots["right_bracelet"],all["left_bracelet"]);
        equip(&mut g,"left_bracelet",&all["right_bracelet"]);
        equip(&mut g,"left_bracelet",&all["left_bracelet"]);
        equip(&mut g,"right_bracelet",&all["right_bracelet"]);
        assert_eq!(g.player.gear_slots,all);verify_projected_flags(&g);
        let mut owned_spares=Vec::new();for _ in 0..8{owned_spares.push(buy(&mut g,"copper_ring"));}
        assert_eq!(g.storage_view().used_slots,10);
        let unchanged=serde_json::to_value(g.save_data()).unwrap();
        assert!(g.command(Command::UnequipGear{slot:"left_wrist_wrap".into()}).is_err());
        assert_eq!(serde_json::to_value(g.save_data()).unwrap(),unchanged);verify_projected_flags(&g);
        g.command(Command::DropEquipment{instance_id:owned_spares.pop().unwrap()}).unwrap();
        unequip(&mut g,"left_wrist_wrap");assert_eq!(g.storage_view().used_slots,10);
        equip(&mut g,"left_wrist_wrap",&all["left_wrist_wrap"]);assert_eq!(g.player.gear_slots,all);
        let original=serde_json::to_value(g.save_data()).unwrap();
        let restored=Game::try_new(World::load(),Some(serde_json::from_value(original.clone()).unwrap())).unwrap();
        assert_eq!(restored.player.gear_slots,all);
        assert_eq!(restored.player.equipment_instances,g.player.equipment_instances);
        // A claimed prior schema cannot smuggle newer wrist content.
        let mut tampered=original;tampered["player"]["equipment_layout_version"]=1.into();
        assert!(Game::try_new(World::load(),Some(serde_json::from_value(tampered).unwrap())).is_err());
    }
    #[test]
    fn actual_exact_weapon_and_pet_follow_and_migration_fail_closed(){
        let mut g=Game::new(World::load(),None);
        let old=serde_json::to_value(g.save_data()).unwrap();
        let mut legacy=old.clone();let p=legacy["player"].as_object_mut().unwrap();
        for k in ["equipment_layout_version","gear_slots","gear_right_hand_exact"]{p.remove(k);}
        let migrated=Game::try_new(World::load(),Some(serde_json::from_value(legacy).unwrap())).unwrap();
        assert_eq!(migrated.player.gear_slots[RIGHT],"equipment:starter-sword");
        assert_eq!(migrated.player.equipment_instances,g.player.equipment_instances);
        let mut bad=old.clone();bad["player"]["gear_slots"]["left_hand"]="equipment:starter-sword".into();
        assert!(Game::try_new(World::load(),Some(serde_json::from_value(bad).unwrap())).is_err());
        let mut future=old;future["player"]["equipment_layout_version"]=3.into();
        assert!(Game::try_new(World::load(),Some(serde_json::from_value(future).unwrap())).is_err());
        // Real unique loot transfer followed by explicit low-rank selection,
        // even though legacy type projection has a higher-rank owned sword.
        let spare=loot::EquipmentInstance{id:"equipment:unique-test-loot".into(),item_id:"sword".into(),rank:3};
        g.player.receive_loot(&loot::LootPayload{equipment:vec![spare.clone()],..Default::default()}).unwrap();
        assert_eq!(right_instance(&g.player).unwrap().id,spare.id);
        equip(&mut g,RIGHT,"equipment:starter-sword");
        assert_eq!(g.player.equipped_rank(),1);
        assert_eq!(g.player.weapons["sword"],3);
        equip(&mut g,"left_hand",&spare.id);
        assert_eq!(right_instance(&g.player).unwrap().id,"equipment:starter-sword");
        assert_eq!(g.player.equipped_rank(),1);
        let before=g.storage_view().used_slots;
        assert!(g.command(Command::DropEquipment{instance_id:spare.id.clone()}).is_err());
        assert_eq!(g.storage_view().used_slots,before);
        walk_poi(&mut g,"trader");
        let pet=buy(&mut g,"pet_rabbit");
        equip(&mut g,PET,&pet);
        let start=g.equipment_view().pet.unwrap();
        assert!(start.active&&!g.world.blocked(start.x,start.y));
        // Actual player movement, not a scripted visual fake.
        walk_poi(&mut g,"herb_b");
        let followed=g.equipment_view().pet.unwrap();
        assert!(followed.active&&distance(start.x,start.y,followed.x,followed.y)>30.);
        assert!(distance(followed.x,followed.y,g.player.x,g.player.y)<=90.);
        assert!(!g.world.blocked(followed.x,followed.y));
        walk_poi(&mut g,"trader");
        g.command(Command::Trade{action:"buy_horse".into()}).unwrap();
        g.command(Command::EquipMount{mount:super::super::traversal::MountKind::Horse}).unwrap();
        g.command(Command::Mount).unwrap();assert!(!g.equipment_view().pet.unwrap().active);verify_projected_flags(&g);
        g.command(Command::Mount).unwrap();assert!(g.equipment_view().pet.unwrap().active);
        // Storage drop keeps all equipped things and seals only ordinary bag
        // objects, with no change to the companion bond identity.
        let slots=g.player.gear_slots.clone();
        g.command(Command::DropStorage).unwrap();
        for id in slots.values(){assert!(g.player.equipment_instances.iter().any(|e|&e.id==id));}
        assert_eq!(g.player.gear_slots,slots);
        assert_eq!(g.equipment_view().pet.unwrap().instance_id,pet);
        let dropped=g.ground_loot.last().unwrap().id;
        g.command(Command::PickupLoot{drop_id:dropped}).unwrap();
        assert_eq!(g.player.gear_slots,slots);
    }
}
