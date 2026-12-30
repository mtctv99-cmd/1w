//! Potential points and persisted allocations. Cultivation realm is the sole
//! budget source: restoring a save cannot re-grant a spent point. No combat XP,
//! UI counter or loot path can increase earned potential.
use serde::{Deserialize, Serialize};
pub const POINTS_PER_BREAKTHROUGH:u32=5;
pub const STAT_CAP:u32=5;
const IMPLEMENTED_REALM_CAP:u8=2;

#[derive(Debug,Default,Clone,Copy,Serialize,Deserialize,PartialEq,Eq)]
#[serde(default)]
pub struct Attributes {
    pub constitution:u32,
    pub strength:u32,
    pub agility:u32,
    pub spirit:u32,
    pub insight:u32,
}
impl Attributes {
    fn spent(&self)->u32 {[self.constitution,self.strength,self.agility,self.spirit,self.insight].into_iter().fold(0u32,u32::saturating_add)}
    fn get_mut(&mut self,key:&str)->Option<&mut u32>{Some(match key{
        "constitution"=>&mut self.constitution,"strength"=>&mut self.strength,
        "agility"=>&mut self.agility,"spirit"=>&mut self.spirit,"insight"=>&mut self.insight,_=>return None})}
}
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(default)]
pub struct Potential {
    pub schema_version:u8,
    pub attributes:Attributes,
}
impl Default for Potential {fn default()->Self{Self{schema_version:1,attributes:Attributes::default()}}}
#[derive(Debug,Clone,Serialize)]
pub struct DerivedStats {
    pub max_hp:f32,pub max_qi:f32,pub max_stamina:f32,
    pub physical_bonus:f32,pub mastery_bonus:u32,
}
#[derive(Debug,Clone,Serialize)]
pub struct ProgressionView {
    pub total_earned:u32,pub unspent_points:u32,pub attributes:Attributes,
    pub stat_cap:u32,pub points_per_breakthrough:u32,pub derived:DerivedStats,
}
impl Potential {
    pub fn earned(realm:u8)->u32 {u32::from(realm.min(IMPLEMENTED_REALM_CAP))*POINTS_PER_BREAKTHROUGH}
    pub fn unspent(&self,realm:u8)->u32 {Self::earned(realm).saturating_sub(self.attributes.spent())}
    /// Legacy players have no allocation record. Realm-derived budget grants
    /// the correct unspent amount exactly once, without writing a grant event.
    /// Damaged/out-of-budget save values are deterministically capped, retaining
    /// first values in fixed order; never change realm or invent spent points.
    pub fn normalize(&mut self,realm:u8){
        let mut budget=Self::earned(realm);
        for key in ["constitution","strength","agility","spirit","insight"] {
            let value=self.attributes.get_mut(key).unwrap();
            *value=(*value).min(STAT_CAP).min(budget);budget-=*value;
        }
        self.schema_version=1;
    }
    pub fn derived(&self,base_hp:f32,base_qi:f32,base_stamina:f32)->DerivedStats{
        DerivedStats{
            max_hp:base_hp+5.*self.attributes.constitution as f32,
            max_qi:base_qi+5.*self.attributes.spirit as f32,
            max_stamina:base_stamina+5.*self.attributes.agility as f32,
            physical_bonus:self.attributes.strength as f32,
            mastery_bonus:self.attributes.insight/2,
        }
    }
    pub fn view(&self,realm:u8,base_hp:f32,base_qi:f32,base_stamina:f32)->ProgressionView{
        ProgressionView{total_earned:Self::earned(realm),unspent_points:self.unspent(realm),attributes:self.attributes,
            stat_cap:STAT_CAP,points_per_breakthrough:POINTS_PER_BREAKTHROUGH,derived:self.derived(base_hp,base_qi,base_stamina)}
    }
    /// Compare-and-set counters reject duplicate/stale requests. The complete
    /// validation precedes the write, so failure cannot consume potential.
    pub fn allocate(&mut self,realm:u8,key:&str,amount:u32,expected_unspent:u32,expected_allocated:u32)->Result<(),String>{
        let available=self.unspent(realm);
        if available!=expected_unspent{return Err("Điểm tiềm năng đã thay đổi, vui lòng thử lại.".into())}
        let value=self.attributes.get_mut(key).ok_or("Thuộc tính không hợp lệ.")?;
        if *value!=expected_allocated{return Err("Thuộc tính đã thay đổi, vui lòng thử lại.".into())}
        if amount==0||amount>available||amount>STAT_CAP.saturating_sub(*value){return Err("Không đủ điểm tiềm năng hoặc đã đạt giới hạn thuộc tính.".into())}
        *value+=amount;Ok(())
    }
}

/// Stable technique ID; input slot is not identity. Aggregate slot/weapon XP
/// is kept separately for old saves and old display screens.
pub fn technique_id(weapon:Option<&str>,slot:&str)->String{
    match weapon{Some(w)=>format!("weapon:{w}:{slot}"),None=>format!("skill:{slot}")}
}
pub const TECHNIQUE_STEP:u32=20;
pub fn technique_rank(xp:u32)->u32{1+(xp/TECHNIQUE_STEP).min(30)}
pub fn technique_maxed(xp:u32)->bool{xp>=TECHNIQUE_STEP*30}
pub fn technique_progress_xp(xp:u32)->u32{if technique_maxed(xp){TECHNIQUE_STEP}else{xp%TECHNIQUE_STEP}}
pub fn weapon_technique_bonus(xp:u32)->f32{(xp/20).min(5) as f32}
#[derive(Debug,Clone,Serialize)]
pub struct TechniqueView {
    pub id:String,pub label:String,pub slot:String,pub weapon_id:Option<String>,
    pub available:bool,pub learned:bool,pub mastery_xp:u32,pub mastery_rank:u32,pub mastery_progress_xp:u32,pub mastery_progress_need:u32,pub mastery_maxed:bool,pub mastery_damage_bonus:f32,
    pub cost:f32,pub resource:&'static str,pub cooldown_seconds:f32,pub range:f32,pub base_damage:f32,pub learn_cost_stones:u32,
    pub cast_shape:&'static str,pub arc_cos:Option<f32>,pub hit_padding:f32,pub omni_radius:f32,
    pub cast_style:&'static str,pub allows_movement:bool,
    pub element:Option<String>,pub affinity:&'static str,
}
/// Compatibility is data-driven and never a class lock. Existing techniques
/// have no authored element metadata; neutral means no compatibility effect.
pub fn affinity(roots:&[String],element:Option<&str>)->&'static str{
    match element{None=>"neutral",Some(e) if roots.iter().any(|r|r==e)=>"compatible",Some(_)=>"unmatched"}
}
