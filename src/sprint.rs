//! Server-owned, transient foot sprint. Client intent never supplies speed or energy.
use super::{Game,exterior};
use serde::Serialize;
pub(super) const MULTIPLIER:f32=1.45;
pub(super) const COST:f32=8.;
#[derive(Debug,Default)]
pub(super) struct Sprint {held:bool,exhausted:bool,active:bool}
#[derive(Debug,Clone,Serialize)]
pub struct SprintView {
    pub active:bool,pub can_sprint:bool,pub reason:Option<String>,
    pub speed_multiplier:f32,pub stamina_per_second:f32,
}
impl Sprint {
    pub(super) fn input(&mut self,held:bool,moving:bool){
        if !held {self.exhausted=false;}
        self.held=held;
        if !held||!moving{self.active=false;}
    }
    pub(super) fn clear(&mut self){*self=Self::default();}
}
impl Game {
    fn sprint_reason(&self)->Option<&'static str>{
        if !self.player.alive{return Some("Nhân vật đang trọng thương.")}
        if self.player.active_mount().is_some(){return Some("Hạ ngự để chạy nhanh.")}
        if self.player.resting||self.player.meditating{return Some("Dừng nghỉ hoặc vận công để chạy.")}
        if self.dodge_charge.is_some()||self.dodge_pending.is_some()||self.evade>0.{return Some("Kết thúc thao tác lướt.")}
        if self.sprint.exhausted{return Some("Cạn thể lực; nhả Shift để chạy lại.")}
        if self.player.stamina<=0.{return Some("Không đủ thể lực.")}
        None
    }
    pub(super) fn sprint_view(&self)->SprintView{
        let reason=self.sprint_reason().map(str::to_owned);
        SprintView{active:self.sprint.active&&reason.is_none()&&self.input_age<0.35&&self.movement!=(0.,0.)&&self.sprint.held,
            can_sprint:reason.is_none(),reason,speed_multiplier:MULTIPLIER,stamina_per_second:COST}
    }
    pub(super) fn sprint_eligible(&self)->bool{
        self.sprint.held&&self.sprint_reason().is_none()
    }
    fn motion_position(&self)->[f32;2]{
        let p=[self.player.x,self.player.y];
        exterior::to_global(&self.world.id,p).unwrap_or(p)
    }
    /// Actual movement over the same authoritative collision sweeper.
    /// Affordable sprint time is bounded by stamina. Partial obstruction
    /// charges proportionally to accepted displacement; ordinary residual
    /// time after exhaustion cannot move faster than base speed.
    pub(super) fn move_with_sprint(&mut self,dt:f32,sp:f32,allowed:bool)->bool{
        self.sprint.active=false;
        if dt<=0.{return false}
        if self.sprint.held&&self.player.stamina<=0.&&self.player.active_mount().is_none(){self.sprint.exhausted=true;}
        let run_dt=if allowed&&self.sprint_eligible(){dt.min(self.player.stamina/COST)}else{0.};
        let d=self.movement;
        let mut consumed=false;
        if run_dt>0.{
            let start=self.motion_position();
            let intended=sp*MULTIPLIER*run_dt;
            self.move_player(d.0*intended,d.1*intended);
            let end=self.motion_position();
            let realized=(end[0]-start[0]).hypot(end[1]-start[1]);
            if realized>0.0001 {
                let cost=run_dt*COST*(realized/intended).clamp(0.,1.);
                self.player.stamina=(self.player.stamina-cost).max(0.);
                // Float rounding in collision substeps must not allow a final
                // infinitesimal pulse to evade the release-to-restart latch.
                if self.player.stamina<0.0001{self.player.stamina=0.;self.sprint.exhausted=true;}
                self.sprint.active=!self.sprint.exhausted;
                consumed=true;
            }
        }
        let walk_dt=dt-run_dt;
        if walk_dt>0.{self.move_player(d.0*walk_dt*sp,d.1*walk_dt*sp);}
        consumed
    }
    pub(super) fn clear_sprint_if_lease_expired(&mut self){
        self.sprint.active=false;
        if self.input_age>=0.35||!self.player.alive{self.sprint.clear();}
    }
}

