//! Server-authoritative professional study and cumulative mastery. A map key
//! is an acquired profession, even at zero XP. Legacy zero entries aren't study.
use super::{Game,Player,World};
use serde::{Deserialize,Serialize};
use std::{collections::{BTreeMap,BTreeSet},sync::OnceLock};
pub const VERSION:u8=1;
#[derive(Debug,Clone,Serialize,Deserialize,PartialEq,Eq)]
#[serde(rename_all="snake_case")]
pub enum SourceKind {Npc,Poi}
#[derive(Debug,Clone,Deserialize)]
struct Mentor {kind:SourceKind,source_id:String,name:String,#[serde(default)] world_id:Option<String>,#[serde(default)] service:Option<String>}
#[derive(Debug,Clone,Deserialize)]
struct Definition {id:String,name:String,hint:String,mentors:Vec<Mentor>}
#[derive(Debug,Clone,Deserialize)]
struct Rank {name:String,min_xp:u32}
#[derive(Debug,Deserialize)]
struct Catalog {ranks:Vec<Rank>,professions:Vec<Definition>}
fn catalog()->&'static Catalog {
 static DATA:OnceLock<Catalog>=OnceLock::new();
 DATA.get_or_init(|| {
  let d:Catalog=serde_json::from_str(include_str!("../content/professions.json")).expect("valid profession catalog");
  assert!(d.ranks.len()>1&&d.ranks[0].min_xp==0&&d.ranks.windows(2).all(|w|w[0].min_xp<w[1].min_xp));
  let mut known=BTreeSet::new();
  for p in &d.professions {assert!(known.insert(&p.id)&&!p.mentors.is_empty());let mut sources=BTreeSet::new();
   for m in &p.mentors {assert!(sources.insert(&m.source_id));}
  }
  d
 })
}
fn definition(id:&str)->Option<&'static Definition>{catalog().professions.iter().find(|p|p.id==id)}
pub(super) fn known(id:&str)->bool{definition(id).is_some()}
pub(super) fn validate_sources(worlds:&BTreeMap<String,World>){
 let npcs:serde_json::Value=serde_json::from_str(include_str!("../content/npcs.json")).expect("valid npcs");
 for p in &catalog().professions {for m in &p.mentors {match m.kind{
  SourceKind::Npc=>assert!(npcs.as_array().unwrap().iter().any(|n|n["id"]==m.source_id&&n["life"]["job"]=="herbalist"&&n["life"]["age_group"]=="adult"),"profession mentor must be actual adult herbalist"),
  SourceKind::Poi=>assert!(worlds.get(m.world_id.as_deref().unwrap()).is_some_and(|w|w.pois.iter().any(|q|q.id==m.source_id&&Some(q.kind.as_str())==m.service.as_deref())),"actual service mentor required"),
 }}}
}
pub(super) fn migrate(player:&mut Player)->Result<(),String>{
 if player.profession_learning_version>VERSION {return Err(format!("Bản lưu nghề nghiệp thuộc phiên bản mới hơn ({}).",player.profession_learning_version));}
 let legacy=player.profession_learning_version==0;
 player.profession_xp.retain(|id,xp|known(id)&&(!legacy||*xp>0));
 player.profession_learning_version=VERSION;Ok(())
}
#[derive(Debug,Clone,Serialize)]
pub struct ProfessionView {pub id:String,pub name:String,pub rank:u32,pub rank_name:String,pub total_xp:u32,pub rank_min_xp:u32,pub next_min_xp:Option<u32>,pub rank_progress_xp:u32,pub rank_progress_need:u32,pub maxed:bool}
fn rank_view(d:&Definition,xp:u32)->ProfessionView{
 let ranks=&catalog().ranks;
 let i=ranks.iter().rposition(|r|r.min_xp<=xp).unwrap();let rank=&ranks[i];let next=ranks.get(i+1).map(|r|r.min_xp);
 let need=next.map_or(1,|n|n-rank.min_xp);let progress=next.map_or(need,|_|xp-rank.min_xp);
 ProfessionView{id:d.id.clone(),name:d.name.clone(),rank:(i+1) as u32,rank_name:rank.name.clone(),total_xp:xp,rank_min_xp:rank.min_xp,next_min_xp:next,rank_progress_xp:progress,rank_progress_need:need,maxed:next.is_none()}
}
pub(super) fn views(player:&Player)->Vec<ProfessionView>{catalog().professions.iter().filter_map(|d|player.profession_xp.get(&d.id).map(|xp|rank_view(d,*xp))).collect()}
#[derive(Debug,Clone,Serialize)]
pub struct ProfessionCatalogEntry {pub id:String,pub name:String,pub hint:String}
pub(super) fn catalog_views()->Vec<ProfessionCatalogEntry>{catalog().professions.iter().map(|d|ProfessionCatalogEntry{id:d.id.clone(),name:d.name.clone(),hint:d.hint.clone()}).collect()}
#[derive(Debug,Clone,Serialize)]
pub struct LessonView {pub profession_id:String,pub kind:SourceKind,pub source_id:String,pub name:String,pub can_learn:bool,pub reason:String}
impl Player {
 pub(super) fn knows_profession(&self,id:&str)->bool{self.profession_xp.contains_key(id)}
}
impl Game{
 fn lesson_reason(&self,m:&Mentor)->Result<(),String>{
  if !self.player.alive{return Err("Cần hồi sinh.".into())}
  if self.player.active_mount().is_some(){return Err("Hạ ngự trước khi học nghề.".into())}
  match m.kind{
   SourceKind::Npc=>{
    self.npc_sim.require_near(&self.world.id,[self.player.x,self.player.y],&m.source_id)?;
    if self.npc_sim.snapshot(&self.world.id).iter().any(|n|n.id==m.source_id&&n.activity=="sleeping"){return Err("Người dạy đang nghỉ ngơi.".into())}
   },
   SourceKind::Poi=>{
    if m.world_id.as_deref()!=Some(&self.world.id){return Err("Đến đúng địa điểm dạy nghề.".into())}
    let poi=self.world.pois.iter().find(|p|p.id==m.source_id&&Some(p.kind.as_str())==m.service.as_deref()).ok_or("Không có địa điểm dạy nghề.")?;
    if (poi.x-self.player.x).hypot(poi.y-self.player.y)>42.{return Err("Hãy đến gần địa điểm dạy nghề.".into())}
   }
  }
  Ok(())
 }
 pub(super) fn profession_lessons(&self)->Vec<LessonView>{
  catalog().professions.iter().filter(|p|!self.player.knows_profession(&p.id)).flat_map(|d|d.mentors.iter().map(move |m|{
   let result=self.lesson_reason(m);LessonView{profession_id:d.id.clone(),kind:m.kind.clone(),source_id:m.source_id.clone(),name:m.name.clone(),can_learn:result.is_ok(),reason:result.err().unwrap_or_default()}
  })).collect()
 }
 pub(super) fn learn_profession(&mut self,id:&str,kind:SourceKind,source:&str)->Result<(),String>{
  let d=definition(id).ok_or("Nghề nghiệp chưa mở.")?;
  let mentor=d.mentors.iter().find(|m|m.kind==kind&&m.source_id==source).ok_or("Nguồn truyền nghề không hợp lệ.")?;
  self.lesson_reason(mentor)?;
  if self.player.knows_profession(id){return Ok(())}
  self.player.profession_xp.insert(id.into(),0);
  self.note(&format!("Đã học {} từ {}.",d.name,mentor.name),"profession");Ok(())
 }
 pub(super) fn award_profession(&mut self,id:&str,amount:u32){
  let Some(d)=definition(id) else{return};
  let Some(xp)=self.player.profession_xp.get_mut(id) else{return};
  let old=rank_view(d,*xp).rank;*xp=xp.saturating_add(amount);
  let v=rank_view(d,*xp);if v.rank>old{self.note(&format!("{} thăng cấp: {}!",v.name,v.rank_name),"profession");}
 }
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn cumulative_rank_exact_boundaries(){let d=definition("alchemy").unwrap();for(xp,r)in[(0,1),(9,1),(10,2),(29,2),(30,3),(74,3),(75,4),(149,4),(150,5),(u32::MAX,5)]{let v=rank_view(d,xp);assert_eq!(v.rank,r);assert!(v.rank_progress_xp<=v.rank_progress_need);assert_eq!(v.maxed,r==5);}let v=rank_view(d,12);assert_eq!((v.rank_progress_xp,v.rank_progress_need),(2,20));}
}
