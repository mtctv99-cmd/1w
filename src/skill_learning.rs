//! Explicit real-scene mentoring and versioned legacy unlock migration.
use super::{Game,Player,LEARNABLE_SKILLS,WEAPONS,progression};
use serde::{Deserialize,Serialize};
use std::sync::OnceLock;
pub const VERSION:u8=1;
const MISSING:&str="__legacy_missing_skill_list__";
pub(super) fn missing_list()->Vec<String>{vec![MISSING.into()]}
#[derive(Debug,Deserialize)]struct Mentor{id:String,name:String,job:String}
#[derive(Debug,Deserialize)]struct Skill{slot:String,label:String,cost_stones:u32,mentors:Vec<Mentor>}
#[derive(Debug,Deserialize)]struct Catalog{skills:Vec<Skill>}
fn catalog()->&'static Catalog{
 static DATA:OnceLock<Catalog>=OnceLock::new();
 DATA.get_or_init(||{
  let d:Catalog=serde_json::from_str(include_str!("../content/skill_lessons.json")).expect("valid skill mentor catalog");
  let npcs:serde_json::Value=serde_json::from_str(include_str!("../content/npcs.json")).expect("valid NPC catalog");
  assert_eq!(d.skills.iter().map(|s|s.slot.as_str()).collect::<Vec<_>>(),LEARNABLE_SKILLS);
  for s in &d.skills{assert!(!s.mentors.is_empty());for m in &s.mentors{
   assert!(npcs.as_array().unwrap().iter().any(|n|n["id"]==m.id&&n["name"]==m.name&&n["life"]["job"]==m.job),"skill mentor must be an existing named NPC");
  }}
  d
 })
}
fn skill(id:&str)->Option<&'static Skill>{catalog().skills.iter().find(|s|s.slot==id)}
pub(super) fn validate_sources(){let _=catalog();}
pub(super) fn cost(id:&str)->u32{skill(id).map_or(0,|s|s.cost_stones)}
pub(super) fn migrate(p:&mut Player)->Result<(),String>{
 if p.skill_learning_version>VERSION{return Err(format!("Bản lưu kỹ năng thuộc phiên bản mới hơn ({}).",p.skill_learning_version))}
 if p.learned_skills.iter().any(|id|id==MISSING){
  if p.skill_learning_version!=0{return Err("Bản lưu kỹ năng thiếu danh sách đã học.".into())}
  p.learned_skills=vec!["q".into(),"e".into()]; // original pre-list characters had these abilities
 }
 if p.skill_learning_version==0 {
  // Kick was universally available in every historical release.
  if !p.learned_skills.iter().any(|s|s=="kick"){p.learned_skills.push("kick".into())}
  // Preserve explicitly unlocked historic slots and actual earned evidence without inventing counters.
  for id in LEARNABLE_SKILLS{
   let earned=p.skill_mastery.get(*id).copied().unwrap_or(0)>0 ||
    if *id=="q"{WEAPONS.iter().any(|w|p.technique_mastery.get(&progression::technique_id(Some(w),id)).copied().unwrap_or(0)>0)}
    else{p.technique_mastery.get(&progression::technique_id(None,id)).copied().unwrap_or(0)>0};
   if earned&&!p.learned_skills.iter().any(|s|s==id){p.learned_skills.push((*id).into());}
  }
 }
 p.learned_skills.retain(|id|LEARNABLE_SKILLS.contains(&id.as_str()));
 p.learned_skills.sort();p.learned_skills.dedup();
 p.skill_learning_version=VERSION;Ok(())
}
#[derive(Debug,Clone,Serialize)]pub struct LessonView{
 pub skill:String,pub label:String,pub source_id:String,pub source_name:String,pub can_learn:bool,pub reason:String,pub cost_stones:u32
}
impl Game{
 fn skill_lesson_reason(&self,s:&Skill,m:&Mentor)->Result<(),String>{
  if !self.player.alive{return Err("Cần hồi sinh.".into())}
  if self.player.active_mount().is_some(){return Err("Hạ ngự trước khi học kỹ năng.".into())}
  self.npc_sim.require_near(&self.world.id,[self.player.x,self.player.y],&m.id)?;
  if self.npc_sim.snapshot(&self.world.id).iter().any(|n|n.id==m.id&&n.activity=="sleeping"){return Err("Người dạy đang nghỉ ngơi.".into())}
  if self.player.spirit_stones<s.cost_stones{return Err(format!("Cần {} linh thạch để học kỹ năng.",s.cost_stones))}
  Ok(())
 }
 pub(super) fn skill_lessons(&self)->Vec<LessonView>{
  catalog().skills.iter().filter(|s|!self.player.learned_skills.contains(&s.slot)).flat_map(|s|s.mentors.iter().map(move|m|{
   let result=self.skill_lesson_reason(s,m);
   LessonView{skill:s.slot.clone(),label:s.label.clone(),source_id:m.id.clone(),source_name:m.name.clone(),can_learn:result.is_ok(),reason:result.err().unwrap_or_default(),cost_stones:s.cost_stones}
  })).collect()
 }
 pub(super) fn learn_skill(&mut self,id:&str,source:&str)->Result<(),String>{
  let s=skill(id).ok_or("Kỹ năng không hợp lệ.")?;
  if self.player.learned_skills.contains(&s.slot){return Err("Đã học kỹ năng này.".into())}
  let m=s.mentors.iter().find(|m|m.id==source).ok_or("Nguồn dạy kỹ năng không hợp lệ.")?;
  self.skill_lesson_reason(s,m)?;
  self.player.spirit_stones-=s.cost_stones;
  self.player.learned_skills.push(s.slot.clone());self.player.learned_skills.sort();
  self.player.skill_mastery.entry(id.into()).or_default();
  if id!="q"{self.player.technique_mastery.entry(progression::technique_id(None,id)).or_default();}
  self.note(&format!("Đã học {} từ {}.",s.label,m.name),"profession");
  Ok(())
 }
}