#[cfg(test)]
mod tests{
    use super::*;
    use crate::domain::{Command,World};
    fn input(g:&mut Game,dx:f32,dy:f32,sprint:bool){
        g.command(Command::Input{dx,dy,sprint}).unwrap();
    }
    #[test]
    fn foot_sprint_speed_resource_release_lease_and_save_are_authoritative(){
        let mut g=Game::new(World::load(),None);
        let [x,y]=[g.player.x,g.player.y];
        let normal=g.movement_speed();
        let legacy:Command=serde_json::from_str(r#"{"type":"input","dx":1,"dy":0}"#).unwrap();
        g.command(legacy).unwrap();g.tick(0.1);
        assert!((g.player.x-x-normal*0.1).abs()<0.05);
        let x=g.player.x;
        input(&mut g,1.,0.,true);g.tick(0.1);
        assert!((g.player.x-x-normal*1.45*0.1).abs()<0.05);
        assert!((g.player.stamina-99.2).abs()<0.002);
        assert!(g.snapshot().sprint.active);
        let x=g.player.x;
        input(&mut g,1.,0.,false);
        assert!(!g.snapshot().sprint.active);
        g.tick(0.1);assert!((g.player.x-x-normal*0.1).abs()<0.05);
        assert_eq!(g.player.stamina,100.);
        input(&mut g,0.,0.,true);let x=g.player.x;g.tick(0.1);
        assert_eq!([g.player.x,g.player.y],[x,y]);assert_eq!(g.player.stamina,100.);
        // A maliciously large diagonal vector is normalized exactly once.
        let mut g=Game::new(World::load(),None);
        let x=g.player.x;let y=g.player.y;
        input(&mut g,99999.,99999.,true);g.tick(0.1);
        assert!(((g.player.x-x).hypot(g.player.y-y)-92.*1.45*0.1).abs()<0.05);
        let saved=g.save_data();
        let serialized=serde_json::to_value(&saved).unwrap();
        assert!(serialized.get("sprint").is_none()&&serialized["player"].get("sprint").is_none());
        let mut restored=Game::new(World::load(),Some(saved));assert!(!restored.snapshot().sprint.active);
        let start=[restored.player.x,restored.player.y];restored.tick(0.1);
        assert_eq!([restored.player.x,restored.player.y],start);
        g.tick(0.2);g.tick(0.2);let pos=[g.player.x,g.player.y];let st=g.player.stamina;
        assert!(!g.snapshot().sprint.active);g.tick(0.2);
        assert_eq!([g.player.x,g.player.y],pos);assert!(g.player.stamina>=st);
    }
    #[test]
    fn exhaustion_stays_walking_and_dodge_mount_rest_are_independent(){
        let mut g=Game::new(World::load(),None);
        g.player.stamina=0.4;
        let x=g.player.x;
        input(&mut g,1.,0.,true);g.tick(0.1);
        assert!((g.player.x-x-(92.*1.45*0.05+92.*0.05)).abs()<0.05);
        assert_eq!(g.player.stamina,0.);
        assert!(!g.snapshot().sprint.active&&!g.snapshot().sprint.can_sprint);
        let x=g.player.x;
        input(&mut g,1.,0.,true);g.tick(0.1);
        assert!((g.player.x-x-9.2).abs()<0.05);
        assert!((g.player.stamina-1.6).abs()<0.001);
        assert!(!g.snapshot().sprint.can_sprint);
        input(&mut g,0.,0.,false);assert!(g.snapshot().sprint.can_sprint);
        // Same exact dodge displacement and resource cost with Shift held.
        let mut a=Game::new(World::load(),None);let mut b=Game::new(World::load(),None);
        input(&mut a,1.,0.,true);
        for game in [&mut a,&mut b]{game.command(Command::Dodge{dx:1.,dy:0.}).unwrap();}
        assert_eq!([a.player.x,a.player.y],[b.player.x,b.player.y]);assert_eq!(a.player.stamina,b.player.stamina);
        assert!(!a.snapshot().sprint.can_sprint);
        // Meditation and rest interrupt active intent; movement may end the pose,
        // but that same input cannot start a faster sprint.
        let mut g=Game::new(World::load(),None);
        input(&mut g,1.,0.,true);g.tick(0.1);assert!(g.snapshot().sprint.active);
        g.command(Command::Meditate{active:true}).unwrap();
        assert!(!g.snapshot().sprint.can_sprint);let x=g.player.x;g.tick(0.1);assert_eq!(g.player.x,x);
        input(&mut g,1.,0.,true);g.tick(0.1);assert!((g.player.x-x-9.2).abs()<0.05);
        assert!(!g.snapshot().sprint.active);
        // Real owned horse acquired through the actual trader command.
        let mut h=Game::new(World::load(),None);
        let trader=h.world.pois.iter().find(|p|p.kind=="trader").unwrap();
        [h.player.x,h.player.y]=[trader.x,trader.y];
        h.command(Command::Trade{action:"buy_horse".into()}).unwrap();
        h.command(Command::EquipMount{mount:super::super::traversal::MountKind::Horse}).unwrap();
        // Move to known authored safe grade from existing traversal regression.
        [h.player.x,h.player.y]=[519.,281.];
        h.command(Command::Mount).unwrap();
        assert!(!h.snapshot().sprint.can_sprint);let x=h.player.x;let st=h.player.stamina;
        input(&mut h,1.,0.,true);h.tick(0.1);
        assert!((h.player.x-x-92.*1.65*0.1).abs()<0.05);
        assert!((h.player.stamina-st+1.2).abs()<0.001);
        assert!(!h.snapshot().sprint.active);
        h.command(Command::Mount).unwrap();
        assert!(!h.snapshot().sprint.active);
        // Dead input cannot re-enable sprint.
        h.player.alive=false;h.tick(0.1);assert!(!h.snapshot().sprint.can_sprint);
        assert!(h.command(Command::Input{dx:1.,dy:0.,sprint:true}).is_err());
    }
    #[test]
    fn sprint_crosses_real_seam_with_continuous_stamina_and_no_teleport(){
        let mut g=Game::new(World::load(),None);
        [g.player.x,g.player.y]=[1018.,281.];
        let start=g.motion_position();
        input(&mut g,1.,0.,true);g.tick(0.1);
        assert_eq!(g.world.id,super::super::FIELD_ID);
        let end=g.motion_position();assert!((end[0]-start[0]-92.*1.45*0.1).abs()<0.1);assert!((end[1]-start[1]).abs()<0.01);
        assert!((g.player.stamina-99.2).abs()<0.003);
        assert!(g.snapshot().sprint.active);
        input(&mut g,1.,0.,false);let start=g.motion_position();g.tick(0.1);
        assert!((g.motion_position()[0]-start[0]-9.2).abs()<0.1);
        assert!(!g.snapshot().sprint.active);
    }
    #[test]
    fn swept_sprint_stops_at_real_world_obstruction_without_drain_when_immobile(){
        let mut g=Game::new(World::load(),None);
        // Find a real collision boundary directly on the authored XY plane,
        // then sprint into it. No fake collision map or mocked movement.
        let mut candidate=None;
        'search:for y in (30..g.world.height as i32-30).step_by(3){
            for x in (30..g.world.width as i32-30).step_by(3){
                let (x,y)=(x as f32,y as f32);
                if !g.world.blocked(x,y)&&g.world.blocked(x+2.5,y)&&g.world.blocked(x+4.,y){
                    candidate=Some([x,y]);break 'search;
                }
            }
        }
        let [x,y]=candidate.expect("actual collision boundary");
        [g.player.x,g.player.y]=[x,y];
        input(&mut g,1.,0.,true);g.tick(0.1);
        assert!(!g.world.blocked(g.player.x,g.player.y));
        // If some displacement was possible, the next identical command is
        // now up against the boundary. At fully blocked sweep no stamina loss.
        let pos=[g.player.x,g.player.y];let st=g.player.stamina;
        input(&mut g,1.,0.,true);g.tick(0.1);
        assert_eq!([g.player.x,g.player.y],pos);
        assert!(g.player.stamina>=st);
        assert!(!g.snapshot().sprint.active);
    }
}
