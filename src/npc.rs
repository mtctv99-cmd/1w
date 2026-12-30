//! Data-driven resident simulation. Uses precisely the same collision query as
//! players and MOBs. No LLM calls, client-trusted coordinates, or NPC loot.
use super::World;
#[path = "npc_life.rs"]
mod life;
pub use life::VillageLifeView;
use life::{
    AgeGroup, HouseholdDefinition, HouseholdView, Job, Profile, Sex, Task, VillageLifeSave,
};
use serde::{Deserialize, Serialize};
use std::cmp::Reverse;
use std::collections::{BTreeMap, BinaryHeap, VecDeque};

const CELL: f32 = 8.;
/// 24 game hours = four real minutes (while simulation is ticking).
const SECONDS_PER_HOUR: f64 = 10.;
const START_HOUR: f64 = 6.;
const TALK_RANGE: f32 = 34.;
type Point = [f32; 2];

#[derive(Debug, Clone, Deserialize)]
struct Anchor {
    #[serde(default)]
    poi: Option<String>,
    #[serde(default)]
    building: Option<String>,
    #[serde(default)]
    point: Option<Point>,
    #[serde(default)]
    offset: Point,
}
impl Anchor {
    fn position(&self, world: &World) -> Option<Point> {
        let [x, y] = if let Some(id) = &self.poi {
            let p = world.pois.iter().find(|p| p.id == *id)?;
            [p.x, p.y]
        } else if let Some(id) = &self.building {
            let b = world.buildings.iter().find(|b| b.id == *id)?;
            [b.x + b.w / 2., b.y + b.h]
        } else {
            self.point?
        };
        Some([x + self.offset[0], y + self.offset[1]])
    }
}
#[derive(Debug, Clone, Deserialize)]
struct Definition {
    id: String,
    world_id: String,
    name: String,
    role: String,
    speed: f32,
    /// Small personal offset so residents do not change phase simultaneously.
    #[serde(default)]
    shift: f32,
    home: Anchor,
    work: Anchor,
    market: Anchor,
    rest: Anchor,
    food: Anchor,
    life: Profile,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
enum Goal {
    Home,
    Work,
    Market,
    Rest,
    Meal,
    Apothecary,
    Remedy,
}
impl Goal {
    fn anchor(self, def: &Definition) -> &Anchor {
        match self {
            Self::Home => &def.home,
            Self::Work => &def.work,
            Self::Market => &def.market,
            Self::Rest => &def.rest,
            Self::Meal => &def.food,
            Self::Apothecary|Self::Remedy => &def.work,
        }
    }
    fn activity(self, role: &str, moving: bool) -> &'static str {
        match (self, moving, role) {
            (Self::Home, true, _) => "returning_home",
            (Self::Home, false, _) => "sleeping",
            (Self::Work, true, _) => "going_to_work",
            (Self::Work, false, "guard") => "guarding",
            (Self::Work, false, "herbalist") => "tending_herbs",
            (Self::Work, false, "wanderer") => "cultivating",
            (Self::Work, false, _) => "working",
            (Self::Market, true, _) => "going_to_market",
            (Self::Market, false, _) => "visiting_market",
            (Self::Rest, true, _) => "going_to_rest",
            (Self::Rest, false, _) => "resting",
            (Self::Meal, true, _) => "going_to_market",
            (Self::Meal, false, _) => "visiting_market",
            (Self::Apothecary,true,_)|(Self::Remedy,true,_)=>"going_to_work",
            (Self::Apothecary,false,_)=>"working",
            (Self::Remedy,false,_)=>"resting",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResidentSave {
    x: f32,
    y: f32,
    energy: f32,
    #[serde(default)]
    goal: Option<Goal>,
    #[serde(default = "initial_hunger")]
    hunger: f32,
    #[serde(default)]
    carried_grain: u32,
    #[serde(default)]
    carried_meals: u32,
    #[serde(default)]
    task: Task,
    #[serde(default)]
    work_progress: f32,
    #[serde(default)] current_world_id:Option<String>,
    #[serde(default)] carried_herbs:u32,
    #[serde(default)] facing:Option<String>,
}
fn initial_hunger() -> f32 {
    30.
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct NpcSave {
    #[serde(default)]
    elapsed: f64,
    #[serde(default)]
    residents: BTreeMap<String, ResidentSave>,
    #[serde(default)]
    life: Option<VillageLifeSave>,
}

impl NpcSave {
    pub(super) fn predates_resident_simulation(&self)->bool{self.elapsed==0.&&self.residents.is_empty()&&self.life.is_none()}
    /// Spatial migration only: keep all durable life/goal/work/food fields;
    /// old saves without current_world_id use the same registered residence world
    /// that Resident::new already uses, never an inferred neighboring scene.
    pub(super) fn remap_positions(&mut self,mut map:impl FnMut(&str,&str,Point)->Result<Point,String>)->Result<(),String>{
        let definitions:Vec<Definition>=serde_json::from_str(include_str!("../content/npcs.json")).expect("valid NPC schedule content");
        for (id,resident) in &mut self.residents {
            let Some(world_id)=resident.current_world_id.as_deref().or_else(||definitions.iter().find(|d|d.id==*id).map(|d|d.world_id.as_str())) else{continue;};
            let [x,y]=map(id,world_id,[resident.x,resident.y])?;resident.x=x;resident.y=y;
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct NpcView {
    pub id: String,
    pub name: String,
    pub role: String,
    pub x: f32,
    pub y: f32,
    pub facing: String,
    pub activity: String,
    pub moving: bool,
    pub energy: f32,
    pub hunger: f32,
    pub age_years: u8,
    pub age_group: AgeGroup,
    pub sex: Sex,
    pub job: Job,
    pub task: Task,
    pub household_id: String,
    pub appearance_id: String,
    pub carried_by: Option<String>,
    pub indoors: bool,
    pub carried_grain: u32,
    pub carried_meals: u32,
    pub carried_herbs:u32,
    pub world_id:String,
}

#[derive(Debug)]
struct NavGrid {
    cols: usize,
    rows: usize,
    walkable: Vec<bool>,
    walk_cost: Vec<u32>,
}
fn distance(a: Point, b: Point) -> f32 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}
// Test segment/rectangle analytically in addition to World::blocked samples.
// Rectangular furniture/fence corners can be smaller than a discrete sample
// interval. A false-clear diagonal there previously stranded residents at
// 20Hz even though the same route completed with 200ms simulation steps.
fn segment_hits_rect(a:Point,b:Point,left:f32,top:f32,right:f32,bottom:f32)->bool {
    // World::blocked uses strict open AABBs; inset by a tiny epsilon to keep
    // a line touching an open edge legal, while catching actual intersections.
    let mut lo=0.0_f32; let mut hi=1.0_f32;
    for (x,y,min,max) in [(a[0],b[0],left+0.0001,right-0.0001),(a[1],b[1],top+0.0001,bottom-0.0001)] {
        let d=y-x;
        if d.abs()<0.000001 {
            if x<min||x>max{return false;}
        }else {
            let p=(min-x)/d;let q=(max-x)/d;
            lo=lo.max(p.min(q));hi=hi.min(p.max(q));
            if lo>hi{return false;}
        }
    }
    true
}
fn segment_hits_circle(a:Point,b:Point,p:Point,r:f32)->bool {
    let dx=b[0]-a[0];let dy=b[1]-a[1];
    let len=dx*dx+dy*dy;
    let t=if len>0. {((p[0]-a[0])*dx+(p[1]-a[1])*dy)/len} else {0.};
    let t=t.clamp(0.,1.);
    distance([a[0]+t*dx,a[1]+t*dy],p)<r
}
pub(crate) fn segment_clear(world: &World, a: Point, b: Point) -> bool {
    let count=(distance(a,b)/0.5).ceil().max(1.) as usize;
    if !(0..=count).all(|i|{
        let t=i as f32/count as f32;
        !world.blocked(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
    }) {return false;}
    // Geometry formula mirrors the authoritative collider exactly; World
    // samples above additionally include river/room/world boundary rules.
    if world.buildings.iter().any(|v|segment_hits_rect(a,b,v.x,v.y+15.,v.x+v.w,v.y+v.h+7.)){return false;}
    if world.trees.iter().any(|v|segment_hits_circle(a,b,[v[0],v[1]+9.],9.)){return false;}
    !world.props.iter().any(|v|{
        if let Some([w,h])=v.block_size {
            let rx=w/2.+5.;let ry=h/2.+5.;
            segment_hits_rect(a,b,v.x-rx,v.y-ry,v.x+rx,v.y+ry)
        }else{v.radius>0.&&segment_hits_circle(a,b,[v.x,v.y],v.radius+3.)}
    })
}

impl NavGrid {
    fn new(world: &World) -> Self {
        let cols = (world.width / CELL).ceil() as usize;
        let rows = (world.height / CELL).ceil() as usize;
        let mut result = Self {
            cols,
            rows,
            walkable: vec![],
            walk_cost: vec![],
        };
        result.walkable = (0..cols * rows)
            .map(|i| {
                let p = result.center(i);
                !world.blocked(p[0], p[1])
            })
            .collect();
        result.walk_cost = (0..cols * rows)
            .map(|i| {
                let p = result.center(i);
                world.npc_walk_cost(p[0], p[1])
            })
            .collect();
        result
    }
    fn center(&self, index: usize) -> Point {
        [
            ((index % self.cols) as f32 + 0.5) * CELL,
            ((index / self.cols) as f32 + 0.5) * CELL,
        ]
    }
    fn nearest(&self, world: &World, p: Point) -> Option<usize> {
        // Try only nearby cells, and require a clear segment to prevent snapping
        // across walls/rivers when the actual location lies on the other bank.
        let ix = (p[0] / CELL).floor() as isize;
        let iy = (p[1] / CELL).floor() as isize;
        let mut best: Option<(f32, usize)> = None;
        for y in iy - 4..=iy + 4 {
            for x in ix - 4..=ix + 4 {
                if x < 0 || y < 0 || x >= self.cols as isize || y >= self.rows as isize {
                    continue;
                }
                let i = y as usize * self.cols + x as usize;
                if !self.walkable[i] {
                    continue;
                }
                let q = self.center(i);
                let d = distance(p, q);
                if best.is_some_and(|(bd, _)| d >= bd) || !segment_clear(world, p, q) {
                    continue;
                }
                best = Some((d, i));
            }
        }
        best.map(|(_, i)| i)
    }
    fn accessible(&self, world: &World, desired: Point) -> Option<Point> {
        if !world.blocked(desired[0], desired[1]) {
            return Some(desired);
        }
        // Anchor offset may be obstructed after content revision. Find closest
        // free point nearby; never teleport between these points during movement.
        let cell_x = (desired[0] / CELL).floor() as isize;
        let cell_y = (desired[1] / CELL).floor() as isize;
        let mut best: Option<(f32, Point)> = None;
        for y in cell_y - 6..=cell_y + 6 {
            for x in cell_x - 6..=cell_x + 6 {
                if x < 0 || y < 0 || x >= self.cols as isize || y >= self.rows as isize {
                    continue;
                }
                let i = y as usize * self.cols + x as usize;
                if !self.walkable[i] {
                    continue;
                }
                let q = self.center(i);
                let d = distance(q, desired);
                if best.is_none_or(|(bd, _)| d < bd) {
                    best = Some((d, q));
                }
            }
        }
        best.map(|(_, p)| p)
    }
    fn route(&self, world: &World, start: Point, goal: Point) -> Option<VecDeque<Point>> {
        if world.design.is_none() && world.landscape.is_none() && segment_clear(world, start, goal) {
            return Some(VecDeque::from([goal]));
        }
        let source = self.nearest(world, start)?;
        let target = self.nearest(world, goal)?;
        let n = self.walkable.len();
        let mut parent = vec![usize::MAX; n];
        let mut cost = vec![u32::MAX; n];
        let mut queue = BinaryHeap::new();
        let heuristic = |i: usize| -> u32 {
            let x = (i % self.cols).abs_diff(target % self.cols) as u32;
            let y = (i / self.cols).abs_diff(target / self.cols) as u32;
            14 * x.min(y) + 10 * x.abs_diff(y)
        };
        cost[source] = 0;
        queue.push(Reverse((heuristic(source), 0_u32, source)));
        while let Some(Reverse((_, spent, i))) = queue.pop() {
            if i == target {
                break;
            }
            if cost[i] != spent {
                continue;
            }
            let (x, y) = ((i % self.cols) as isize, (i / self.cols) as isize);
            for (dx, dy, w) in [
                (-1, -1, 14),
                (-1, 0, 10),
                (-1, 1, 14),
                (0, -1, 10),
                (0, 1, 10),
                (1, -1, 14),
                (1, 0, 10),
                (1, 1, 14),
            ] {
                let (nx, ny) = (x + dx, y + dy);
                if nx < 0 || ny < 0 || nx >= self.cols as isize || ny >= self.rows as isize {
                    continue;
                }
                let j = ny as usize * self.cols + nx as usize;
                let w: u32 = w * self.walk_cost[j];
                if !self.walkable[j] || spent + w >= cost[j] {
                    continue;
                }
                // Check line with same authoritative world collision, including diagonal corners.
                if !segment_clear(world, self.center(i), self.center(j)) {
                    continue;
                }
                cost[j] = spent + w;
                parent[j] = i;
                queue.push(Reverse((spent + w + heuristic(j), spent + w, j)));
            }
        }
        if cost[target] == u32::MAX {
            return None;
        }
        let mut reverse = vec![goal, self.center(target)];
        let mut cursor = target;
        while cursor != source {
            cursor = parent[cursor];
            reverse.push(self.center(cursor));
        }
        reverse.reverse();
        // Remove redundant grid waypoints by line-of-sight while respecting collision.
        let mut simplified = VecDeque::new();
        let mut i = 0;
        let mut current = start;
        while i < reverse.len() {
            if distance(current, reverse[i]) < 0.05 {
                i += 1;
                continue;
            }
            let mut best = i;
            while world.design.is_none() && world.landscape.is_none()
                && best + 1 < reverse.len()
                && segment_clear(world, current, reverse[best + 1])
            {
                best += 1;
            }
            simplified.push_back(reverse[best]);
            current = reverse[best];
            i = best + 1;
        }
        Some(simplified)
    }
}

#[derive(Debug)]
struct Resident {
    def: Definition,
    pos: Point,
    facing: String,
    energy: f32,
    goal: Option<Goal>,
    destination: Option<Point>,
    route: VecDeque<Point>,
    retry: f32,
    activity: String,
    hunger: f32,
    carried_grain: u32,
    carried_meals: u32,
    task: Task,
    work_progress: f32,
    current_world_id:String,
    indoors:bool,
    carried_herbs:u32,
}
impl Resident {
    fn new(def:Definition,worlds:&BTreeMap<String,World>,grids:&BTreeMap<String,NavGrid>,save:Option<&ResidentSave>)->Option<Self>{
        let outdoor=worlds.get(&def.world_id)?;
        let grid=grids.get(&def.world_id)?;
        let initial=grid.accessible(outdoor,def.home.position(outdoor)?)?;
        let restored_world=save.and_then(|s|s.current_world_id.as_deref()).and_then(|id|worlds.get(id)).filter(|w|{
            w.id==def.world_id||w.interior.as_ref().is_some_and(|f|f.parent_zone_id==def.world_id&&f.floor==0&&(def.home.building.as_deref()==Some(f.building_id.as_str())||(def.life.job==Job::Apprentice&&f.building_id=="forge")||f.building_id=="apothecary"))
        }).unwrap_or(outdoor);
        let valid=save.filter(|s|s.current_world_id.as_deref().is_none_or(|id|id==restored_world.id)&&!restored_world.blocked(s.x,s.y));
        let (pos,current_world_id,indoors)=if let Some(s)=valid {([s.x,s.y],restored_world.id.clone(),restored_world.interior.is_some())} else {(initial,def.world_id.clone(),false)};
        let energy=save.map(|s|s.energy).filter(|v|v.is_finite()).unwrap_or(90.).clamp(0.,100.);
        Some(Self {
            def,
            pos,
            energy,
            facing:save.and_then(|s|s.facing.as_deref()).filter(|v|matches!(*v,"up"|"down"|"left"|"right")).unwrap_or("down").to_owned(),
            goal: save.and_then(|s| s.goal),
            destination: None,
            route: VecDeque::new(),
            retry: 0.,
            activity: "resting".into(),
            current_world_id,indoors,
            carried_herbs:save.map_or(0,|s|s.carried_herbs.min(2)),
            hunger: save
                .map(|s| s.hunger)
                .filter(|h| h.is_finite())
                .unwrap_or_else(initial_hunger)
                .clamp(0., 100.),
            carried_grain: save.map_or(0, |s| s.carried_grain.min(2)),
            carried_meals: save.map_or(0, |s| s.carried_meals.min(2)),
            task: save.map_or(Task::Resting, |s| s.task),
            work_progress: save
                .map(|s| s.work_progress)
                .filter(|p| p.is_finite())
                .unwrap_or(0.)
                .clamp(0., 5.),
        })
    }
    fn choose_goal(&self, hour: f32) -> Goal {
        // Home before first shift and at night. Fatigue is an independent
        // reason to rest; an exhausted worker won't mindlessly repeat work.
        let h = (hour + self.def.shift).rem_euclid(24.);
        if !(6.0..21.5).contains(&h) {
            Goal::Home
        } else if self.energy < 25. || (self.goal == Some(Goal::Rest) && self.energy < 60.) {
            Goal::Rest
        } else if h < 7. || (11.5..13.5).contains(&h) || (18.0..19.5).contains(&h) {
            Goal::Market
        } else if h < 18. {
            Goal::Work
        } else {
            Goal::Rest
        }
    }
    fn choose_life_goal(&self, hour: f32, econ: &VillageLifeSave, dependent_hungry: bool) -> Goal {
        let h = (hour + self.def.shift).rem_euclid(24.);
        let safe_hours=match self.def.life.age_group {AgeGroup::Child=>7.0..19.0,AgeGroup::Elder=>7.0..20.0,_=>6.0..21.5};
        if self.carried_meals > 0 || !safe_hours.contains(&h) {
            return Goal::Home;
        }
        if self.hunger >= life::FOOD_HUNGER || dependent_hungry {
            if econ.pantry(&self.def.life.household_id) > 0 {
                return Goal::Home;
            }
            if econ.market_meals > 0 {
                return Goal::Meal;
            }
        }
        if self.energy<24. && econ.remedies>0 && matches!(self.def.life.age_group,AgeGroup::Adult|AgeGroup::Elder) {
            return Goal::Remedy;
        }
        if self.energy < 25. || (self.goal == Some(Goal::Rest) && self.energy < 60.) {
            return Goal::Rest;
        }
        match self.def.life.job {
            Job::Farmer => {
                if self.carried_grain >= 2 || (self.carried_grain > 0 && h >= 17.5) {
                    Goal::Market
                } else if h < 18. {
                    Goal::Work
                } else {
                    Goal::Rest
                }
            }
            Job::Cook => {
                if h < 19.5 {
                    Goal::Work
                } else {
                    Goal::Rest
                }
            }
            Job::Student => {
                if (7.0..11.0).contains(&h) || (13.0..16.0).contains(&h) {
                    Goal::Work
                } else {
                    Goal::Rest
                }
            }
            Job::Apprentice => {
                if (7.0..18.0).contains(&h) {
                    Goal::Work
                } else {
                    Goal::Rest
                }
            }
            Job::Herbalist => {
                if self.carried_herbs>0&&econ.remedies<life::REMEDY_MAX&&(self.carried_herbs>=2||self.goal==Some(Goal::Apothecary)||h>=17.) {Goal::Apothecary}
                else {self.choose_goal(hour)}
            }
            Job::Elder => {
                if (8.0..12.0).contains(&h) {
                    Goal::Work
                } else {
                    Goal::Rest
                }
            }
            _ => self.choose_goal(hour),
        }
    }
    fn arrived(&self) -> bool {
        self.destination
            .is_some_and(|p| distance(p, self.pos) <= 0.3)
    }
    fn set_task(&mut self, task: Task) {
        if self.task != task {
            self.task = task;
            self.work_progress = 0.;
        }
    }
    fn advance_task(&mut self, task: Task, dt: f32, seconds: f32) -> bool {
        self.set_task(task);
        self.work_progress += dt;
        if dt > 0. && self.work_progress >= seconds {
            self.work_progress -= seconds;
            true
        } else {
            false
        }
    }
    fn life_tick(&mut self, econ: &mut VillageLifeSave, dt: f32, at_final:bool) {
        if dt > 0. {
            self.hunger = (self.hunger + 0.25 * dt).min(100.);
        }
        let goal = self.goal.unwrap_or(Goal::Rest);
        if !at_final || !self.arrived() {
            self.set_task(if self.carried_herbs>0&&goal==Goal::Apothecary {Task::DeliveringHerbs} else if self.carried_meals > 0 {
                Task::DeliveringMeals
            } else if self.def.life.job == Job::Farmer
                && self.carried_grain > 0
                && goal == Goal::Market
            {
                Task::TransportingCrop
            } else {
                Task::Traveling
            });
            return;
        }
        let household = &self.def.life.household_id.clone();
        if goal == Goal::Home {
            if self.carried_meals > 0 && dt > 0. {
                let room = life::PANTRY_MAX.saturating_sub(econ.pantry(household));
                let sent = self.carried_meals.min(room);
                *econ.pantries.entry(household.clone()).or_default() += sent;
                self.carried_meals -= sent;
                econ.meals_delivered += sent as u64;
                self.set_task(Task::DeliveringMeals);
                return;
            }
            if self.hunger >= 40. && econ.pantry(household) > 0 {
                if dt > 0. && econ.eat_home(household) {
                    self.hunger = (self.hunger - 60.).max(0.);
                    self.energy = (self.energy + 10.).min(100.);
                }
                self.set_task(Task::Eating);
            } else {
                self.set_task(Task::Sleeping);
            }
            return;
        }
        if goal == Goal::Meal {
            if self.hunger >= 40. && econ.market_meals > 0 {
                if dt > 0. && econ.eat_market() {
                    self.hunger = (self.hunger - 60.).max(0.);
                    self.energy = (self.energy + 10.).min(100.);
                }
                self.set_task(Task::Eating);
            } else {
                self.set_task(Task::WaitingFood);
            }
            return;
        }
        if self.def.life.job == Job::Farmer && goal == Goal::Market {
            let room = life::GRAIN_MAX.saturating_sub(econ.market_grain);
            let sent = self.carried_grain.min(room);
            if sent > 0 && dt > 0. {
                self.carried_grain -= sent;
                econ.market_grain += sent;
                econ.grain_delivered += sent as u64;
            }
            self.set_task(if room == 0 {
                Task::WaitingMarket
            } else {
                Task::TransportingCrop
            });
            return;
        }
        if goal==Goal::Apothecary {
            if self.indoors&&self.carried_herbs>0&&econ.remedies<life::REMEDY_MAX {
                if self.advance_task(Task::PreparingRemedy,dt,3.) {self.carried_herbs-=1;econ.herbs_processed+=1;econ.remedies+=1;}
            } else {self.set_task(Task::WaitingMarket);}
            return;
        }
        if goal==Goal::Remedy {
            if self.indoors&&self.energy<45.&&econ.remedies>0 {
                if dt>0. {econ.remedies-=1;econ.remedies_taken+=1;self.energy=(self.energy+35.).min(100.);}
                self.set_task(Task::TakingRemedy);
            } else {self.set_task(Task::Resting);}
            return;
        }
        if goal == Goal::Work {
            match self.def.life.job {
                Job::Farmer => {
                    if self.carried_grain < 2 && econ.crop_ready > 0 {
                        if self.advance_task(Task::Harvesting, dt, 2.) {
                            econ.crop_ready -= 1;
                            self.carried_grain += 1;
                            econ.grain_harvested += 1;
                        }
                    } else if econ.crop_ready < life::CROP_MAX && self.carried_grain < 2 {
                        if self.advance_task(Task::TendingCrop, dt, 4.) {
                            econ.crop_ready += 1;
                            econ.crop_produced += 1;
                        }
                    } else {
                        self.set_task(Task::Resting);
                    }
                }
                Job::Cook => {
                    if econ.pantry(household) < 2
                        && econ.market_meals >= 4
                        && self.carried_meals == 0
                    {
                        if dt > 0. {
                            econ.market_meals -= 2;
                            self.carried_meals = 2;
                        }
                        self.set_task(Task::DeliveringMeals);
                    } else if econ.market_grain > 0 && econ.market_meals + 2 <= life::MEAL_MAX {
                        if self.advance_task(Task::CookingMeal, dt, 3.) {
                            econ.market_grain -= 1;
                            econ.market_meals += 2;
                            econ.grain_cooked += 1;
                        }
                    } else {
                        self.set_task(Task::WaitingFood);
                    }
                }
                Job::Student | Job::Apprentice => self.set_task(Task::Learning),
                Job::Herbalist => {
                    if self.indoors { self.set_task(Task::Resting); }
                    else if self.carried_herbs<2&&econ.herb_ready>0 {
                        if self.advance_task(Task::HarvestingHerbs,dt,2.5){econ.herb_ready-=1;self.carried_herbs+=1;econ.herbs_harvested+=1;}
                    } else if self.carried_herbs<2&&econ.herb_ready<life::HERB_MAX {
                        if self.advance_task(Task::TendingHerbs,dt,4.){econ.herb_ready+=1;econ.herbs_grown+=1;}
                    } else {self.set_task(Task::TendingHerbs);}
                }
                Job::Guard => self.set_task(Task::Guarding),
                Job::Elder => self.set_task(Task::Cultivating),
                Job::Dependent => self.set_task(Task::Dependent),
            }
        } else if goal == Goal::Rest {
            self.set_task(if self.def.life.job == Job::Student {
                Task::Playing
            } else {
                Task::Resting
            });
        } else {
            self.set_task(Task::VisitingMarket);
        }
    }
    fn tick(&mut self, world: &World, grid: &NavGrid, goal: Goal, desired:Option<Point>, switching:bool, dt: f32) {
        self.retry = (self.retry - dt).max(0.);
        let target=desired.and_then(|p|grid.accessible(world,p));
        if self.goal != Some(goal) || self.destination!=target || (self.route.is_empty() && self.retry <= 0.) {
            let changed = self.goal != Some(goal)||self.destination!=target;
            self.goal = Some(goal);
            self.destination=target;
            self.route = self
                .destination
                .filter(|p| distance(*p, self.pos) > 0.3)
                .and_then(|p| grid.route(world, self.pos, p))
                .unwrap_or_default();
            self.retry = if changed { 2. } else { 5. };
        }
        let tick_start = self.pos;
        let mut budget = self.def.speed.clamp(10., 60.) * dt;
        let mut moved = false;
        while budget > 0.01 {
            let Some(next) = self.route.front().copied() else {
                break;
            };
            let span = distance(self.pos, next);
            if span < 0.02 {
                self.route.pop_front();
                continue;
            }
            let step = budget.min(span);
            let dx = next[0] - self.pos[0];
            let dy = next[1] - self.pos[1];
            let p = [
                self.pos[0] + dx / span * step,
                self.pos[1] + dy / span * step,
            ];
            if !segment_clear(world, self.pos, p) {
                self.route.clear();
                self.retry = 0.;
                break;
            }
            // A tick can cross several tight route corners. Keep the published
            // interpolation segment collision-free as well as each internal step.
            if moved && !segment_clear(world, tick_start, p) {
                break;
            }
            self.pos = p;
            moved = true;
            self.facing = super::dir(dx, dy);
            budget -= step;
            if step >= span - 0.001 {
                self.route.pop_front();
            }
        }
        let arrived = self
            .destination
            .is_some_and(|p| distance(p, self.pos) <= 0.3);
        let moving = moved || !self.route.is_empty() || switching && arrived;
        let blocked = !arrived && !moving;
        let rate = if moving {
            -0.65
        } else if blocked {
            0.
        } else {
            match goal {
                Goal::Home => 4.,
                Goal::Rest => 3.,
                Goal::Market => 0.9,
                Goal::Work => -0.85,
                Goal::Meal => 0.9,
                Goal::Apothecary=>-0.85,
                Goal::Remedy=>0.,
            }
        };
        self.energy = (self.energy + rate * dt).clamp(0., 100.);
        self.activity = if blocked {
            "blocked"
        } else {
            goal.activity(&self.def.role, moving)
        }
        .into();
    }
    fn view(&self) -> NpcView {
        NpcView {
            id: self.def.id.clone(),
            name: self.def.name.clone(),
            role: self.def.role.clone(),
            x: self.pos[0],
            y: self.pos[1],
            facing: self.facing.clone(),
            activity: self.activity.clone(),
            moving: !self.route.is_empty(),
            energy: self.energy,
            hunger: self.hunger,
            age_years: self.def.life.age_years,
            age_group: self.def.life.age_group,
            sex: self.def.life.sex,
            job: self.def.life.job,
            task: self.task,
            household_id: self.def.life.household_id.clone(),
            appearance_id: self.def.life.appearance_id.clone(),
            carried_by: self.def.life.caregiver_id.clone(),
            indoors: self.indoors,
            world_id:self.current_world_id.clone(),
            carried_herbs:self.carried_herbs,
            carried_grain: self.carried_grain,
            carried_meals: self.carried_meals,
        }
    }
}

// Find authored ground scene by parent and building, preserving stable resident identity.
fn indoor_destination<'a>(r:&Resident,goal:Goal,worlds:&'a BTreeMap<String,World>)->Option<(&'a World,Point)>{
    let building=match goal {
        Goal::Home=>r.def.home.building.as_deref(),
        Goal::Rest if r.def.life.age_group!=AgeGroup::Child=>r.def.home.building.as_deref(),
        Goal::Work if r.def.life.job==Job::Apprentice=>Some("forge"),
        Goal::Apothecary|Goal::Remedy=>Some("apothecary"),
        _=>None
    }?;
    let w=worlds.values().find(|w|w.interior.as_ref().is_some_and(|i|i.parent_zone_id==r.def.world_id&&i.building_id==building&&i.floor==0))?;
    let meta=w.interior.as_ref().unwrap();
    let anchor=if goal==Goal::Remedy {
        meta.customer_anchor.or_else(||w.pois.iter().find(|p|p.kind=="apothecary").map(|p|[p.x,p.y]))
    } else if matches!(goal,Goal::Apothecary|Goal::Work) {
        meta.work_anchor.or_else(||w.pois.iter().find(|p|p.kind=="apothecary"||p.kind=="blacksmith").map(|p|[p.x,p.y]))
    } else {
        meta.resident_anchors.get(&r.def.id).copied().or(meta.household_anchor)
    }?;
    (!w.blocked(anchor[0],anchor[1])).then_some((w,anchor))
}
fn route_scene<'a>(r:&Resident,goal:Goal,worlds:&'a BTreeMap<String,World>)->Option<(&'a World,Point)>{
    if let Some(dest)=indoor_destination(r,goal,worlds){return Some(dest);}
    let base=worlds.get(&r.def.world_id)?;
    goal.anchor(&r.def).position(base).map(|p|(base,p))
}

#[derive(Debug)]
pub struct NpcSimulation {
    elapsed: f64,
    residents: BTreeMap<String, Resident>,
    grids: BTreeMap<String, NavGrid>,
    household_defs: Vec<HouseholdDefinition>,
    life: VillageLifeSave,
    crop_lot_id: String,
    market_lot_id: String,
}
impl NpcSimulation {
    pub fn new(worlds: &BTreeMap<String, World>, saved: NpcSave) -> Self {
        let definitions: Vec<Definition> =
            serde_json::from_str(include_str!("../content/npcs.json"))
                .expect("valid NPC schedule content");
        let household_defs: Vec<HouseholdDefinition> =
            serde_json::from_str(include_str!("../content/households.json"))
                .expect("valid household content");
        let mut members = std::collections::BTreeSet::new();
        let mut households = std::collections::BTreeSet::new();
        for h in &household_defs {
            assert!(households.insert(&h.id), "duplicate household");
            assert!(
                worlds
                    .get(&h.world_id)
                    .is_some_and(|w| w.buildings.iter().any(|b| b.id == h.home_building_id)),
                "household home must exist"
            );
            for id in &h.members {
                assert!(
                    members.insert(id),
                    "resident belongs to exactly one household"
                );
                let d = definitions
                    .iter()
                    .find(|d| &d.id == id)
                    .expect("registered household resident");
                assert_eq!(d.life.household_id, h.id);
                assert_eq!(d.world_id, h.world_id);
                assert_eq!(
                    d.home.building.as_deref(),
                    Some(h.home_building_id.as_str())
                );
            }
        }
        assert_eq!(members.len(), definitions.len());
        for d in &definitions {
            if d.life.age_group == AgeGroup::Infant {
                let caregiver = definitions
                    .iter()
                    .find(|c| Some(c.id.as_str()) == d.life.caregiver_id.as_deref())
                    .expect("infant needs caregiver");
                assert_eq!(caregiver.life.household_id, d.life.household_id);
                assert_eq!(caregiver.life.age_group, AgeGroup::Adult);
            } else {
                assert!(d.life.caregiver_id.is_none());
            }
        }
        let mut crop_lot_id="farm_paddy_a".to_owned();
        let mut market_lot_id="market_food_yard".to_owned();
        for world in worlds.values(){
            let Some(design)=&world.design else{continue};
            let Some(sites)=&design.economy_sites else{continue};
            let crop=design.lots.iter().find(|p|p.id==sites.crop_lot_id).expect("real crop lot");
            let market=design.lots.iter().find(|p|p.id==sites.market_lot_id).expect("real market lot");
            assert_eq!(crop.kind,"crop"); assert_eq!(crop.surface.as_deref(),Some("rice"));
            assert_eq!(market.kind,"market_food");
            let contains=|b:[f32;4],p:[f32;2]|p[0]>=b[0]&&p[1]>=b[1]&&p[0]<=b[0]+b[2]&&p[1]<=b[1]+b[3]&&!world.blocked(p[0],p[1]);
            let farmer=definitions.iter().find(|d|d.id==sites.farmer_id&&d.world_id==world.id&&d.life.job==life::Job::Farmer).expect("actual farmer");
            let cook=definitions.iter().find(|d|d.id==sites.cook_id&&d.world_id==world.id&&d.life.job==life::Job::Cook).expect("actual cook");
            assert!(contains(crop.bounds,farmer.work.position(world).expect("farmer work anchor")));
            assert!(contains(market.bounds,farmer.market.position(world).expect("farmer delivery anchor")));
            assert!(contains(market.bounds,cook.work.position(world).expect("cook work anchor")));
            let herbs=design.lots.iter().find(|p|p.id=="farm_herbs"&&p.kind=="herb_garden").expect("cultivated herb bed");
            assert_eq!(herbs.habitat.as_deref(),Some("cultivated_herb_bed"));
            let herbalist=definitions.iter().find(|d|d.world_id==world.id&&d.life.job==Job::Herbalist).expect("actual herbalist");
            assert!(contains(herbs.bounds,herbalist.work.position(world).expect("herbalist work anchor")));
            crop_lot_id=sites.crop_lot_id.clone();market_lot_id=sites.market_lot_id.clone();
        }
        let life = saved
            .life
            .unwrap_or_else(|| VillageLifeSave::new(&household_defs));
        let grids: BTreeMap<_, _> = worlds
            .iter()
            .map(|(id, w)| (id.clone(), NavGrid::new(w)))
            .collect();
        let mut residents = BTreeMap::new();
        for def in definitions {
            if worlds.contains_key(&def.world_id) {
                let id = def.id.clone();
                if let Some(npc) = Resident::new(def, worlds, &grids, saved.residents.get(&id)) {
                    residents.insert(id, npc);
                }
            }
        }
        let mut simulation = Self {
            elapsed: if saved.elapsed.is_finite() {
                saved.elapsed.clamp(0., SECONDS_PER_HOUR * 24. * 365000.)
            } else {
                0.
            },
            residents,
            grids,
            household_defs,
            life,
            crop_lot_id,
            market_lot_id,
        };
        // Determine intended activities immediately, including after save restore.
        simulation.tick(worlds, 0.);
        simulation
    }
    pub fn hour(&self) -> f32 {
        ((START_HOUR + self.elapsed / SECONDS_PER_HOUR) % 24.) as f32
    }
    pub fn day(&self) -> u32 {
        ((START_HOUR + self.elapsed / SECONDS_PER_HOUR) / 24.).floor() as u32 + 1
    }
    pub fn tick(&mut self, worlds: &BTreeMap<String, World>, dt: f32) {
        self.elapsed += dt as f64;
        let hour = self.hour();
        let dependents: Vec<(String, String)> = self
            .residents
            .values()
            .filter_map(|r| {
                r.def
                    .life
                    .caregiver_id
                    .as_ref()
                    .map(|g| (r.def.id.clone(), g.clone()))
            })
            .collect();
        let hungry_caregivers: std::collections::BTreeSet<String> = dependents
            .iter()
            .filter(|(d, _)| self.residents.get(d).is_some_and(|r| r.hunger >= 45.))
            .map(|(_, g)| g.clone())
            .collect();
        for resident in self.residents.values_mut() {
            if resident.def.life.age_group==AgeGroup::Infant {continue;}
            let town=resident.def.world_id==super::TOWN_ID;
            let goal=if town {resident.choose_life_goal(hour,&self.life,hungry_caregivers.contains(&resident.def.id))}else{resident.choose_goal(hour)};
            let Some(world)=worlds.get(&resident.current_world_id) else{continue;};
            let Some(grid)=self.grids.get(&resident.current_world_id) else{continue;};
            let destination=route_scene(resident,goal,worlds);
            let at_final=destination.is_some_and(|(w,_)|w.id==world.id);
            let mut transition=None;
            let desired=if let Some((final_world,point))=destination {
                if at_final {Some(point)} else {
                    let next_id=if world.interior.is_some(){resident.def.world_id.as_str()}else{final_world.id.as_str()};
                    let door=world.pois.iter().find(|p|p.kind=="door"&&p.target_world.as_deref()==Some(next_id)&&super::world_registry::ACTIVE_GATES.contains(&(world.id.as_str(),p.id.as_str())));
                    if let Some(p)=door {
                        if let (Some(target),Some(spawn))=(worlds.get(next_id),p.target_spawn){
                            if !target.blocked(spawn[0],spawn[1]) {transition=Some((target,spawn,[p.x,p.y]));}
                        }
                        Some([p.x,p.y])
                    } else {None}
                }
            } else {None};
            resident.tick(world,grid,goal,desired,!at_final,dt);
            if dt>0. {
                if let Some((target,spawn,door))=transition {
                    if resident.arrived()&&distance(resident.pos,door)<=TALK_RANGE {
                        resident.current_world_id=target.id.clone();resident.indoors=target.interior.is_some();
                        resident.pos=spawn;resident.destination=None;resident.route.clear();resident.retry=0.;
                    }
                }
            }
            if town {resident.life_tick(&mut self.life,dt,at_final);}
            else {
                resident.set_task(if !resident.arrived() {Task::Traveling}else{match goal {
                    Goal::Home=>Task::Sleeping,Goal::Rest=>Task::Resting,Goal::Market|Goal::Meal=>Task::VisitingMarket,
                    Goal::Work=>if resident.def.life.job==Job::Guard{Task::Guarding}else{Task::TendingHerbs},
                    Goal::Apothecary|Goal::Remedy=>Task::Resting
                }});
            }
        }
        // Dependents are not independent route agents; location is the actual
        // caregiver position. Meal consumption uses the same household ledger.
        for (id, caregiver_id) in dependents {
            let caregiver = &self.residents[&caregiver_id];
            let pos = caregiver.pos;
            let facing = caregiver.facing.clone();
            let household = caregiver.def.life.household_id.clone();
            let goal = caregiver.goal;
            let current_world_id=caregiver.current_world_id.clone();
            let indoors=caregiver.indoors;
            let arrived=caregiver.arrived()&&goal.is_some_and(|g|route_scene(caregiver,g,worlds).is_some_and(|(w,_)|w.id==current_world_id));
            let child = self.residents.get_mut(&id).expect("registered dependent");
            child.pos = pos;
            child.current_world_id=current_world_id;
            child.indoors=indoors;
            child.facing = facing;
            child.route.clear();
            child.goal = None;
            child.activity = "dependent".into();
            child.set_task(Task::Dependent);
            if dt > 0. {
                child.hunger = (child.hunger + 0.20 * dt).min(100.);
            }
            let feed = dt > 0.
                && arrived
                && child.hunger >= 45.
                && match goal {
                    Some(Goal::Home) => self.life.eat_home(&household),
                    Some(Goal::Meal) => self.life.eat_market(),
                    _ => false,
                };
            if feed {
                child.hunger = (child.hunger - 60.).max(0.);
                self.residents
                    .get_mut(&caregiver_id)
                    .unwrap()
                    .set_task(Task::Feeding);
            }
        }
    }
    pub fn life_view(&self) -> VillageLifeView {
        VillageLifeView {
            economy: self.life.clone(),
            households: self
                .household_defs
                .iter()
                .map(|h| HouseholdView {
                    id: h.id.clone(),
                    world_id: h.world_id.clone(),
                    home_building_id: h.home_building_id.clone(),
                    members: h.members.clone(),
                    pantry_meals: self.life.pantry(&h.id),
                })
                .collect(),
            crop_lot_id: self.crop_lot_id.clone(),
            market_lot_id:self.market_lot_id.clone(),
            herb_lot_id:"farm_herbs".to_owned(),
            residents:self.residents.values().map(Resident::view).collect(),
        }
    }
    pub fn snapshot(&self, world_id: &str) -> Vec<NpcView> {
        self.residents
            .values()
            .filter(|n| n.current_world_id == world_id)
            .map(Resident::view)
            .collect()
    }
    pub fn save(&self) -> NpcSave {
        NpcSave {
            elapsed: self.elapsed,
            residents: self
                .residents
                .iter()
                .map(|(id, n)| {
                    (
                        id.clone(),
                        ResidentSave {
                            x: n.pos[0],
                            y: n.pos[1],
                            energy: n.energy,
                            goal: n.goal,
                            hunger: n.hunger,
                            carried_grain: n.carried_grain,
                            carried_meals: n.carried_meals,
                            task: n.task,
                            work_progress: n.work_progress,
                            current_world_id:Some(n.current_world_id.clone()),
                            carried_herbs:n.carried_herbs,
                            facing:Some(n.facing.clone()),
                        },
                    )
                })
                .collect(),
            life: Some(self.life.clone()),
        }
    }
    pub(super) fn identity(&self, id: &str) -> Option<(&str, &str)> {
        self.residents
            .get(id)
            .map(|n| (n.def.name.as_str(), n.current_world_id.as_str()))
    }
    pub(super) fn require_near(
        &self,
        world_id: &str,
        player: Point,
        id: &str,
    ) -> Result<(), String> {
        let npc = self
            .residents
            .get(id)
            .filter(|n| n.current_world_id == world_id)
            .ok_or("NPC không ở khu vực này.")?;
        if distance(player, npc.pos) > TALK_RANGE {
            return Err("Hãy đến gần NPC để tương tác.".into());
        }
        Ok(())
    }
    pub fn talk(&self, world_id: &str, player: Point, id: &str) -> Result<String, String> {
        self.require_near(world_id, player, id)?;
        let npc = &self.residents[id];
        let activity = match npc.activity.as_str() {
            "dependent" => "đang được người thân chăm sóc",
            "returning_home" => "đang về nhà",
            "sleeping" => "đang nghỉ tại nhà",
            "going_to_work" => "đang đến chỗ làm",
            "guarding" => "đang canh gác",
            "tending_herbs" => "đang chăm dược thảo",
            "cultivating" => "đang tu luyện",
            "working" => "đang làm việc",
            "blocked" => "đang tìm đường mới vì lối đi bị chặn",
            "going_to_market" => "đang đến chợ",
            "visiting_market" => "đang ghé chợ",
            "going_to_rest" => "đang đến chỗ nghỉ",
            _ => "đang nghỉ ngơi",
        };
        Ok(format!(
            "{} {}. Thể lực {:.0}/100.",
            npc.def.name, activity, npc.energy
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::{Command, FIELD_ID, Game, SaveData, TOWN_ID};
    #[test]
    fn actual_field_curved_trails_are_preferred_by_weighted_nav() {
        let field=World::load_id(FIELD_ID).unwrap();
        assert_eq!(field.npc_walk_cost(72.,416.),1);
        assert_eq!(field.npc_walk_cost(110.,620.),2);
        assert_eq!(field.npc_walk_cost(200.,140.),3);
        let grid=NavGrid::new(&field);
        let start=[72.,416.];
        let goal=[350.,232.];
        let route=grid.route(&field,start,goal).expect("actual forest path");
        assert!(!route.is_empty());
        assert!(route.iter().filter(|p|field.npc_walk_cost(p[0],p[1])==1).count()>5,"actual A* route follows authored trail coverage rather than direct-line shortcut");
        let mut prev=start;
        for p in route {assert!(segment_clear(&field,prev,p));prev=p;}
    }

    #[test]
    fn all_authored_village_job_and_home_anchors_reachable() {
        let world=World::load();
        let grid=NavGrid::new(&world);
        let definitions:Vec<Definition>=serde_json::from_str(include_str!("../content/npcs.json")).unwrap();
        for d in definitions.iter().filter(|d|d.world_id==world.id) {
            let home=d.home.position(&world).unwrap();
            for (name,a) in [("home",&d.home),("work",&d.work),("market",&d.market),("rest",&d.rest)] {
                let p=a.position(&world).unwrap();
                assert!(!world.blocked(p[0],p[1]),"{} {} anchor blocked at {:?}",d.id,name,p);
                assert!(distance(home,p)<0.5||grid.route(&world,home,p).is_some(),"{} {} unreachable",d.id,name);
            }
        }
    }
    #[test]
    fn residents_move_through_actual_collisions_and_choose_different_goals() {
        let mut g=Game::new(World::load(),None);
        assert_eq!(g.npc_sim.snapshot(TOWN_ID).len(),8);
        assert_eq!(g.npc_sim.snapshot(FIELD_ID).len(),2);
        let mut observed_activities=BTreeMap::<String,usize>::new();
        let mut entered=std::collections::BTreeSet::new();
        let mut exited=std::collections::BTreeSet::new();
        let mut blocked_runs=BTreeMap::<String,u32>::new();
        let mut max_blocked=0;
        // A full day at the real production cadence. All zones, including indoor rooms.
        for tick in 0..5000 {
            let before=g.npc_sim.life_view().residents;
            g.tick(0.05);
            let after=g.npc_sim.life_view().residents;
            assert_eq!(before.len(),13);assert_eq!(after.len(),13);
            for (prev,next) in before.iter().zip(after.iter()) {
                assert_eq!(prev.id,next.id);
                let world=&g.worlds[&next.world_id];
                assert!(!world.blocked(next.x,next.y),"blocked {} at {:?} in {} tick {}",next.id,[next.x,next.y],next.world_id,tick);
                assert_eq!(next.indoors,world.interior.is_some());
                if prev.world_id==next.world_id {
                    assert!(distance([prev.x,prev.y],[next.x,next.y])<=3.05,"same-scene NPC teleport");
                    assert!(segment_clear(world,[prev.x,prev.y],[next.x,next.y]));
                } else {
                    let source=&g.worlds[&prev.world_id];
                    let door=source.pois.iter().find(|p|p.kind=="door"&&p.target_world.as_deref()==Some(next.world_id.as_str())).expect("actual paired door transition");
                    assert!(distance([prev.x,prev.y],[door.x,door.y])<=TALK_RANGE+3.05,"NPC must approach actual door before transition");
                    assert_eq!([next.x,next.y],door.target_spawn.unwrap(),"arrival must be authored paired spawn");
                    if next.indoors {entered.insert(next.id.clone());} else {exited.insert(next.id.clone());}
                }
                let current=g.npc_sim.snapshot(&next.world_id);
                assert_eq!(current.iter().filter(|p|p.id==next.id).count(),1);
                *observed_activities.entry(next.activity.clone()).or_default()+=1;
                let blocked=blocked_runs.entry(next.id.clone()).or_default();
                if next.activity=="blocked" {*blocked+=1;max_blocked=max_blocked.max(*blocked);}else{*blocked=0;}
            }
            let infant=after.iter().find(|n|n.id=="town_chau_nam").unwrap();
            let mother=after.iter().find(|n|n.id=="town_moc_nhi").unwrap();
            assert_eq!((&infant.world_id,infant.x,infant.y),(&mother.world_id,mother.x,mother.y));
        }
        assert!(g.npc_sim.day()>1);
        assert!(max_blocked<40,"persistent 20Hz blockage: {} ticks",max_blocked);
        assert!(entered.contains("tay_bac_watchman"),"new guard enters authored room");
        assert!(exited.contains("tay_bac_watchman"),"new guard exits authored room");
        for id in ["thanh_ha_guard","thanh_ha_herbalist"]{assert!(entered.contains(id)&&exited.contains(id),"Thanh Hà resident must use reciprocal doors: {id}");}
        assert!(entered.len()>=7,"actual indoor entries {:?}",entered);
        assert!(exited.len()>=6,"actual indoor exits {:?}",exited);
        for a in ["guarding","tending_herbs","sleeping","resting"]{assert!(observed_activities.contains_key(a),"missing {a}");}
        eprintln!("20Hz real NPC door entries {:?}, exits {:?}",entered,exited);
    }

    #[test]
    fn household_economy_is_actual_bounded_and_persistent() {
        let mut game=Game::new(World::load(),None);
        let initial=game.snapshot().village_life.economy;
        let initial_grain=initial.crop_ready as u64+initial.market_grain as u64;
        let initial_herbs=initial.herb_ready as u64;
        let initial_remedies=initial.remedies as u64;
        let initial_meals=initial.market_meals as u64+initial.pantries.values().map(|&v|v as u64).sum::<u64>();
        let mut seen=std::collections::BTreeSet::new();
        for _ in 0..10000 {
            game.tick(0.05);
            let s=game.snapshot();
            let life=&s.village_life.economy;
            let residents=&s.village_life.residents;
            let infant=residents.iter().find(|n|n.id=="town_chau_nam").unwrap();
            let caregiver=residents.iter().find(|n|n.id=="town_moc_nhi").unwrap();
            assert_eq!((&infant.world_id,infant.x,infant.y),(&caregiver.world_id,caregiver.x,caregiver.y));
            assert_eq!(infant.carried_by.as_deref(),Some(caregiver.id.as_str()));
            let carried_grain=residents.iter().map(|n|n.carried_grain as u64).sum::<u64>();
            let carried_meals=residents.iter().map(|n|n.carried_meals as u64).sum::<u64>();
            assert_eq!(life.crop_ready as u64+life.market_grain as u64+carried_grain+life.grain_cooked,initial_grain+life.crop_produced);
            assert_eq!(life.market_meals as u64+carried_meals+life.pantries.values().map(|&v|v as u64).sum::<u64>()+life.meals_eaten,initial_meals+life.grain_cooked*2);
            let carried_herbs=residents.iter().map(|n|n.carried_herbs as u64).sum::<u64>();
            assert_eq!(life.herb_ready as u64+carried_herbs+life.herbs_processed,initial_herbs+life.herbs_grown);
            assert_eq!(life.remedies as u64+life.remedies_taken,initial_remedies+life.herbs_processed);
            assert!(life.crop_ready<=life::CROP_MAX && life.market_grain<=life::GRAIN_MAX && life.market_meals<=life::MEAL_MAX);
            for n in residents {assert!(n.hunger>=0.&&n.hunger<=100.);seen.insert(format!("{:?}",n.task));}
        }
        let before=game.snapshot();
        let e=&before.village_life.economy;
        eprintln!("Life after real day cycles: harvest {}, delivered {}, cooked {}, eaten {}, grown {}, tasks {:?}",e.grain_harvested,e.grain_delivered,e.grain_cooked,e.meals_eaten,e.crop_produced,seen);
        assert!(e.crop_produced>0 && e.grain_harvested>0 && e.grain_delivered>0 && e.grain_cooked>0 && e.meals_eaten>0);
        assert!(seen.contains("Learning") && seen.contains("Playing"));
        eprintln!("Actual apothecary: grown {}, harvested {}, processed {}, taken {}",e.herbs_grown,e.herbs_harvested,e.herbs_processed,e.remedies_taken);
        assert!(e.herbs_harvested>0 && e.herbs_processed>0 && e.remedies_taken>0,"actual material production & consumption must happen");
        let save:SaveData=serde_json::from_str(&serde_json::to_string(&game.save_data()).unwrap()).unwrap();
        let after=Game::new(World::load(),Some(save)).snapshot();
        assert_eq!(serde_json::to_value(&after.village_life.economy).unwrap(),serde_json::to_value(&before.village_life.economy).unwrap());
        for (a,b) in before.village_life.residents.iter().zip(after.village_life.residents) {
            assert_eq!((&a.world_id,a.x,a.y,a.hunger,a.energy,a.carried_grain,a.carried_meals,a.carried_herbs,&a.facing),(&b.world_id,b.x,b.y,b.hunger,b.energy,b.carried_grain,b.carried_meals,b.carried_herbs,&b.facing));
        }
    }

    #[test]
    fn real_game_npc_talk_and_persisted_clock_residents() {
        let mut g = Game::new(World::load(), None);
        let target = g.snapshot().npcs.into_iter().find(|n|n.id=="town_chau_son").unwrap();
        assert!(
            g.command(Command::TalkNpc {
                npc_id: "unknown".into()
            })
            .is_err()
        );
        assert!(
            g.command(Command::TalkNpc {
                npc_id: "field_ly_ve".into()
            })
            .is_err()
        );
        assert!(
            g.command(Command::TalkNpc {
                npc_id: target.id.clone()
            })
            .is_err()
        );
        // Start from actual spawn, walk to the NPC using the collision grid
        // and standard movement intents; no fabricated NPC data or positions.
        let grid = NavGrid::new(&g.world);
        let route = grid
            .route(&g.world, [g.player.x, g.player.y], [target.x, target.y])
            .unwrap();
        // While walking the resident may be moving, so use repeated route replanning.
        let _ = route;
        for _ in 0..250 {
            let current = g
                .snapshot()
                .npcs
                .iter()
                .find(|n| n.id == target.id)
                .unwrap()
                .clone();
            let p = [g.player.x, g.player.y];
            let goal = [current.x, current.y];
            if distance(p, goal) <= 30. {
                let result = g.command(Command::TalkNpc {
                    npc_id: target.id.clone(),
                });
                assert!(result.is_ok());
                assert!(g.snapshot().last_message.contains(&target.name));
                let saved: SaveData =
                    serde_json::from_str(&serde_json::to_string(&g.save_data()).unwrap()).unwrap();
                let original = g.snapshot();
                let restored = Game::new(World::load(), Some(saved)).snapshot();
                assert_eq!(restored.world_hour, original.world_hour);
                for (a, b) in restored.npcs.iter().zip(original.npcs.iter()) {
                    assert_eq!(a.id, b.id);
                    assert_eq!((a.x, a.y, a.energy), (b.x, b.y, b.energy));
                }
                return;
            }
            let next = grid.route(&g.world, p, goal).expect("resident reachable")[0];
            let dx = next[0] - p[0];
            let dy = next[1] - p[1];
            g.command(Command::Input { dx, dy ,sprint:false}).unwrap();
            g.tick(0.1_f32.min(distance(p, next) / 92.));
        }
        panic!("player must be able to catch an NPC")
    }
}