#[cfg(test)]
pub(super) fn train_fixture(g:&mut Game,id:&str){
 // Unit test setup only: put the already-authoritative player at the actual
 // current scene mentor, issue the normal command, then restore test location.
 // Actual navigation, proximity failure and successful travel/learning use WASM E2E.
 let source=if matches!(id,"r"|"x"){"town_han_du"}else{"town_chau_son"};
 let n=g.npc_sim.snapshot(&g.world.id).into_iter().find(|n|n.id==source).expect("initial real town mentor");
 let at=(g.player.x,g.player.y);
 g.player.x=n.x;g.player.y=n.y;
 g.command(super::Command::LearnSkill{skill:id.into(),source_id:source.into()}).unwrap();
 (g.player.x,g.player.y)=at;
}

#[cfg(test)]
mod tests{
 use super::*;
 use crate::domain::{Command,World,CastAim};
 #[test]fn real_fresh_gate_learning_and_rank_boundaries(){
  let mut g=Game::new(World::load(),None);assert!(g.player.learned_skills.is_empty());
  let (qi,stamina,stones)=(g.player.qi,g.player.stamina,g.player.spirit_stones);
  for id in LEARNABLE_SKILLS{assert!(g.command(Command::Cast{slot:(*id).into(),aim:Some(CastAim::Direction{dx:1.,dy:0.})}).is_err())}
  assert!(g.command(Command::Kick{x:600.,y:359.}).is_err());assert!(g.command(Command::LearnSkill{skill:"q".into(),source_id:"town_chau_son".into()}).is_err());
  assert_eq!((g.player.qi,g.player.stamina,g.player.spirit_stones),(qi,stamina,stones));assert!(g.player.skill_mastery.is_empty());
  train_fixture(&mut g,"kick");assert_eq!(g.player.learned_skills,["kick"]);assert_eq!(g.player.skill_mastery["kick"],0);
  assert_eq!(g.player.spirit_stones,stones);
  let saved=g.save_data();let restored=Game::new(World::load(),Some(saved));assert_eq!(restored.player.learned_skills,["kick"]);
  for (xp,rank,progress,maxed) in [(0,1,0,false),(19,1,19,false),(20,2,0,false),(599,30,19,false),(600,31,20,true),(u32::MAX,31,20,true)]{
   assert_eq!(progression::technique_rank(xp),rank);assert_eq!(progression::technique_progress_xp(xp),progress);assert_eq!(progression::technique_maxed(xp),maxed);
  }
 }
 #[test]fn new_empty_does_not_migrate_to_free_skills_and_future_fails(){
  let mut g=Game::new(World::load(),None);let save=g.save_data();g=Game::new(World::load(),Some(save));assert!(g.player.learned_skills.is_empty());
  let mut future=g.save_data();future.player.skill_learning_version=VERSION+1;assert!(Game::try_new(World::load(),Some(future)).is_err());
 }
}
