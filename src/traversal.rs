//! One authoritative carried mount deed/artifact; no separate ownership ledger.
//! Low hover is restricted to the same safe outdoor support as walking.
use super::{Game,Player,exterior,loot};
use serde::{Deserialize,Serialize};

#[derive(Debug,Clone,Copy,PartialEq,Eq,Deserialize,Serialize)]
#[serde(rename_all="snake_case")]
pub enum MountKind { Horse, FlyingSword }
impl MountKind {
    pub fn item_id(self)->&'static str { match self{Self::Horse=>"mount_horse",Self::FlyingSword=>"flying_sword"} }
    fn name(self)->&'static str { match self{Self::Horse=>"Ngựa",Self::FlyingSword=>"Phi kiếm"} }
    fn realm(self)->u8 {match self{Self::Horse=>0,Self::FlyingSword=>2}}
    fn speed(self)->f32 {match self{Self::Horse=>1.65,Self::FlyingSword=>2.1}}
    fn altitude(self)->f32 {match self{Self::Horse=>0.,Self::FlyingSword=>16.}}
    fn min_energy(self)->f32 {match self{Self::Horse=>12.,Self::FlyingSword=>7.}}
    fn rate(self,moving:bool)->f32 {match self{Self::Horse=>if moving{12.}else{0.},Self::FlyingSword=>if moving{7.}else{3.}}}
}
#[derive(Debug,Clone,Default,Serialize,Deserialize)]
pub struct TraversalState {
    #[serde(default)] pub selected:Option<MountKind>,
    #[serde(default)] pub active:bool,
}
#[derive(Debug,Clone,Serialize)]
pub struct MountOption {
    pub kind:MountKind,pub item_id:&'static str,pub name:&'static str,pub owned:bool,
    pub realm_required:u8,pub unlocked:bool,pub can_select:bool,pub acquisition:&'static str,
    pub price_stones:u32,pub recipe_ore:u32,pub can_acquire:bool,
}
#[derive(Debug,Clone,Serialize)]
pub struct TraversalView {
    pub mode:&'static str,pub selected:Option<MountKind>,pub altitude_px:f32,pub speed_px_per_second:f32,
    pub can_toggle:bool,pub reason:Option<String>,pub options:[MountOption;2],
}
impl Player {
    fn owns_mount(&self,k:MountKind)->bool {
        self.storage.is_some()&&self.inventory.get(k.item_id()).copied().unwrap_or(0)>0
    }
    fn mount_energy(&self,k:MountKind)->f32 {match k{MountKind::Horse=>self.stamina,MountKind::FlyingSword=>self.qi}}
    pub(super) fn active_mount(&self)->Option<MountKind>{
        self.traversal.selected.filter(|k|self.alive&&self.traversal.active&&self.owns_mount(*k)&&self.realm>=k.realm())
    }
}
impl Game {
    // Save migration/ownership loss never creates an item or mounts by itself.
    pub(super) fn validate_traversal(&mut self){
        let p=&mut self.player;
        if p.traversal.selected.is_some_and(|k|!p.owns_mount(k)||p.realm<k.realm()){
            p.traversal.selected=None;
        }
        if p.traversal.selected.is_none()||!p.alive||self.world.interior.is_some()
            ||exterior::origin(&self.world.id).is_none()
            ||p.traversal.selected.is_some_and(|k|p.mount_energy(k)<=0.)
        {p.traversal.active=false;}
    }
    pub(super) fn movement_speed(&self)->f32 {
        let active=self.player.active_mount();
        let base=(92.+self.player.realm as f32*7.)*active.map_or(1.,MountKind::speed);
        if matches!(active,Some(MountKind::FlyingSword)){return base}
        // Actual grade changes ordinary uphill speed; dash sweeps retain their
        // existing distance/collision rules and no save field changes.
        let (dx,dy)=self.movement;
        if dx==0.&&dy==0.{return base}
        let p=&self.player;
        let rise=(self.world.ground_z(p.x+dx*3.,p.y+dy*3.)-self.world.ground_z(p.x,p.y))/3.;
        base/(1.+rise.max(0.)*0.9)
    }
    fn mount_error(&self)->Option<&'static str>{
        let p=&self.player;
        if !p.alive{return Some("Nhân vật đang trọng thương.")}
        if p.active_mount().is_some(){return None}
        if self.world.interior.is_some()||exterior::origin(&self.world.id).is_none(){return Some("Chỉ ngự tại ngoại cảnh.")}
        let Some(k)=p.traversal.selected else{return Some("Chọn tọa kỵ hoặc phi kiếm đã sở hữu.")};
        if !p.owns_mount(k){return Some("Không sở hữu tọa kỵ/pháp khí.")}
        if p.realm<k.realm(){return Some("Cảnh giới chưa đủ.")}
        if p.mount_energy(k)<k.min_energy(){return Some("Chưa đủ thể lực hoặc linh lực.")}
        if k==MountKind::Horse&&!self.world.elevation_supports(p.x,p.y,super::elevation::HORSE_GRADE){return Some("Dốc quá đứng để lên ngựa.")}
        // Ground/seam pose is always supported: no free flight across water.
        if exterior::to_global(&self.world.id,[p.x,p.y]).and_then(|g|exterior::origin(&self.world.id).and_then(|(space,_)|exterior::locate(&self.worlds,space,g))).is_none(){return Some("Không có nền an toàn để ngự.")}
        None
    }
    fn acquisition_error(&self,k:MountKind)->Option<&'static str>{
        let p=&self.player;
        if !p.alive||p.active_mount().is_some(){return Some("Cần đứng trên mặt đất.")}
        if p.owns_mount(k){return Some("Đã sở hữu vật phẩm này.")}
        if p.realm<k.realm(){return Some("Cần cảnh giới Trúc Cơ.")}
        match k {
            MountKind::Horse=>{
                if self.world.nearby(p.x,p.y,Some("trader"),42.).is_none(){return Some("Cần đến thương nhân.")}
                if p.spirit_stones<8{return Some("Không đủ 8 linh thạch.")}
                if p.check_storage_add(1).is_err(){return Some("Trữ vật không đủ chỗ.")}
            }
            MountKind::FlyingSword=>{
                if self.world.nearby(p.x,p.y,Some("blacksmith"),42.).is_none(){return Some("Cần đến Luyện Khí Phường.")}
                if p.inventory.get("ore").copied().unwrap_or(0)<4{return Some("Cần 4 linh thiết.")}
                if p.check_storage_after(4,1).is_err(){return Some("Trữ vật không đủ chỗ.")}
            }
        }
        None
    }
    pub(super) fn traversal_view(&self)->TraversalView{
        let p=&self.player;let active=p.active_mount();let reason=self.mount_error().map(str::to_owned);
        TraversalView{mode:match active{None=>"ground",Some(MountKind::Horse)=>"horse",Some(MountKind::FlyingSword)=>"flying_sword"},
            selected:p.traversal.selected,altitude_px:active.map_or(0.,MountKind::altitude),speed_px_per_second:self.movement_speed(),
            can_toggle:reason.is_none(),reason,options:[MountKind::Horse,MountKind::FlyingSword].map(|k|MountOption{
                kind:k,item_id:k.item_id(),name:k.name(),owned:p.owns_mount(k),realm_required:k.realm(),unlocked:p.realm>=k.realm(),
                can_select:p.alive&&active.is_none()&&p.owns_mount(k)&&p.realm>=k.realm(),
                acquisition:if k==MountKind::Horse{"trade"}else{"craft"},price_stones:if k==MountKind::Horse{8}else{0},recipe_ore:if k==MountKind::FlyingSword{4}else{0},
                can_acquire:self.acquisition_error(k).is_none()})}
    }
    pub(super) fn equip_mount(&mut self,k:MountKind)->Result<(),String>{
        if self.player.active_mount().is_some(){return Err("Hạ ngự trước khi đổi tọa kỵ.".into())}
        if !self.player.owns_mount(k)||self.player.realm<k.realm(){return Err("Chưa sở hữu hoặc chưa đủ cảnh giới.".into())}
        self.player.traversal.selected=Some(k);
        self.note(&format!("Đã chọn {}.",k.name()),"item");Ok(())
    }
    pub(super) fn mount_toggle(&mut self)->Result<(),String>{
        if self.player.active_mount().is_some(){self.dismount("Đã hạ ngự.");return Ok(())}
        if let Some(e)=self.mount_error(){return Err(e.into())}
        self.player.traversal.active=true;
        self.player.meditating=false;self.player.resting=false;
        self.note(&format!("Bắt đầu ngự {}.",self.player.traversal.selected.unwrap().name()),"world");
        Ok(())
    }
    pub(super) fn dismount(&mut self,why:&str){
        if self.player.traversal.active {self.player.traversal.active=false;self.note(why,"world");}
    }
    pub(super) fn acquire_mount(&mut self,k:MountKind)->Result<(),String>{
        if let Some(e)=self.acquisition_error(k){return Err(e.into())}
        match k {
            MountKind::Horse=>{
                self.give(k.item_id(),1)?;
                self.player.spirit_stones-=8;self.player.add_profession_xp("commerce",1);
            }
            MountKind::FlyingSword=>{
                // Transaction on candidate: no ore loss if capacity/overflow grant fails.
                let mut next=self.player.clone();*next.inventory.get_mut("ore").unwrap()-=4;
                let count=next.inventory.get(k.item_id()).copied().unwrap_or(0).checked_add(1).ok_or("Vượt số lượng.")?;
                next.check_storage_add(1)?;next.inventory.insert(k.item_id().into(),count);
                next.add_profession_xp("smithing",3);self.player=next;
            }
        }
        debug_assert!(loot::item(k.item_id()).is_some());
        self.note(&format!("Đã nhận {}.",k.name()),"item");Ok(())
    }
    /// Returns affordable fraction of a tick and whether to suppress regen.
    /// Because every supported position is ground-safe, exhaustion and injury
    /// can land in place without teleporting, drowning or clipping a building.
    pub(super) fn mount_tick(&mut self,dt:f32,moving:bool)->(f32,bool,bool,bool){
        let Some(k)=self.player.active_mount()else{return (dt,false,false,false)};
        let rate=k.rate(moving);
        let use_dt=if rate>0.{dt.min(self.player.mount_energy(k)/rate)}else{dt};
        let exhausted=rate>0.&&use_dt*rate+0.00001>=self.player.mount_energy(k);
        match k {
            MountKind::Horse=>self.player.stamina=(self.player.stamina-use_dt*rate).max(0.),
            MountKind::FlyingSword=>self.player.qi=(self.player.qi-use_dt*rate).max(0.),
        }
        (use_dt,k==MountKind::Horse&&moving,k==MountKind::FlyingSword,exhausted)
    }
}
