//! One-time spatial migration for the Alpha 0.19 authored village.
//! Relocate only source-valid records newly blocked by revised geometry. Never
//! change scene IDs, loot payload, actor stats, clocks, quest or life fields.
use super::{exterior,SaveData,World,TOWN_ID};
use serde::Deserialize;
use std::collections::{BTreeMap,VecDeque};
const STEP:f32=4.;
const LEGACY_REV:u32=0;
pub(super) const TARGET_REV:u32=1;
/// Current authored legacy-village spatial revision.
pub(super) const CURRENT_LAYOUT_REVISION:u32=TARGET_REV;
pub(super) fn is_legacy_revision(n:&u32)->bool{*n==LEGACY_REV}
type Point=[f32;2];
#[derive(Clone,Copy,Debug,Eq,Ord,PartialEq,PartialOrd)]
enum Region{West,East,Interior}
#[derive(Clone,Copy,Debug,Eq,PartialEq)]
enum Kind{Player,Npc,Mob,Ground,Corpse}
#[derive(Debug,Clone)]
pub(super) struct MoveRecord{pub kind:&'static str,pub id:String,pub scene:String,pub from:Point,pub to:Point}
#[derive(Debug,Default)]
pub(super) struct MigrationReport{pub moved:Vec<MoveRecord>,pub migrated:bool}
#[derive(Deserialize)]
struct LegacyScene{#[allow(dead_code)]source_path:String,#[allow(dead_code)]source_sha256:String,world:World}
#[derive(Deserialize)]
struct SafeBankAnchors{west:Point,east:Point}
#[derive(Deserialize)]
struct EarlyTown{engine_sha256:String,world:World}
#[derive(Deserialize)]
pub(super) struct LegacyLayout{schema_version:u32,from_revision:u32,to_revision:u32,pub legacy_source_revision:String,safe_same_bank_anchors:SafeBankAnchors,scenes:BTreeMap<String,LegacyScene>}
impl LegacyLayout{
 pub(super) fn load()->Self{serde_json::from_str(include_str!("../content/migrations/legacy_village_v0.json")).expect("verified old village capture")}
}
fn dist2(a:Point,b:Point)->f32{(a[0]-b[0]).powi(2)+(a[1]-b[1]).powi(2)}
fn actor_ok(worlds:&BTreeMap<String,World>,id:&str,p:Point,kind:Kind)->bool{
 let Some(w)=worlds.get(id)else{return false};
 if kind==Kind::Ground||kind==Kind::Corpse{return p.iter().all(|x|x.is_finite())&&p[0]>=0.&&p[1]>=0.&&p[0]<w.width&&p[1]<w.height&&!w.blocked_geometry(p[0],p[1])&&w.interior.as_ref().is_none_or(|i|{let[x,y,ww,hh]=i.floor_bounds;p[0]>=x&&p[1]>=y&&p[0]<=x+ww&&p[1]<=y+hh});}
 if kind==Kind::Player{if let Some((space,_))=exterior::origin(id){return exterior::to_global(id,p).and_then(|g|exterior::locate(worlds,space,g)).is_some_and(|(owner,_)|owner==id);}}
 !w.blocked(p[0],p[1])
}
fn region(w:&World,p:Point)->Option<Region>{if w.interior.is_some(){Some(Region::Interior)}else if p[0]<w.river.x{Some(Region::West)}else if p[0]>w.river.x+w.river.width{Some(Region::East)}else{None}}
fn cell_ok(w:&World,p:Point,r:Region)->bool{region(w,p)==Some(r)&&!w.blocked(p[0],p[1])}
fn segment(w:&World,a:Point,b:Point,r:Region)->bool{
 let n=(dist2(a,b).sqrt()/1.0).ceil().max(1.) as usize;
 (0..=n).all(|i|{let t=i as f32/n as f32;cell_ok(w,[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],r)})
}
/// A deterministic 4px actor-clear lattice with actual shared blocked query
/// and sampled short edge checks. Every selected point is in the authored
/// component of its approved anchor, not merely one isolated unblocked pixel.
struct Grid{cols:usize,rows:usize,region:Region,reachable:Vec<bool>}
impl Grid{
 fn empty(w:&World,r:Region)->Self{let cols=(w.width/STEP).ceil() as usize;let rows=(w.height/STEP).ceil() as usize;Self{cols,rows,region:r,reachable:vec![false;cols*rows]}}
 fn point(&self,i:usize)->Point{[((i%self.cols)as f32+0.5)*STEP,((i/self.cols)as f32+0.5)*STEP]}
 fn nearest_start(&self,w:&World,origin:Point,loose:bool)->Option<usize>{
   let radius=if loose{34.}else{12.};let r=(radius/STEP).ceil()as i32+1;let ix=(origin[0]/STEP).floor()as i32;let iy=(origin[1]/STEP).floor()as i32;
   let mut best:Option<(f32,usize)>=None;
   for y in (iy-r).max(0)..=(iy+r).min(self.rows as i32-1){for x in (ix-r).max(0)..=(ix+r).min(self.cols as i32-1){let k=y as usize*self.cols+x as usize;let p=self.point(k);let d=dist2(p,origin);if d>radius*radius||!cell_ok(w,p,self.region)||(!loose&&!segment(w,origin,p,self.region)){continue;}if best.is_none_or(|(bd,bk)|d<bd||(d==bd&&k<bk)){best=Some((d,k));}}}
   best.map(|(_,k)|k)
 }
 fn flood(w:&World,r:Region,origin:Point,loose:bool)->Result<Self,String>{
   let mut grid=Self::empty(w,r);let start=grid.nearest_start(w,origin,loose).ok_or_else(||format!("{}: no clear grid connected to {:?}",w.id,origin))?;
   let free:Vec<bool>=(0..grid.reachable.len()).map(|i|cell_ok(w,grid.point(i),r)).collect();
   grid.reachable[start]=true;let mut q=VecDeque::from([start]);
   while let Some(k)=q.pop_front(){let x=k%grid.cols;let y=k/grid.cols;for (dx,dy) in [(0i32,-1i32),(-1,0),(1,0),(0,1)]{let nx=x as i32+dx;let ny=y as i32+dy;if nx<0||ny<0||nx>=grid.cols as i32||ny>=grid.rows as i32{continue;}let n=ny as usize*grid.cols+nx as usize;if grid.reachable[n]||!free[n]||!segment(w,grid.point(k),grid.point(n),r){continue;}grid.reachable[n]=true;q.push_back(n);}}
   Ok(grid)
 }
 fn connected_start(&self,w:&World,p:Point,loose:bool)->bool{self.nearest_start(w,p,loose).is_some_and(|k|self.reachable[k])}
 fn can_pickup(&self,p:Point)->bool{
   let radius=super::loot::PICKUP_RANGE;let r=(radius/STEP).ceil()as i32+1;let ix=(p[0]/STEP).floor()as i32;let iy=(p[1]/STEP).floor()as i32;
   for y in (iy-r).max(0)..=(iy+r).min(self.rows as i32-1){for x in (ix-r).max(0)..=(ix+r).min(self.cols as i32-1){let k=y as usize*self.cols+x as usize;if self.reachable[k]&&dist2(self.point(k),p)<=radius*radius{return true;}}}false
 }
 fn nearest(&self,target:Point,other:Option<&Self>)->Option<Point>{
   if other.is_some_and(|g|g.cols!=self.cols||g.rows!=self.rows){return None;}
   let mut best:Option<(f32,usize)>=None;
   for i in 0..self.reachable.len(){if !self.reachable[i]||other.is_some_and(|g|!g.reachable[i]){continue;}let d=dist2(self.point(i),target);if best.is_none_or(|(bd,bk)|d<bd||(d==bd&&i<bk)){best=Some((d,i));}}
   best.map(|(_,i)|self.point(i))
 }
}
fn interior_project(old:&World,new:&World,p:Point)->Point{
 let [ox,oy,ow,oh]=old.interior.as_ref().unwrap().floor_bounds;let[nx,ny,nw,nh]=new.interior.as_ref().unwrap().floor_bounds;
 [nx+((p[0]-ox)/ow).clamp(0.,1.)*nw,ny+((p[1]-oy)/oh).clamp(0.,1.)*nh]
}
struct Planner<'a>{old:BTreeMap<String,World>,new:&'a BTreeMap<String,World>,legacy:&'a LegacyLayout,new_grids:BTreeMap<(String,Region),Grid>,old_grids:BTreeMap<(String,Region),Vec<Grid>>,report:MigrationReport}
impl<'a> Planner<'a>{
 fn new(new:&'a BTreeMap<String,World>,legacy:&'a LegacyLayout)->Result<Self,String>{
   if legacy.schema_version!=1||legacy.from_revision!=LEGACY_REV||legacy.to_revision!=TARGET_REV||legacy.scenes.len()!=13{return Err("invalid versioned legacy village manifest".into());}
   let mut old=new.clone();
   for(id,s)in &legacy.scenes {let w=&s.world;let n=new.get(id).ok_or_else(||format!("removed legacy scene {id}"))?;if id!=&w.id||id!=&n.id{return Err(format!("scene identity mismatch {id}"));}
     match(&w.interior,&n.interior){(Some(a),Some(b))if a.parent_zone_id==b.parent_zone_id&&a.building_id==b.building_id&&a.floor==b.floor=>{},(None,None)if id==TOWN_ID&&w.width==n.width&&w.height==n.height&&w.macro_position==n.macro_position&&w.river.x==n.river.x&&w.river.width==n.river.width&&w.river.bridges==n.river.bridges=>{},_=>return Err(format!("changed stable floor/river/zone ownership {id}"))};old.insert(id.clone(),w.clone());
   }
   Ok(Self{old,new,legacy,new_grids:BTreeMap::new(),old_grids:BTreeMap::new(),report:MigrationReport::default()})
 }
 fn anchor(&self,n:&World,r:Region)->Point{match r{Region::West=>self.legacy.safe_same_bank_anchors.west,Region::East=>self.legacy.safe_same_bank_anchors.east,Region::Interior=>n.spawn}}
 fn map(&mut self,kind:Kind,record:&str,id:&str,p:Point)->Result<Point,String>{
   if !self.legacy.scenes.contains_key(id){return Ok(p);}
   let old=&self.old[id];let new=&self.new[id];
   let old_valid=actor_ok(&self.old,id,p,kind);let new_valid=actor_ok(self.new,id,p,kind);
   // Exact valid bridge and exterior seam positions retain the same owner.
   // Never move a character to the opposite bank merely because a revised
   // shared bridge corridor unexpectedly became blocked.
   let Some(r)=region(old,p)else {return if old_valid&&new_valid{Ok(p)}else{Err(format!("{id}/{record}: bridge corridor unexpectedly blocked"))};};
   if old.interior.is_none()&&(p[0]<exterior::RADIUS||p[0]>old.width-exterior::RADIUS)&&old_valid&&new_valid{return Ok(p);}
   let key=(id.to_string(),r);let anchor=self.anchor(new,r);
   if !cell_ok(new,anchor,r){return Err(format!("{id}: reviewed migration anchor is blocked {:?}",anchor));}
   if !self.new_grids.contains_key(&key){let g=Grid::flood(new,r,anchor,false)?;self.new_grids.insert(key.clone(),g);}
   let new_grid=&self.new_grids[&key];
   // A ground record may be centered near a wall where a body cannot stand;
   // preserve it if reachable by actual pickup/harvest distance, not by the
   // stricter actor-center predicate. Actors must remain in a reachable component.
   let reachable=if matches!(kind,Kind::Ground|Kind::Corpse){new_grid.can_pickup(p)}else{new_grid.connected_start(new,p,false)};
   if new_valid&&reachable{return Ok(p);}
   if !old_valid{return Err(format!("{id}/{record}: source location is invalid, preserve original save for review"));}
   let target=if r==Region::Interior{interior_project(old,new,p)}else{p};
   let to=if r==Region::Interior{
     // Preserve projected exact point if reachable by short actor-clear segment
     // from the approved new-floor component; else nearest grid point in it.
     if cell_ok(new,target,r)&&new_grid.connected_start(new,target,false){Some(target)}else{new_grid.nearest(target,None)}
   }else{
     let loose=matches!(kind,Kind::Ground|Kind::Corpse)&&old.blocked(p[0],p[1]);
     let grids=self.old_grids.entry(key.clone()).or_default();
     let i=if let Some(i)=grids.iter().position(|g|g.connected_start(old,p,loose)){i}else{grids.push(Grid::flood(old,r,p,loose)?);grids.len()-1};
     new_grid.nearest(target,Some(&grids[i]))
   }.ok_or_else(||format!("{id}/{record}: no same-scene reachable migration point; original save retained"))?;
   if !actor_ok(self.new,id,to,kind)||region(new,to)!=Some(r){return Err(format!("{id}/{record}: migration result failed authority validation"));}
   self.report.moved.push(MoveRecord{kind:match kind{Kind::Player=>"player",Kind::Npc=>"npc",Kind::Mob=>"mob",Kind::Ground=>"ground",Kind::Corpse=>"corpse"},id:record.to_owned(),scene:id.to_owned(),from:p,to});
   Ok(to)
 }
}
/// Transactional copy: one invalid migration never drops another valid record
/// or marks the revision complete. Caller must keep original save on error.
pub(super) fn migrate(save:&mut SaveData,new:&BTreeMap<String,World>,legacy:&LegacyLayout)->Result<MigrationReport,String>{
 if save.village_layout_revision==TARGET_REV{return Ok(MigrationReport::default());}
 if save.village_layout_revision!=LEGACY_REV{return Err(format!("unsupported village layout revision {}",save.village_layout_revision));}
 let mut candidate=save.clone();let mut planner=Planner::new(new,legacy)?;
 // Alpha 0.2 predates the resident/progression schema and had an explicitly
 // retired town-only boar. Validate those actual historic markers before
 // selecting its separately captured authoritative geometry. Never loosen
 // the main Alpha 0.18 migration for a newer malformed save.
 let early=candidate.player.technique_mastery_version==0
   &&candidate.npc_save.predates_resident_simulation()
   &&candidate.zone_states.get(TOWN_ID).is_some_and(|z|z.mobs.iter().any(|m|m.id=="boar"&&m.kind=="boar"&&m.carried_loot.is_none()));
 if early{
   let source:EarlyTown=serde_json::from_str(include_str!("../content/migrations/legacy_alpha02_town.json")).map_err(|_|"invalid actual early town capture")?;
   let old=&planner.old[TOWN_ID];let w=source.world;
   if source.engine_sha256!="fa0225dd86419a0db27e9123fd8a08a4f9ae262b7c475576cdd9366a5d162b78"
      ||w.id!=TOWN_ID||w.width!=old.width||w.height!=old.height||w.macro_position!=old.macro_position
      ||w.river.x!=old.river.x||w.river.width!=old.river.width||w.river.bridges!=old.river.bridges
      ||!w.mobs.iter().any(|m|m.id=="boar"&&m.kind=="boar"){
     return Err("early town geometry identity mismatch".into())
   }
   planner.old.insert(TOWN_ID.to_owned(),w);
 }
 let [x,y]=planner.map(Kind::Player,"player",&candidate.world_id,[candidate.player.x,candidate.player.y])?;candidate.player.x=x;candidate.player.y=y;
 let mut moved_drop=BTreeMap::<(String,u64),Point>::new();
 for(id,zone)in &mut candidate.zone_states{
   if !legacy.scenes.contains_key(id){continue;} // unchanged/other-world data never touched
   for m in &mut zone.mobs {
     // The pre-0.3 town boar was retired long ago; existing ZoneState restore
     // removes that exact historical ID, not an active mob or a loot payload.
     if early&&id==TOWN_ID&&m.id=="boar"&&m.kind=="boar"&&m.carried_loot.is_none(){continue;}
     if m.kind!="dummy"{let[x,y]=planner.map(Kind::Mob,&m.id,id,[m.x,m.y])?;m.x=x;m.y=y;}
   }
   for d in &mut zone.ground_loot{if d.zone_id!=*id {return Err(format!("ground record owner mismatch {}",d.id));}let old=[d.x,d.y];let p=planner.map(Kind::Ground,&d.id.to_string(),id,old)?;if p!=old{moved_drop.insert((id.clone(),d.id),p);}d.x=p[0];d.y=p[1];}
   for c in &mut zone.corpses{if c.zone_id!=*id{return Err(format!("corpse owner mismatch {}",c.id));}let[x,y]=planner.map(Kind::Corpse,&c.id.to_string(),id,[c.x,c.y])?;c.x=x;c.y=y;}
 }
 if let Some(loss)=candidate.player.last_storage_drop.as_mut(){if let Some(p)=moved_drop.get(&(loss.zone_id.clone(),loss.drop_id)){loss.x=p[0];loss.y=p[1];}}
 candidate.npc_save.remap_positions(|id,scene,p|planner.map(Kind::Npc,id,scene,p))?;
 candidate.village_layout_revision=TARGET_REV;planner.report.migrated=true;*save=candidate;Ok(planner.report)
}

#[cfg(test)]
mod tests {
 use super::*;use crate::domain::{Command,Game};use serde_json::Value;
 fn same_nonspatial(before:&SaveData,after:&SaveData){
   fn scrub(s:&SaveData)->Value{
     let mut v=serde_json::to_value(s).unwrap();v.as_object_mut().unwrap().remove("village_layout_revision");
     let p=v["player"].as_object_mut().unwrap();p.remove("x");p.remove("y");if let Some(loss)=p.get_mut("last_storage_drop").and_then(Value::as_object_mut){loss.remove("x");loss.remove("y");}
     for z in v["zone_states"].as_object_mut().unwrap().values_mut(){for field in ["mobs","ground_loot","corpses"]{if let Some(rows)=z[field].as_array_mut(){for r in rows{let o=r.as_object_mut().unwrap();o.remove("x");o.remove("y");}}}}
     if let Some(rows)=v["npc_save"]["residents"].as_object_mut(){for r in rows.values_mut(){let o=r.as_object_mut().unwrap();o.remove("x");o.remove("y");}}
     v
   }
   assert_eq!(scrub(before),scrub(after),"spatial migration must not alter durable stats, inventories, ground payload, ownership, quest, NPC life or clocks");
 }
 #[test]
 fn unchanged_actual_old_layout_is_exact_and_idempotent(){
  let g=Game::new(World::load(),None);let mut before=g.save_data();before.village_layout_revision=0;before.npc_save=Default::default();let mut save=before.clone();let legacy=LegacyLayout::load();let mut worlds=g.worlds.clone();for(id,scene)in &legacy.scenes{worlds.insert(id.clone(),scene.world.clone());}
  let report=migrate(&mut save,&worlds,&legacy).unwrap();assert!(report.migrated);assert!(report.moved.is_empty());same_nonspatial(&before,&save);assert_eq!(save.village_layout_revision,TARGET_REV);assert_eq!([save.player.x,save.player.y],[before.player.x,before.player.y]);
  let exact=serde_json::to_value(&save).unwrap();assert!(!migrate(&mut save,&worlds,&legacy).unwrap().migrated);assert_eq!(serde_json::to_value(&save).unwrap(),exact);
 }
 #[test]
 fn deliberate_blocker_unit_test_transaction_and_drop_marker(){
   // Unit-only perturbed copy of real old geometry; this is not a claim about
   // production 0.19 art/layout. Actual candidate fixtures run separately.
   let mut g=Game::new(World::load(),None);g.command(Command::Input{dx:1.,dy:0.,sprint:false}).unwrap();for _ in 0..4{g.tick(0.1);}g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();
   g.command(Command::DropItem{item_id:"spirit_stone".into(),quantity:1}).unwrap();g.command(Command::DropStorage).unwrap();let mut before=g.save_data();before.village_layout_revision=0;before.npc_save=Default::default();let old=[before.player.x,before.player.y];assert!(dist2(old,[519.,359.])>200.);
   let legacy=LegacyLayout::load();let mut worlds=g.worlds.clone();for(id,scene)in &legacy.scenes{worlds.insert(id.clone(),scene.world.clone());}let w=worlds.get_mut(TOWN_ID).unwrap();w.props.push(crate::domain::Decor{id:"unit-only-added-boundary".into(),kind:"rock".into(),x:old[0],y:old[1],radius:12.,art_width:None,art_offset_y:None,block_size:None});assert!(w.blocked(old[0],old[1]));
   let legacy=LegacyLayout::load();let mut save=before.clone();let report=migrate(&mut save,&worlds,&legacy).unwrap();assert!(report.moved.iter().any(|m|m.kind=="player"));assert_eq!(report.moved.iter().filter(|m|m.kind=="ground").count(),2);same_nonspatial(&before,&save);assert_eq!(save.world_id,TOWN_ID);
   assert!(!worlds[TOWN_ID].blocked(save.player.x,save.player.y));assert_eq!(region(&worlds[TOWN_ID],[save.player.x,save.player.y]),Some(Region::East));assert!(dist2(old,[save.player.x,save.player.y])<3600.);
   let loss=save.player.last_storage_drop.as_ref().unwrap();let drop=save.zone_states[TOWN_ID].ground_loot.iter().find(|d|d.id==loss.drop_id).unwrap();assert_eq!([loss.x,loss.y],[drop.x,drop.y]);assert_eq!(save.zone_states[TOWN_ID].ground_loot.len(),before.zone_states[TOWN_ID].ground_loot.len());
   // Force reviewed fallback invalid; error is a transaction rollback, not
   // silent reset of player, drop or marker. Original save is byte equal.
   let mut broken=worlds.clone();broken.get_mut(TOWN_ID).unwrap().props.push(crate::domain::Decor{id:"unit-broken-approved-anchor".into(),kind:"rock".into(),x:519.,y:359.,radius:10.,art_width:None,art_offset_y:None,block_size:None});let mut failed=before.clone();let exact=serde_json::to_value(&failed).unwrap();assert!(migrate(&mut failed,&broken,&legacy).is_err());assert_eq!(serde_json::to_value(&failed).unwrap(),exact);
 }
 #[test]
 #[ignore = "requires actual isolated old-WASM fixtures and candidate content paths"]
 fn actual_old_wasm_fixtures_against_authored_candidate(){
   let fixture_path=std::path::PathBuf::from(std::env::var("VILLAGE_MIGRATION_FIXTURES").expect("actual old fixtures"));let candidate_path=std::path::PathBuf::from(std::env::var("VILLAGE_MIGRATION_CANDIDATE").expect("authored candidate content"));
   let g=Game::new(World::load(),None);let legacy=LegacyLayout::load();let mut worlds=g.worlds.clone();for(id,s)in &legacy.scenes{let source_name=std::path::Path::new(&s.source_path).file_name().unwrap();let w:World=serde_json::from_slice(&std::fs::read(candidate_path.join(source_name)).unwrap()).unwrap();assert_eq!(&w.id,id);worlds.insert(id.clone(),w);}
   let meta:Value=serde_json::from_slice(&std::fs::read(fixture_path.join("index.json")).unwrap()).unwrap();let mut moves=0;let mut count=0;let mut floors=std::collections::BTreeSet::new();
   for row in meta.as_array().unwrap(){let file=row["file"].as_str().unwrap();let before:SaveData=serde_json::from_slice(&std::fs::read(fixture_path.join(file)).unwrap()).unwrap();let mut save=before.clone();let report=migrate(&mut save,&worlds,&legacy).unwrap_or_else(|e|panic!("{file}: {e}"));same_nonspatial(&before,&save);assert_eq!(save.world_id,before.world_id);assert_eq!(save.village_layout_revision,1);let player_moved=[save.player.x,save.player.y]!=[before.player.x,before.player.y];assert_eq!(player_moved,row["candidateBlocked"].as_bool().unwrap(),"{file}");if let Some(w)=worlds.get(&save.world_id){if w.interior.is_some()&&legacy.scenes.contains_key(&w.id){floors.insert(w.id.clone());}}
    assert!(actor_ok(&worlds,&save.world_id,[save.player.x,save.player.y],Kind::Player),"{file}");
    for m in &report.moved{assert!(dist2(m.from,m.to)>0.,"{}",m.id);println!("MOVE {file} {} {} {} {:?}->{:?}",m.kind,m.id,m.scene,m.from,m.to);}
    if let Some(loss)=save.player.last_storage_drop.as_ref(){let d=save.zone_states[&loss.zone_id].ground_loot.iter().find(|d|d.id==loss.drop_id).unwrap();assert_eq!([loss.x,loss.y],[d.x,d.y],"{file}");}
    let again=serde_json::to_value(&save).unwrap();assert!(!migrate(&mut save,&worlds,&legacy).unwrap().migrated);assert_eq!(serde_json::to_value(&save).unwrap(),again);moves+=report.moved.len();count+=1;
   }
   assert_eq!(floors.len(),12);assert!(count>=27&&moves>12);println!("Actual old WAL fixtures {count}, all 12 floors, {moves} relocated coordinates, preserved every nonspatial field and idempotence");
 }
}
