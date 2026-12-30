use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
#[path = "npc.rs"]
mod npc;
#[path = "npc_quests.rs"]
mod npc_quests;
#[path = "world_registry.rs"]
mod world_registry;
#[path = "chunks.rs"]
mod chunks;
#[path="exterior.rs"]
mod exterior;
#[path="landscape.rs"]
mod landscape;
use npc_quests::{NpcQuestView, QuestBook, QuestProgress, QuestStatus};

pub const MAX_HP: f32 = 100.0;
pub const MAX_QI: f32 = 100.0;
pub const MAX_STAMINA: f32 = 100.0;
pub const TOWN_ID: &str = "thanh_khe_thon";
pub const FIELD_ID: &str = "thanh_khe_ngoai_vuc";

fn default_world_id() -> String {
    TOWN_ID.to_owned()
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct River {
    pub x: f32,
    pub width: f32,
    pub bridges: Vec<[f32; 2]>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Building {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PathArea {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub kind: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Poi {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub x: f32,
    pub y: f32,
    pub description: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub target_world: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub target_spawn: Option<[f32; 2]>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub habitat_lot_id: Option<String>,
    #[serde(default,skip_serializing_if="Option::is_none")] pub fixture:Option<bool>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MobDef {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub x: f32,
    pub y: f32,
    pub max_hp: f32,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Decor {
    pub id: String,
    pub kind: String,
    pub x: f32,
    pub y: f32,
    pub radius: f32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub art_width: Option<f32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub block_size: Option<[f32;2]>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VillageRoad {
    pub id: String,
    pub width: f32,
    pub kind: String,
    pub points: Vec<[f32; 2]>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VillageLot {
    pub id: String,
    pub bounds: [f32; 4],
    pub kind: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub surface: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub habitat: Option<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VillageDistrict {
    pub id: String,
    pub name: String,
    pub bounds: [f32; 4],
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RiverSource {
    pub id: String,
    pub bounds: [f32; 4],
    pub flow: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VillageRiverBasin {
    pub macro_basin: String, pub width: f32, pub outflow: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VillageTerrain {
    pub river_source: RiverSource,
    pub west_river: VillageRiverBasin,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VillageEconomySites {
    pub crop_lot_id:String,
    pub market_lot_id:String,
    pub farmer_id:String,
    pub cook_id:String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VillageDesign {
    pub status: String,
    pub layout_revision: String,
    pub road_graph: Vec<VillageRoad>,
    pub terrain: VillageTerrain,
    pub lots: Vec<VillageLot>,
    pub districts: Vec<VillageDistrict>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub economy_sites: Option<VillageEconomySites>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InteriorFloor {
    pub parent_zone_id: String,
    pub building_id: String,
    pub floor: u8,
    pub floor_bounds: [f32; 4],
    pub access: String,
    #[serde(default,skip_serializing_if="BTreeMap::is_empty")]
    pub resident_anchors:BTreeMap<String,[f32;2]>,
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub household_anchor:Option<[f32;2]>,
    #[serde(default,skip_serializing_if="Option::is_none")] pub work_anchor:Option<[f32;2]>,
    #[serde(default,skip_serializing_if="Option::is_none")] pub customer_anchor:Option<[f32;2]>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct World {
    pub id: String,
    pub name: String,
    pub macro_position: [u32; 2],
    pub width: f32,
    pub height: f32,
    pub tile_size: u32,
    pub spawn: [f32; 2],
    pub river: River,
    pub buildings: Vec<Building>,
    pub paths: Vec<PathArea>,
    pub trees: Vec<[f32; 2]>,
    #[serde(default)]
    pub props: Vec<Decor>,
    pub pois: Vec<Poi>,
    pub mobs: Vec<MobDef>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub design: Option<VillageDesign>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub interior: Option<InteriorFloor>,
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub landscape: Option<landscape::FieldLandscape>,
}
impl World {
    pub fn load() -> Self {
        Self::load_id(TOWN_ID).expect("town content exists")
    }
    pub fn load_id(id: &str) -> Option<Self> {
        let json = world_registry::ACTIVE_WORLDS
            .iter()
            .find_map(|(key, json)| (*key == id).then_some(*json))?;
        let world: Self = serde_json::from_str(json).expect("valid world content");
        assert_eq!(world.id, id, "world content ID must match registry");
        world.validate_habitats();
        world.validate_interior();
        if let Some(landscape)=&world.landscape {landscape.validate(&world);}
        Some(world)
    }
    fn validate_interior(&self) {
        let Some(floor)=&self.interior else{return};
        assert!(!self.blocked(self.spawn[0],self.spawn[1]),"interior {} entry spawn blocked",self.id);
        for p in &self.pois {assert!(!self.blocked(p.x,p.y),"interior {} POI {} blocked",self.id,p.id);}
        for (id,p) in &floor.resident_anchors {assert!(!self.blocked(p[0],p[1]),"interior {} resident {} blocked",self.id,id);}
        for p in [floor.household_anchor,floor.work_anchor,floor.customer_anchor].into_iter().flatten(){
            assert!(!self.blocked(p[0],p[1]),"interior {} anchor blocked {:?}",self.id,p);
        }
    }
    // Local habitat placement is authoritative, not an independently painted map.
    pub fn validate_habitats(&self) {
        let Some(design)=&self.design else{return};
        if design.economy_sites.is_none(){return} // Backward-compatible authored maps.
        let contains=|bounds:[f32;4],x:f32,y:f32| x>=bounds[0]&&y>=bounds[1]&&x<=bounds[0]+bounds[2]&&y<=bounds[1]+bounds[3];
        for p in self.pois.iter().filter(|p| p.kind=="herb"||p.kind=="ore") {
            let id=p.habitat_lot_id.as_ref().expect("resource requires a habitat lot");
            let lot=design.lots.iter().find(|l|&l.id==id).expect("resource habitat lot exists");
            assert!(contains(lot.bounds,p.x,p.y),"resource {} outside habitat {}",p.id,id);
            assert!(!self.blocked(p.x,p.y),"resource {} collision",p.id);
            match p.kind.as_str(){
                "ore"=>{
                    assert_eq!(lot.kind,"ridge");
                    assert_eq!(lot.habitat.as_deref(),Some("rocky_outcrop"));
                    assert!(self.props.iter().any(|d|d.kind=="rock"&&distance(p.x,p.y,d.x,d.y)<48.&&contains(lot.bounds,d.x,d.y)),"ore must appear among rocks")
                }
                "herb"=>{
                    assert_eq!(lot.kind,"herb_garden");
                    match lot.habitat.as_deref(){
                        Some("riparian_herbs")=>assert!(p.x<self.river.x || p.x>self.river.x+self.river.width),
                        Some("woodland_herbs")=>assert!(self.props.iter().any(|d|matches!(d.kind.as_str(),"tree"|"pine"|"bamboo")&&distance(p.x,p.y,d.x,d.y)<56.)),
                        Some("cultivated_herb_bed")=>assert_eq!(lot.surface.as_deref(),Some("herbs")),
                        _=>panic!("invalid herb habitat {}",p.id)
                    }
                }
                _=>unreachable!()
            }
        }
    }
    pub fn blocked(&self, x: f32, y: f32) -> bool {
        let r = 5.;
        if !x.is_finite()
            || !y.is_finite()
            || x < r
            || y < r
            || x > self.width - r
            || y > self.height - r
        {
            return true;
        }
        if let Some(floor) = &self.interior {
            let [fx,fy,fw,fh] = floor.floor_bounds;
            if x-r < fx || x+r > fx+fw || y-r < fy || y+r > fy+fh { return true; }
        }
        self.blocked_geometry(x,y)
    }
    pub(super) fn blocked_geometry(&self,x:f32,y:f32)->bool {
        let r=5.;
        if !x.is_finite() || !y.is_finite(){return true}
        if x + r > self.river.x
            && x - r < self.river.x + self.river.width
            && !self
                .river
                .bridges
                .iter()
                .any(|b| y - r > b[0] && y + r < b[1])
        {
            return true;
        }
        if self.buildings.iter().any(|b| {
            x + r > b.x + 5.
                && x - r < b.x + b.w - 5.
                && y + r > b.y + 20.
                && y - r < b.y + b.h + 2.
        }) {
            return true;
        }
        self.trees
            .iter()
            .any(|t| distance(x, y, t[0], t[1] + 9.) < 9.)
            || self
                .props
                .iter()
                .any(|p| {
                    if let Some([w,h]) = p.block_size {
                        (x-p.x).abs() < w/2. + r && (y-p.y).abs() < h/2. + r
                    } else {
                        p.radius > 0. && distance(x, y, p.x, p.y) < p.radius + 3.
                    }
                })
    }
    pub fn npc_walk_cost(&self, x: f32, y: f32) -> u32 {
        let Some(design) = &self.design else { return 1; };
        if self.paths.iter().any(|p| x >= p.x && x <= p.x+p.w && y >= p.y && y <= p.y+p.h) {
            return 1;
        }
        if design.lots.iter().any(|p| {
            let [lx,ly,lw,lh] = p.bounds;
            matches!(p.kind.as_str(), "crop" | "orchard" | "ridge") && x >= lx && x <= lx+lw && y >= ly && y <= ly+lh
        }) { return 6; }
        3
    }
    pub fn nearby(&self, x: f32, y: f32, kind: Option<&str>, range: f32) -> Option<&Poi> {
        self.pois
            .iter()
            .filter(|p| kind.is_none_or(|k| p.kind == k) && distance(x, y, p.x, p.y) <= range)
            .min_by(|a, b| distance(x, y, a.x, a.y).total_cmp(&distance(x, y, b.x, b.y)))
    }
}
pub fn distance(x: f32, y: f32, a: f32, b: f32) -> f32 {
    (x - a).hypot(y - b)
}
fn finite(v: f32) -> f32 {
    if v.is_finite() { v } else { 0. }
}
fn norm(x: f32, y: f32) -> (f32, f32) {
    let (x, y) = (finite(x), finite(y));
    let n = x.hypot(y);
    if n > 0.001 { (x / n, y / n) } else { (0., 0.) }
}
fn dir(x: f32, y: f32) -> String {
    if x.abs() > y.abs() {
        if x < 0. { "left" } else { "right" }
    } else if y < 0. {
        "up"
    } else {
        "down"
    }
    .into()
}
const MAX_WEAPON_RANK: u8 = 3;
const WEAPONS: &[&str] = &["sword", "blade", "fan", "seal"];
const LEARNABLE_SKILLS: &[&str] = &["q", "e", "r", "x"];
const PROFESSIONS: &[&str] = &["herbalism", "mining", "alchemy", "smithing", "commerce"];

fn default_weapon() -> String {
    "sword".into()
}
fn default_learned_skills() -> Vec<String> {
    vec!["q".into(), "e".into()]
}
fn weapon_name(id: &str) -> &'static str {
    match id {
        "sword" => "Thanh Phong Kiếm",
        "blade" => "Trảm Phong Đao",
        "fan" => "Linh Vũ Phiến",
        "seal" => "Huyền Linh Ấn",
        _ => "Vũ khí",
    }
}

#[derive(Debug, Clone, Copy)]
struct AttackSpec {
    skill_id: &'static str,
    effect: &'static str,
    cooldown: &'static str,
    cost: f32,
    recovery: f32,
    range: f32,
    damage: f32,
    cone: f32,
    ttl: f32,
    mastery_gain: u32,
    weapon_bound: bool,
    radial: bool,
}
impl AttackSpec {
    fn weapon_attack(weapon: &str, q: bool) -> Option<Self> {
        // Distinct equipment is balanced with power/angle/range/cost tradeoffs.
        // All four can cast both slots; no character class is involved.
        let (effect, cost, range, damage, cone) = match (weapon, q) {
            ("sword", false) => ("strike", 4., 48., 15., 0.4),
            ("sword", true) => ("slash", 13., 128., 29., 0.8),
            ("blade", false) => ("blade_slash", 4., 42., 18., 0.18),
            ("blade", true) => ("blade_slash", 13., 102., 34., 0.25),
            ("fan", false) => ("fan_wave", 5., 82., 11., 0.88),
            ("fan", true) => ("fan_wave", 13., 150., 24., 0.55),
            ("seal", false) => ("seal_strike", 6., 96., 13., 0.96),
            ("seal", true) => ("seal_strike", 14., 166., 27., 0.96),
            _ => return None,
        };
        Some(Self {
            skill_id: if q { "q" } else { "strike" },
            effect,
            cooldown: if q { "slash" } else { "strike" },
            cost,
            recovery: if q { 1.4 } else { 0.34 },
            range,
            damage,
            cone,
            ttl: if q { 0.32 } else { 0.22 },
            mastery_gain: if q { 3 } else { 2 },
            weapon_bound: true,
            radial: false,
        })
    }
    fn universal(skill_id: &str) -> Option<Self> {
        match skill_id {
            "r" => Some(Self {
                skill_id: "r",
                effect: "burst",
                cooldown: "burst",
                cost: 22.,
                recovery: 6.,
                range: 88.,
                damage: 20.,
                cone: -1.,
                ttl: 0.5,
                mastery_gain: 3,
                weapon_bound: false,
                radial: true,
            }),
            "x" => Some(Self {
                skill_id: "x",
                effect: "wind",
                cooldown: "wind",
                cost: 18.,
                recovery: 3.8,
                range: 155.,
                damage: 22.,
                cone: 0.9,
                ttl: 0.4,
                mastery_gain: 3,
                weapon_bound: false,
                radial: false,
            }),
            _ => None,
        }
    }
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Player {
    pub name: String,
    pub x: f32,
    pub y: f32,
    pub facing: String,
    pub hp: f32,
    pub qi: f32,
    pub stamina: f32,
    pub cultivation: f32,
    pub realm: u8,
    pub sword_xp: u32,
    pub roots: Vec<String>,
    pub aptitude: String,
    pub spirit_stones: u32,
    pub inventory: BTreeMap<String, u32>,
    pub sword_rank: u8,
    #[serde(default = "default_weapon")]
    pub equipped_weapon: String,
    #[serde(default)]
    pub weapons: BTreeMap<String, u8>,
    #[serde(default)]
    pub weapon_xp: BTreeMap<String, u32>,
    #[serde(default = "default_learned_skills")]
    pub learned_skills: Vec<String>,
    #[serde(default)]
    pub skill_mastery: BTreeMap<String, u32>,
    #[serde(default)]
    pub profession_xp: BTreeMap<String, u32>,
    pub meditating: bool,
    #[serde(default)]
    pub resting: bool,
    pub alive: bool,
}
impl Player {
    fn new(spawn: [f32; 2]) -> Self {
        Self {
            name: "Vân Du".into(),
            x: spawn[0],
            y: spawn[1],
            facing: "down".into(),
            hp: 100.,
            qi: 100.,
            stamina: 100.,
            cultivation: 0.,
            realm: 0,
            sword_xp: 0,
            roots: vec!["Kim".into(), "Thủy".into()],
            aptitude: "Ngộ tính sơ hiện".into(),
            spirit_stones: 12,
            inventory: BTreeMap::from([("herb".into(), 0), ("ore".into(), 0), ("pill".into(), 1)]),
            sword_rank: 1,
            equipped_weapon: default_weapon(),
            weapons: BTreeMap::from([("sword".into(), 1)]),
            weapon_xp: BTreeMap::from([("sword".into(), 0)]),
            learned_skills: default_learned_skills(),
            skill_mastery: BTreeMap::new(),
            profession_xp: BTreeMap::new(),
            meditating: false,
            resting: false,
            alive: true,
        }
    }
    fn restore_equipment(&mut self) {
        // Original Alpha saves only had sword_rank and sword_xp.
        self.weapons
            .retain(|id, rank| WEAPONS.contains(&id.as_str()) && *rank > 0);
        for rank in self.weapons.values_mut() {
            *rank = (*rank).min(MAX_WEAPON_RANK);
        }
        self.weapons
            .entry("sword".into())
            .or_insert(self.sword_rank.clamp(1, MAX_WEAPON_RANK));
        self.sword_rank = self.weapons["sword"];
        self.weapon_xp
            .retain(|id, _| WEAPONS.contains(&id.as_str()));
        self.weapon_xp
            .entry("sword".into())
            .or_insert(self.sword_xp);
        self.sword_xp = self.weapon_xp["sword"];
        if !self.weapons.contains_key(&self.equipped_weapon) {
            self.equipped_weapon = default_weapon();
        }
        self.learned_skills
            .retain(|id| LEARNABLE_SKILLS.contains(&id.as_str()));
        for base in default_learned_skills() {
            if !self.learned_skills.contains(&base) {
                self.learned_skills.push(base);
            }
        }
        self.learned_skills.sort();
        self.learned_skills.dedup();
        self.skill_mastery
            .retain(|id, _| id == "strike" || LEARNABLE_SKILLS.contains(&id.as_str()));
        self.profession_xp
            .retain(|id, _| PROFESSIONS.contains(&id.as_str()));
    }
    fn equipped_rank(&self) -> u8 {
        self.weapons
            .get(&self.equipped_weapon)
            .copied()
            .unwrap_or(1)
            .clamp(1, MAX_WEAPON_RANK)
    }
    fn weapon_mastery(&self) -> u32 {
        self.weapon_xp
            .get(&self.equipped_weapon)
            .copied()
            .unwrap_or(0)
    }
    fn add_skill_mastery(&mut self, id: &str, amount: u32) {
        let xp = self.skill_mastery.entry(id.into()).or_default();
        *xp = xp.saturating_add(amount);
    }
    fn add_weapon_mastery(&mut self, amount: u32) {
        let xp = self
            .weapon_xp
            .entry(self.equipped_weapon.clone())
            .or_default();
        *xp = xp.saturating_add(amount);
        if self.equipped_weapon == "sword" {
            self.sword_xp = *xp;
        }
    }
    fn add_profession_xp(&mut self, id: &str, amount: u32) {
        let xp = self.profession_xp.entry(id.into()).or_default();
        *xp = xp.saturating_add(amount);
    }
    pub fn realm_name(&self) -> &'static str {
        match self.realm {
            0 => "Phàm nhân",
            1 => "Luyện Khí",
            2 => "Trúc Cơ",
            _ => "Cảnh giới chưa mở",
        }
    }
    pub fn breakthrough_need(&self) -> f32 {
        match self.realm {
            0 => 40.,
            1 => 120.,
            _ => 120.,
        }
    }
    pub fn skill_rank(&self) -> u32 {
        1 + self.sword_xp / 20
    }
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Mob {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub x: f32,
    pub y: f32,
    pub hp: f32,
    pub max_hp: f32,
    pub respawn: f32,
    pub attack_cd: f32,
}
impl Mob {
    fn new(m: &MobDef) -> Self {
        Self {
            id: m.id.clone(),
            name: m.name.clone(),
            kind: m.kind.clone(),
            x: m.x,
            y: m.y,
            hp: m.max_hp,
            max_hp: m.max_hp,
            respawn: 0.,
            attack_cd: 0.,
        }
    }
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Effect {
    pub id: u64,
    pub kind: String,
    pub x: f32,
    pub y: f32,
    pub tx: f32,
    pub ty: f32,
    pub damage: f32,
    pub ttl: f32,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Log {
    pub id: u64,
    pub text: String,
    pub kind: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SaveData {
    pub player: Player,
    pub logs: Vec<Log>,
    pub next_id: u64,
    #[serde(default = "default_world_id")]
    pub world_id: String,
    #[serde(default)]
    pub zone_states: BTreeMap<String, ZoneState>,
    #[serde(default)]
    pub cooldowns: BTreeMap<String, f32>,
    #[serde(default)]
    pub npc_save: npc::NpcSave,
    #[serde(default)]
    pub quest_progress: QuestProgress,
}

// Save timers as remaining active simulation seconds (no offline resource gain).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ZoneState {
    pub mobs: Vec<Mob>,
    pub resource_timers: BTreeMap<String, f32>,
}
impl ZoneState {
    fn fresh(world: &World) -> Self {
        Self {
            mobs: world.mobs.iter().map(Mob::new).collect(),
            resource_timers: BTreeMap::new(),
        }
    }
    fn restore(world: &World, saved: Option<Self>) -> Self {
        let Some(mut saved) = saved else {
            return Self::fresh(world);
        };
        // Match stable content IDs against the current map version; new mobs still spawn.
        let mut mobs = vec![];
        for def in &world.mobs {
            let mut fresh = Mob::new(def);
            if let Some(prior) = saved
                .mobs
                .iter()
                .find(|mob| mob.id == def.id && mob.kind == def.kind)
            {
                fresh.hp = finite(prior.hp).clamp(0., def.max_hp);
                fresh.respawn = finite(prior.respawn).clamp(0., 9.);
                fresh.attack_cd = finite(prior.attack_cd).clamp(0., 1.2);
                if def.kind != "dummy" && !world.blocked(prior.x, prior.y) {
                    fresh.x = prior.x;
                    fresh.y = prior.y;
                }
            }
            mobs.push(fresh);
        }
        saved.resource_timers.retain(|id, seconds| {
            seconds.is_finite()
                && *seconds > 0.
                && *seconds <= 18.
                && world
                    .pois
                    .iter()
                    .any(|p| &p.id == id && matches!(p.kind.as_str(), "herb" | "ore"))
        });
        Self {
            mobs,
            resource_timers: saved.resource_timers,
        }
    }
    fn tick_inactive(&mut self, world: &World, dt: f32) {
        self.resource_timers.retain(|_, v| {
            *v = (*v - dt).max(0.);
            *v > 0.
        });
        for m in &mut self.mobs {
            m.attack_cd = (m.attack_cd - dt).max(0.);
            if m.hp <= 0. {
                m.respawn -= dt;
                if m.respawn <= 0. {
                    if let Some(def) = world.mobs.iter().find(|def| def.id == m.id) {
                        *m = Mob::new(def);
                    }
                }
            }
        }
    }
}
#[derive(Debug, Clone, Serialize)]
pub struct State {
    pub world_id: String,
    pub chunk_interest: chunks::ChunkInterest,
    pub exterior:Option<exterior::ExteriorView>,
    pub npcs: Vec<npc::NpcView>,
    pub village_life: npc::VillageLifeView,
    pub npc_quests: Vec<NpcQuestView>,
    pub world_hour: f32,
    pub world_day: u32,
    pub player: Player,
    pub mobs: Vec<Mob>,
    pub effects: Vec<Effect>,
    pub logs: Vec<Log>,
    pub cooldowns: BTreeMap<String, f32>,
    pub resource_timers: BTreeMap<String, f32>,
    pub realm_name: String,
    pub breakthrough_need: f32,
    pub skill_rank: u32,
    pub time: f32,
    pub last_message: String,
}
#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Command {
    Input {
        dx: f32,
        dy: f32,
    },
    Strike {
        x: f32,
        y: f32,
    },
    Skill {
        slot: String,
        x: f32,
        y: f32,
    },
    Dodge {
        dx: f32,
        dy: f32,
    },
    Interact,
    TalkNpc {
        npc_id: String,
    },
    AcceptQuest {
        quest_id: String,
    },
    TurnInQuest {
        quest_id: String,
    },
    #[serde(rename = "meditate")]
    Meditate {
        active: bool,
    },
    Breakthrough,
    Craft {
        recipe: String,
    },
    EquipWeapon {
        weapon: String,
    },
    LearnSkill {
        skill: String,
    },
    UseItem {
        item: String,
    },
    Trade {
        action: String,
    },
    Respawn,
    Save,
}
#[derive(Debug)]
pub struct Game {
    pub world: World,
    pub player: Player,
    pub mobs: Vec<Mob>,
    pub logs: Vec<Log>,
    pub effects: Vec<Effect>,
    pub cooldowns: BTreeMap<String, f32>,
    pub resource_timers: BTreeMap<String, f32>,
    pub time: f32,
    pub next_id: u64,
    pub last_message: String,
    movement: (f32, f32),
    input_age: f32,
    guard: f32,
    guard_mastery_awarded: bool,
    worlds: BTreeMap<String, World>,
    inactive_zones: BTreeMap<String, ZoneState>,
    npc_sim: npc::NpcSimulation,
    quests: QuestBook,
}
impl Game {
    pub fn new(world: World, save: Option<SaveData>) -> Self {
        let starting_id = world.id.clone();
        let mut worlds = BTreeMap::from([(starting_id.clone(), world)]);
        for &(id, _) in world_registry::ACTIVE_WORLDS {
            if !worlds.contains_key(id) {
                let world = World::load_id(id).expect("registered world");
                worlds.insert(world.id.clone(), world);
            }
        }
        let requested_id = save
            .as_ref()
            .map(|s| s.world_id.as_str())
            .unwrap_or(&starting_id);
        let world = worlds
            .get(requested_id)
            .unwrap_or_else(|| &worlds[&starting_id])
            .clone();
        let npc_sim = npc::NpcSimulation::new(
            &worlds,
            save.as_ref()
                .map(|s| s.npc_save.clone())
                .unwrap_or_default(),
        );
        let quests = QuestBook::load(
            &npc_sim,
            save.as_ref()
                .map(|s| s.quest_progress.clone())
                .unwrap_or_default(),
        );
        let mut g = Self {
            player: Player::new(world.spawn),
            mobs: world.mobs.iter().map(Mob::new).collect(),
            world,
            logs: vec![],
            effects: vec![],
            cooldowns: BTreeMap::new(),
            resource_timers: BTreeMap::new(),
            time: 0.,
            next_id: 1,
            last_message: String::new(),
            movement: (0., 0.),
            input_age: 1.,
            guard: 0.,
            guard_mastery_awarded: false,
            worlds,
            inactive_zones: BTreeMap::new(),
            npc_sim,
            quests,
        };
        if let Some(mut s) = save {
            g.player = s.player;
            g.player.restore_equipment();
            g.player.meditating = false;
            g.player.resting = false;
            g.logs = s.logs;
            g.next_id = s.next_id.max(1);
            let local_valid=if let Some((space,_))=exterior::origin(&g.world.id) {
                exterior::to_global(&g.world.id,[g.player.x,g.player.y]).and_then(|p|exterior::locate(&g.worlds,space,p)).is_some_and(|(id,_)|id==g.world.id)
            } else { !g.world.blocked(g.player.x,g.player.y) };
            if s.world_id != g.world.id || !local_valid {
                [g.player.x, g.player.y] = g.world.spawn;
            }
            let active = ZoneState::restore(&g.world, s.zone_states.remove(&g.world.id));
            g.mobs = active.mobs;
            g.resource_timers = active.resource_timers;
            for (id, world) in &g.worlds {
                if id != &g.world.id {
                    if let Some(zone) = s.zone_states.remove(id) {
                        g.inactive_zones
                            .insert(id.clone(), ZoneState::restore(world, Some(zone)));
                    }
                }
            }
            g.cooldowns = s.cooldowns;
            g.cooldowns.retain(|id, v| {
                v.is_finite()
                    && *v > 0.
                    && match id.as_str() {
                        "strike" => *v <= 0.34,
                        "slash" => *v <= 1.4,
                        "guard" => *v <= 5.,
                        "dodge" => *v <= 0.8,
                        "burst" => *v <= 6.,
                        "wind" => *v <= 3.8,
                        _ => false,
                    }
            });
        }
        if g.logs.is_empty() {
            g.note(
                &format!("Bước vào {}. Đạo đồ do chính bạn quyết định.", g.world.name),
                "world",
            );
        }
        g
    }
    pub fn snapshot(&self) -> State {
        let speed = if self.player.alive && self.input_age < 0.35 {
            92. + self.player.realm as f32 * 7.
        } else {
            0.
        };
        State {
            world_id: self.world.id.clone(),
            exterior:self.exterior_view(),
            chunk_interest: chunks::interest(
                &self.world,
                [self.player.x,self.player.y],
                [self.movement.0 * speed,self.movement.1 * speed],
            ),
            npcs: self.npc_sim.snapshot(&self.world.id),
            village_life:self.npc_sim.life_view(),
            npc_quests: self
                .quests
                .snapshot(&self.npc_sim, &self.world.id, &self.player),
            world_hour: self.npc_sim.hour(),
            world_day: self.npc_sim.day(),
            player: self.player.clone(),
            mobs: self.mobs.clone(),
            effects: self.effects.clone(),
            logs: self.logs.clone(),
            cooldowns: self.cooldowns.clone(),
            resource_timers: self.resource_timers.clone(),
            realm_name: self.player.realm_name().into(),
            breakthrough_need: self.player.breakthrough_need(),
            skill_rank: self.player.skill_rank(),
            time: self.time,
            last_message: self.last_message.clone(),
        }
    }
    pub fn save_data(&self) -> SaveData {
        let mut zone_states = self.inactive_zones.clone();
        zone_states.insert(
            self.world.id.clone(),
            ZoneState {
                mobs: self.mobs.clone(),
                resource_timers: self.resource_timers.clone(),
            },
        );
        SaveData {
            player: self.player.clone(),
            logs: self.logs.clone(),
            next_id: self.next_id,
            world_id: self.world.id.clone(),
            zone_states,
            npc_save: self.npc_sim.save(),
            quest_progress: self.quests.save(),
            cooldowns: self.cooldowns.clone(),
        }
    }
    fn enter_world(&mut self, target_id: &str, spawn: [f32; 2]) -> Result<(), String> {
        let target = self.worlds.get(target_id).ok_or("Vùng đất chưa mở.")?;
        if target.interior.as_ref().is_some_and(|f| f.access != "public_demo") {
            return Err("Chưa có quyền vào nhà này.".into());
        }
        if target.blocked(spawn[0], spawn[1]) {
            return Err("Lối vào vùng đất không hợp lệ.".into());
        }
        if self.world.id != target.id {
            // Keep each zone's actors and resource timers independent and intact.
            let current = ZoneState {
                mobs: std::mem::take(&mut self.mobs),
                resource_timers: std::mem::take(&mut self.resource_timers),
            };
            self.inactive_zones.insert(self.world.id.clone(), current);
            let next = self
                .inactive_zones
                .remove(target_id)
                .unwrap_or_else(|| ZoneState::fresh(target));
            self.mobs = next.mobs;
            self.resource_timers = next.resource_timers;
            self.world = target.clone();
        }
        [self.player.x, self.player.y] = spawn;
        self.player.meditating = false;
        self.player.resting = false;
        self.movement = (0., 0.);
        self.input_age = 1.;
        self.effects.clear();
        self.guard = 0.;
        self.guard_mastery_awarded = false;
        Ok(())
    }
    fn note(&mut self, s: &str, kind: &str) {
        self.next_id += 1;
        self.last_message = s.into();
        self.logs.push(Log {
            id: self.next_id,
            text: s.into(),
            kind: kind.into(),
        });
        if self.logs.len() > 24 {
            self.logs.remove(0);
        }
    }
    fn effect(&mut self, kind: &str, p: [f32; 4], damage: f32, ttl: f32) {
        self.next_id += 1;
        self.effects.push(Effect {
            id: self.next_id,
            kind: kind.into(),
            x: p[0],
            y: p[1],
            tx: p[2],
            ty: p[3],
            damage,
            ttl,
        })
    }
    fn cd(&self, k: &str) -> bool {
        self.cooldowns.get(k).copied().unwrap_or(0.) > 0.
    }
    fn exterior_view(&self)->Option<exterior::ExteriorView> {
        let (space,origin)=exterior::origin(&self.world.id)?;
        let global=exterior::to_global(&self.world.id,[self.player.x,self.player.y])?;
        let visible_zones=world_registry::EXTERIOR_ZONES.iter().filter(|(_,s,_)|*s==space).filter_map(|(id,_,o)| {
            let w=self.worlds.get(*id)?;
            let (mobs,resource_timers)=if self.world.id==*id {
                (self.mobs.clone(),self.resource_timers.clone())
            } else if let Some(state)=self.inactive_zones.get(*id) {
                (state.mobs.clone(),state.resource_timers.clone())
            } else { (w.mobs.iter().map(Mob::new).collect(),BTreeMap::new()) };
            Some(exterior::ExteriorZoneView{zone_id:(*id).to_owned(),origin_px:*o,npcs:self.npc_sim.snapshot(id),mobs,resource_timers})
        }).collect();
        Some(exterior::ExteriorView{space_id:space.to_owned(),origin_px:origin,player_global:global,visible_zones})
    }
    fn try_exterior_step(&mut self,space:&str,global:[f32;2])->bool {
        let Some((target_id,local))=exterior::locate(&self.worlds,space,global) else{return false};
        if target_id!=self.world.id {
            let target=self.worlds[target_id].clone();
            let old_origin=exterior::origin(&self.world.id).unwrap().1;
            let new_origin=exterior::origin(target_id).unwrap().1;
            let current=ZoneState{mobs:std::mem::take(&mut self.mobs),resource_timers:std::mem::take(&mut self.resource_timers)};
            self.inactive_zones.insert(self.world.id.clone(),current);
            let next=self.inactive_zones.remove(target_id).unwrap_or_else(||ZoneState::fresh(&target));
            self.mobs=next.mobs;self.resource_timers=next.resource_timers;
            self.world=target;
            // Existing casts retain global position across a seamless zone handoff.
            for e in &mut self.effects {e.x+=old_origin[0]-new_origin[0];e.y+=old_origin[1]-new_origin[1];e.tx+=old_origin[0]-new_origin[0];e.ty+=old_origin[1]-new_origin[1];}
        }
        [self.player.x,self.player.y]=local;
        true
    }
    fn move_player(&mut self, dx: f32, dy: f32) {
        let n = (dx.abs().max(dy.abs()) / 3.).ceil().clamp(1., 24.) as u32;
        if let Some((space,_))=exterior::origin(&self.world.id) {
            for _ in 0..n {
                let p=exterior::to_global(&self.world.id,[self.player.x,self.player.y]).unwrap();
                self.try_exterior_step(space,[p[0]+dx/n as f32,p[1]]);
                let p=exterior::to_global(&self.world.id,[self.player.x,self.player.y]).unwrap();
                self.try_exterior_step(space,[p[0],p[1]+dy/n as f32]);
            }
            return;
        }
        for _ in 0..n {
            let (x, y) = (self.player.x + dx / n as f32, self.player.y + dy / n as f32);
            if !self.world.blocked(x, self.player.y) {self.player.x=x;}
            if !self.world.blocked(self.player.x,y){self.player.y=y;}
        }
    }
    pub fn tick(&mut self, dt: f32) {
        let dt = finite(dt).clamp(0., 0.2);
        self.time += dt;
        self.npc_sim.tick(&self.worlds, dt);
        self.input_age += dt;
        for (id, zone) in &mut self.inactive_zones {
            if let Some(world) = self.worlds.get(id) {
                zone.tick_inactive(world, dt);
            }
        }
        self.cooldowns.retain(|_, v| {
            *v = (*v - dt).max(0.);
            *v > 0.
        });
        self.resource_timers.retain(|_, v| {
            *v = (*v - dt).max(0.);
            *v > 0.
        });
        self.effects.retain_mut(|e| {
            e.ttl -= dt;
            e.ttl > 0.
        });
        self.guard = (self.guard - dt).max(0.);
        if self.player.alive {
            if self.input_age < 0.35 && (self.movement.0 != 0. || self.movement.1 != 0.) {
                self.player.meditating = false;
                self.player.resting = false;
                self.player.facing = dir(self.movement.0, self.movement.1);
                let sp = 92. + self.player.realm as f32 * 7.;
                self.move_player(self.movement.0 * dt * sp, self.movement.1 * dt * sp)
            }
            if self.player.resting && self.world.nearby(self.player.x,self.player.y,Some("rest"),34.).is_none() {
                self.player.resting = false;
            }
            if self.player.resting {
                self.player.qi=(self.player.qi+8.*dt).min(MAX_QI);
                self.player.hp=(self.player.hp+5.*dt).min(MAX_HP);
            } else if self.player.meditating {
                let bonus = if self
                    .world
                    .nearby(self.player.x, self.player.y, Some("altar"), 55.)
                    .is_some()
                {
                    1.5
                } else {
                    1.
                };
                self.player.cultivation = (self.player.cultivation + 4. * dt * bonus)
                    .min(self.player.breakthrough_need());
                self.player.qi = (self.player.qi + 12. * dt).min(MAX_QI);
                self.player.hp = (self.player.hp + 2. * dt).min(MAX_HP)
            } else {
                self.player.qi = (self.player.qi + 2.5 * dt).min(MAX_QI)
            }
            self.player.stamina = (self.player.stamina + 16. * dt).min(MAX_STAMINA)
        }
        let (px, py) = (self.player.x, self.player.y);
        let mut hurt = 0.;
        let mut hurt_pos = None;
        for m in &mut self.mobs {
            m.attack_cd = (m.attack_cd - dt).max(0.);
            if m.hp <= 0. {
                m.respawn -= dt;
                if m.respawn <= 0. {
                    if let Some(d) = self.world.mobs.iter().find(|d| d.id == m.id) {
                        *m = Mob::new(d)
                    }
                }
                continue;
            }
            if m.kind != "boar" || !self.player.alive {
                continue;
            }
            let dist = distance(px, py, m.x, m.y);
            if dist < 104. && dist > 19. {
                let (dx, dy) = norm(px - m.x, py - m.y);
                let (nx, ny) = (m.x + dx * 34. * dt, m.y + dy * 34. * dt);
                if !self.world.blocked(nx, ny) {
                    m.x = nx;
                    m.y = ny
                }
            }
            if dist <= 24. && m.attack_cd <= 0. {
                m.attack_cd = 1.2;
                hurt += if self.guard > 0. { 2. } else { 9. };
                hurt_pos = Some((m.x, m.y))
            }
        }
        if hurt > 0. {
            if self.guard > 0. && !self.guard_mastery_awarded {
                self.player.add_skill_mastery("e", 2);
                self.guard_mastery_awarded = true;
            }
            self.player.meditating = false;
            self.player.resting = false;
            self.player.hp = (self.player.hp - hurt).max(0.);
            let (x, y) = hurt_pos.unwrap();
            self.effect("hurt", [x, y, px, py], hurt, 0.65);
            if self.player.hp <= 0. {
                self.player.alive = false;
                self.note(
                    "Trọng thương. Bản thử nghiệm cho phép hồi sinh tại thôn.",
                    "danger",
                )
            }
        }
    }
    pub fn command(&mut self, cmd: Command) -> Result<(), String> {
        if !self.player.alive && !matches!(cmd, Command::Respawn | Command::Save) {
            return Err("Nhân vật đang trọng thương.".into());
        }
        match cmd {
            Command::Input { dx, dy } => {
                self.movement = norm(dx, dy);
                self.input_age = 0.;
                if self.movement != (0., 0.) {
                    self.player.meditating = false;
                    self.player.resting = false;
                }
                Ok(())
            }
            Command::Strike { x, y } => {
                self.player.resting = false;
                let spec = AttackSpec::weapon_attack(&self.player.equipped_weapon, false)
                    .ok_or("Vũ khí đang trang bị không hợp lệ.")?;
                self.attack(spec, x, y)
            }
            Command::Skill { slot, x, y } => {
                self.player.resting = false;
                if !self.player.learned_skills.contains(&slot) {
                    return Err("Chưa học kỹ năng này.".into());
                }
                match slot.as_str() {
                    "q" => {
                        let spec = AttackSpec::weapon_attack(&self.player.equipped_weapon, true)
                            .ok_or("Vũ khí đang trang bị không hợp lệ.")?;
                        self.attack(spec, x, y)
                    }
                    "e" => {
                        if self.cd("guard") {
                            return Err("Hộ thể đang hồi.".into());
                        }
                        if self.player.qi < 9. {
                            return Err("Không đủ linh lực.".into());
                        }
                        self.player.meditating = false;
                        self.player.qi -= 9.;
                        self.guard = 2.6;
                        self.guard_mastery_awarded = false;
                        self.cooldowns.insert("guard".into(), 5.);
                        self.effect(
                            "guard",
                            [self.player.x, self.player.y, self.player.x, self.player.y],
                            0.,
                            2.6,
                        );
                        Ok(())
                    }
                    "r" | "x" => {
                        let spec = AttackSpec::universal(&slot).expect("known universal skill");
                        self.attack(spec, x, y)
                    }
                    _ => Err("Kỹ năng chưa mở.".into()),
                }
            }
            Command::Dodge { dx, dy } => {
                if self.cd("dodge") || self.player.stamina < 20. {
                    return Err("Thân pháp đang hồi hoặc không đủ thể lực.".into());
                }
                let (mut dx, mut dy) = norm(dx, dy);
                if dx == 0. && dy == 0. {
                    (dx, dy) = match self.player.facing.as_str() {
                        "left" => (-1., 0.),
                        "right" => (1., 0.),
                        "up" => (0., -1.),
                        _ => (0., 1.),
                    }
                }
                let (x, y) = (self.player.x, self.player.y);
                self.player.stamina -= 20.;
                self.player.resting = false;
                self.player.meditating = false;
                self.cooldowns.insert("dodge".into(), 0.8);
                self.move_player(dx * 38., dy * 38.);
                self.effect("dodge", [x, y, self.player.x, self.player.y], 0., 0.35);
                Ok(())
            }
            Command::Meditate { active } => {
                self.player.resting = false;
                self.player.meditating = active;
                if active {
                    self.movement = (0., 0.);
                    self.note("Bắt đầu vận công hấp thu linh khí.", "cultivation")
                } else {
                    self.note("Kết thúc vận công.", "cultivation")
                }
                Ok(())
            }
            Command::Breakthrough => {
                if self.player.realm >= 2 {
                    return Err("Cảnh giới sau chưa mở trong bản thử nghiệm.".into());
                }
                if self.player.cultivation + 0.001 < self.player.breakthrough_need() {
                    return Err("Tu vi chưa đủ để đột phá.".into());
                }
                self.player.resting = false;
                self.player.realm += 1;
                self.player.cultivation = 0.;
                self.player.meditating = false;
                self.player.hp = MAX_HP;
                self.player.qi = MAX_QI;
                self.effect(
                    "breakthrough",
                    [self.player.x, self.player.y, self.player.x, self.player.y],
                    0.,
                    2.,
                );
                self.note(
                    &format!("Đột phá thành công: {}!", self.player.realm_name()),
                    "cultivation",
                );
                Ok(())
            }
            Command::Interact => self.interact(),
            Command::TalkNpc { npc_id } => {
                let status =
                    self.npc_sim
                        .talk(&self.world.id, [self.player.x, self.player.y], &npc_id)?;
                self.note(&status, "world");
                Ok(())
            }
            Command::AcceptQuest { quest_id } => self.accept_quest(&quest_id),
            Command::TurnInQuest { quest_id } => self.turn_in_quest(&quest_id),
            Command::Craft { recipe } => self.craft(&recipe),
            Command::EquipWeapon { weapon } => self.equip_weapon(&weapon),
            Command::LearnSkill { skill } => self.learn_skill(&skill),
            Command::UseItem { item } => {
                if item != "pill" {
                    return Err("Vật phẩm chưa sử dụng được.".into());
                }
                self.spend("pill", 1)?;
                self.player.hp = (self.player.hp + 40.).min(MAX_HP);
                self.player.qi = (self.player.qi + 25.).min(MAX_QI);
                self.note("Dùng Hồi Xuân Đan: hồi sinh lực và linh lực.", "item");
                Ok(())
            }
            Command::Trade { action } => {
                if self
                    .world
                    .nearby(self.player.x, self.player.y, Some("trader"), 42.)
                    .is_none()
                {
                    return Err("Cần đứng gần thương nhân.".into());
                }
                match action.as_str() {
                    "sell_herb" => {
                        self.spend("herb", 1)?;
                        self.player.spirit_stones = self.player.spirit_stones.saturating_add(3);
                        self.player.add_profession_xp("commerce", 1);
                        self.note("Bán 1 Thanh Linh Thảo, nhận 3 linh thạch.", "trade");
                        Ok(())
                    }
                    "buy_pill" => {
                        if self.player.spirit_stones < 5 {
                            return Err("Không đủ linh thạch.".into());
                        }
                        self.player.spirit_stones -= 5;
                        self.give("pill", 1);
                        self.player.add_profession_xp("commerce", 1);
                        self.note("Mua 1 Hồi Xuân Đan, tốn 5 linh thạch.", "trade");
                        Ok(())
                    }
                    _ => Err("Giao dịch chưa hỗ trợ.".into()),
                }
            }
            Command::Respawn => {
                if self.player.alive {
                    return Err("Nhân vật chưa tử vong.".into());
                }
                let spawn = self.worlds[TOWN_ID].spawn;
                self.enter_world(TOWN_ID, spawn)?;
                self.player.hp = MAX_HP;
                self.player.qi = MAX_QI;
                self.player.alive = true;
                self.note("Hồi sinh tại Thanh Khê Thôn (luật thử nghiệm).", "world");
                Ok(())
            }
            Command::Save => Ok(()),
        }
    }
    fn accept_quest(&mut self, id: &str) -> Result<(), String> {
        let quest = self.quests.definition(id).ok_or("Không có việc này.")?;
        match self.quests.status(id) {
            QuestStatus::Accepted => return Err("Bạn đã nhận việc này.".into()),
            QuestStatus::Completed => return Err("Việc này đã hoàn thành.".into()),
            QuestStatus::Available => {}
        }
        self.npc_sim.require_near(
            &self.world.id,
            [self.player.x, self.player.y],
            &quest.npc_id,
        )?;
        let message = format!("Đã nhận việc: {}.", quest.title);
        self.quests.mark(id, QuestStatus::Accepted);
        self.note(&message, "quest");
        Ok(())
    }
    fn turn_in_quest(&mut self, id: &str) -> Result<(), String> {
        let quest = self.quests.definition(id).ok_or("Không có việc này.")?;
        match self.quests.status(id) {
            QuestStatus::Available => return Err("Bạn chưa nhận việc này.".into()),
            QuestStatus::Completed => return Err("Việc này đã hoàn thành.".into()),
            QuestStatus::Accepted => {}
        }
        self.npc_sim.require_near(
            &self.world.id,
            [self.player.x, self.player.y],
            &quest.npc_id,
        )?;
        let item = quest.required_item.key();
        let count = quest.required_count;
        if self.player.inventory.get(item).copied().unwrap_or(0) < count {
            return Err("Chưa đủ vật phẩm để giao việc.".into());
        }
        let balance = self
            .player
            .spirit_stones
            .checked_add(quest.reward_stones)
            .ok_or("Không thể chứa thêm linh thạch.")?;
        let message = format!(
            "Hoàn thành: {}. Nhận {} linh thạch.",
            quest.title, quest.reward_stones
        );
        self.spend(item, count)?;
        self.player.spirit_stones = balance;
        self.quests.mark(id, QuestStatus::Completed);
        self.note(&message, "quest");
        Ok(())
    }
    fn give(&mut self, id: &str, n: u32) {
        let q = self.player.inventory.entry(id.into()).or_default();
        *q = q.saturating_add(n)
    }
    fn spend(&mut self, id: &str, n: u32) -> Result<(), String> {
        let q = self.player.inventory.entry(id.into()).or_default();
        if *q < n {
            return Err("Không đủ nguyên liệu.".into());
        }
        *q -= n;
        Ok(())
    }
    fn interact(&mut self) -> Result<(), String> {
        let p = self
            .world
            .nearby(self.player.x, self.player.y, None, 34.)
            .cloned()
            .ok_or("Không có đối tượng tương tác gần đây.")?;
        match p.kind.as_str() {
            "herb" | "ore" => {
                if self.resource_timers.contains_key(&p.id) {
                    return Err("Tài nguyên đang hồi phục.".into());
                }
                self.resource_timers.insert(p.id.clone(), 18.);
                self.give(&p.kind, 1);
                self.player.add_profession_xp(
                    if p.kind == "herb" {
                        "herbalism"
                    } else {
                        "mining"
                    },
                    1,
                );
                self.note(&format!("Thu được 1 {}.", p.name), "item");
                self.effect("gather", [p.x, p.y, self.player.x, self.player.y], 0., 0.55);
                Ok(())
            }
            "altar" => self.command(Command::Meditate {
                active: !self.player.meditating,
            }),
            "rest" => {
                if self.world.interior.is_none() {return Err("Không có giường nghỉ tại đây.".into());}
                self.player.resting = !self.player.resting;
                self.player.meditating = false;
                self.movement = (0.,0.);
                self.input_age = 1.;
                self.note(if self.player.resting {"Bắt đầu nghỉ ngơi; phục hồi sinh lực và linh lực, không tăng tu vi."} else {"Kết thúc nghỉ ngơi."},"world");
                Ok(())
            }
            "gate" | "door" | "stairs_up" | "stairs_down" => {
                if !world_registry::ACTIVE_GATES.contains(&(self.world.id.as_str(), p.id.as_str()))
                {
                    return Err("Lối đi chưa mở.".into());
                }
                let target_id = p.target_world.as_deref().ok_or("Vùng đất chưa mở.")?;
                if exterior::is_seam(&self.world.id,target_id) {return Err("Đường nối ngoại cảnh: hãy đi bộ tiếp, không cần tương tác.".into());}
                let spawn = p
                    .target_spawn
                    .ok_or("Lối vào vùng đất chưa được thiết lập.")?;
                if target_id == self.world.id {
                    return Err("Lối đi không hợp lệ.".into());
                }
                self.enter_world(target_id, spawn)?;
                self.note(&format!("Đã đến {}.", self.world.name), "world");
                Ok(())
            }
            _ => {
                self.note(&p.description, "profession");
                Ok(())
            }
        }
    }
    fn craft(&mut self, recipe: &str) -> Result<(), String> {
        match recipe {
            "pill" => {
                if self
                    .world
                    .nearby(self.player.x, self.player.y, Some("apothecary"), 42.)
                    .is_none()
                {
                    return Err("Cần đứng tại Bách Thảo Đường.".into());
                }
                self.spend("herb", 2)?;
                self.give("pill", 1);
                self.player.add_profession_xp("alchemy", 3);
                self.note("Luyện thành Hồi Xuân Đan từ 2 dược liệu.", "profession");
                Ok(())
            }
            "sword" | "blade" | "fan" | "seal" => {
                if self
                    .world
                    .nearby(self.player.x, self.player.y, Some("blacksmith"), 42.)
                    .is_none()
                {
                    return Err("Cần đứng tại Luyện Khí Phường.".into());
                }
                let rank = self.player.weapons.get(recipe).copied().unwrap_or(0);
                if rank >= MAX_WEAPON_RANK {
                    return Err("Vũ khí đã đạt phẩm chất tối đa.".into());
                }
                self.spend("ore", 2)?;
                let new_rank = rank + 1;
                self.player.weapons.insert(recipe.into(), new_rank);
                if recipe == "sword" {
                    self.player.sword_rank = new_rank;
                }
                self.player.add_profession_xp("smithing", 3);
                let action = if rank == 0 {
                    "Chế tạo"
                } else {
                    "Nâng phẩm chất"
                };
                self.note(
                    &format!(
                        "{action} {} thành công · phẩm {new_rank}.",
                        weapon_name(recipe)
                    ),
                    "profession",
                );
                Ok(())
            }
            _ => Err("Công thức không hợp lệ.".into()),
        }
    }
    fn equip_weapon(&mut self, weapon: &str) -> Result<(), String> {
        if !WEAPONS.contains(&weapon) {
            return Err("Loại vũ khí không hợp lệ.".into());
        }
        if self.player.weapons.get(weapon).copied().unwrap_or(0) == 0 {
            return Err("Chưa sở hữu vũ khí này.".into());
        }
        if self.player.equipped_weapon != weapon {
            self.player.equipped_weapon = weapon.into();
            self.player.meditating = false;
            self.note(&format!("Trang bị {}.", weapon_name(weapon)), "item");
        }
        Ok(())
    }
    fn learn_skill(&mut self, skill: &str) -> Result<(), String> {
        if !LEARNABLE_SKILLS.contains(&skill) {
            return Err("Kỹ năng không hợp lệ.".into());
        }
        if self.player.learned_skills.iter().any(|id| id == skill) {
            return Err("Đã học kỹ năng này.".into());
        }
        if self.player.spirit_stones < 2 {
            return Err("Cần 2 linh thạch để học kỹ năng.".into());
        }
        self.player.spirit_stones -= 2;
        self.player.learned_skills.push(skill.into());
        self.player.skill_mastery.entry(skill.into()).or_default();
        let name = if skill == "r" {
            "Linh Chấn"
        } else {
            "Phong Nhận"
        };
        self.note(
            &format!("Lĩnh ngộ {name}; không giới hạn vũ khí."),
            "profession",
        );
        Ok(())
    }
    fn attack(&mut self, spec: AttackSpec, x: f32, y: f32) -> Result<(), String> {
        if self.cd(spec.cooldown) {
            return Err("Kỹ năng đang hồi.".into());
        }
        if self.player.qi < spec.cost {
            return Err("Không đủ linh lực.".into());
        }
        if !x.is_finite() || !y.is_finite() {
            return Err("Hướng thi triển không hợp lệ.".into());
        }
        let (px, py) = (self.player.x, self.player.y);
        let (mut ax, mut ay) = norm(x - px, y - py);
        if ax == 0. && ay == 0. {
            (ax, ay) = (0., 1.);
        }
        if !spec.radial {
            self.player.facing = dir(ax, ay);
        }
        self.player.meditating = false;
        self.player.qi -= spec.cost;
        self.cooldowns.insert(spec.cooldown.into(), spec.recovery);
        let amount = spec.damage
            + self.player.realm as f32 * 4.
            + if spec.weapon_bound {
                (self.player.equipped_rank() - 1) as f32 * 5.
                    + (self.player.weapon_mastery() / 20).min(30) as f32 * 2.
            } else {
                (self
                    .player
                    .skill_mastery
                    .get(spec.skill_id)
                    .copied()
                    .unwrap_or(0)
                    / 20)
                    .min(30) as f32
                    * 2.
            };
        let mut hits = vec![];
        for m in &mut self.mobs {
            if m.hp <= 0. {
                continue;
            }
            let dx = m.x - px;
            let dy = m.y - py;
            let dist = dx.hypot(dy);
            if dist <= spec.range + 7.
                && (spec.radial || dist < 12. || (dx * ax + dy * ay) / dist >= spec.cone)
            {
                m.hp = (m.hp - amount).max(0.);
                let dead = m.hp == 0.;
                if dead {
                    m.respawn = if m.kind == "dummy" { 4. } else { 9. }
                }
                hits.push((m.x, m.y, m.name.clone(), dead, m.kind.clone()));
            }
        }
        let (tx, ty) = if spec.radial {
            (px + spec.range, py)
        } else {
            (px + ax * spec.range, py + ay * spec.range)
        };
        self.effect(spec.effect, [px, py, tx, ty], 0., spec.ttl);
        for (mx, my, name, dead, mkind) in hits {
            self.player
                .add_skill_mastery(spec.skill_id, spec.mastery_gain);
            if spec.weapon_bound {
                self.player.add_weapon_mastery(spec.mastery_gain);
            }
            self.effect("damage", [mx, my, mx, my], amount, 0.65);
            if dead {
                if mkind == "boar" {
                    self.give("ore", 1);
                    self.note(
                        &format!("Hạ {}. Thu chiến lợi phẩm; tu vi không đổi.", name),
                        "combat",
                    )
                } else {
                    self.note(
                        "Mộc nhân hồi phục sau vài giây. Kỹ năng đã tăng thuần thục.",
                        "combat",
                    )
                }
            }
        }
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn village_complete_all_ground_floor_doors_and_return_coordinates() {
        let town=World::load();
        let mut found=std::collections::BTreeSet::new();
        for door in town.pois.iter().filter(|p|p.kind=="door") {
            let target=World::load_id(door.target_world.as_deref().unwrap()).unwrap();
            let m=target.interior.as_ref().expect("physical interior");
            assert_eq!(m.parent_zone_id,TOWN_ID);
            assert_eq!(m.floor,0);
            assert!(found.insert(m.building_id.clone()));
            assert!(!town.blocked(door.x,door.y),"outdoor door blocked {}",door.id);
            let [x,y]=door.target_spawn.unwrap();
            assert!(!target.blocked(x,y));
            let exit=target.pois.iter().find(|p|p.target_world.as_deref()==Some(TOWN_ID)).unwrap();
            let [rx,ry]=exit.target_spawn.unwrap();
            assert!(!town.blocked(rx,ry),"return blocked {}",exit.id);
            assert!(distance(door.x,door.y,rx,ry)>34.,"exterior reverse trigger {}",door.id);
            assert!(distance(exit.x,exit.y,x,y)>34.,"interior reverse trigger {}",exit.id);
            assert!(target.width<=512. && target.height<=512.);
        }
        assert_eq!(found,town.buildings.iter().map(|b|b.id.clone()).collect());
    }
    #[test]
    fn interior_door_stairs_bed_trade_and_save_roundtrip() {
        let mut g=Game::new(World::load(),None);
        let inventory=g.player.inventory.clone();
        assert!(g.command(Command::Interact).is_err());
        walk_to(&mut g,519.,281.);walk_to(&mut g,504.,281.);walk_to(&mut g,504.,198.);
        g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_ground");
        assert_eq!(g.world.interior.as_ref().unwrap().floor,0);
        assert_eq!([g.player.x,g.player.y],[160.,192.]);
        assert_eq!(g.player.inventory,inventory);
        let stones=g.player.spirit_stones;
        walk_to(&mut g,160.,106.);walk_to(&mut g,65.,105.);
        g.command(Command::Trade{action:"buy_pill".into()}).unwrap();
        assert!(g.player.spirit_stones<stones);
        walk_to(&mut g,160.,106.);walk_to(&mut g,264.,106.);
        g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_second");
        assert_eq!(g.world.interior.as_ref().unwrap().floor,1);
        assert!(g.world.blocked(8.,72.)); // wall
        assert!(g.world.blocked(186.,174.)); // furniture
        walk_to(&mut g,186.,137.);
        g.command(Command::Skill{slot:"e".into(),x:186.,y:137.}).unwrap();
        let qi=g.player.qi;let cultivation=g.player.cultivation;
        g.command(Command::Interact).unwrap();
        assert!(g.player.resting);
        g.tick(0.2);
        assert!(g.player.qi>qi);
        assert_eq!(g.player.cultivation,cultivation);
        let durable_life=|life:npc::VillageLifeView| {
            let roster:Vec<_>=life.residents.iter().map(|n|serde_json::json!({
                "id":n.id,"world_id":n.world_id,"household_id":n.household_id,"appearance_id":n.appearance_id,
                "position":[n.x,n.y],"facing":n.facing,"energy":n.energy,"hunger":n.hunger,"grain":n.carried_grain,"meals":n.carried_meals,"herbs":n.carried_herbs,
                "carried_by":n.carried_by,"indoors":n.indoors
            })).collect();
            serde_json::json!({"economy":life.economy,"households":life.households,"crop":life.crop_lot_id,"market":life.market_lot_id,"herb":life.herb_lot_id,"residents":roster})
        };
        let life_before=durable_life(g.snapshot().village_life);
        let save=g.save_data();
        let mut g=Game::new(World::load(),Some(serde_json::from_slice(&serde_json::to_vec(&save).unwrap()).unwrap()));
        assert_eq!(durable_life(g.snapshot().village_life),life_before);
        assert_eq!(g.world.id,"thanh_khe_tea_second");
        assert_eq!(g.player.inventory,save.player.inventory);
        assert_eq!([g.player.x,g.player.y],[save.player.x,save.player.y]);
        assert!(!g.player.resting);
        walk_to(&mut g,52.,137.);walk_to(&mut g,52.,90.);
        g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_attic");
        assert_eq!(g.world.interior.as_ref().unwrap().floor,2);
        walk_to(&mut g,202.,90.);g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_second");
        walk_to(&mut g,202.,130.);walk_to(&mut g,202.,90.);g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_ground");
        walk_to(&mut g,160.,106.);walk_to(&mut g,160.,231.);g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,TOWN_ID);
        assert_eq!([g.player.x,g.player.y],[472.,218.]);
        walk_to(&mut g,472.,281.);walk_to(&mut g,272.,281.);walk_to(&mut g,272.,240.);
        g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_home_d_ground");
        walk_to(&mut g,42.,125.);g.command(Command::Interact).unwrap();
        assert!(g.player.resting);
        walk_to(&mut g,96.,130.);assert!(!g.player.resting);
        walk_to(&mut g,96.,169.);g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,TOWN_ID);
        assert_eq!([g.player.x,g.player.y],[272.,275.]);
    }
    #[test]
    fn village_planned_roads_and_doors_clear_real_colliders() {
        let world = World::load();
        let design = world.design.as_ref().expect("planned village data");
        assert_eq!(world.macro_position,[6300,4100]);
        assert_eq!(design.road_graph.len(),24);
        for road in &design.road_graph {
            for pair in road.points.windows(2) {
                let [a,b] = pair[0];
                let [c,d] = pair[1];
                let n = (distance(a,b,c,d)/2.).ceil().max(1.) as usize;
                for i in 0..=n {
                    let t=i as f32/n as f32;
                    let (x,y)=(a+(c-a)*t,b+(d-b)*t);
                    assert!(!world.blocked(x,y),"road {} blocked at {x},{y}",road.id);
                }
            }
        }
        let mut seen = vec![false; (world.width/4.) as usize*(world.height/4.) as usize];
        let cols=(world.width/4.) as usize; let rows=(world.height/4.) as usize;
        let spawn=(world.spawn[1]/4.).round() as usize*cols+(world.spawn[0]/4.).round() as usize;
        let mut q=std::collections::VecDeque::from([spawn]); seen[spawn]=true;
        while let Some(i)=q.pop_front() {
            let (x,y)=((i%cols) as i32,(i/cols) as i32);
            for (dx,dy) in [(-1,0),(1,0),(0,-1),(0,1)] {
                let (a,b)=(x+dx,y+dy);
                if a<0 || b<0 || a>=cols as i32 || b>=rows as i32 {continue;}
                let j=b as usize*cols+a as usize;
                if !seen[j] && !world.blocked(a as f32*4.,b as f32*4.) &&
                    !world.blocked((a+x) as f32*2.,(b+y) as f32*2.) {
                    seen[j]=true;q.push_back(j);
                }
            }
        }
        let near=|x:f32,y:f32,r:f32| seen.iter().enumerate().any(|(i,ok)| *ok && distance(x,y,(i%cols) as f32*4.,(i/cols) as f32*4.)<=r);
        for b in &world.buildings {
            assert!(near(b.x+b.w/2., b.y+b.h+18.,8.), "door {} unreachable",b.id);
        }
        for p in &world.pois {
            assert!(!world.blocked(p.x,p.y)&&near(p.x,p.y,16.),"POI {} unreachable",p.id);
        }
    }
    #[test]
    fn cultivation_only_from_meditation() {
        let mut g = Game::new(World::load(), None);
        g.player.x = 775.;
        g.player.y = 360.;
        let initial = g.player.cultivation;
        g.command(Command::Strike { x: 796., y: 360. }).unwrap();
        assert!(g.player.sword_xp > 0);
        assert_eq!(g.player.cultivation, initial);
        g.command(Command::Meditate { active: true }).unwrap();
        for _ in 0..10 {
            g.tick(0.1)
        }
        assert!(g.player.cultivation > initial)
    }
    #[test]
    fn collision_blocks_river_but_bridge_open() {
        let w = World::load();
        assert!(w.blocked(120., 180.));
        assert!(!w.blocked(120., 280.));
        assert!(w.blocked(300., 205.))
    }
    #[test]
    fn breakthrough_validated() {
        let mut g = Game::new(World::load(), None);
        assert!(g.command(Command::Breakthrough).is_err());
        g.player.cultivation = 40.;
        g.command(Command::Breakthrough).unwrap();
        assert_eq!(g.player.realm, 1);
        assert_eq!(g.player.cultivation, 0.)
    }
    #[test]
    fn crafting_requires_location_and_resources() {
        let mut g = Game::new(World::load(), None);
        g.give("herb", 2);
        assert!(
            g.command(Command::Craft {
                recipe: "pill".into()
            })
            .is_err()
        );
        g.player.x = 640.;
        g.player.y = 227.;
        g.command(Command::Craft {
            recipe: "pill".into(),
        })
        .unwrap();
        assert_eq!(g.player.inventory["herb"], 0);
        assert_eq!(g.player.inventory["pill"], 2);
        assert!(
            g.command(Command::Craft {
                recipe: "pill".into()
            })
            .is_err()
        )
    }
    #[test]
    fn resource_respawn_prevents_dupe() {
        let mut g = Game::new(World::load(), None);
        g.player.x = 400.;
        g.player.y = 520.;
        g.command(Command::Interact).unwrap();
        assert!(g.command(Command::Interact).is_err());
        assert_eq!(g.player.inventory["herb"], 1)
    }
    #[test]
    fn input_is_normalized_and_expires() {
        let mut g = Game::new(World::load(), None);
        let x = g.player.x;
        g.command(Command::Input { dx: 99999., dy: 0. }).unwrap();
        g.tick(0.1);
        assert!((g.player.x - x - 9.2).abs() < 0.1);
        g.tick(0.2);
        g.tick(0.2);
        let x = g.player.x;
        g.tick(0.2);
        assert_eq!(g.player.x, x)
    }
    // Drive actual movement commands/ticks across real production map data.
    fn walk_to(g: &mut Game, x: f32, y: f32) {
        for _ in 0..1500 {
            let dx = x - g.player.x;
            let dy = y - g.player.y;
            let d = dx.hypot(dy);
            if d < 0.2 {
                g.command(Command::Input { dx: 0., dy: 0. }).unwrap();
                return;
            }
            g.command(Command::Input { dx, dy }).unwrap();
            let speed = 92. + g.player.realm as f32 * 7.;
            g.tick((d / speed).min(0.1));
        }
        panic!(
            "stuck walking to ({x}, {y}) from ({}, {})",
            g.player.x, g.player.y
        );
    }

    fn reach_town_gate(g: &mut Game) {
        walk_to(g, 519., 281.);
        walk_to(g, 990., 281.);
    }

    fn walk_global(g:&mut Game,x:f32,y:f32) {
        for _ in 0..1500 {
            let p=g.snapshot().exterior.unwrap().player_global;
            let (dx,dy)=(x-p[0],y-p[1]);let d=dx.hypot(dy);
            if d<0.2 {g.command(Command::Input{dx:0.,dy:0.}).unwrap();return;}
            g.command(Command::Input{dx,dy}).unwrap();
            let speed=92.+g.player.realm as f32*7.;
            g.tick((d/speed).min(0.1));
        }
        panic!("stuck crossing seamless outdoors to ({x},{y})")
    }
    fn enter_field_by_walk(g:&mut Game){walk_global(g,1096.,281.);assert_eq!(g.world.id,FIELD_ID);}
    fn enter_town_by_walk(g:&mut Game){walk_global(g,955.,281.);assert_eq!(g.world.id,TOWN_ID);}

    #[test]
    fn seamless_exterior_roundtrip_preserves_coordinates_motion_and_save() {
        let mut g=Game::new(World::load(),None);
        assert!(g.command(Command::Interact).is_err());
        reach_town_gate(&mut g);
        assert!(g.command(Command::Interact).is_err(),"F is not an exterior transition");
        g.command(Command::Meditate{active:true}).unwrap();
        g.tick(0.2);
        let before=g.player.cultivation;let items=g.player.inventory.clone();let stones=g.player.spirit_stones;
        walk_global(&mut g,1018.,281.);
        g.command(Command::Input{dx:1.,dy:0.}).unwrap();
        g.tick(8./92.);
        let crossed=g.snapshot();
        assert_eq!(crossed.world_id,FIELD_ID);
        assert!((crossed.exterior.as_ref().unwrap().player_global[0]-1026.).abs()<0.25);
        assert!((g.player.y-416.).abs()<0.05);
        assert_eq!(g.movement,(1.,0.));
        assert!(g.input_age < 0.35);
        // Near seam, local x <5 is valid because continuous geometry straddles both maps.
        let restored=Game::new(World::load(),Some(g.save_data())).snapshot();
        assert_eq!(restored.world_id,FIELD_ID);
        assert_eq!(restored.exterior.as_ref().unwrap().player_global,crossed.exterior.as_ref().unwrap().player_global);
        let x=crossed.exterior.unwrap().player_global[0];
        g.tick(0.1);
        assert!((g.snapshot().exterior.unwrap().player_global[0]-x-9.2).abs()<0.1,"input must survive crossing");
        enter_town_by_walk(&mut g);
        assert_eq!(g.player.cultivation,before);
        assert_eq!(g.player.inventory,items);assert_eq!(g.player.spirit_stones,stones);
        assert!(!g.player.meditating);
        walk_to(&mut g,990.,320.);
        for _ in 0..10 {g.command(Command::Input{dx:1.,dy:0.}).unwrap();g.tick(0.1);}
        assert_eq!(g.world.id,TOWN_ID,"off-road seam must not cross");
        assert!(g.player.x<=1019.01);
    }

    #[test]
    fn world_save_preserves_resource_cooldown_and_old_save_migrates() {
        let mut g = Game::new(World::load(), None);
        reach_town_gate(&mut g);
        enter_field_by_walk(&mut g);
        let node = g
            .world
            .pois
            .iter()
            .find(|p| p.kind == "herb" && p.x < 400.)
            .unwrap()
            .clone();
        // Traverse the near-side of the real map to the herb, then harvest via Interact.
        let start_x = g.player.x;
        walk_to(&mut g, start_x, node.y);
        walk_to(&mut g, node.x, node.y);
        g.command(Command::Interact).unwrap();
        assert_eq!(g.player.inventory["herb"], 1);
        assert_eq!(g.resource_timers[&node.id], 18.);
        let bytes = serde_json::to_vec(&g.save_data()).unwrap();
        let mut restored = Game::new(World::load(), Some(serde_json::from_slice(&bytes).unwrap()));
        assert_eq!(restored.world.id, FIELD_ID);
        assert_eq!(
            [restored.player.x, restored.player.y],
            [g.player.x, g.player.y]
        );
        assert_eq!(restored.player.inventory["herb"], 1);
        assert!(restored.command(Command::Interact).is_err());
        assert_eq!(restored.resource_timers[&node.id], 18.);
        let return_gate = restored
            .world
            .pois
            .iter()
            .find(|p| p.target_world.as_deref() == Some(TOWN_ID))
            .unwrap()
            .clone();
        walk_to(&mut restored, 72., node.y);
        walk_to(&mut restored, 72., return_gate.y);
        walk_to(&mut restored, return_gate.x + 10., return_gate.y);
        enter_town_by_walk(&mut restored);
        assert_eq!(restored.world.id, TOWN_ID);
        assert!(!restored.resource_timers.contains_key(&node.id));
        let remaining = restored.inactive_zones[FIELD_ID].resource_timers[&node.id];
        assert!(remaining > 0. && remaining < 18.);
        for _ in 0..5 {
            restored.tick(0.2);
        }
        assert!(restored.inactive_zones[FIELD_ID].resource_timers[&node.id] < remaining);
        let town_gate = restored
            .world
            .pois
            .iter()
            .find(|p| p.target_world.as_deref() == Some(FIELD_ID))
            .unwrap()
            .clone();
        walk_to(&mut restored, town_gate.x - 10., town_gate.y);
        enter_field_by_walk(&mut restored);
        assert!(restored.resource_timers[&node.id] > 0.);
        let start_x = restored.player.x;
        walk_to(&mut restored, start_x, node.y);
        walk_to(&mut restored, node.x, node.y);
        assert!(restored.command(Command::Interact).is_err());
        assert_eq!(restored.player.inventory["herb"], 1);

        // Old v0.1 serialized saves had no zone metadata.
        let legacy_game = Game::new(World::load(), None);
        let mut old = serde_json::to_value(legacy_game.save_data()).unwrap();
        for key in ["world_id", "zone_states", "cooldowns"] {
            old.as_object_mut().unwrap().remove(key);
        }
        let migrated: SaveData = serde_json::from_value(old).unwrap();
        assert_eq!(migrated.world_id, TOWN_ID);
        assert_eq!(Game::new(World::load(), Some(migrated)).world.id, TOWN_ID);
    }

    #[test]
    fn zone_validation_and_respawn_to_town() {
        let mut g = Game::new(World::load(), None);
        let before = [g.player.x, g.player.y];
        assert!(g.enter_world("invalid", [30., 30.]).is_err());
        assert!(g.enter_world(FIELD_ID, [-1., 0.]).is_err());
        assert_eq!(g.world.id, TOWN_ID);
        assert_eq!([g.player.x, g.player.y], before);
        reach_town_gate(&mut g);
        enter_field_by_walk(&mut g);
        assert_eq!(g.world.id, FIELD_ID);
        // Cross the real bridge and let a wild creature attack until the player falls.
        walk_to(&mut g, 660., 416.);
        for _ in 0..200 {
            if !g.player.alive {
                break;
            }
            g.tick(0.2);
        }
        assert!(!g.player.alive, "field boar must attack without mocks");
        assert_eq!(g.player.hp, 0.);
        g.command(Command::Respawn).unwrap();
        assert_eq!(g.world.id, TOWN_ID);
        assert_eq!([g.player.x, g.player.y], g.world.spawn);
        assert!(g.player.alive);
        assert_eq!(g.player.hp, MAX_HP);
    }

    #[test]
    fn inactive_zone_mob_respawn_and_save() {
        let mut g = Game::new(World::load(), None);
        reach_town_gate(&mut g);
        enter_field_by_walk(&mut g);
        // Combat in the field uses the same commands as the web and native clients.
        walk_to(&mut g, 630., 416.);
        let id = g.mobs.iter().find(|m| m.kind == "boar").unwrap().id.clone();
        let before_cultivation = g.player.cultivation;
        let before_sword_xp = g.player.sword_xp;
        let before_ore = g.player.inventory["ore"];
        for _ in 0..3 {
            let m = g.mobs.iter().find(|m| m.id == id).unwrap();
            if m.hp <= 0. {
                break;
            }
            let (x, y) = (m.x, m.y);
            g.command(Command::Skill {
                slot: "q".into(),
                x,
                y,
            })
            .unwrap();
            if g.mobs.iter().find(|m| m.id == id).unwrap().hp <= 0. {
                break;
            }
            for _ in 0..8 {
                g.tick(0.2);
            }
        }
        assert_eq!(g.mobs.iter().find(|m| m.id == id).unwrap().hp, 0.);
        assert!(g.player.sword_xp > before_sword_xp);
        assert_eq!(g.player.cultivation, before_cultivation);
        assert_eq!(g.player.inventory["ore"], before_ore + 1);
        let return_gate = g
            .world
            .pois
            .iter()
            .find(|p| p.target_world.as_deref() == Some(TOWN_ID))
            .unwrap()
            .clone();
        walk_to(&mut g, return_gate.x + 10., return_gate.y);
        enter_town_by_walk(&mut g);
        let mut restored = Game::new(World::load(), Some(g.save_data()));
        assert_eq!(
            restored.inactive_zones[FIELD_ID]
                .mobs
                .iter()
                .find(|m| m.id == id)
                .unwrap()
                .hp,
            0.
        );
        for _ in 0..50 {
            restored.tick(0.2);
        }
        let mob = restored.inactive_zones[FIELD_ID]
            .mobs
            .iter()
            .find(|m| m.id == id)
            .unwrap();
        assert_eq!(mob.hp, mob.max_hp);
    }

    fn step_seconds(g: &mut Game, seconds: f32) {
        for _ in 0..(seconds * 5.).ceil() as u32 {
            g.tick(0.2);
        }
    }

    #[test]
    fn all_weapon_types_are_craftable_equippable_and_independently_practiced() {
        let mut g = Game::new(World::load(), None);
        assert_eq!(g.player.equipped_weapon, "sword");
        assert!(
            g.command(Command::EquipWeapon {
                weapon: "fan".into()
            })
            .is_err()
        );
        assert!(
            g.command(Command::EquipWeapon {
                weapon: "unknown".into()
            })
            .is_err()
        );
        assert!(
            g.command(Command::Craft {
                recipe: "blade".into()
            })
            .is_err()
        );
        walk_to(&mut g, 519., 281.);
        walk_to(&mut g, 959., 281.);
        walk_to(&mut g, 959., 180.);
        // Legitimate mining (actual production node, repeated regrowth) supplies ore.
        for _ in 0..6 {
            g.command(Command::Interact).unwrap();
            assert!(g.command(Command::Interact).is_err());
            step_seconds(&mut g, 19.);
        }
        assert_eq!(g.player.inventory["ore"], 6);
        assert_eq!(g.player.profession_xp["mining"], 6);
        walk_to(&mut g, 959., 281.);
        walk_to(&mut g, 855., 281.);
        walk_to(&mut g, 855., 218.);
        for weapon in ["blade", "fan", "seal"] {
            g.command(Command::Craft {
                recipe: weapon.into(),
            })
            .unwrap();
            assert_eq!(g.player.weapons[weapon], 1);
            assert_eq!(g.player.equipped_weapon, "sword");
        }
        assert_eq!(g.player.inventory["ore"], 0);
        assert_eq!(g.player.profession_xp["smithing"], 9);
        assert!(
            g.command(Command::Craft {
                recipe: "seal".into()
            })
            .is_err()
        );
        assert_eq!(g.player.profession_xp["smithing"], 9);
        // Real dummy can be attacked with every acquired weapon.
        walk_to(&mut g, 855., 281.);
        walk_to(&mut g, 775., 360.);
        let before = g.player.cultivation;
        for (weapon, effect) in [
            ("blade", "blade_slash"),
            ("fan", "fan_wave"),
            ("seal", "seal_strike"),
            ("sword", "slash"),
        ] {
            g.command(Command::EquipWeapon {
                weapon: weapon.into(),
            })
            .unwrap();
            assert_eq!(g.player.equipped_weapon, weapon);
            g.command(Command::Skill {
                slot: "q".into(),
                x: 796.,
                y: 360.,
            })
            .unwrap();
            assert!(g.effects.iter().any(|fx| fx.kind == effect));
            assert_eq!(g.player.weapon_xp[weapon], 3);
            assert!(
                g.command(Command::Skill {
                    slot: "q".into(),
                    x: 796.,
                    y: 360.
                })
                .is_err()
            );
            step_seconds(&mut g, 6.);
        }
        assert_eq!(g.player.sword_xp, 3);
        assert_eq!(g.player.skill_mastery["q"], 12);
        assert_eq!(g.player.cultivation, before);
        let save = serde_json::to_vec(&g.save_data()).unwrap();
        let restored = Game::new(World::load(), Some(serde_json::from_slice(&save).unwrap()));
        assert_eq!(restored.player.weapons, g.player.weapons);
        assert_eq!(restored.player.weapon_xp, g.player.weapon_xp);
        assert_eq!(restored.player.skill_mastery, g.player.skill_mastery);
        assert_eq!(restored.player.equipped_weapon, "sword");
    }

    #[test]
    fn universal_skills_require_learning_consume_resources_and_respect_geometry() {
        let mut g = Game::new(World::load(), None);
        let stones = g.player.spirit_stones;
        let qi = g.player.qi;
        assert!(
            g.command(Command::Skill {
                slot: "r".into(),
                x: 500.,
                y: 500.
            })
            .is_err()
        );
        assert_eq!(g.player.qi, qi);
        assert!(
            g.command(Command::LearnSkill {
                skill: "unknown".into()
            })
            .is_err()
        );
        for skill in ["r", "x"] {
            g.command(Command::LearnSkill {
                skill: skill.into(),
            })
            .unwrap();
            assert!(
                g.command(Command::LearnSkill {
                    skill: skill.into()
                })
                .is_err()
            );
        }
        assert_eq!(g.player.spirit_stones, stones - 4);
        assert_eq!(g.player.realm, 0); // No realm/class gate.
        walk_to(&mut g, 519., 281.);
        walk_to(&mut g, 775., 281.);
        walk_to(&mut g, 775., 360.);
        let hp = g.mobs.iter().find(|m| m.kind == "dummy").unwrap().hp;
        let qi = g.player.qi;
        // Aim away from dummy: R is radial and still hits.
        g.command(Command::Skill {
            slot: "r".into(),
            x: 600.,
            y: 360.,
        })
        .unwrap();
        assert_eq!(g.player.qi, qi - 22.);
        assert_eq!(g.cooldowns["burst"], 6.);
        assert_eq!(g.player.skill_mastery["r"], 3);
        assert_eq!(
            g.mobs.iter().find(|m| m.kind == "dummy").unwrap().hp,
            hp - 20.
        );
        assert!(g.effects.iter().any(|fx| fx.kind == "burst"));
        assert!(
            g.command(Command::Skill {
                slot: "r".into(),
                x: 600.,
                y: 360.
            })
            .is_err()
        );
        let mut restored = Game::new(World::load(), Some(g.save_data()));
        assert!(
            restored
                .command(Command::Skill {
                    slot: "r".into(),
                    x: 600.,
                    y: 360.
                })
                .is_err()
        );
        // Directional X misses opposite-facing target, then hits when aimed correctly.
        restored
            .command(Command::Skill {
                slot: "x".into(),
                x: 600.,
                y: 360.,
            })
            .unwrap();
        assert_eq!(restored.player.skill_mastery["x"], 0);
        assert_eq!(restored.cooldowns["wind"], 3.8);
        step_seconds(&mut restored, 4.);
        restored
            .command(Command::Skill {
                slot: "x".into(),
                x: 796.,
                y: 360.,
            })
            .unwrap();
        assert_eq!(restored.player.skill_mastery["x"], 3);
        assert!(restored.effects.iter().any(|fx| fx.kind == "wind"));
        assert_eq!(restored.player.sword_xp, 0); // Independent universal technique mastery.
        assert_eq!(restored.player.cultivation, 0.);
    }

    #[test]
    fn professions_progress_from_real_actions_without_class_lock() {
        let mut g = Game::new(World::load(), None);
        walk_to(&mut g, 519., 281.);
        walk_to(&mut g, 952., 281.);
        walk_to(&mut g, 952., 384.);
        for _ in 0..3 {
            g.command(Command::Interact).unwrap();
            step_seconds(&mut g, 19.);
        }
        assert_eq!(g.player.profession_xp["herbalism"], 3);
        walk_to(&mut g, 952., 281.);
        walk_to(&mut g, 640., 281.);
        walk_to(&mut g, 640., 227.);
        g.command(Command::Craft {
            recipe: "pill".into(),
        })
        .unwrap();
        assert_eq!(g.player.profession_xp["alchemy"], 3);
        assert_eq!(g.player.inventory["herb"], 1);
        walk_to(&mut g, 640., 281.);
        walk_to(&mut g, 504., 281.);
        walk_to(&mut g, 504., 218.);
        g.command(Command::Trade {
            action: "sell_herb".into(),
        })
        .unwrap();
        g.command(Command::Trade {
            action: "buy_pill".into(),
        })
        .unwrap();
        assert_eq!(g.player.profession_xp["commerce"], 2);
        assert_eq!(g.player.inventory["herb"], 0);
        assert_eq!(g.player.inventory["pill"], 3);
        assert_eq!(g.player.realm, 0);
        assert_eq!(g.player.cultivation, 0.);
    }

    #[test]
    fn guard_mastery_requires_absorbing_real_mob_attack() {
        let mut g = Game::new(World::load(), None);
        g.command(Command::Skill {
            slot: "e".into(),
            x: 520.,
            y: 359.,
        })
        .unwrap();
        step_seconds(&mut g, 6.);
        assert_eq!(g.player.skill_mastery.get("e"), None);
        reach_town_gate(&mut g);
        enter_field_by_walk(&mut g);
        walk_to(&mut g, 660., 416.);
        g.command(Command::Skill {
            slot: "e".into(),
            x: 660.,
            y: 416.,
        })
        .unwrap();
        step_seconds(&mut g, 2.5);
        assert_eq!(g.player.skill_mastery.get("e"), Some(&2));
        assert!(g.player.hp < MAX_HP);
        assert!(g.player.hp > 90.);
        assert_eq!(g.player.cultivation, 0.);
    }

    #[test]
    fn old_character_sword_progress_is_migrated_and_free_to_learn() {
        let g = Game::new(World::load(), None);
        let mut value = serde_json::to_value(g.save_data()).unwrap();
        let player = value["player"].as_object_mut().unwrap();
        player.insert("sword_rank".into(), 3.into());
        player.insert("sword_xp".into(), 43.into());
        for field in [
            "equipped_weapon",
            "weapons",
            "weapon_xp",
            "learned_skills",
            "skill_mastery",
            "profession_xp",
        ] {
            player.remove(field);
        }
        let mut restored = Game::new(World::load(), Some(serde_json::from_value(value).unwrap()));
        assert_eq!(restored.player.equipped_weapon, "sword");
        assert_eq!(restored.player.weapons["sword"], 3);
        assert_eq!(restored.player.sword_rank, 3);
        assert_eq!(restored.player.weapon_xp["sword"], 43);
        assert_eq!(restored.player.sword_xp, 43);
        restored
            .command(Command::LearnSkill { skill: "r".into() })
            .unwrap();
        assert!(restored.player.learned_skills.contains(&"r".into()));
    }

    #[test]
    fn save_roundtrip() {
        let mut g = Game::new(World::load(), None);
        g.player.spirit_stones = 52;
        let bytes = serde_json::to_vec(&g.save_data()).unwrap();
        let saved = serde_json::from_slice(&bytes).unwrap();
        let restored = Game::new(World::load(), Some(saved));
        assert_eq!(restored.player.spirit_stones, 52)
    }
}
