//! One authoritative carried inventory projection. Slots are stack cells, grams
//! are physical mass including equipped weapons. Capacity is derived, not saved.
use super::{Player,equipment_layout,loot::{self,EquipmentInstance,StorageKind}};
use serde::{Deserialize,Serialize};
use std::{collections::BTreeMap,sync::OnceLock};
pub(super) const CURRENT_INVENTORY_REVISION:u32=2;
#[derive(Debug,Clone,Copy,Default,Deserialize)]
pub(super) struct Bonus {pub slots:u64,pub weight_grams:u64}
#[derive(Debug,Deserialize)]
struct Treasures {pouch:Bonus,ring:Bonus,space:Bonus}
#[derive(Debug,Deserialize)]
struct Rules {revision:u32,base_slots:u64,base_weight_grams:u64,realm_weight_bonus_grams:u64,progress_weight_bonus_grams:u64,treasures:Treasures}
fn rules()->&'static Rules{
    static RULES:OnceLock<Rules>=OnceLock::new();
    RULES.get_or_init(||{
        let r:Rules=serde_json::from_str(include_str!("../content/inventory_capacity.json")).expect("valid carry rules");
        assert_eq!(r.revision,CURRENT_INVENTORY_REVISION);
        assert!(r.base_slots>0&&r.base_weight_grams>0&&r.realm_weight_bonus_grams==r.progress_weight_bonus_grams);
        assert!(r.treasures.pouch.slots<=r.treasures.ring.slots&&r.treasures.ring.slots<=r.treasures.space.slots);
        assert!(r.treasures.pouch.weight_grams<=r.treasures.ring.weight_grams&&r.treasures.ring.weight_grams<=r.treasures.space.weight_grams);
        r
    })
}
pub(super) fn bonus(kind:StorageKind)->Bonus{
    let r=rules();match kind{StorageKind::Pouch=>r.treasures.pouch,StorageKind::Ring=>r.treasures.ring,StorageKind::Space=>r.treasures.space}
}
#[derive(Debug,Clone,Copy,Default,PartialEq,Eq,Serialize,Deserialize)]
pub struct Usage {pub slots:u64,pub weight_grams:u64}
impl Usage{
    fn add(&mut self,slots:u64,weight:u64)->Result<(),String>{
        self.slots=self.slots.checked_add(slots).ok_or("Vượt số ô chứa.")?;
        self.weight_grams=self.weight_grams.checked_add(weight).ok_or("Vượt khối lượng chứa.")?;
        Ok(())
    }
}
#[derive(Debug,Clone,Copy)]
pub(super) struct Capacity {
    pub base_slots:u64,pub base_weight_grams:u64,pub cultivation_bonus_grams:u64,
    pub bonus_slots:u64,pub bonus_weight_grams:u64,pub slots:u64,pub weight_grams:u64,
}
pub(super) fn capacity(player:&Player)->Capacity{
    let r=rules();let b=player.storage.as_ref().map_or(Bonus::default(),|a|bonus(a.kind));
    let realm=u64::from(player.realm.min(2));
    let progress=if player.cultivation.is_finite(){(player.cultivation/player.breakthrough_need()).clamp(0.,1.)}else{0.};
    let cultivation=r.realm_weight_bonus_grams*realm+(f64::from(progress)*r.progress_weight_bonus_grams as f64).floor() as u64;
    Capacity{
        base_slots:r.base_slots,base_weight_grams:r.base_weight_grams,cultivation_bonus_grams:cultivation,
        bonus_slots:b.slots,bonus_weight_grams:b.weight_grams,slots:r.base_slots+b.slots,weight_grams:r.base_weight_grams+cultivation+b.weight_grams,
    }
}
/// The exact instance in the authoritative right-hand slot.
pub(super) fn active_equipment_id(player:&Player)->Option<&str>{
    equipment_layout::right_instance(player).map(|e|e.id.as_str())
}
#[derive(Debug,Clone,Serialize)]
pub struct SlotRun {
    pub item_id:String,pub quantity:u32,pub stack_limit:u32,pub occupied_slots:u64,pub unit_weight_grams:u32,
}
/// The currency scalar is the single ownership authority. The bag projects
/// that same scalar as a physical stack, never a second inventory-map entry.
fn normal_stack(id:&str)->Option<&'static loot::ItemDefinition>{
    loot::item(id).filter(|i|i.kind!="currency"&&i.kind!="equipment"&&!i.quest_exclusive)
}
fn stack_run(id:&str,q:u32,d:&loot::ItemDefinition)->Option<SlotRun>{
    (q>0).then(||SlotRun{item_id:id.to_owned(),quantity:q,stack_limit:d.stack_limit,
        occupied_slots:u64::from(q).div_ceil(u64::from(d.stack_limit)),unit_weight_grams:d.weight_grams})
}
pub(super) fn slot_runs(player:&Player)->Vec<SlotRun>{
    let mut runs=player.inventory.iter().filter_map(|(id,q)|stack_run(id,*q,normal_stack(id)?)).collect::<Vec<_>>();
    if let Some(run)=stack_run("spirit_stone",player.spirit_stones,loot::item("spirit_stone").expect("currency catalog")){runs.push(run);}
    runs.sort_by(|a,b|a.item_id.cmp(&b.item_id));
    runs
}
pub(super) fn currency_usage(quantity:u32)->Usage {
    let d=loot::item("spirit_stone").expect("currency catalog");
    Usage{slots:u64::from(quantity).div_ceil(u64::from(d.stack_limit)),weight_grams:u64::from(quantity)*u64::from(d.weight_grams)}
}
/// Legacy sealed revision 1 did not count the currency payload; the original
/// metadata is verified using its original rule, never silently reinterpreted.
pub(super) fn payload_usage_legacy(inventory:&BTreeMap<String,u32>,equipment:&[EquipmentInstance],active:Option<&str>)->Result<Usage,String>{
    payload_usage_with(inventory,equipment,|id|active==Some(id))
}
pub(super) fn payload_usage(inventory:&BTreeMap<String,u32>,equipment:&[EquipmentInstance],active:Option<&str>)->Result<Usage,String>{
    let mut u=payload_usage_legacy(inventory,equipment,active)?;
    let currency=currency_usage(inventory.get("spirit_stone").copied().unwrap_or(0));
    u.add(currency.slots,currency.weight_grams)?;Ok(u)
}
fn payload_usage_with(inventory:&BTreeMap<String,u32>,equipment:&[EquipmentInstance],equipped:impl Fn(&str)->bool)->Result<Usage,String>{
    let mut use_=Usage::default();
    for (id,q) in inventory{if let Some(d)=normal_stack(id){
        use_.add(u64::from(*q).div_ceil(u64::from(d.stack_limit)),u64::from(*q).checked_mul(u64::from(d.weight_grams)).ok_or("Vượt khối lượng chứa.")?)?;
    }}
    for e in equipment{
        let d=loot::item(&e.item_id).filter(|d|d.kind=="equipment").ok_or("Trang bị không hợp lệ.")?;
        use_.add(u64::from(!equipped(e.id.as_str())),u64::from(d.weight_grams))?;
    }
    Ok(use_)
}
pub(super) fn usage(p:&Player)->Result<Usage,String>{
    let mut u=payload_usage_with(&p.inventory,&p.equipment_instances,|id|equipment_layout::equipped(p,id))?;
    let currency=currency_usage(p.spirit_stones);
    u.add(currency.slots,currency.weight_grams)?;Ok(u)
}
#[derive(Clone,Copy)]
pub(super) enum Admission {Acquire,Transform,RecoverOwn(Usage)}
fn overflow(use_:Usage,cap:Capacity)->Usage{
    Usage{slots:use_.slots.saturating_sub(cap.slots),weight_grams:use_.weight_grams.saturating_sub(cap.weight_grams)}
}
pub(super) fn validate(before:&Player,candidate:&Player,mode:Admission)->Result<(),String>{
    validate_usage(usage(before)?,capacity(before),usage(candidate)?,capacity(candidate),mode)
}
/// Shared final usage/capacity gate for actual commands and exact calculated
/// previews. Previews never mutate the Player; commands still stage/validate
/// the entire candidate, so a client cannot bypass authoritative admission.
pub(super) fn validate_usage(old:Usage,old_cap:Capacity,next:Usage,cap:Capacity,mode:Admission)->Result<(),String>{
    let excess=overflow(next,cap);
    if excess==Usage::default(){return Ok(())}
    if let Admission::RecoverOwn(max)=mode {
        if next.slots<=cap.slots.max(max.slots)&&next.weight_grams<=cap.weight_grams.max(max.weight_grams){return Ok(())}
    }
    if matches!(mode,Admission::Acquire)&&old==next{return Ok(())} // no increase in physical usage under legacy debt
    let old_excess=overflow(old,old_cap);
    if matches!(mode,Admission::Transform)&&excess.slots<=old_excess.slots&&excess.weight_grams<=old_excess.weight_grams{return Ok(())}
    match (excess.slots>0,excess.weight_grams>0){
        (true,true)=>Err("Hết ô hành trang và vượt cân nặng.".into()),
        (true,false)=>Err("Hết ô hành trang.".into()),
        (false,true)=>Err("Hành trang vượt cân nặng.".into()),
        _=>unreachable!(),
    }
}
