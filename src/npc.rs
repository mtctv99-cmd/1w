//! Data-driven resident simulation. Uses precisely the same collision query as
//! players and MOBs. No LLM calls, client-trusted coordinates, or NPC loot.
use super::World;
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
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
enum Goal {
    Home,
    Work,
    Market,
    Rest,
}
impl Goal {
    fn anchor(self, def: &Definition) -> &Anchor {
        match self {
            Self::Home => &def.home,
            Self::Work => &def.work,
            Self::Market => &def.market,
            Self::Rest => &def.rest,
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
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct ResidentSave {
    x: f32,
    y: f32,
    energy: f32,
    #[serde(default)]
    goal: Option<Goal>,
}
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct NpcSave {
    #[serde(default)]
    elapsed: f64,
    #[serde(default)]
    residents: BTreeMap<String, ResidentSave>,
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
}

#[derive(Debug)]
struct NavGrid {
    cols: usize,
    rows: usize,
    walkable: Vec<bool>,
}
fn distance(a: Point, b: Point) -> f32 {
    (a[0] - b[0]).hypot(a[1] - b[1])
}
fn segment_clear(world: &World, a: Point, b: Point) -> bool {
    let count = (distance(a, b) / 2.).ceil().max(1.) as usize;
    (0..=count).all(|i| {
        let t = i as f32 / count as f32;
        !world.blocked(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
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
        };
        result.walkable = (0..cols * rows)
            .map(|i| {
                let p = result.center(i);
                !world.blocked(p[0], p[1])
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
        if segment_clear(world, start, goal) {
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
            while best + 1 < reverse.len() && segment_clear(world, current, reverse[best + 1]) {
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
}
impl Resident {
    fn new(
        def: Definition,
        world: &World,
        grid: &NavGrid,
        save: Option<&ResidentSave>,
    ) -> Option<Self> {
        let initial = grid.accessible(world, def.home.position(world)?)?;
        let (pos, energy) = save
            .filter(|s| !world.blocked(s.x, s.y))
            .map(|s| {
                (
                    [s.x, s.y],
                    if s.energy.is_finite() {
                        s.energy.clamp(0., 100.)
                    } else {
                        100.
                    },
                )
            })
            .unwrap_or((initial, 90.));
        Some(Self {
            def,
            pos,
            energy,
            facing: "down".into(),
            goal: save.and_then(|s| s.goal),
            destination: None,
            route: VecDeque::new(),
            retry: 0.,
            activity: "resting".into(),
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
    fn tick(&mut self, world: &World, grid: &NavGrid, hour: f32, dt: f32) {
        let goal = self.choose_goal(hour);
        self.retry = (self.retry - dt).max(0.);
        if self.goal != Some(goal) || (self.route.is_empty() && self.retry <= 0.) {
            let changed = self.goal != Some(goal);
            self.goal = Some(goal);
            self.destination = goal
                .anchor(&self.def)
                .position(world)
                .and_then(|p| grid.accessible(world, p));
            self.route = self
                .destination
                .filter(|p| distance(*p, self.pos) > 0.3)
                .and_then(|p| grid.route(world, self.pos, p))
                .unwrap_or_default();
            self.retry = if changed { 2. } else { 5. };
        }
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
        let moving = moved || !self.route.is_empty();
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
        }
    }
}

#[derive(Debug)]
pub struct NpcSimulation {
    elapsed: f64,
    residents: BTreeMap<String, Resident>,
    grids: BTreeMap<String, NavGrid>,
}
impl NpcSimulation {
    pub fn new(worlds: &BTreeMap<String, World>, saved: NpcSave) -> Self {
        let definitions: Vec<Definition> =
            serde_json::from_str(include_str!("../content/npcs.json"))
                .expect("valid NPC schedule content");
        let grids: BTreeMap<_, _> = worlds
            .iter()
            .map(|(id, w)| (id.clone(), NavGrid::new(w)))
            .collect();
        let mut residents = BTreeMap::new();
        for def in definitions {
            if let (Some(world), Some(grid)) = (worlds.get(&def.world_id), grids.get(&def.world_id))
            {
                let id = def.id.clone();
                if let Some(npc) = Resident::new(def, world, grid, saved.residents.get(&id)) {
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
        for resident in self.residents.values_mut() {
            if let (Some(world), Some(grid)) = (
                worlds.get(&resident.def.world_id),
                self.grids.get(&resident.def.world_id),
            ) {
                resident.tick(world, grid, hour, dt);
            }
        }
    }
    pub fn snapshot(&self, world_id: &str) -> Vec<NpcView> {
        self.residents
            .values()
            .filter(|n| n.def.world_id == world_id)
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
                        },
                    )
                })
                .collect(),
        }
    }
    pub(super) fn identity(&self, id: &str) -> Option<(&str, &str)> {
        self.residents
            .get(id)
            .map(|n| (n.def.name.as_str(), n.def.world_id.as_str()))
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
            .filter(|n| n.def.world_id == world_id)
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
    fn residents_move_through_actual_collisions_and_choose_different_goals() {
        let mut g = Game::new(World::load(), None);
        let field = World::load_id(FIELD_ID).unwrap();
        let baseline = g.npc_sim.snapshot(TOWN_ID);
        let field_baseline = g.npc_sim.snapshot(FIELD_ID);
        assert_eq!(baseline.len(), 4);
        assert_eq!(field_baseline.len(), 2);
        let mut observed_activities = BTreeMap::<String, usize>::new();
        // Check every tick for a full game day, incl. NPCs in inactive zone.
        for tick in 0..1250 {
            let prev_town = g.npc_sim.snapshot(TOWN_ID);
            let prev_field = g.npc_sim.snapshot(FIELD_ID);
            g.tick(0.2);
            for (world, before, after) in [
                (&g.world, prev_town, g.npc_sim.snapshot(TOWN_ID)),
                (&field, prev_field, g.npc_sim.snapshot(FIELD_ID)),
            ] {
                for (prev, next) in before.iter().zip(after) {
                    assert_eq!(prev.id, next.id);
                    assert!(
                        !world.blocked(next.x, next.y),
                        "blocked {} at ({}, {}) tick {}",
                        next.id,
                        next.x,
                        next.y,
                        tick
                    );
                    assert!(
                        distance([prev.x, prev.y], [next.x, next.y]) <= 12.05,
                        "NPC teleported"
                    );
                    assert!(segment_clear(world, [prev.x, prev.y], [next.x, next.y]));
                    *observed_activities
                        .entry(next.activity.clone())
                        .or_default() += 1;
                }
            }
        }
        assert!(g.npc_sim.day() > 1);
        assert!(observed_activities.contains_key("guarding"));
        assert!(observed_activities.contains_key("tending_herbs"));
        assert!(observed_activities.contains_key("visiting_market"));
        assert!(observed_activities.contains_key("sleeping"));
        assert!(observed_activities.contains_key("resting"));
    }

    #[test]
    fn real_game_npc_talk_and_persisted_clock_residents() {
        let mut g = Game::new(World::load(), None);
        let target = g.snapshot().npcs[0].clone();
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
            g.command(Command::Input { dx, dy }).unwrap();
            g.tick(0.1_f32.min(distance(p, next) / 92.));
        }
        panic!("player must be able to catch an NPC")
    }
}
