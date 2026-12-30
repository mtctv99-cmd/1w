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
#[path="elevation.rs"]
mod elevation;
#[path="progression.rs"]
mod progression;
#[path="professions.rs"]
mod professions;
#[path="skill_learning.rs"]
mod skill_learning;
#[path="landscape.rs"]
mod landscape;
#[path="loot.rs"]
mod loot;
use npc_quests::{NpcQuestView, QuestBook, QuestProgress, QuestStatus};

#[path="appearance.rs"]
mod appearance;
#[path="storage.rs"]
mod storage;
#[path="carry.rs"]
mod carry;
#[path="equipment_layout.rs"]
mod equipment_layout;
#[path="traversal.rs"]
mod traversal;
#[path="sprint.rs"]
mod sprint;
#[path="village_migration.rs"]
mod village_migration;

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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub art_key: Option<String>,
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
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub loot:Option<loot::CreatureLootProfile>,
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
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub art_offset_y:Option<f32>,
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
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct VillageGroundPatch {
    pub id:String,
    pub name:String,
    pub kind:String,
    pub bounds:[f32;4],
    pub surface:String,
    pub surface_outline:Vec<[f32;2]>,
}
impl VillageGroundPatch {
    /// Exact authored polygon; AABB only accelerates culling and lookup.
    pub fn contains(&self,x:f32,y:f32)->bool{
        let [bx,by,w,h]=self.bounds;
        if x<bx||y<by||x>bx+w||y>by+h{return false}
        let p=&self.surface_outline;
        let mut inside=false;
        for i in 0..p.len(){
            let [ax,ay]=p[i];let [cx,cy]=p[(i+1)%p.len()];
            // Points on edges count as part of ground, consistently at chunk seams.
            let cross=(x-ax)*(cy-ay)-(y-ay)*(cx-ax);
            if cross.abs()<0.001&&x>=ax.min(cx)&&x<=ax.max(cx)&&y>=ay.min(cy)&&y<=ay.max(cy){return true;}
            if (ay>y)!=(cy>y) && x < (cx-ax)*(y-ay)/(cy-ay)+ax{inside=!inside;}
        }
        inside
    }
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
    #[serde(default,skip_serializing_if="Vec::is_empty")]
    pub ground_patches:Vec<VillageGroundPatch>,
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
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub elevation:Option<elevation::ElevationSurface>,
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
        if let Some(e)=&world.elevation { e.validate(world.width,world.height).expect("valid authored elevation"); }
        world.validate_habitats();
        world.validate_ground_patches();
        for m in &world.mobs {
            if m.kind=="dummy" {assert!(m.loot.is_none(),"training dummy never has loot");}
            if let Some(p)=&m.loot {
                assert!(matches!(p.classification.as_str(),"beast"|"demon_beast")&&(p.classification=="demon_beast"||p.cultivation_rank==0));
                assert!(p.carried.equipment.is_empty()&&p.carried.containers.is_empty(),"spawn seeds only stack inventory; unique equipment is acquired from ground");
                assert!(p.carried.validate().is_ok()&&!p.anatomical_materials().is_empty(),"valid creature loot data");
            }
        }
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
    /// Terrain textures do not determine collision or create resources.
    /// Ground patches are validated local polygons; exact real resource
    /// habitats/lot ownership remain authoritative separately.
    pub fn validate_ground_patches(&self) {
        let Some(d)=&self.design else{return};
        if d.ground_patches.is_empty(){return}
        let mut ids=std::collections::BTreeSet::new();
        for p in &d.ground_patches{
            let [x,y,w,h]=p.bounds;
            assert!(ids.insert(&p.id)&&w>0.&&h>0.&&x>=0.&&y>=0.&&x+w<=self.width&&y+h<=self.height,"invalid ground patch {}",p.id);
            assert!(matches!(p.surface.as_str(),"grass"|"meadow"|"forest_floor"|"rocky_ground"|"riparian_grass"|"shrine_ground"|"packed_earth"|"stone_wear"|"water"),"unknown surface {}",p.surface);
            assert!(p.surface_outline.len()>=3&&p.surface_outline.iter().all(|a| a[0].is_finite()&&a[1].is_finite()&&a[0]>=x&&a[0]<=x+w&&a[1]>=y&&a[1]<=y+h),"invalid outline {}",p.id);
            let area=p.surface_outline.iter().enumerate().map(|(i,a)|{let b=p.surface_outline[(i+1)%p.surface_outline.len()];a[0]*b[1]-a[1]*b[0]}).sum::<f32>().abs()/2.;
            assert!(area>4.,"degenerate natural patch {}",p.id);
        }
        for p in self.pois.iter().filter(|p|matches!(p.kind.as_str(),"ore"|"herb")){
            let Some(lot)=d.lots.iter().find(|l|Some(&l.id)==p.habitat_lot_id.as_ref()) else{continue};
            let surface=match lot.habitat.as_deref(){
                Some("rocky_outcrop")=>Some("rocky_ground"),
                Some("woodland_herbs")=>Some("forest_floor"),
                Some("riparian_herbs")=>Some("riparian_grass"),
                _=>None,
            };
            if let Some(surface)=surface {
                assert!(d.ground_patches.iter().any(|g|g.kind=="habitat"&&g.surface==surface&&g.contains(p.x,p.y)),"resource {} lacks actual matching authored natural surface",p.id);
            }
        }
    }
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
        if !self.elevation_supports(x,y,elevation::GROUND_GRADE){return true}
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
        if self.design.is_none()&&self.landscape.is_none(){return 1;}
        if self.paths.iter().any(|p| x >= p.x && x <= p.x+p.w && y >= p.y && y <= p.y+p.h) {
            return 1;
        }
        if let Some(landscape)=&self.landscape {
            return landscape.habitats.iter().find(|h|{let [hx,hy,hw,hh]=h.bounds;x>=hx&&y>=hy&&x<=hx+hw&&y<=hy+hh})
                .map_or(3,|h|if matches!(h.kind.as_str(),"entry_meadow"|"open_meadow"|"shrine_clearing"){2}else{3});
        }
        let Some(design)=&self.design else{return 1;};
        if design.lots.iter().any(|p| {
            let [lx,ly,lw,lh] = p.bounds;
            matches!(p.kind.as_str(), "crop" | "orchard" | "ridge") && x >= lx && x <= lx+lw && y >= ly && y <= ly+lh
        }) { return 6; }
        if design.ground_patches.iter().any(|p|matches!(p.surface.as_str(),"packed_earth"|"stone_wear")&&p.contains(x,y)){return 1;}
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
// Player presentation/fallback only; NPC and mob sprites remain four-way.
// Quantize the real vector to the nearest 45° octant; movement and attack
// geometry retain their existing full normalized vector, never quantized.
const PLAYER_DIAGONAL_BOUNDARY:f32=0.41421356; // tan(22.5°)
fn player_dir(x:f32,y:f32)->String{
    let (x,y)=(finite(x),finite(y));
    let (a,b)=(x.abs(),y.abs());
    if a==0. && b==0. {return "down".into();}
    if a < b*PLAYER_DIAGONAL_BOUNDARY {return if y<0.{"up"}else{"down"}.into();}
    if b < a*PLAYER_DIAGONAL_BOUNDARY {return if x<0.{"left"}else{"right"}.into();}
    match (x<0.,y<0.) {
        (false,false)=>"down_right",(true,false)=>"down_left",
        (false,true)=>"up_right",(true,true)=>"up_left",
    }.into()
}
fn player_facing_vector(facing:&str)->(f32,f32){
    const D:f32=std::f32::consts::FRAC_1_SQRT_2;
    match facing{
        "left"=>(-1.,0.),"right"=>(1.,0.),"up"=>(0.,-1.),
        "down_right"=>(D,D),"down_left"=>(-D,D),"up_right"=>(D,-D),"up_left"=>(-D,-D),
        _=>(0.,1.),
    }
}
const MAX_WEAPON_RANK: u8 = 3;
const WEAPONS: &[&str] = &["sword", "blade", "fan", "seal"];
const UNARMED: &str = "unarmed";
const DODGE_IFRAMES: f32 = 0.18;
const DODGE_BASE_DISTANCE:f32=60.;
const DODGE_MAX_DISTANCE:f32=132.;
const DODGE_BASE_COST:f32=20.;
const DODGE_MAX_COST:f32=36.;
const DODGE_BASE_CD:f32=0.8;
const DODGE_MAX_CD:f32=1.3;
const DODGE_MAX_CHARGE:f32=0.75;
const DODGE_MAX_HOLD:f32=4.;
const DODGE_MAX_IFRAMES:f32=0.24;
// Fictional mobility classification is measured on Rust simulation ticks.
// Legacy direct Dodge/Begin/Release remain immediate for earlier clients.
const DODGE_TAP_MAX:f32=0.18;
const DODGE_DOUBLE_WINDOW:f32=0.18;
const BLINK_DISTANCE:f32=100.;
const BLINK_COST:f32=28.;
const BLINK_CD:f32=1.1;
const BLINK_IFRAMES:f32=0.18;
const BLINK_TTL:f32=0.36;
const BLINK_MIN_TRAVEL:f32=8.;
#[derive(Debug,Clone,Copy)]
struct DodgeCharge{held:f32,direction:(f32,f32),gesture:bool,second:bool}
#[derive(Debug,Clone,Copy)]
struct DodgePending{age:f32,direction:(f32,f32)}
#[derive(Debug,Clone,Serialize)]
pub struct DodgeChargeView{
 pub charging:bool,pub held_seconds:f32,pub max_charge_seconds:f32,
 pub held_fraction:f32,pub fraction:f32,pub distance_px:f32,pub stamina_cost:f32,
 pub cooldown_seconds:f32,pub evade_seconds:f32,pub base_distance_px:f32,pub max_distance_px:f32,
 pub can_begin:bool,pub reason:Option<String>,
 pub pending_tap:bool,pub pending_seconds:f32,pub double_window_seconds:f32,
 pub tap_max_seconds:f32,pub blink_distance_px:f32,pub blink_stamina_cost:f32,pub blink_cooldown_seconds:f32,
}
const LEARNABLE_SKILLS: &[&str] = &["q", "e", "r", "x", "kick"];

fn default_weapon() -> String {
    "sword".into()
}
fn weapon_name(id: &str) -> &'static str {
    match id {
        "sword" => "Thanh Phong Kiếm",
        "blade" => "Trảm Phong Đao",
        "fan" => "Linh Vũ Phiến",
        "seal" => "Huyền Linh Ấn",
        UNARMED => "Tay không",
        _ => "Vũ khí",
    }
}

#[derive(Debug, Clone, Copy)]
struct AttackSpec {
    skill_id: &'static str,
    effect: &'static str,
    cooldown: &'static str,
    cost: f32,
    stamina_cost: bool,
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
            stamina_cost: false,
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
    fn unarmed_attack(kick: bool) -> Self {
        // Innate physical abilities, independent from equipped weapon rank or XP.
        Self {
            skill_id: if kick { "kick" } else { "punch" },
            effect: if kick { "kick" } else { "punch" },
            cooldown: if kick { "kick" } else { "strike" },
            cost: if kick { 9. } else { 4. },
            stamina_cost: true,
            recovery: if kick { 0.56 } else { 0.30 },
            range: if kick { 36. } else { 26. },
            damage: if kick { 12. } else { 8. },
            cone: if kick { 0.72 } else { 0.60 },
            ttl: if kick { 0.30 } else { 0.22 },
            mastery_gain: 2,
            weapon_bound: false,
            radial: false,
        }
    }
    fn universal(skill_id: &str) -> Option<Self> {
        match skill_id {
            "r" => Some(Self {
                skill_id: "r",
                effect: "burst",
                cooldown: "burst",
                cost: 22.,
                stamina_cost: false,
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
                stamina_cost: false,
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
    #[serde(default)] pub appearance:appearance::PlayerAppearance,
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
    #[serde(default="storage::starter_storage")]
    pub storage: Option<loot::StorageArtifact>,
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub last_storage_drop: Option<storage::StorageLoss>,
    pub sword_rank: u8,
    #[serde(default = "default_weapon")]
    pub equipped_weapon: String,
    #[serde(default)]
    pub weapons: BTreeMap<String, u8>,
    #[serde(default)]
    pub equipment_instances:Vec<loot::EquipmentInstance>,
    #[serde(default)] pub gear_slots:BTreeMap<String,String>,
    #[serde(default)] pub equipment_layout_version:u8,
    #[serde(default)] pub gear_right_hand_exact:bool,
    #[serde(default)]
    pub weapon_xp: BTreeMap<String, u32>,
    #[serde(default = "skill_learning::missing_list")]
    pub learned_skills: Vec<String>,
    #[serde(default)]
    pub skill_learning_version:u8,
    #[serde(default)]
    pub skill_mastery: BTreeMap<String, u32>,
    #[serde(default)]
    pub potential: progression::Potential,
    #[serde(default)]
    pub technique_mastery: BTreeMap<String,u32>,
    #[serde(default)]
    pub technique_mastery_version:u8,
    #[serde(default)]
    pub profession_xp: BTreeMap<String, u32>,
    #[serde(default)]
    pub profession_learning_version:u8,
    pub meditating: bool,
    #[serde(default)]
    pub resting: bool,
    pub alive: bool,
    #[serde(default)] pub traversal:traversal::TraversalState,
}
impl Player {
    fn new(spawn: [f32; 2]) -> Self {
        Self {
            name: "Vân Du".into(),
            appearance:appearance::PlayerAppearance::default(),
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
            storage:storage::starter_storage(),
            last_storage_drop:None,
            sword_rank: 1,
            equipped_weapon: default_weapon(),
            weapons: BTreeMap::from([("sword".into(), 1)]),
            equipment_instances:vec![loot::EquipmentInstance{id:"equipment:starter-sword".into(),item_id:"sword".into(),rank:1}],
            gear_slots:BTreeMap::from([(equipment_layout::RIGHT.into(),"equipment:starter-sword".into())]),
            equipment_layout_version:equipment_layout::VERSION,gear_right_hand_exact:false,
            weapon_xp: BTreeMap::from([("sword".into(), 0)]),
            learned_skills: Vec::new(),
            skill_learning_version:skill_learning::VERSION,
            skill_mastery: BTreeMap::new(),
            potential:progression::Potential::default(),
            technique_mastery:BTreeMap::new(),
            technique_mastery_version:1,
            profession_xp: BTreeMap::new(),
            profession_learning_version:professions::VERSION,
            meditating: false,
            resting: false,
            alive: true,
            traversal:traversal::TraversalState::default(),
        }
    }
    fn restore_equipment(&mut self)->Result<(),String> {
        if self.equipment_layout_version>equipment_layout::VERSION{return Err(format!("Bản lưu trang bị thuộc phiên bản mới hơn ({}).",self.equipment_layout_version));}
        if self.equipment_layout_version>=1 {
            // Do not silently discard, duplicate or grant any gear in current saves.
            equipment_layout::validate(self)?;
        }else{
        // Original Alpha saves only had sword_rank and sword_xp.
        if self.equipment_instances.is_empty() {
            self.weapons.retain(|id,rank|WEAPONS.contains(&id.as_str())&&*rank>0);
            self.weapons.entry("sword".into()).or_insert(self.sword_rank.clamp(1,MAX_WEAPON_RANK));
            self.equipment_instances=self.weapons.iter().map(|(id,rank)|loot::EquipmentInstance{
                id:if id=="sword"{"equipment:starter-sword".to_owned()}else{format!("equipment:legacy-{id}")},
                item_id:id.clone(),rank:(*rank).clamp(1,MAX_WEAPON_RANK)
            }).collect();
        } else {
            let mut ids=std::collections::BTreeSet::new();
            self.equipment_instances.retain(|e|e.valid()&&ids.insert(e.id.clone()));
        }
        }
        self.rebuild_weapon_projection();
        self.weapon_xp
            .retain(|id, _| WEAPONS.contains(&id.as_str()));
        self.weapon_xp
            .entry("sword".into())
            .or_insert(self.sword_xp);
        self.sword_xp = self.weapon_xp["sword"];
        if self.equipment_layout_version==0{equipment_layout::migrate_legacy(self)?;}else if self.equipment_layout_version==1{equipment_layout::migrate_v1(self)?;}else{equipment_layout::validate(self)?;}
        self.learned_skills
            .retain(|id| LEARNABLE_SKILLS.contains(&id.as_str()));
        self.learned_skills.sort();
        self.learned_skills.dedup();
        self.skill_mastery
            .retain(|id, _| matches!(id.as_str(), "strike" | "punch" | "kick") || LEARNABLE_SKILLS.contains(&id.as_str()));
        Ok(())
    }
    pub(super) fn rebuild_weapon_projection(&mut self){
        self.weapons.clear();
        for e in &self.equipment_instances{
            if !loot::weapon_item(&e.item_id){continue;}
            let rank=self.weapons.entry(e.item_id.clone()).or_default();
            *rank=(*rank).max(e.rank);
        }
        self.sword_rank=self.weapons.get("sword").copied().unwrap_or(1);
        if self.equipment_layout_version==0 {
            if self.equipped_weapon!="unarmed"&&!self.weapons.contains_key(&self.equipped_weapon) {
                self.equipped_weapon=self.weapons.keys().next().cloned().unwrap_or_else(||"unarmed".into());
            }
        }else{equipment_layout::refresh_right(self);}
    }
    pub(super) fn receive_equipment_instances(&mut self,items:&[loot::EquipmentInstance])->Result<(),String>{
        let mut ids=self.equipment_instances.iter().map(|e|e.id.as_str()).collect::<std::collections::BTreeSet<_>>();
        for e in items {
            if !e.valid()||!ids.insert(e.id.as_str()){return Err("Trang bị không hợp lệ hoặc đã tồn tại.".into());}
        }
        self.equipment_instances.extend_from_slice(items);
        self.rebuild_weapon_projection();
        Ok(())
    }
    pub(super) fn record_crafted_weapon(&mut self,item_id:&str,rank:u8,instance_id:String)->Result<(),String>{
        if let Some(existing)=self.equipment_instances.iter_mut().filter(|e|e.item_id==item_id)
            .max_by(|a,b|a.rank.cmp(&b.rank).then_with(||b.id.cmp(&a.id))){
            existing.rank=rank;
        } else {
            self.receive_equipment_instances(&[loot::EquipmentInstance{id:instance_id,item_id:item_id.into(),rank}])?;
        }
        self.rebuild_weapon_projection();Ok(())
    }
    /// Stage exact item arithmetic on a candidate Player. Admission is checked
    /// once after every recipe/transfer has reached its final actual shape.
    pub(super) fn add_stack(&mut self,id:&str,n:u32)->Result<(),String>{
        if n==0||!loot::stack_item(id){return Err("Vật phẩm hoặc số lượng không hợp lệ.".into())}
        if id=="spirit_stone"{
            self.spirit_stones=self.spirit_stones.checked_add(n).ok_or("Không thể chứa thêm linh thạch.")?;
        }else{
            let total=self.inventory.get(id).copied().unwrap_or(0).checked_add(n).ok_or("Số lượng vật phẩm vượt giới hạn.")?;
            self.inventory.insert(id.to_owned(),total);
        }
        Ok(())
    }
    pub(super) fn remove_stack(&mut self,id:&str,n:u32)->Result<(),String>{
        if n==0{return Err("Số lượng vật phẩm không hợp lệ.".into())}
        let q=self.inventory.get_mut(id).ok_or("Không đủ nguyên liệu.")?;
        if *q<n{return Err("Không đủ nguyên liệu.".into())}
        *q-=n;Ok(())
    }
    pub(super) fn receive_loot(&mut self,payload:&loot::LootPayload)->Result<(),String>{
        payload.validate()?;
        let mut staged=self.clone();
        if payload.containers.len()>1{return Err("Chỉ có thể mang một pháp khí trữ vật đang dùng.".into());}
        if let Some(container)=payload.containers.first(){staged.receive_storage_container(container)?;}
        let mut next=staged.clone();
        for (id,n) in &payload.stacks {next.add_stack(id,*n)?;}
        next.receive_equipment_instances(&payload.equipment)?;
        // A recovery exception, if any, belongs only to the exact sealed
        // container; the loose items still obey ordinary admission.
        carry::validate(&staged,&next,carry::Admission::Acquire)?;
        *self=next;Ok(())
    }
    fn restore_progression(&mut self){
        self.potential.normalize(self.realm);
        // Old Q/strike slot XP may contain multiple weapons: do not invent a
        // history or split it arbitrarily. Exact universal counters migrate once.
        if self.technique_mastery_version==0 {
            for slot in ["e","r","x","punch","kick"]{
                if let Some(xp)=self.skill_mastery.get(slot){self.technique_mastery.entry(progression::technique_id(None,slot)).or_insert(*xp);}
            }
            self.technique_mastery_version=1;
        }
        self.technique_mastery.retain(|id,_|{
            ["e","r","x","punch","kick"].iter().any(|slot|*id==progression::technique_id(None,slot))||
                WEAPONS.iter().any(|weapon|["strike","q"].iter().any(|slot|*id==progression::technique_id(Some(weapon),slot)))
        });
        self.hp=finite(self.hp).clamp(0.,self.max_hp());
        self.qi=finite(self.qi).clamp(0.,self.max_qi());
        self.stamina=finite(self.stamina).clamp(0.,self.max_stamina());
    }
    pub fn derived_stats(&self)->progression::DerivedStats {self.potential.derived(MAX_HP,MAX_QI,MAX_STAMINA)}
    fn max_hp(&self)->f32{self.derived_stats().max_hp}
    fn max_qi(&self)->f32{self.derived_stats().max_qi}
    fn max_stamina(&self)->f32{self.derived_stats().max_stamina}
    fn technique_xp(&self,id:&str)->u32{self.technique_mastery.get(id).copied().unwrap_or(0)}
    fn add_technique_mastery(&mut self,id:&str,amount:u32){let xp=self.technique_mastery.entry(id.into()).or_default();*xp=xp.saturating_add(amount);}
    fn technique_views(&self)->Vec<progression::TechniqueView>{
        let mut out=Vec::new();
        for weapon in WEAPONS {
            for q in [false,true]{
                let Some(spec)=AttackSpec::weapon_attack(weapon,q) else{continue};
                let slot=spec.skill_id;
                let id=progression::technique_id(Some(weapon),slot);
                let xp=self.technique_xp(&id);
                let label=match (*weapon,q){("sword",false)=>"Kiếm pháp",("sword",true)=>"Kiếm khí",("blade",false)=>"Đao pháp",("blade",true)=>"Đao khí",("fan",false)=>"Phiến pháp",("fan",true)=>"Linh phong",("seal",false)=>"Ấn pháp",("seal",true)=>"Pháp ấn",_=>"Vũ kỹ"};
                let learned=!q||self.learned_skills.iter().any(|s|s==slot);
                out.push(progression::TechniqueView{id,label:label.into(),slot:slot.into(),weapon_id:Some((*weapon).into()),available:learned&&self.weapons.contains_key(*weapon),learned,
                    mastery_xp:xp,mastery_rank:progression::technique_rank(xp),mastery_progress_xp:progression::technique_progress_xp(xp),mastery_progress_need:progression::TECHNIQUE_STEP,mastery_maxed:progression::technique_maxed(xp),mastery_damage_bonus:progression::weapon_technique_bonus(xp),cost:spec.cost,resource:"qi",cooldown_seconds:spec.recovery,range:spec.range,base_damage:spec.damage,cast_shape:"cone",arc_cos:Some(spec.cone),hit_padding:7.,omni_radius:12.,cast_style:"instant",allows_movement:true,learn_cost_stones:0,element:None,affinity:progression::affinity(&self.roots,None)});
            }
        }
        // Unarmed is innate, not a crafted weapon or class. Specs are from the
        // actual unarmed attack constructor in the combat module integration.
        for kick in [false,true] {
            let spec=AttackSpec::unarmed_attack(kick);
            let slot=spec.skill_id;let id=progression::technique_id(None,slot);let xp=self.technique_xp(&id);
            let bonus=(self.skill_mastery.get(slot).copied().unwrap_or(0)/20).min(30) as f32*2.;
            out.push(progression::TechniqueView{id,label:if kick{"Cước pháp".into()}else{"Quyền pháp".into()},slot:slot.into(),weapon_id:if kick{None}else{Some("unarmed".into())},available:!kick||self.learned_skills.iter().any(|s|s=="kick"),learned:!kick||self.learned_skills.iter().any(|s|s=="kick"),mastery_xp:xp,mastery_rank:progression::technique_rank(xp),mastery_progress_xp:progression::technique_progress_xp(xp),mastery_progress_need:progression::TECHNIQUE_STEP,mastery_maxed:progression::technique_maxed(xp),mastery_damage_bonus:bonus,cost:spec.cost,resource:"stamina",cooldown_seconds:spec.recovery,range:spec.range,base_damage:spec.damage,cast_shape:"cone",arc_cos:Some(spec.cone),hit_padding:7.,omni_radius:12.,cast_style:"instant",allows_movement:true,learn_cost_stones:0,element:None,affinity:progression::affinity(&self.roots,None)});
        }
        for (slot,label) in [("e","Hộ thể"),("r","Linh Chấn"),("x","Phong Nhận")] {
            let id=progression::technique_id(None,slot);let xp=self.technique_xp(&id);
            let learned=self.learned_skills.iter().any(|s|s==slot);
            let (cost,cooldown_seconds,range,base_damage)=if let Some(spec)=AttackSpec::universal(slot){(spec.cost,spec.recovery,spec.range,spec.damage)}else{(9.,5.,0.,0.)};
            let bonus=if slot=="e"{0.}else{(self.skill_mastery.get(slot).copied().unwrap_or(0)/20).min(30) as f32*2.};
            out.push(progression::TechniqueView{id,label:label.into(),slot:slot.into(),weapon_id:None,available:learned,learned,mastery_xp:xp,mastery_rank:progression::technique_rank(xp),mastery_progress_xp:progression::technique_progress_xp(xp),mastery_progress_need:progression::TECHNIQUE_STEP,mastery_maxed:progression::technique_maxed(xp),mastery_damage_bonus:bonus,cost,resource:"qi",cooldown_seconds,range,base_damage,cast_shape:if slot=="e"{"self"}else if slot=="r"{"circle"}else{"cone"},arc_cos:AttackSpec::universal(slot).filter(|s|!s.radial).map(|s|s.cone),hit_padding:if slot=="e"{0.}else{7.},omni_radius:if slot=="x"{12.}else{0.},cast_style:"instant",allows_movement:true,learn_cost_stones:skill_learning::cost(slot),element:None,affinity:progression::affinity(&self.roots,None)});
        }
        out
    }
    fn equipped_rank(&self) -> u8 {
        equipment_layout::right_instance(self).map(|e|e.rank).unwrap_or(1).clamp(1,MAX_WEAPON_RANK)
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
/// Presentation events only. Kept in live Mob, never persisted in SaveData.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct MobVisual {
    pub generation: u32,
    pub facing: String,
    pub moving: bool,
    pub attack_seq: u32,
    pub attack_facing: String,
    pub attack_remaining: f32,
    pub attack_hit: bool,
    pub hurt_seq: u32,
    pub hurt_facing: String,
    pub hurt_remaining: f32,
}
impl Default for MobVisual {
    fn default() -> Self {
        Self { generation:0,facing:"down".into(),moving:false,attack_seq:0,attack_facing:"down".into(),attack_remaining:0.,attack_hit:false,hurt_seq:0,hurt_facing:"down".into(),hurt_remaining:0. }
    }
}
impl MobVisual {
    fn reset(&mut self, advance:bool) {
        let generation=if advance {self.generation.saturating_add(1)}else{self.generation};
        *self=Self{generation,..Self::default()};
    }
    fn tick(&mut self, dt:f32) {
        self.moving=false;
        self.attack_remaining=(self.attack_remaining-dt).max(0.);
        self.hurt_remaining=(self.hurt_remaining-dt).max(0.);
        if self.attack_remaining==0. {self.attack_hit=false;}
    }
    fn moved(&mut self, dx:f32, dy:f32) {
        if dx!=0. || dy!=0. {self.facing=dir(dx,dy);self.moving=true;}
    }
    fn attempt(&mut self, dx:f32, dy:f32, hit:bool) {
        if dx!=0. || dy!=0. {self.facing=dir(dx,dy);}
        self.attack_facing=self.facing.clone();
        self.attack_seq=self.attack_seq.wrapping_add(1);
        self.attack_remaining=0.35;
        self.attack_hit=hit;
    }
    fn damaged(&mut self, previous_hp:f32, hp:f32) {
        // The authoritative corpse/dead HP owns death; never animate an
        // additional live hurt event at the corpse position.
        if hp<=0. {self.moving=false;self.attack_remaining=0.;self.attack_hit=false;self.hurt_remaining=0.;}
        else if hp<previous_hp {self.hurt_facing=self.facing.clone();self.hurt_seq=self.hurt_seq.wrapping_add(1);self.hurt_remaining=0.22;}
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
    #[serde(skip)]
    pub visual: MobVisual,
    #[serde(default)]
    pub carried_loot:Option<loot::LootPayload>,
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
            visual: MobVisual::default(),
            carried_loot:Some(m.loot.as_ref().map_or_else(loot::LootPayload::default,|p|p.carried.clone())),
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
    /// Transient intended orientation for authored player action art. The
    /// endpoints remain actual collision-swept travel or actual cast range.
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub facing:Option<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Log {
    pub id: u64,
    pub text: String,
    pub kind: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SaveData {
    #[serde(default)]pub inventory_revision:u32,
    #[serde(default,skip_serializing_if="village_migration::is_legacy_revision")]
    pub village_layout_revision:u32,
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
    #[serde(default)]pub ground_loot:Vec<loot::GroundDrop>,
    #[serde(default)]pub corpses:Vec<loot::Corpse>,
}
impl ZoneState {
    fn fresh(world: &World) -> Self {
        Self {
            mobs: world.mobs.iter().map(Mob::new).collect(),
            resource_timers: BTreeMap::new(),
            ground_loot:vec![],corpses:vec![],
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
                if def.kind!="dummy" {
                    if let Some(carried)=prior.carried_loot.as_ref().filter(|p|p.validate().is_ok()) {fresh.carried_loot=Some(carried.clone());}
                    else if fresh.hp<=0. {fresh.carried_loot=Some(loot::LootPayload::default());}
                } else {fresh.carried_loot=Some(loot::LootPayload::default());}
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
        loot::restore_ground(world,&mut saved.ground_loot,&mut saved.corpses);
        Self {
            mobs,
            resource_timers: saved.resource_timers,
            ground_loot:saved.ground_loot,corpses:saved.corpses,
        }
    }
    fn tick_inactive(&mut self, world: &World, dt: f32) {
        loot::tick_ground(&mut self.ground_loot,&mut self.corpses,dt);
        self.resource_timers.retain(|_, v| {
            *v = (*v - dt).max(0.);
            *v > 0.
        });
        for m in &mut self.mobs {
            m.visual.reset(false); // inactive zones never replay old presentation events; preserve generation
            m.attack_cd = (m.attack_cd - dt).max(0.);
            if m.hp <= 0. {
                if m.carried_loot.as_ref().is_some_and(|p|!p.empty()){continue;}
                m.respawn -= dt;
                if m.respawn <= 0. {
                    if let Some(def) = world.mobs.iter().find(|def| def.id == m.id) {
                        let generation=m.visual.generation.saturating_add(1);
                        *m = Mob::new(def);m.visual.generation=generation;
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
    pub appearance_catalog:Vec<appearance::Preset>,
    pub appearance_reason:Option<String>,
    pub storage: storage::StorageView,
    pub equipment:equipment_layout::EquipmentView,
    pub traversal:traversal::TraversalView,
    pub sprint:sprint::SprintView,
    pub elevation:elevation::ElevationView,
    pub dodge_charge:DodgeChargeView,
    pub mobs: Vec<loot::MobView>,
    pub effects: Vec<Effect>,
    pub logs: Vec<Log>,
    pub cooldowns: BTreeMap<String, f32>,
    pub resource_timers: BTreeMap<String, f32>,
    pub ground_loot:Vec<loot::GroundDropView>,
    pub corpses:Vec<loot::CorpseView>,
    pub item_catalog:Vec<loot::ItemDefinition>,
    pub realm_name: String,
    pub breakthrough_need: f32,
    pub skill_rank: u32,
    pub progression:progression::ProgressionView,
    pub techniques:Vec<progression::TechniqueView>,
    pub skill_lessons:Vec<skill_learning::LessonView>,
    pub professions:Vec<professions::ProfessionView>,
    pub profession_catalog:Vec<professions::ProfessionCatalogEntry>,
    pub profession_lessons:Vec<professions::LessonView>,
    pub cast_targets:BTreeMap<String,Vec<String>>,
    pub time: f32,
    pub last_message: String,
}
/// One immediate cast; no held/repeating action or persistent target lock.
#[derive(Debug, Deserialize)]
#[serde(tag = "mode", rename_all = "snake_case")]
pub enum CastAim {
    Pointer { x: f32, y: f32 },
    Direction { dx: f32, dy: f32 },
    Auto { #[serde(default)] target_id: Option<String> },
}
#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Command {
    SetAppearance(appearance::AppearanceRequest),
    Input {
        dx: f32,
        dy: f32,
        #[serde(default)] sprint:bool,
    },
    Strike {
        x: f32,
        y: f32,
    },
    Kick {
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
    DodgeBegin {dx:f32,dy:f32},
    DodgeRelease {dx:f32,dy:f32},
    DodgeGestureBegin {dx:f32,dy:f32},
    DodgeGestureRelease {dx:f32,dy:f32},
    DodgeCancel,
    Cast { slot: String, #[serde(default)] aim: Option<CastAim> },
    Mount,
    EquipMount{mount:traversal::MountKind},
    Interact,
    PickupLoot{drop_id:u64},
    HarvestCorpse{corpse_id:u64},
    DropItem{item_id:String,quantity:u32},
    DropEquipment{instance_id:String},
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
    AllocatePotential {attribute:String,amount:u32,expected_unspent:u32,expected_allocated:u32},
    Craft {
        recipe: String,
    },
    EquipWeapon {
        weapon: String,
    },
    EquipGear {slot:String,instance_id:String},
    UnequipGear {slot:String},
    BuyGear {item_id:String},
    LearnSkill {
        skill: String,
        #[serde(default)] source_id:String,
    },
    LearnProfession { profession_id:String, source_kind:professions::SourceKind, source_id:String },
    UseItem {
        item: String,
    },
    Trade {
        action: String,
    },
    BuyStorage { kind:loot::StorageKind },
    DropStorage,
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
    pub ground_loot:Vec<loot::GroundDrop>,
    pub corpses:Vec<loot::Corpse>,
    pub time: f32,
    pub next_id: u64,
    pub last_message: String,
    movement: (f32, f32),
    input_age: f32,
    sprint:sprint::Sprint,
    guard: f32,
    evade: f32,
    dodge_charge:Option<DodgeCharge>,
    dodge_pending:Option<DodgePending>,
    guard_mastery_awarded: bool,
    worlds: BTreeMap<String, World>,
    inactive_zones: BTreeMap<String, ZoneState>,
    npc_sim: npc::NpcSimulation,
    quests: QuestBook,
    pet_motion:Option<equipment_layout::PetMotion>,
}
impl Game {
    pub fn new(world: World, save: Option<SaveData>) -> Self {
        Self::try_new(world,save).expect("valid game save or reviewed layout migration")
    }
    pub fn try_new(world: World, mut save: Option<SaveData>) -> Result<Self,String> {
        let starting_id = world.id.clone();
        let mut worlds = BTreeMap::from([(starting_id.clone(), world)]);
        for &(id, _) in world_registry::ACTIVE_WORLDS {
            if !worlds.contains_key(id) {
                let world = World::load_id(id).expect("registered world");
                worlds.insert(world.id.clone(), world);
            }
        }
        // Validate adjacent authored boundary heights against one fixed datum.
        // Seam geometry remains the old exact approved horizontal corridor.
        for &(a,b,x,[low,high]) in world_registry::EXTERIOR_SEAMS {
            let za=&worlds[a];let zb=&worlds[b];let oa=exterior::origin(a).unwrap().1;let ob=exterior::origin(b).unwrap().1;
            let mut y=low;
            while y<=high{
                assert!((za.ground_z(x-oa[0],y-oa[1])-zb.ground_z(x-ob[0],y-ob[1])).abs()<0.001,"elevation seam mismatch {a}–{b}");
                y+=1.;
            }
        }
        professions::validate_sources(&worlds);
        skill_learning::validate_sources();
        let mut migration=village_migration::MigrationReport::default();
        if let Some(s)=save.as_mut(){
            professions::migrate(&mut s.player)?;
            skill_learning::migrate(&mut s.player)?;
            if s.inventory_revision>carry::CURRENT_INVENTORY_REVISION{return Err(format!("Bản lưu hành trang thuộc phiên bản mới hơn ({}).",s.inventory_revision));}
            if s.village_layout_revision>village_migration::CURRENT_LAYOUT_REVISION{return Err(format!("Bản lưu thuộc bố cục mới hơn ({}).",s.village_layout_revision));}
            if village_migration::CURRENT_LAYOUT_REVISION==village_migration::TARGET_REV&&s.village_layout_revision!=village_migration::TARGET_REV{
                let legacy=village_migration::LegacyLayout::load();
                migration=village_migration::migrate(s,&worlds,&legacy).map_err(|e|format!("Không thể di chuyển bản lưu làng từ {}: {e}",legacy.legacy_source_revision))?;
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
            ground_loot:vec![],corpses:vec![],
            time: 0.,
            next_id: 1,
            last_message: String::new(),
            movement: (0., 0.),
            input_age: 1.,
            sprint:sprint::Sprint::default(),
            guard: 0.,
            evade: 0.,
            dodge_charge:None,
            dodge_pending:None,
            guard_mastery_awarded: false,
            worlds,
            inactive_zones: BTreeMap::new(),
            npc_sim,
            quests,
            pet_motion:None,
        };
        if let Some(mut s) = save {
            g.player = s.player;
            g.player.restore_equipment()?;
            g.player.restore_storage(s.inventory_revision)?;
            // Old sealed packages may be carried by a monster or lie in an
            // inactive region; capture the owner recovery ceiling exactly once
            // before any new gameplay can acquire physical mass.
            if s.inventory_revision<carry::CURRENT_INVENTORY_REVISION {
                let lost=g.player.last_storage_drop.as_ref().map(|d|d.artifact_id.clone());
                if let Some(id)=lost {
                    let package=s.zone_states.values().flat_map(|z|z.ground_loot.iter().map(|d|&d.payload).chain(z.mobs.iter().filter_map(|m|m.carried_loot.as_ref())))
                        .flat_map(|p|&p.containers).find(|a|a.id==id);
                    if let Some(a)=package {g.player.capture_legacy_recovery_limit(a)?;}
                }
            }
            g.player.restore_progression();
            g.player.meditating = false;
            g.player.resting = false;
            g.logs = s.logs;
            g.next_id = s.next_id.max(1);
            let local_valid=if let Some((space,_))=exterior::origin(&g.world.id) {
                exterior::to_global(&g.world.id,[g.player.x,g.player.y]).and_then(|p|exterior::locate(&g.worlds,space,p)).is_some_and(|(id,_)|id==g.world.id)
            } else { !g.world.blocked(g.player.x,g.player.y) };
            if s.world_id != g.world.id || !local_valid {
                [g.player.x, g.player.y] = g.world.spawn;
                g.player.traversal.active=false;
            }
            let active = ZoneState::restore(&g.world, s.zone_states.remove(&g.world.id));
            g.mobs = active.mobs;
            g.resource_timers = active.resource_timers;
            g.ground_loot=active.ground_loot;g.corpses=active.corpses;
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
                        "kick" => *v <= 0.56,
                        "slash" => *v <= 1.4,
                        "guard" => *v <= 5.,
                        "dodge" => *v <= DODGE_MAX_CD,
                        "burst" => *v <= 6.,
                        "wind" => *v <= 3.8,
                        _ => false,
                    }
            });
        }
        let mut used=std::collections::BTreeSet::new();
        g.ground_loot.retain(|d|used.insert(d.id));
        g.corpses.retain(|c|used.insert(c.id));
        for zone in g.inactive_zones.values_mut(){zone.ground_loot.retain(|d|used.insert(d.id));zone.corpses.retain(|c|used.insert(c.id));}
        if let Some(max)=used.iter().next_back(){g.next_id=g.next_id.max(*max);}
        g.validate_traversal();
        if g.logs.is_empty() {
            g.note(
                &format!("Bước vào {}. Đạo đồ do chính bạn quyết định.", g.world.name),
                "world",
            );
        }
        if migration.moved.iter().any(|m|m.kind=="player"){
            g.note("Bố cục Thanh Khê Thôn đã đổi. Vị trí cũ không còn an toàn; đã chuyển tới điểm đi được trong cùng khu vực hoặc tầng.","world");
        }else if migration.moved.iter().any(|m|matches!(m.kind,"ground"|"corpse")){
            g.note("Bố cục Thanh Khê Thôn đã đổi. Vật phẩm rơi bị chặn được chuyển tới điểm có thể nhặt trong cùng khu vực.","world");
        }
        Ok(g)
    }
    pub fn snapshot(&self) -> State {
        let speed = if self.player.alive && self.input_age < 0.35 {
            self.movement_speed()*if self.sprint_eligible(){sprint::MULTIPLIER}else{1.}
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
            appearance_catalog:appearance::catalog().to_vec(),
            appearance_reason:self.appearance_reason().map(str::to_owned),
            storage:self.storage_view(),
            equipment:self.equipment_view(),
            traversal:self.traversal_view(),
            sprint:self.sprint_view(),
            elevation:self.elevation_view(),
            dodge_charge:self.dodge_charge_view(),
            mobs: self.mobs.iter().map(loot::MobView::from_mob).collect(),
            effects: self.effects.clone(),
            logs: self.logs.clone(),
            cooldowns: self.cooldowns.clone(),
            resource_timers: self.resource_timers.clone(),
            ground_loot:loot::ground_views(&self.ground_loot,&self.world.id,Some(&self.player)),
            corpses:loot::corpse_views(&self.corpses,&self.world.id,Some(&self.player)),
            item_catalog:loot::catalog().to_vec(),
            realm_name: self.player.realm_name().into(),
            breakthrough_need: self.player.breakthrough_need(),
            skill_rank: self.player.skill_rank(),
            progression:self.player.potential.view(self.player.realm,MAX_HP,MAX_QI,MAX_STAMINA),
            techniques:self.player.technique_views(),
            skill_lessons:self.skill_lessons(),
            professions:professions::views(&self.player),
            profession_catalog:professions::catalog_views(),
            profession_lessons:self.profession_lessons(),
            cast_targets:self.cast_targets(),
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
                ground_loot:self.ground_loot.clone(),corpses:self.corpses.clone(),
            },
        );
        SaveData {
            inventory_revision:carry::CURRENT_INVENTORY_REVISION,
            village_layout_revision: village_migration::CURRENT_LAYOUT_REVISION, // activate final revision only after authored geometry release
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
            for m in &mut self.mobs {m.visual.reset(true);}
            let current = ZoneState {
                mobs: std::mem::take(&mut self.mobs),
                resource_timers: std::mem::take(&mut self.resource_timers),
                ground_loot:std::mem::take(&mut self.ground_loot),corpses:std::mem::take(&mut self.corpses),
            };
            self.inactive_zones.insert(self.world.id.clone(), current);
            let next = self
                .inactive_zones
                .remove(target_id)
                .unwrap_or_else(|| ZoneState::fresh(target));
            self.mobs = next.mobs;
            self.resource_timers = next.resource_timers;
            self.ground_loot=next.ground_loot;self.corpses=next.corpses;
            self.world = target.clone();
        }
        self.player.traversal.active=false;
        self.pet_motion=None;
        [self.player.x, self.player.y] = spawn;
        self.player.meditating = false;
        self.player.resting = false;
        self.movement = (0., 0.);
        self.input_age = 1.;
        self.sprint.clear();
        self.effects.clear();
        self.guard = 0.;
        self.evade = 0.;
        self.dodge_charge=None;self.dodge_pending=None;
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
            facing:None,
        })
    }
    fn directional_effect(&mut self,kind:&str,p:[f32;4],damage:f32,ttl:f32){
        self.effect(kind,p,damage,ttl);
        if let Some(e)=self.effects.last_mut(){e.facing=Some(self.player.facing.clone());}
    }
    fn dodge_error(&self)->Option<&'static str>{
        if !self.player.alive{return Some("Nhân vật đang trọng thương.")}
        if self.player.active_mount().is_some(){return Some("Hạ ngự trước khi lướt.")}
        if self.cd("dodge"){return Some("Thân pháp đang hồi.")}
        if self.player.stamina<DODGE_BASE_COST{return Some("Không đủ thể lực để lướt.")}
        None
    }
    fn dodge_values(&self,held:f32)->(f32,f32,f32,f32,f32){
        let held_fraction=(held/DODGE_MAX_CHARGE).clamp(0.,1.);
        let affordable=((self.player.stamina-DODGE_BASE_COST)/(DODGE_MAX_COST-DODGE_BASE_COST)).clamp(0.,1.);
        let f=held_fraction.min(affordable);
        (f,DODGE_BASE_DISTANCE+(DODGE_MAX_DISTANCE-DODGE_BASE_DISTANCE)*f,
         DODGE_BASE_COST+(DODGE_MAX_COST-DODGE_BASE_COST)*f,
         DODGE_BASE_CD+(DODGE_MAX_CD-DODGE_BASE_CD)*f,
         DODGE_IFRAMES+(DODGE_MAX_IFRAMES-DODGE_IFRAMES)*f)
    }
    fn dodge_charge_view(&self)->DodgeChargeView{
        let held=self.dodge_charge.map_or(0.,|c|c.held.min(DODGE_MAX_CHARGE));
        let (fraction,distance,cost,cooldown,evade)=self.dodge_values(held);
        let reason=self.dodge_error().map(str::to_owned);
        DodgeChargeView{charging:self.dodge_charge.is_some(),held_seconds:held,max_charge_seconds:DODGE_MAX_CHARGE,
          held_fraction:(held/DODGE_MAX_CHARGE).clamp(0.,1.),fraction,distance_px:distance,stamina_cost:cost,
          cooldown_seconds:cooldown,evade_seconds:evade,base_distance_px:DODGE_BASE_DISTANCE,max_distance_px:DODGE_MAX_DISTANCE,
          can_begin:reason.is_none()&&self.dodge_charge.is_none(),reason,
          pending_tap:self.dodge_pending.is_some(),
          pending_seconds:self.dodge_pending.map_or(0.,|p|(DODGE_DOUBLE_WINDOW-p.age).max(0.)),
          double_window_seconds:DODGE_DOUBLE_WINDOW,tap_max_seconds:DODGE_TAP_MAX,
          blink_distance_px:BLINK_DISTANCE,blink_stamina_cost:BLINK_COST,blink_cooldown_seconds:BLINK_CD}
    }
    fn dodge_direction(&self,dx:f32,dy:f32)->(f32,f32){
        let d=norm(dx,dy);
        if d!=(0.,0.){return d;}
        player_facing_vector(&self.player.facing)
    }
    fn begin_dodge(&mut self,dx:f32,dy:f32,gesture:bool)->Result<(),String>{
        if let Some(e)=self.dodge_error(){return Err(e.into());}
        if self.dodge_charge.is_some(){return Err("Đang tụ lực lướt.".into());}
        if !dx.is_finite()||!dy.is_finite(){return Err("Hướng lướt không hợp lệ.".into());}
        if !gesture{self.dodge_pending=None;}
        let second=gesture&&self.dodge_pending.is_some_and(|p|p.age<DODGE_DOUBLE_WINDOW);
        self.dodge_charge=Some(DodgeCharge{held:0.,direction:self.dodge_direction(dx,dy),gesture,second});
        self.player.meditating=false;self.player.resting=false;
        Ok(())
    }
    fn perform_dodge(&mut self,dx:f32,dy:f32,held:f32)->Result<(),String>{
        if let Some(e)=self.dodge_error(){return Err(e.into());}
        if !dx.is_finite()||!dy.is_finite(){return Err("Hướng lướt không hợp lệ.".into());}
        let (dx,dy)=self.dodge_direction(dx,dy);
        let (_,distance,cost,cooldown,evade)=self.dodge_values(held);
        let (x,y)=(self.player.x,self.player.y);
        let global_start=exterior::to_global(&self.world.id,[x,y]);
        self.player.stamina=(self.player.stamina-cost).max(0.);
        self.player.resting=false;self.player.meditating=false;
        self.cooldowns.insert("dodge".into(),cooldown);
        self.evade=evade;self.player.facing=player_dir(dx,dy);
        // Collision-authoritative swept move; retain true global event origin
        // even if an allowed outdoor owner seam is crossed.
        self.move_player(dx*distance,dy*distance);
        let [x,y]=match(global_start,exterior::origin(&self.world.id)){
          (Some(p),Some((_,origin)))=>[p[0]-origin[0],p[1]-origin[1]],_=>[x,y],
        };
        self.directional_effect("dodge",[x,y,self.player.x,self.player.y],0.,0.35);
        Ok(())
    }
    /// Plan blink on the real XY collision plane, using a continuous straight
    /// swept segment and the same full-body support/approved exterior seam
    /// checks as ordinary movement. Unlike dash, blink cannot axis-slide
    /// around an obstacle. Only a valid endpoint is committed.
    fn blink_end(&self,dx:f32,dy:f32)->Option<([f32;2],Option<&'static str>)>{
        let start=[self.player.x,self.player.y];
        let exterior_space=exterior::origin(&self.world.id).map(|(space,_)|space);
        let origin=exterior::to_global(&self.world.id,start).unwrap_or(start);
        let n=(BLINK_DISTANCE/2.).ceil() as u32;
        let mut end=origin;
        for i in 1..=n {
            let distance=BLINK_DISTANCE*i as f32/n as f32;
            let p=[origin[0]+dx*distance,origin[1]+dy*distance];
            let valid=if let Some(space)=exterior_space{
                exterior::locate(&self.worlds,space,p).is_some()
            }else{!self.world.blocked(p[0],p[1])};
            if !valid{break;}
            end=p;
        }
        ((end[0]-origin[0]).hypot(end[1]-origin[1])>=BLINK_MIN_TRAVEL).then_some((end,exterior_space))
    }
    fn perform_blink(&mut self,dx:f32,dy:f32)->Result<(),String>{
        if let Some(e)=self.dodge_error(){return Err(e.into());}
        if self.player.stamina<BLINK_COST{return Err("Không đủ thể lực để dịch chuyển nhanh.".into());}
        if !dx.is_finite()||!dy.is_finite(){return Err("Hướng lướt không hợp lệ.".into());}
        let (dx,dy)=self.dodge_direction(dx,dy);
        let [x,y]=[self.player.x,self.player.y];
        let origin=exterior::to_global(&self.world.id,[x,y]);
        let (end,space)=self.blink_end(dx,dy).ok_or("Không có đường dịch chuyển an toàn.")?;
        if let Some(space)=space{
            if !self.try_exterior_step(space,end){return Err("Không có nền hạ chân an toàn.".into());}
        }else{[self.player.x,self.player.y]=end;}
        self.player.stamina-=BLINK_COST;
        self.player.resting=false;self.player.meditating=false;self.player.facing=player_dir(dx,dy);
        self.cooldowns.insert("dodge".into(),BLINK_CD);
        self.evade=BLINK_IFRAMES;
        let [x,y]=match(origin,exterior::origin(&self.world.id)){
            (Some(p),Some((_,o)))=>[p[0]-o[0],p[1]-o[1]],_=>[x,y],
        };
        // One real event, two drawn endpoint ripples, never an attack.
        self.directional_effect("blink",[x,y,self.player.x,self.player.y],0.,BLINK_TTL);
        Ok(())
    }
    fn release_dodge_gesture(&mut self,dx:f32,dy:f32)->Result<(),String>{
        let Some(charge)=self.dodge_charge.take()else{return Err("Chưa bấm lướt.".into())};
        if !charge.gesture||!dx.is_finite()||!dy.is_finite(){
            self.dodge_pending=None;
            return Err("Thao tác lướt không hợp lệ.".into());
        }
        if let Some(e)=self.dodge_error(){self.dodge_pending=None;return Err(e.into());}
        let d=norm(dx,dy);
        let (dx,dy)=if d==(0.,0.){charge.direction}else{d};
        // A held second contact supersedes the queued first single. A short
        // second release may blink only when Rust observed both contacts.
        if charge.held>DODGE_TAP_MAX{
            self.dodge_pending=None;
            return self.perform_dodge(dx,dy,charge.held);
        }
        if charge.second&&self.dodge_pending.take().is_some(){
            return self.perform_blink(dx,dy);
        }
        self.dodge_pending=Some(DodgePending{age:0.,direction:(dx,dy)});
        Ok(())
    }
    fn tick_dodge_gesture(&mut self,dt:f32){
        if self.dodge_charge.is_some_and(|c|c.second&&c.held>DODGE_TAP_MAX){
            self.dodge_pending=None;
        }
        // While the second contact is actually down, wait for its release or
        // for hold threshold; never commit the first tap under that contact.
        if self.dodge_charge.is_some(){return;}
        if let Some(p)=self.dodge_pending.as_mut(){p.age+=dt;}
        if self.dodge_pending.is_some_and(|p|p.age+0.00001>=DODGE_DOUBLE_WINDOW){
            let p=self.dodge_pending.take().unwrap();
            if let Err(reason)=self.perform_dodge(p.direction.0,p.direction.1,0.){
                self.note(&reason,"world");
            }
        }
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
            let (ground_loot,corpses)=if self.world.id==*id {
                (loot::ground_views(&self.ground_loot,id,Some(&self.player)),loot::corpse_views(&self.corpses,id,Some(&self.player)))
            } else if let Some(state)=self.inactive_zones.get(*id){
                (loot::ground_views(&state.ground_loot,id,None),loot::corpse_views(&state.corpses,id,None))
            }else{(vec![],vec![])};
            Some(exterior::ExteriorZoneView{zone_id:(*id).to_owned(),origin_px:*o,npcs:self.npc_sim.snapshot(id),mobs:mobs.iter().map(loot::MobView::from_mob).collect(),resource_timers,ground_loot,corpses})
        }).collect();
        Some(exterior::ExteriorView{space_id:space.to_owned(),origin_px:origin,player_global:global,visible_zones})
    }
    fn try_exterior_step(&mut self,space:&str,global:[f32;2])->bool {
        let Some((target_id,local))=exterior::locate(&self.worlds,space,global) else{return false};
        if self.player.active_mount()==Some(traversal::MountKind::Horse)
            && !self.worlds[target_id].elevation_supports(local[0],local[1],elevation::HORSE_GRADE){return false}
        if target_id!=self.world.id {
            let target=self.worlds[target_id].clone();
            let old_origin=exterior::origin(&self.world.id).unwrap().1;
            let new_origin=exterior::origin(target_id).unwrap().1;
            for m in &mut self.mobs {m.visual.reset(true);}
            let current=ZoneState{mobs:std::mem::take(&mut self.mobs),resource_timers:std::mem::take(&mut self.resource_timers),ground_loot:std::mem::take(&mut self.ground_loot),corpses:std::mem::take(&mut self.corpses)};
            self.inactive_zones.insert(self.world.id.clone(),current);
            let next=self.inactive_zones.remove(target_id).unwrap_or_else(||ZoneState::fresh(&target));
            self.mobs=next.mobs;self.resource_timers=next.resource_timers;self.ground_loot=next.ground_loot;self.corpses=next.corpses;
            self.world=target;
            self.pet_motion=None;
            // Existing casts retain global position across a seamless zone handoff.
            for e in &mut self.effects {e.x+=old_origin[0]-new_origin[0];e.y+=old_origin[1]-new_origin[1];e.tx+=old_origin[0]-new_origin[0];e.ty+=old_origin[1]-new_origin[1];}
        }
        [self.player.x,self.player.y]=local;
        true
    }
    fn move_player(&mut self, dx: f32, dy: f32) {
        // Max charged dash 132px still uses <=3px axis steps. Never widen
        // substeps merely because a valid ability has a longer range.
        let n = (dx.abs().max(dy.abs()) / 3.).ceil().clamp(1., 64.) as u32;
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
        loot::tick_ground(&mut self.ground_loot,&mut self.corpses,dt);
        self.npc_sim.tick(&self.worlds, dt);
        self.input_age += dt;
        self.clear_sprint_if_lease_expired();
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
        self.evade = (self.evade - dt).max(0.);
        self.validate_traversal();
        if let Some(charge)=self.dodge_charge.as_mut(){charge.held+=dt;}
        if !self.player.alive||self.player.active_mount().is_some()||self.dodge_charge.is_some_and(|c|c.held>DODGE_MAX_HOLD){self.dodge_charge=None;self.dodge_pending=None;}
        if self.player.alive {
            let moving=self.input_age < 0.35 && self.movement!=(0.,0.);
            let (movement_dt,no_stamina_regen,no_qi_regen,exhausted)=self.mount_tick(dt,moving);
            let mut sprint_consumed=false;
            if moving {
                let allow_sprint=!self.player.resting&&!self.player.meditating&&self.player.active_mount().is_none();
                self.player.meditating = false;
                self.player.resting = false;
                self.player.facing = player_dir(self.movement.0, self.movement.1);
                let sp = self.movement_speed();
                sprint_consumed=self.move_with_sprint(movement_dt,sp,allow_sprint);
            }
            if self.player.resting && self.world.nearby(self.player.x,self.player.y,Some("rest"),34.).is_none() {
                self.player.resting = false;
            }
            if self.player.resting {
                self.player.qi=(self.player.qi+8.*dt).min(self.player.max_qi());
                self.player.hp=(self.player.hp+5.*dt).min(self.player.max_hp());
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
                self.player.qi = (self.player.qi + 12. * dt).min(self.player.max_qi());
                self.player.hp = (self.player.hp + 2. * dt).min(self.player.max_hp())
            } else if !no_qi_regen {
                self.player.qi = (self.player.qi + 2.5 * dt).min(self.player.max_qi())
            }
            if !no_stamina_regen&&!sprint_consumed{self.player.stamina = (self.player.stamina + 16. * dt).min(self.player.max_stamina());}
            if exhausted{self.dismount("Cạn thể lực/linh lực, tự hạ ngự tại nền an toàn.");}
        }
        self.tick_dodge_gesture(dt);
        let pending:Vec<_>=self.mobs.iter().filter(|m|m.hp<=0.&&m.carried_loot.as_ref().is_some_and(|p|!p.empty())).map(|m|(m.id.clone(),m.x,m.y,m.carried_loot.as_ref().unwrap().clone())).collect();
        for (id,x,y,payload) in pending{
            if self.drop_payload(payload,x,y,Some("player".into()),loot::KILL_GRACE).is_ok() {
                if let Some(m)=self.mobs.iter_mut().find(|m|m.id==id){m.carried_loot=Some(loot::LootPayload::default());}
            }
        }
        let (px, py) = (self.player.x, self.player.y);
        let mut hurt = 0.;
        let mut hurt_pos = None;
        for m in &mut self.mobs {
            m.visual.tick(dt);
            m.attack_cd = (m.attack_cd - dt).max(0.);
            if m.hp <= 0. {
                if m.carried_loot.as_ref().is_some_and(|p|!p.empty()){continue;}
                m.respawn -= dt;
                if m.respawn <= 0. {
                    if let Some(d) = self.world.mobs.iter().find(|d| d.id == m.id) {
                        let generation=m.visual.generation.saturating_add(1);
                        *m = Mob::new(d);m.visual.generation=generation;
                    }
                }
                continue;
            }
            if m.kind != "boar" {continue;}
            // Actual monster position, same zone, eligible unlocked ground record. No
            // autocollect across the map or duplicate inventory transfer.
            if dt>0. {
                if let Some(index)=self.ground_loot.iter().position(|d|d.eligible(&self.world.id,&m.id)&&distance(m.x,m.y,d.x,d.y)<=loot::MONSTER_PICKUP_RANGE) {
                    if m.carried_loot.get_or_insert_with(loot::LootPayload::default).try_merge_monster(&self.ground_loot[index].payload){
                        self.ground_loot.remove(index);
                    }
                }
            }
            let dist = distance(px, py, m.x, m.y);
            if !self.player.alive||dist>=104. {
                if let Some(target)=self.ground_loot.iter().filter(|d|d.eligible(&self.world.id,&m.id)&&distance(m.x,m.y,d.x,d.y)<80.).min_by(|a,b|distance(m.x,m.y,a.x,a.y).total_cmp(&distance(m.x,m.y,b.x,b.y))){
                    let (dx,dy)=norm(target.x-m.x,target.y-m.y);
                    let (nx,ny)=(m.x+dx*25.*dt,m.y+dy*25.*dt);
                    if !self.world.blocked(nx,ny){m.visual.moved(nx-m.x,ny-m.y);m.x=nx;m.y=ny;}
                }
            }
            if !self.player.alive {continue;}
            if dist < 104. && dist > 19. {
                let (dx, dy) = norm(px - m.x, py - m.y);
                let (nx, ny) = (m.x + dx * 34. * dt, m.y + dy * 34. * dt);
                if !self.world.blocked(nx, ny) {
                    m.visual.moved(nx-m.x,ny-m.y);
                    m.x = nx;
                    m.y = ny
                }
            }
            if dist <= 24. && m.attack_cd <= 0. {
                m.attack_cd = 1.2;
                m.visual.attempt(px-m.x,py-m.y,self.evade<=0.);
                // An evade consumes the monster's real attack opportunity, but
                // no damage or artificial guard mastery is produced.
                if self.evade <= 0. {
                    hurt += if self.guard > 0. { 2. } else { 9. };
                    hurt_pos = Some((m.x, m.y));
                }
            }
        }
        if hurt > 0. {
            self.dodge_charge=None;self.dodge_pending=None;
            self.dismount("Bị đánh trúng, đã hạ ngự.");
            if self.guard > 0. && !self.guard_mastery_awarded {
                let gain=2+self.player.derived_stats().mastery_bonus;
                self.player.add_skill_mastery("e",gain);
                self.player.add_technique_mastery(&progression::technique_id(None,"e"),gain);
                self.guard_mastery_awarded = true;
            }
            self.player.meditating = false;
            self.player.resting = false;
            self.player.hp = (self.player.hp - hurt).max(0.);
            let (x, y) = hurt_pos.unwrap();
            self.effect("hurt", [x, y, px, py], hurt, 0.65);
            if self.player.hp <= 0. {
                self.player.alive = false;
                self.sprint.clear();
                self.note(
                    "Trọng thương. Bản thử nghiệm cho phép hồi sinh tại thôn.",
                    "danger",
                );
                self.storage_on_death();
                self.validate_traversal();
            }
        }
        self.update_pet(dt);
    }
    fn appearance_reason(&self)->Option<&'static str>{
        if !self.player.alive {return Some("Cần hồi sinh trước khi đổi diện mạo.");}
        if self.player.active_mount().is_some(){return Some("Hạ ngự trước khi đổi diện mạo.");}
        if self.dodge_charge.is_some()||self.dodge_pending.is_some(){return Some("Kết thúc thao tác lướt trước khi đổi diện mạo.");}
        if self.input_age<0.35 && self.movement!=(0.,0.){return Some("Dừng di chuyển trước khi đổi diện mạo.");}
        if self.effects.iter().any(|e|e.ttl>0. && matches!(e.kind.as_str(),"strike"|"punch"|"kick"|"dodge"|"blink"|"slash"|"blade_slash"|"fan_wave"|"seal_strike"|"wind"|"burst"|"hurt")){return Some("Chờ động tác chiến đấu kết thúc.");}
        None
    }
    fn set_appearance(&mut self,request:&appearance::AppearanceRequest)->Result<(),String>{
        if !appearance::known(&request.preset_id){return Err("Diện mạo chưa được hỗ trợ.".into());}
        if request.expected_preset_id.as_ref().is_some_and(|id|id!=&self.player.appearance.preset_id){return Err("Diện mạo đã thay đổi; vui lòng chọn lại.".into());}
        if !self.player.alive||self.player.active_mount().is_some(){return Err(self.appearance_reason().unwrap_or("Không thể đổi diện mạo.").into());}
        if request.preset_id==self.player.appearance.preset_id{return Ok(());}
        if let Some(reason)=self.appearance_reason(){return Err(reason.into());}
        self.player.appearance.preset_id=request.preset_id.clone();Ok(())
    }
    pub fn command(&mut self, cmd: Command) -> Result<(), String> {
        // Rejected or stale cosmetic requests must not alter mobility.
        if let Command::SetAppearance(ref request)=cmd {return self.set_appearance(request);}
        match &cmd{
            Command::EquipGear{slot,instance_id}=>return self.equip_gear(slot,instance_id),
            Command::UnequipGear{slot}=>return self.unequip_gear(slot),
            Command::BuyGear{item_id}=>return self.buy_gear(item_id),
            _=>{}
        }
        if matches!(cmd,Command::DodgeCancel){self.dodge_charge=None;self.dodge_pending=None;return Ok(());}
        if !self.player.alive{self.dodge_charge=None;self.dodge_pending=None;}
        if !self.player.alive && !matches!(cmd, Command::Respawn | Command::Save) {
            return Err("Nhân vật đang trọng thương.".into());
        }
        self.validate_traversal();
        if self.player.active_mount().is_some(){self.dodge_charge=None;self.dodge_pending=None;}
        if self.player.active_mount().is_some()&&!matches!(cmd,Command::Input{..}|Command::Mount|Command::Save) {
            return Err("Hạ ngự trước khi hành động.".into());
        }
        // A different real action interrupts preparation; continuous Input
        // and Save are harmless, and held charge is deliberately not saved.
        if !matches!(cmd,Command::Input{..}|Command::Save|Command::DodgeBegin{..}|Command::DodgeRelease{..}|Command::DodgeGestureBegin{..}|Command::DodgeGestureRelease{..}){self.dodge_charge=None;self.dodge_pending=None;}
        match cmd {
            Command::SetAppearance(_)=>unreachable!("handled above"),
            Command::DodgeCancel=>Ok(()),
            Command::Mount=>{let result=self.mount_toggle();if result.is_ok(){self.sprint.clear();}result},
            Command::EquipMount{mount}=>self.equip_mount(mount),
            Command::Input { dx, dy, sprint } => {
                self.movement = norm(dx, dy);
                self.input_age = 0.;
                let sprint=sprint&&!self.player.meditating&&!self.player.resting&&self.player.active_mount().is_none();
                self.sprint.input(sprint,self.movement!=(0.,0.));
                if self.movement != (0., 0.) {
                    if let Some(c)=self.dodge_charge.as_mut(){c.direction=self.movement;}
                    self.player.meditating = false;
                    self.player.resting = false;
                }
                Ok(())
            }
            Command::Cast { slot, aim } => self.cast(&slot, aim),
            Command::Strike { x, y } => {
                self.player.resting = false;
                let spec = if self.player.equipped_weapon == UNARMED {
                    AttackSpec::unarmed_attack(false)
                } else {
                    AttackSpec::weapon_attack(&self.player.equipped_weapon, false)
                        .ok_or("Vũ khí đang trang bị không hợp lệ.")?
                };
                self.attack(spec, x, y)
            }
            // Cước pháp is physically independent of equipment; shared weapon_bound=false
            // attack spec keeps stamina cost and XP on skill:kick, not current gear.
            Command::Kick { x, y } => {if !self.player.learned_skills.iter().any(|s|s=="kick"){return Err("Chưa học Cước pháp.".into())} self.attack(AttackSpec::unarmed_attack(true), x, y)},
            Command::Skill { slot, x, y } => {
                self.player.resting = false;
                if !self.player.learned_skills.contains(&slot) {
                    return Err("Chưa học kỹ năng này.".into());
                }
                match slot.as_str() {
                    "q" => {
                        if self.player.equipped_weapon == UNARMED {
                            return Err("Kỹ năng Q cần vũ khí đang trang bị.".into());
                        }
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
            Command::Dodge { dx, dy } => self.perform_dodge(dx,dy,0.),
            Command::DodgeBegin{dx,dy}=>self.begin_dodge(dx,dy,false),
            Command::DodgeGestureBegin{dx,dy}=>self.begin_dodge(dx,dy,true),
            Command::DodgeGestureRelease{dx,dy}=>self.release_dodge_gesture(dx,dy),
            Command::DodgeRelease{dx,dy}=>{
                let held=self.dodge_charge.take().ok_or("Chưa bắt đầu tụ lực lướt.")?;
                self.dodge_pending=None;
                if !dx.is_finite()||!dy.is_finite(){return Err("Hướng lướt không hợp lệ.".into());}
                let d=norm(dx,dy);
                let (dx,dy)=if d==(0.,0.){held.direction}else{d};
                self.perform_dodge(dx,dy,held.held)
            }
            Command::Meditate { active } => {
                self.player.resting = false;
                self.player.meditating = active;
                if active {
                    self.movement = (0., 0.);
                    self.sprint.clear();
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
                self.player.hp = self.player.max_hp();
                self.player.qi = self.player.max_qi();
                self.effect(
                    "breakthrough",
                    [self.player.x, self.player.y, self.player.x, self.player.y],
                    0.,
                    2.,
                );
                self.note(
                    &format!("Đột phá thành công: {}! +{} điểm tiềm năng.", self.player.realm_name(), progression::POINTS_PER_BREAKTHROUGH),
                    "cultivation",
                );
                Ok(())
            }
            Command::AllocatePotential{attribute,amount,expected_unspent,expected_allocated}=>{
                self.player.potential.allocate(self.player.realm,&attribute,amount,expected_unspent,expected_allocated)?;
                self.note("Đã phân bổ điểm tiềm năng.","cultivation");
                Ok(())
            }
            Command::Interact => self.interact(),
            Command::PickupLoot{drop_id}=>self.pickup_loot(drop_id),
            Command::HarvestCorpse{corpse_id}=>self.harvest_corpse(corpse_id),
            Command::DropItem{item_id,quantity}=>{self.drop_item(&item_id,quantity)?;self.validate_traversal();Ok(())},
            Command::DropEquipment{instance_id}=>self.drop_equipment(&instance_id),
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
            Command::EquipGear{..}|Command::UnequipGear{..}|Command::BuyGear{..}=>unreachable!("handled above"),
            Command::LearnSkill { skill,source_id } => self.learn_skill(&skill,&source_id),
            Command::LearnProfession { profession_id, source_kind, source_id }=>self.learn_profession(&profession_id,source_kind,&source_id),
            Command::UseItem { item } => {
                if item != "pill" {
                    return Err("Vật phẩm chưa sử dụng được.".into());
                }
                self.spend("pill", 1)?;
                self.player.hp = (self.player.hp + 40.).min(self.player.max_hp());
                self.player.qi = (self.player.qi + 25.).min(self.player.max_qi());
                self.note("Dùng Hồi Xuân Đan: hồi sinh lực và linh lực.", "item");
                Ok(())
            }
            Command::Trade { action } => {
                if action=="buy_horse"{self.acquire_mount(traversal::MountKind::Horse)}
                else {
                    let (next,message)=self.trade_candidate(&action)?;
                    self.player=next;self.award_profession("commerce",1);self.note(message,"trade");Ok(())
                }
            }
            Command::BuyStorage{kind}=>self.buy_storage(kind),
            Command::DropStorage=>{self.drop_active_storage("manual")?;self.validate_traversal();Ok(())},
            Command::Respawn => {
                if self.player.alive {
                    return Err("Nhân vật chưa tử vong.".into());
                }
                let spawn = self.worlds[TOWN_ID].spawn;
                self.enter_world(TOWN_ID, spawn)?;
                self.player.hp = self.player.max_hp();
                self.player.qi = self.player.max_qi();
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
        let next=npc_quests::turn_in_candidate(&self.player,item,count,quest.reward_stones)?;
        let message = format!(
            "Hoàn thành: {}. Nhận {} linh thạch.",
            quest.title, quest.reward_stones
        );
        self.player=next;
        self.quests.mark(id, QuestStatus::Completed);
        self.note(&message, "quest");
        Ok(())
    }
    pub(super) fn drop_payload(&mut self,payload:loot::LootPayload,x:f32,y:f32,owner_id:Option<String>,exclusive_seconds:f32)->Result<u64,String>{
        payload.validate()?;
        if payload.empty(){return Err("Không có vật phẩm để đặt xuống.".into());}
        if !x.is_finite()||!y.is_finite()||x<0.||y<0.||x>=self.world.width||y>=self.world.height||self.world.blocked_geometry(x,y){return Err("Vị trí chiến lợi phẩm không hợp lệ.".into());}
        if let Some(i)=&self.world.interior {
            let [a,b,w,h]=i.floor_bounds;
            if x<a||y<b||x>a+w||y>b+h{return Err("Vị trí nằm ngoài phòng.".into());}
        }
        let ttl=if payload.containers.is_empty(){loot::DROP_TTL}else{loot::CONTAINER_TTL};
        self.next_id=self.next_id.checked_add(1).ok_or("Không thể tạo ID vật phẩm.")?;
        let id=self.next_id;
        self.ground_loot.push(loot::GroundDrop{id,zone_id:self.world.id.clone(),x,y,owner_id,exclusive_remaining:finite(exclusive_seconds).clamp(0.,ttl),expires_in:ttl,payload});
        Ok(id)
    }
    fn pickup_loot(&mut self,id:u64)->Result<(),String>{
        let i=self.ground_loot.iter().position(|d|d.id==id).ok_or("Chiến lợi phẩm không còn ở đây.")?;
        let d=&self.ground_loot[i];
        if !d.eligible(&self.world.id,"player")||distance(self.player.x,self.player.y,d.x,d.y)>loot::PICKUP_RANGE{return Err("Cần đến gần chiến lợi phẩm hoặc chờ quyền nhặt.".into());}
        let message=format!("Nhặt {}",d.payload.label());
        self.player.receive_loot(&d.payload)?;
        self.ground_loot.remove(i);
        self.note(&message,"item");Ok(())
    }
    fn harvest_corpse(&mut self,id:u64)->Result<(),String>{
        let i=self.corpses.iter().position(|c|c.id==id).ok_or("Thi thể không còn ở đây.")?;
        let c=&self.corpses[i];
        if c.harvested||c.materials.is_empty()||c.expires_in<=0.||c.zone_id!=self.world.id||distance(self.player.x,self.player.y,c.x,c.y)>loot::PICKUP_RANGE{return Err("Cần đến gần thi thể chưa thu thập.".into());}
        if c.exclusive_remaining>0.&&c.owner_id.as_deref().is_some_and(|o|o!="player"){return Err("Chưa có quyền thu thập.".into());}
        let payload=loot::LootPayload{stacks:c.materials.clone(),..loot::LootPayload::default()};
        self.player.receive_loot(&payload)?;
        self.corpses[i].materials.clear();self.corpses[i].harvested=true;
        self.note(&format!("Thu thập nguyên liệu: {}.",payload.label()),"item");Ok(())
    }
    fn drop_item(&mut self,item_id:&str,quantity:u32)->Result<(),String>{
        if !loot::stack_item(item_id)||loot::stack_is_protected(item_id)||quantity==0{return Err("Vật phẩm hoặc số lượng không hợp lệ.".into());}
        let have=if item_id=="spirit_stone"{self.player.spirit_stones}else{self.player.inventory.get(item_id).copied().unwrap_or(0)};
        if have<quantity{return Err("Không đủ vật phẩm để đặt xuống.".into());}
        let payload=loot::LootPayload::single(item_id,quantity);
        self.drop_payload(payload,self.player.x,self.player.y,None,0.)?;
        if item_id=="spirit_stone"{self.player.spirit_stones-=quantity;}else{*self.player.inventory.get_mut(item_id).unwrap()-=quantity;}
        self.note("Đã đặt vật phẩm xuống đất.","item");Ok(())
    }
    fn drop_equipment(&mut self,instance_id:&str)->Result<(),String>{
        let i=self.player.equipment_instances.iter().position(|e|e.id==instance_id).ok_or("Không sở hữu trang bị này.")?;
        let e=&self.player.equipment_instances[i];
        if storage::protected_gear(&self.player,e){return Err("Không thể bỏ trang bị khởi đầu hoặc đang dùng.".into());}
        let payload=loot::LootPayload{equipment:vec![e.clone()],..loot::LootPayload::default()};
        self.drop_payload(payload,self.player.x,self.player.y,None,0.)?;
        self.player.equipment_instances.remove(i);self.player.rebuild_weapon_projection();
        self.note("Đã đặt trang bị xuống đất.","item");Ok(())
    }
    fn give(&mut self,id:&str,n:u32)->Result<(),String>{
        let mut next=self.player.clone();next.add_stack(id,n)?;
        carry::validate(&self.player,&next,carry::Admission::Acquire)?;
        self.player=next;Ok(())
    }
    fn spend(&mut self,id:&str,n:u32)->Result<(),String>{self.player.remove_stack(id,n)}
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
                self.give(&p.kind, 1)?;
                self.resource_timers.insert(p.id.clone(), 18.);
                self.award_profession(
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
                self.sprint.clear();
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
    fn inventory_ground_check(&self)->Result<(),String>{
        if !self.player.alive{return Err("Nhân vật đang trọng thương.".into())}
        if self.player.active_mount().is_some(){return Err("Hạ ngự trước khi hành động.".into())}
        Ok(())
    }
    fn craft_candidate(&self,recipe:&str)->Result<(Player,u64,String),String>{
        self.inventory_ground_check()?;
        let mut next=self.player.clone();let mut next_id=self.next_id;
        let message=match recipe{
            "pill"=>{
                if !self.player.knows_profession("alchemy"){return Err("Cần học nghề Luyện đan.".into())}
                if self.world.nearby(self.player.x,self.player.y,Some("apothecary"),42.).is_none(){return Err("Cần đứng tại Bách Thảo Đường.".into())}
                next.remove_stack("herb",2)?;next.add_stack("pill",1)?;
                "Luyện thành Hồi Xuân Đan từ 2 dược liệu.".to_string()
            },
            "sword"|"blade"|"fan"|"seal"=>{
                if !self.player.knows_profession("smithing"){return Err("Cần học nghề Luyện khí.".into())}
                if self.world.nearby(self.player.x,self.player.y,Some("blacksmith"),42.).is_none(){return Err("Cần đứng tại Luyện Khí Phường.".into())}
                let rank=next.weapons.get(recipe).copied().unwrap_or(0);
                if rank>=MAX_WEAPON_RANK{return Err("Vũ khí đã đạt phẩm chất tối đa.".into())}
                next.remove_stack("ore",2)?;
                let new_rank=rank+1;next_id=self.next_id.checked_add(1).ok_or("Hết mã vật phẩm.")?;
                next.record_crafted_weapon(recipe,new_rank,format!("equipment:{next_id}"))?;
                if recipe=="sword"{next.sword_rank=new_rank;}
                let action=if rank==0{"Chế tạo"}else{"Nâng phẩm chất"};
                format!("{action} {} thành công · phẩm {new_rank}.",weapon_name(recipe))
            },
            _=>return Err("Công thức không hợp lệ.".into()),
        };
        carry::validate(&self.player,&next,carry::Admission::Transform)?;
        Ok((next,next_id,message))
    }
    fn craft(&mut self,recipe:&str)->Result<(),String>{
        if recipe=="flying_sword"{return self.acquire_mount(traversal::MountKind::FlyingSword)}
        let (next,next_id,message)=self.craft_candidate(recipe)?;
        self.player=next;self.next_id=next_id;self.award_profession(if recipe=="pill"{"alchemy"}else{"smithing"},3);self.note(&message,"profession");Ok(())
    }
    fn trade_candidate(&self,action:&str)->Result<(Player,&'static str),String>{
        self.inventory_ground_check()?;
        if self.world.nearby(self.player.x,self.player.y,Some("trader"),42.).is_none(){return Err("Cần đứng gần thương nhân.".into())}
        let mut next=self.player.clone();
        let (message,mode)=match action{
            "sell_herb"=>{
                next.remove_stack("herb",1)?;
                next.spirit_stones=next.spirit_stones.checked_add(3).ok_or("Không thể chứa thêm linh thạch.")?;
                ("Bán 1 Thanh Linh Thảo, nhận 3 linh thạch.",carry::Admission::Transform)
            },
            "buy_pill"=>{
                if next.spirit_stones<5{return Err("Không đủ linh thạch.".into())}
                next.add_stack("pill",1)?;next.spirit_stones-=5;
                ("Mua 1 Hồi Xuân Đan, tốn 5 linh thạch.",carry::Admission::Acquire)
            },
            _=>return Err("Giao dịch chưa hỗ trợ.".into()),
        };
        carry::validate(&self.player,&next,mode)?;Ok((next,message))
    }
    fn equip_candidate(&self,weapon:&str)->Result<Player,String>{
        self.inventory_ground_check()?;
        equipment_layout::legacy_equip_candidate(&self.player,weapon)
    }
    fn equip_weapon(&mut self,weapon:&str)->Result<(),String>{
        let changed=self.player.equipped_weapon!=weapon;
        let next=self.equip_candidate(weapon)?;
        self.player=next;
        if changed{
            if weapon==UNARMED {self.note("Tháo vũ khí · tay không.","item");}
            else{self.note(&format!("Trang bị {}.",weapon_name(weapon)),"item");}
        }
        Ok(())
    }
    pub(super) fn inventory_action_checks(&self)->BTreeMap<String,String>{
        // Uses exactly the same candidate generation as the commands; never
        // calls snapshot or modifies the live Player, IDs, cooldowns, XP.
        let mut checks=BTreeMap::new();
        for recipe in ["pill","sword","blade","fan","seal"]{
            checks.insert(format!("craft:{recipe}"),self.craft_candidate(recipe).err().unwrap_or_default());
        }
        for action in ["sell_herb","buy_pill"]{
            checks.insert(format!("trade:{action}"),self.trade_candidate(action).err().unwrap_or_default());
        }
        for weapon in [UNARMED,"sword","blade","fan","seal"]{
            checks.insert(format!("equip:{weapon}"),self.equip_candidate(weapon).err().unwrap_or_default());
        }
        for kind in ["herb","ore"]{
            let mut next=self.player.clone();
            let result=next.add_stack(kind,1).and_then(|_|carry::validate(&self.player,&next,carry::Admission::Acquire));
            checks.insert(format!("gather:{kind}"),result.err().unwrap_or_default());
        }
        checks
    }
    fn directed_spec(&self, slot:&str)->Option<AttackSpec>{
        match slot {
            "strike"=>if self.player.equipped_weapon==UNARMED {Some(AttackSpec::unarmed_attack(false))} else {AttackSpec::weapon_attack(&self.player.equipped_weapon,false)},
            "kick" if self.player.learned_skills.iter().any(|s|s=="kick")=>Some(AttackSpec::unarmed_attack(true)),
            "q" if self.player.learned_skills.contains(&slot.into())=>AttackSpec::weapon_attack(&self.player.equipped_weapon,true),
            "x" if self.player.learned_skills.contains(&slot.into())=>AttackSpec::universal(slot),
            _=>None,
        }
    }
    fn valid_attack_target(&self,m:&Mob,range:f32)->bool{
        m.hp>0. && self.world.mobs.iter().any(|d|d.id==m.id&&d.kind==m.kind)
            && distance(self.player.x,self.player.y,m.x,m.y)<=range+7.
            && npc::segment_clear(&self.world,[self.player.x,self.player.y],[m.x,m.y])
    }
    fn eligible_targets(&self,spec:AttackSpec)->Vec<&Mob>{
        let mut out:Vec<_>=self.mobs.iter().filter(|m|self.valid_attack_target(m,spec.range)).collect();
        out.sort_by(|a,b| (a.kind=="dummy").cmp(&(b.kind=="dummy"))
            .then_with(||distance(self.player.x,self.player.y,a.x,a.y).total_cmp(&distance(self.player.x,self.player.y,b.x,b.y)))
            .then_with(||a.id.cmp(&b.id)));
        out
    }
    fn cast_targets(&self)->BTreeMap<String,Vec<String>>{
        if !self.player.alive||self.player.active_mount().is_some(){return BTreeMap::new();}
        ["strike","kick","q","x"].into_iter().filter_map(|slot|self.directed_spec(slot).map(|spec|
            (slot.to_string(),self.eligible_targets(spec).iter().map(|m|m.id.clone()).collect()))).collect()
    }
    fn cast(&mut self,slot:&str,aim:Option<CastAim>)->Result<(),String>{
        // Self/radial spells have no selected target, and use the same real
        // existing command path to preserve skill learning and guard effects.
        if matches!(slot,"e"|"r"){
            return self.command(Command::Skill{slot:slot.into(),x:self.player.x,y:self.player.y});
        }
        let spec=self.directed_spec(slot).ok_or("Kỹ năng chưa mở hoặc vũ khí không phù hợp.")?;
        let (px,py)=(self.player.x,self.player.y);
        let (x,y)=match aim.ok_or("Cần chọn hướng hoặc tự ngắm.")?{
            CastAim::Pointer{x,y}=>{
                if !x.is_finite()||!y.is_finite(){return Err("Hướng thi triển không hợp lệ.".into());}
                (x.clamp(0.,self.world.width),y.clamp(0.,self.world.height))
            }
            CastAim::Direction{dx,dy}=>{
                if !dx.is_finite()||!dy.is_finite(){return Err("Hướng thi triển không hợp lệ.".into());}
                // Scale first, avoiding overflow when a finite vector exceeds
                // unit size. Direction strength cannot affect actual cast range.
                let scale=dx.abs().max(dy.abs());
                if scale<=0.001{return Err("Hướng thi triển không hợp lệ.".into());}
                let (ax,ay)=norm(dx/scale,dy/scale);
                (px+ax*spec.range,py+ay*spec.range)
            }
            CastAim::Auto{target_id}=>{
                let eligible=self.eligible_targets(spec);
                let target=target_id.as_deref().and_then(|id|eligible.iter().find(|m|m.id==id).copied())
                    .or_else(||eligible.first().copied()).ok_or("Không có mục tiêu trong tầm.")?;
                (target.x,target.y)
            }
        };
        self.attack(spec,x,y)
    }
    fn attack(&mut self, spec: AttackSpec, x: f32, y: f32) -> Result<(), String> {
        if self.cd(spec.cooldown) {
            return Err("Kỹ năng đang hồi.".into());
        }
        // Resource selection and body-overlap gating happen before spending
        // anything. Existing Qi-based casts keep their resource and cooldown.
        if spec.stamina_cost {
            if self.player.stamina < spec.cost {
                return Err("Không đủ thể lực.".into());
            }
            if self.effects.iter().any(|e| matches!(e.kind.as_str(), "punch" | "kick") && e.ttl > 0.) {
                return Err("Đòn tay không đang thi triển.".into());
            }
        } else if self.player.qi < spec.cost {
            return Err("Không đủ linh lực.".into());
        }
        if !x.is_finite() || !y.is_finite() {
            return Err("Hướng thi triển không hợp lệ.".into());
        }
        let (px, py) = (self.player.x, self.player.y);
        let dx=x-px;let dy=y-py;let scale=dx.abs().max(dy.abs());
        let (mut ax, mut ay) = if scale>0.001 {norm(dx/scale,dy/scale)} else {(0.,0.)};
        if ax == 0. && ay == 0. {
            (ax, ay) = player_facing_vector(&self.player.facing);
        }
        if !spec.radial {
            self.player.facing = player_dir(ax, ay);
        }
        self.player.meditating = false;
        self.player.resting = false;
        if spec.stamina_cost {
            self.player.stamina -= spec.cost;
        } else {
            self.player.qi -= spec.cost;
        }
        self.cooldowns.insert(spec.cooldown.into(), spec.recovery);
        let stats=self.player.derived_stats();
        let technique=progression::technique_id(if spec.weapon_bound{Some(&self.player.equipped_weapon)}else{None},spec.skill_id);
        let technique_bonus=if spec.weapon_bound{progression::weapon_technique_bonus(self.player.technique_xp(&technique))}else{0.};
        let physical_bonus=if spec.weapon_bound||matches!(spec.skill_id,"punch"|"kick"){stats.physical_bonus}else{0.};
        let amount = spec.damage+physical_bonus+technique_bonus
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
        // Every affected target, including radial/legacy casts, must satisfy
        // same-scene authored identity and the actual geometry line of sight.
        let valid:std::collections::BTreeSet<_>=self.eligible_targets(spec).iter().map(|m|m.id.clone()).collect();
        let mut hits = vec![];
        for m in &mut self.mobs {
            if !valid.contains(&m.id) {
                continue;
            }
            let dx = m.x - px;
            let dy = m.y - py;
            let dist = dx.hypot(dy);
            if dist <= spec.range + 7.
                && (spec.radial || dist < 12. || (dx * ax + dy * ay) / dist >= spec.cone)
            {
                let previous_hp=m.hp;
                m.hp = (m.hp - amount).max(0.);
                m.visual.damaged(previous_hp,m.hp);
                let dead = m.hp == 0.;
                if dead {
                    m.respawn = if m.kind == "dummy" { 4. } else { 9. }
                }
                let carried=if dead&&m.kind!="dummy"{std::mem::take(m.carried_loot.get_or_insert_with(loot::LootPayload::default))}else{loot::LootPayload::default()};
                hits.push((m.x,m.y,m.name.clone(),dead,m.kind.clone(),m.id.clone(),carried));
            }
        }
        let (tx, ty) = if spec.radial {
            (px + spec.range, py)
        } else {
            (px + ax * spec.range, py + ay * spec.range)
        };
        if spec.radial {self.effect(spec.effect,[px,py,tx,ty],0.,spec.ttl);} else {self.directional_effect(spec.effect,[px,py,tx,ty],0.,spec.ttl);}
        for (mx,my,name,dead,mkind,mob_id,carried) in hits {
            let gain=spec.mastery_gain+stats.mastery_bonus;
            self.player.add_skill_mastery(spec.skill_id,gain);
            self.player.add_technique_mastery(&technique,gain);
            if spec.weapon_bound {
                self.player.add_weapon_mastery(spec.mastery_gain);
            }
            self.effect("damage", [mx, my, mx, my], amount, 0.65);
            if dead {
                if mkind != "dummy" {
                    if !carried.empty() {
                        // Inventory was moved out exactly once from the dead mob.
                        if self.drop_payload(carried.clone(),mx,my,Some("player".into()),loot::KILL_GRACE).is_err() {
                            // Retain exact pending inventory; no respawn until a safe drop exists.
                            if let Some(m)=self.mobs.iter_mut().find(|m|m.id==mob_id){m.carried_loot=Some(carried);}
                        }
                    }
                    if let Some(profile)=self.world.mobs.iter().find(|m|m.id==mob_id).and_then(|m|m.loot.as_ref()){
                        let materials=profile.anatomical_materials();
                        if !materials.is_empty(){
                            self.next_id+=1;
                            self.corpses.push(loot::Corpse{id:self.next_id,zone_id:self.world.id.clone(),mob_id:mob_id.clone(),species_id:profile.species_id.clone(),x:mx,y:my,expires_in:loot::CORPSE_TTL,harvested:false,materials,owner_id:Some("player".into()),exclusive_remaining:loot::KILL_GRACE});
                        }
                    }
                    self.note(&format!("Hạ {}. Chiến lợi phẩm trên mặt đất; tu vi không đổi.",name),"combat");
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
    fn cultivate_breakthrough(g:&mut Game){
        g.command(Command::Meditate{active:true}).unwrap();
        for _ in 0..1000{if g.player.cultivation+0.001>=g.player.breakthrough_need(){break}g.tick(0.2)}
        g.command(Command::Breakthrough).unwrap();
    }
    fn allocate(g:&mut Game,attribute:&str,amount:u32){
        let p=g.snapshot().progression;
        let count=match attribute{"constitution"=>p.attributes.constitution,"strength"=>p.attributes.strength,"agility"=>p.attributes.agility,"spirit"=>p.attributes.spirit,"insight"=>p.attributes.insight,_=>panic!()};
        g.command(Command::AllocatePotential{attribute:attribute.into(),amount,expected_unspent:p.unspent_points,expected_allocated:count}).unwrap();
    }
    #[test]
    fn potential_budget_allocates_once_and_changes_actual_caps(){
        let mut g=Game::new(World::load(),None);
        assert_eq!(g.snapshot().progression.unspent_points,0);
        assert!(g.command(Command::AllocatePotential{attribute:"strength".into(),amount:1,expected_unspent:0,expected_allocated:0}).is_err());
        cultivate_breakthrough(&mut g);assert_eq!(g.player.realm,1);assert_eq!(g.snapshot().progression.total_earned,5);
        let cmd=||Command::AllocatePotential{attribute:"constitution".into(),amount:2,expected_unspent:5,expected_allocated:0};
        g.command(cmd()).unwrap();assert!(g.command(cmd()).is_err());
        assert_eq!(g.player.max_hp(),110.);assert_eq!(g.player.hp,100.); // no free heal
        assert!(g.command(Command::AllocatePotential{attribute:"strength".into(),amount:0,expected_unspent:3,expected_allocated:0}).is_err());
        allocate(&mut g,"strength",2);allocate(&mut g,"spirit",1);assert_eq!(g.snapshot().progression.unspent_points,0);
        assert_eq!(g.player.max_qi(),105.);assert_eq!(g.player.qi,100.);
        g.tick(0.2); // regen uses the real cap, not a visual max
        assert!(g.player.qi>100.);
        cultivate_breakthrough(&mut g);assert_eq!(g.player.realm,2);assert_eq!(g.player.hp,110.);assert_eq!(g.player.qi,105.);
        allocate(&mut g,"agility",3);allocate(&mut g,"insight",2);
        assert_eq!(g.player.max_stamina(),115.);assert_eq!(g.player.derived_stats().mastery_bonus,1);assert_eq!(g.snapshot().progression.unspent_points,0);
        for _ in 0..10{g.tick(0.2)}assert_eq!(g.player.stamina,115.);
        let attrs=g.player.potential.attributes;
        let g=Game::new(World::load(),Some(serde_json::from_slice(&serde_json::to_vec(&g.save_data()).unwrap()).unwrap()));
        assert_eq!(g.player.potential.attributes,attrs);assert_eq!(g.snapshot().progression.unspent_points,0);
    }
    #[test]
    fn actual_horse_purchase_mount_energy_and_storage_transfer(){
        let mut g=Game::new(World::load(),None);
        use traversal::MountKind;
        assert!(g.command(Command::Mount).is_err());
        assert!(g.command(Command::EquipMount{mount:MountKind::Horse}).is_err());
        assert!(g.command(Command::Trade{action:"buy_horse".into()}).is_err());
        walk_to(&mut g,519.,281.);walk_to(&mut g,504.,218.);
        g.command(Command::Trade{action:"buy_horse".into()}).unwrap();
        assert_eq!(g.player.spirit_stones,4);assert_eq!(g.player.inventory["mount_horse"],1);
        assert!(g.command(Command::Trade{action:"buy_horse".into()}).is_err());
        g.command(Command::EquipMount{mount:MountKind::Horse}).unwrap();
        walk_to(&mut g,519.,281.);
        g.command(Command::Mount).unwrap();
        assert_eq!(g.snapshot().traversal.mode,"horse");
        let x=g.player.x;let stamina=g.player.stamina;
        g.command(Command::Input{dx:1.,dy:0.,sprint:false}).unwrap();g.tick(0.1);
        assert!((g.player.x-x-92.*1.65*0.1).abs()<0.1);
        assert!((g.player.stamina-stamina+1.2).abs()<0.001);
        assert!(g.command(Command::Dodge{dx:1.,dy:0.}).is_err());
        assert!(g.command(Command::DropStorage).is_err());
        let mut g=Game::new(World::load(),Some(g.save_data()));assert_eq!(g.snapshot().traversal.mode,"horse");
        g.command(Command::Mount).unwrap();g.command(Command::DropStorage).unwrap();
        assert_eq!(g.snapshot().traversal.selected,None);
        let drop=g.ground_loot.iter().find(|d|d.payload.containers.iter().any(|c|c.contents.get("mount_horse")==Some(&1))).unwrap().id;
        g.command(Command::PickupLoot{drop_id:drop}).unwrap();
        assert!(g.command(Command::PickupLoot{drop_id:drop}).is_err());
        assert_eq!(g.player.inventory["mount_horse"],1);
    }
    #[test]
    fn actual_cast_aim_is_finite_scene_scoped_and_preserves_motion(){
        let mut g=Game::new(World::load(),None);
        skill_learning::train_fixture(&mut g,"e");
        skill_learning::train_fixture(&mut g,"q");
        let cast=|slot:&str,aim|Command::Cast{slot:slot.into(),aim};
        let auto=|id:&str|Some(CastAim::Auto{target_id:Some(id.into())});
        let start_qi=g.player.qi;
        assert!(g.command(cast("strike",auto("dummy"))).is_err());
        assert!(g.command(cast("strike",Some(CastAim::Direction{dx:f32::NAN,dy:1.}))).is_err());
        assert!(g.command(cast("strike",Some(CastAim::Pointer{x:f32::INFINITY,y:0.}))).is_err());
        assert!(g.command(cast("strike",Some(CastAim::Direction{dx:0.,dy:0.}))).is_err());
        assert_eq!(g.player.qi,start_qi);assert!(g.cooldowns.is_empty());
        g.command(cast("e",None)).unwrap();assert_eq!(g.cooldowns["guard"],5.);
        walk_to(&mut g,519.,281.);walk_to(&mut g,775.,281.);walk_to(&mut g,775.,360.);
        assert_eq!(g.snapshot().cast_targets["strike"],["dummy"]);
        let px=g.player.x;let cult=g.player.cultivation;let qi=g.player.qi;
        g.command(Command::Input{dx:-1.,dy:0.,sprint:false}).unwrap();
        g.command(cast("strike",auto("invalid_npc_id"))).unwrap();
        assert_eq!(g.mobs[0].hp,85.);assert_eq!(g.player.qi,qi-4.);
        assert_eq!(g.player.cultivation,cult);
        g.tick(0.1);assert!(g.player.x<px-8.);
        assert!(g.command(cast("strike",auto("dummy"))).is_err());
        g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();
        for _ in 0..4{g.tick(0.1);}
        g.command(cast("strike",Some(CastAim::Direction{dx:-f32::MAX,dy:0.}))).unwrap();
        assert_eq!(g.mobs[0].hp,85.);
        assert!(g.effects.last().unwrap().tx<g.player.x);
        for _ in 0..4{g.tick(0.1);}
        // Current home_b lies between the dummy and this walkable southeast
        // lane. Keep the original in-range-but-obstructed aim contract.
        let blocked=[844.,458.];
        route_to(&mut g,blocked);
        assert!(distance(g.player.x,g.player.y,g.mobs[0].x,g.mobs[0].y)<135.);
        assert!(!npc::segment_clear(&g.world,[g.player.x,g.player.y],[g.mobs[0].x,g.mobs[0].y]));
        assert!(!g.snapshot().cast_targets["q"].contains(&String::from("dummy")));
        assert!(g.command(cast("q",auto("dummy"))).is_err());
        g.command(cast("q",Some(CastAim::Pointer{x:796.,y:360.}))).unwrap();
        assert_eq!(g.mobs[0].hp,85.);
    }
    #[test]
    fn real_attack_uses_stat_bonus_and_independent_technique_mastery(){
        let mut g=Game::new(World::load(),None);
        skill_learning::train_fixture(&mut g,"q");cultivate_breakthrough(&mut g);
        allocate(&mut g,"strength",2);allocate(&mut g,"insight",2);
        walk_to(&mut g,519.,281.);walk_to(&mut g,775.,281.);walk_to(&mut g,775.,360.);
        let before=g.player.cultivation;let qi=g.player.qi;let hp=g.mobs.iter().find(|m|m.id=="dummy").unwrap().hp;
        g.command(Command::Strike{x:796.,y:360.}).unwrap();
        // base strike 15 + realm*4 + 2 strength, no prior XP bonus.
        assert_eq!(g.mobs.iter().find(|m|m.id=="dummy").unwrap().hp,hp-21.);
        assert_eq!(g.player.qi,qi-4.);assert_eq!(g.player.cultivation,before);
        assert_eq!(g.player.technique_xp("weapon:sword:strike"),3);
        assert_eq!(g.player.technique_xp("weapon:sword:q"),0);
        assert_eq!(g.player.weapon_xp["sword"],2);
        g.command(Command::Skill{slot:"q".into(),x:796.,y:360.}).unwrap();
        assert_eq!(g.player.technique_xp("weapon:sword:q"),4);assert_eq!(g.player.technique_xp("weapon:sword:strike"),3);
        assert_eq!(g.player.cultivation,before);assert_eq!(g.snapshot().progression.unspent_points,1);
        for _ in 0..3{g.tick(0.2)}
        let xp=g.player.technique_xp("weapon:sword:strike");g.command(Command::Strike{x:700.,y:360.}).unwrap();assert_eq!(g.player.technique_xp("weapon:sword:strike"),xp);
        let saved=g.save_data();let restored=Game::new(World::load(),Some(saved));assert_eq!(restored.player.technique_xp("weapon:sword:q"),4);
    }
    #[test]
    fn potential_and_technique_legacy_migration_is_idempotent(){
        let mut g=Game::new(World::load(),None);cultivate_breakthrough(&mut g);
        let mut legacy=serde_json::to_value(g.save_data()).unwrap();
        let old=legacy["player"].as_object_mut().unwrap();old.remove("potential");old.remove("technique_mastery");old.remove("technique_mastery_version");
        // Serialized pre-schema fixture: universal mastery is unambiguous; old Q slots are not.
        old.insert("skill_mastery".into(),serde_json::json!({"q":20,"e":4,"r":11,"strike":12}));
        let mut migrated=Game::new(World::load(),Some(serde_json::from_value(legacy).unwrap()));
        assert_eq!(migrated.snapshot().progression.unspent_points,5);assert_eq!(migrated.player.technique_xp("skill:r"),11);assert_eq!(migrated.player.technique_xp("weapon:sword:q"),0);assert_eq!(migrated.player.skill_mastery["q"],20);
        allocate(&mut migrated,"agility",2);let saved=migrated.save_data();let restored=Game::new(World::load(),Some(saved));
        assert_eq!(restored.snapshot().progression.unspent_points,3);assert_eq!(restored.player.technique_xp("skill:r"),11);
    }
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
            assert!(distance(door.x,door.y,rx,ry)<=34.,"exterior return within physical entrance reach {}",door.id);
            assert!(distance(exit.x,exit.y,x,y)<=34.,"interior landing within physical exit reach {}",exit.id);
            let mut game=Game::new(World::load(),None);
            route_to(&mut game,[door.x,door.y]);
            game.command(Command::Interact).unwrap();assert_eq!(game.world.id,target.id);
            game.tick(0.2);assert_eq!(game.world.id,target.id,"must not auto-exit");
            walk_poi(&mut game,&exit.id);
            game.command(Command::Interact).unwrap();assert_eq!(game.world.id,TOWN_ID);
            assert_eq!([game.player.x,game.player.y],[rx,ry]);
            game.tick(0.2);assert_eq!(game.world.id,TOWN_ID,"must not auto-enter");
            assert!(target.width<=512. && target.height<=512.);
        }
        assert_eq!(found,town.buildings.iter().map(|b|b.id.clone()).collect());
    }
    #[test]
    fn interior_door_stairs_bed_trade_and_save_roundtrip() {
        let mut g=Game::new(World::load(),None);
        skill_learning::train_fixture(&mut g,"e");
        let inventory=g.player.inventory.clone();
        assert!(g.command(Command::Interact).is_err());
        walk_poi(&mut g,"tea_entrance");
        g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_ground");
        assert_eq!(g.world.interior.as_ref().unwrap().floor,0);
        assert_eq!([g.player.x,g.player.y],[112.,176.]);
        assert_eq!(g.player.inventory,inventory);
        let stones=g.player.spirit_stones;
        walk_poi(&mut g,"tea_innkeeper");
        g.command(Command::Trade{action:"buy_pill".into()}).unwrap();
        assert!(g.player.spirit_stones<stones);
        walk_poi(&mut g,"tea_stair_up");
        g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_second");
        assert_eq!(g.world.interior.as_ref().unwrap().floor,1);
        assert!(g.world.blocked(8.,72.)); // wall
        assert!(g.world.blocked(166.,152.)); // actual bed furniture
        walk_poi(&mut g,"tea_guest_bed_b");
        g.command(Command::Skill{slot:"e".into(),x:166.,y:115.}).unwrap();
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
        walk_poi(&mut g,"tea_stair_attic");
        g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_attic");
        assert_eq!(g.world.interior.as_ref().unwrap().floor,2);
        walk_poi(&mut g,"tea_attic_down");g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_second");
        walk_poi(&mut g,"tea_stair_down");g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_tea_ground");
        walk_poi(&mut g,"tea_exit");g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,TOWN_ID);
        assert_eq!([g.player.x,g.player.y],[486.,230.]);
        walk_poi(&mut g,"home_d_entrance");
        g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,"thanh_khe_home_d_ground");
        walk_poi(&mut g,"home_guest_bed");g.command(Command::Interact).unwrap();
        assert!(g.player.resting);
        route_to(&mut g,[80.,112.]);assert!(!g.player.resting);
        walk_poi(&mut g,"home_exit");g.command(Command::Interact).unwrap();
        assert_eq!(g.world.id,TOWN_ID);
        assert_eq!([g.player.x,g.player.y],[892.,688.]);
    }
    #[test]
    fn village_planned_roads_and_doors_clear_real_colliders() {
        let world = World::load();
        let design = world.design.as_ref().expect("planned village data");
        assert_eq!(world.macro_position,[6300,4100]);
        assert_eq!(design.road_graph.len(),25);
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
        let b=w.buildings.iter().find(|b|b.id=="home_a").unwrap();
        assert!(w.blocked(b.x+b.w/2.,b.y+b.h/2.))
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
        g.give("herb", 2).unwrap();
        assert!(
            g.command(Command::Craft {
                recipe: "pill".into()
            })
            .is_err()
        );
        walk_poi(&mut g,"herb_npc");
        assert!(g.command(Command::Craft{recipe:"pill".into()}).is_err());
        learn_at(&mut g,"alchemy","herb_npc");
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
        g.command(Command::Input { dx: 99999., dy: 0. ,sprint:false}).unwrap();
        g.tick(0.1);
        assert!((g.player.x - x - 9.2).abs() < 0.1);
        g.tick(0.2);
        g.tick(0.2);
        let x = g.player.x;
        g.tick(0.2);
        assert_eq!(g.player.x, x)
    }
    #[test]
    fn player_eight_facings_normalize_actual_movement_and_preserve_direction() {
        let dirs=[(0.,1.,"down"),(-1.,0.,"left"),(1.,0.,"right"),(0.,-1.,"up"),
            (1.,1.,"down_right"),(-1.,1.,"down_left"),(1.,-1.,"up_right"),(-1.,-1.,"up_left")];
        for (dx,dy,face) in dirs {
            let mut g=Game::new(World::load(),None);
            let (x,y)=(g.player.x,g.player.y);
            g.command(Command::Input{dx,dy,sprint:false}).unwrap();g.tick(0.05);
            g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();
            assert_eq!(g.player.facing,face);
            assert!(((g.player.x-x).hypot(g.player.y-y)-4.6).abs()<0.03,"normalized movement {face}");
            let restored=Game::new(World::load(),Some(g.save_data()));
            assert_eq!(restored.player.facing,face);
            assert_eq!([restored.player.x,restored.player.y],[g.player.x,g.player.y]);
            let (ax,ay)=player_facing_vector(face);
            assert!((ax.hypot(ay)-1.).abs()<0.00001);
            g.command(Command::Strike{x:g.player.x+ax*48.,y:g.player.y+ay*48.}).unwrap();
            let effect=g.effects.iter().find(|e|e.kind=="strike").unwrap();
            assert_eq!(effect.facing.as_deref(),Some(face));
            assert!(((effect.tx-effect.x).hypot(effect.ty-effect.y)-48.).abs()<0.001);
        }
        assert_eq!(dir(1.,1.),"down","legacy NPC/mob cardinal convention unchanged");
        assert_eq!(player_dir(1.,0.1),"right");assert_eq!(player_dir(0.1,-1.),"up");
        let mut g=Game::new(World::load(),None);
        g.command(Command::Input{dx:1.,dy:-1.,sprint:false}).unwrap();g.tick(0.05);
        g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();
        let (x,y)=(g.player.x,g.player.y);
        g.command(Command::Dodge{dx:0.,dy:0.}).unwrap();
        let e=g.effects.iter().find(|e|e.kind=="dodge").unwrap();
        assert_eq!(e.facing.as_deref(),Some("up_right"));
        assert!(g.player.x>x&&g.player.y<y);
        assert!((g.player.stamina-80.).abs()<0.01);
    }
    #[test]
    fn blocked_diagonal_dash_retains_requested_facing_without_crossing_closed_edge() {
        let mut g=Game::new(World::load(),None);
        walk_to(&mut g,519.,281.);walk_to(&mut g,20.,281.);walk_to(&mut g,20.,315.);
        g.command(Command::Dodge{dx:-1.,dy:0.5}).unwrap();
        let e=g.effects.iter().find(|e|e.kind=="dodge").unwrap();
        assert_eq!(e.facing.as_deref(),Some("down_left"));
        assert_eq!(g.player.facing,"down_left");
        assert_eq!(g.world.id,TOWN_ID);
        assert!(g.player.x>=4.9,"closed perimeter remains authoritative");
    }
    // Drive actual movement commands/ticks across real production map data.
    fn walk_to(g: &mut Game, x: f32, y: f32) {
        for _ in 0..1500 {
            let dx = x - g.player.x;
            let dy = y - g.player.y;
            let d = dx.hypot(dy);
            if d < 0.2 {
                g.command(Command::Input { dx: 0., dy: 0. ,sprint:false}).unwrap();
                return;
            }
            g.command(Command::Input { dx, dy ,sprint:false}).unwrap();
            let speed = 92. + g.player.realm as f32 * 7.;
            g.tick((d / speed).min(0.1));
        }
        panic!(
            "stuck walking to ({x}, {y}) from ({}, {})",
            g.player.x, g.player.y
        );
    }

    // Resolve actual content by stable ID, then navigate the authoritative
    // collider lattice using ordinary movement commands (never teleport).
    pub(super) fn route_to(g:&mut Game,target:[f32;2]){
        let start=[g.player.x,g.player.y];let world=&g.world;
        assert!(!world.blocked(target[0],target[1]),"blocked target {target:?}");
        if npc::segment_clear(world,start,target){walk_to(g,target[0],target[1]);return}
        let cols=(world.width/4.).floor() as usize+1;let rows=(world.height/4.).floor() as usize+1;
        let xy=|i:usize|[(i%cols) as f32*4.,(i/cols) as f32*4.];
        let near=|p:[f32;2]| (0..cols*rows).filter(|&i| {
            let q=xy(i);distance(p[0],p[1],q[0],q[1])<=8.&&npc::segment_clear(world,p,q)
        }).min_by(|&a,&b|{let a=xy(a);let b=xy(b);
            distance(p[0],p[1],a[0],a[1]).total_cmp(&distance(p[0],p[1],b[0],b[1]))}).expect("valid grid anchor");
        let src=near(start);let dst=near(target);let mut prev=vec![usize::MAX;cols*rows];
        prev[src]=src;let mut queue=std::collections::VecDeque::from([src]);
        while let Some(i)=queue.pop_front(){
            if i==dst{break}
            let (x,y)=((i%cols) as i32,(i/cols) as i32);
            for (dx,dy) in [(1,0),(-1,0),(0,1),(0,-1)]{
                let (a,b)=(x+dx,y+dy);
                if a<0||b<0||a>=cols as i32||b>=rows as i32{continue}
                let j=b as usize*cols+a as usize;
                if prev[j]==usize::MAX&&npc::segment_clear(world,xy(i),xy(j)){
                    prev[j]=i;queue.push_back(j)
                }
            }
        }
        assert_ne!(prev[dst],usize::MAX,"unreachable target {target:?}");
        let mut path=vec![target];let mut i=dst;
        while i!=src{path.push(xy(i));i=prev[i]}path.push(xy(src));path.reverse();
        // Compress straight clear segments to avoid unnecessary tick overhead.
        let mut points=vec![];let mut p=start;let mut i=0;
        while i<path.len(){
            let mut end=i;
            while end+1<path.len()&&npc::segment_clear(world,p,path[end+1]){end+=1}
            p=path[end];points.push(p);i=end+1;
        }
        for [x,y] in points{walk_to(g,x,y)}
    }
    pub(super) fn walk_poi(g:&mut Game,id:&str){
        let p=g.world.pois.iter().find(|p|p.id==id).expect("stable POI");
        route_to(g,[p.x,p.y]);
        assert_eq!(g.world.nearby(g.player.x,g.player.y,None,34.).unwrap().id,id);
    }

    fn reach_town_gate(g: &mut Game) {
        walk_to(g, 519., 281.);
        walk_to(g, 990., 281.);
    }

    fn walk_global(g:&mut Game,x:f32,y:f32) {
        for _ in 0..1500 {
            let p=g.snapshot().exterior.unwrap().player_global;
            let (dx,dy)=(x-p[0],y-p[1]);let d=dx.hypot(dy);
            if d<0.2 {g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();return;}
            g.command(Command::Input{dx,dy,sprint:false}).unwrap();
            let speed=92.+g.player.realm as f32*7.;
            g.tick((d/speed).min(0.1));
        }
        panic!("stuck crossing seamless outdoors to ({x},{y})")
    }
    fn enter_field_by_walk(g:&mut Game){walk_global(g,1096.,281.);assert_eq!(g.world.id,FIELD_ID);}
    fn enter_town_by_walk(g:&mut Game){walk_global(g,955.,281.);assert_eq!(g.world.id,TOWN_ID);}

    // Walk the real authored centreline, using ordinary game commands and
    // actual simulation ticks; never seed player coordinates along the climb.
    fn elevation_walk(g:&mut Game,global:[f32;2]){
        for _ in 0..1600{
            let p=exterior::to_global(&g.world.id,[g.player.x,g.player.y]).unwrap();
            let d=[global[0]-p[0],global[1]-p[1]];
            let len=d[0].hypot(d[1]);
            if len<0.20{g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();return;}
            g.command(Command::Input{dx:d[0],dy:d[1],sprint:false}).unwrap();
            g.tick((len/g.movement_speed()).min(0.075));
        }
        panic!("stuck at actual terrain walking to {:?}; at {:?} {}",global,[g.player.x,g.player.y],g.world.id)
    }
    fn west_route(id:&str)->Vec<[f32;2]>{
        let data:serde_json::Value=serde_json::from_str(include_str!("../content/tay_lo.json")).unwrap();
        let route=data["landscape"]["trail_graph"].as_array().unwrap().iter().find(|t|t["id"]==id).unwrap();
        serde_json::from_value(route["points"].clone()).unwrap()
    }
    fn west_global(p:[f32;2])->[f32;2]{[p[0]-1280.,p[1]-135.]}
    #[test]
    fn actual_west_road_elevation_continuous_walk_save_and_descend(){
        let mut g=Game::new(World::load(),None);
        assert_eq!(g.snapshot().elevation.ground_z_px,0.);
        elevation_walk(&mut g,[519.,281.]);elevation_walk(&mut g,[24.,281.]);
        assert!(g.command(Command::Interact).is_err(),"road boundary is not a portal");
        elevation_walk(&mut g,[-24.,281.]);
        assert_eq!(g.world.id,"thanh_khe_tay_lo");
        assert_eq!(g.snapshot().elevation.ground_z_px,0.);
        let path=west_route("tay_lo_main");
        for p in path.iter().skip(1){elevation_walk(&mut g,west_global(*p));}
        let top=g.snapshot();assert!(top.elevation.ground_z_px>25.&&top.elevation.landable);
        assert_eq!(top.elevation.player_z_px,top.elevation.ground_z_px);
        let mut g=Game::new(World::load(),Some(g.save_data()));
        assert_eq!(g.snapshot().elevation.ground_z_px,top.elevation.ground_z_px);
        assert_eq!(g.snapshot().exterior.unwrap().player_global,top.exterior.unwrap().player_global);
        for p in path.iter().rev().skip(1){elevation_walk(&mut g,west_global(*p));}
        elevation_walk(&mut g,[24.,281.]);assert_eq!(g.world.id,TOWN_ID);
        assert_eq!(g.snapshot().elevation.ground_z_px,0.);
    }
    #[test]
    fn actual_west_elevation_flight_clearance_landing_and_water_collision(){
        use traversal::MountKind;
        let mut g=Game::new(World::load_id("thanh_khe_tay_lo").unwrap(),None);
        // Existing owned-sword save fixture; actual equip/mount/input/dismount
        // commands still perform their normal ownership and energy validation.
        g.player.realm=2;g.give("flying_sword",1).unwrap();
        g.command(Command::EquipMount{mount:MountKind::FlyingSword}).unwrap();
        g.command(Command::Mount).unwrap();
        assert_eq!(g.snapshot().elevation.clearance_px,16.);
        let path=west_route("tay_lo_main");
        for p in path.iter().skip(1).take(3){elevation_walk(&mut g,west_global(*p));}
        let s=g.snapshot();
        assert_eq!(s.traversal.mode,"flying_sword");assert!(s.elevation.ground_z_px>0.);
        assert!((s.elevation.player_z_px-s.elevation.ground_z_px-16.).abs()<0.01);
        let xy=[g.player.x,g.player.y];g.command(Command::Mount).unwrap();
        assert_eq!([g.player.x,g.player.y],xy);assert_eq!(g.snapshot().elevation.clearance_px,0.);
        assert!(g.snapshot().elevation.landable);
        let world=&g.world;let surface=world.elevation.as_ref().unwrap();
        assert!(surface.water_level(240.,640.,0.).is_some());assert!(world.blocked(240.,640.));
        assert!((0..world.width as i32).step_by(8).any(|x|(0..world.height as i32).step_by(8).any(|y|surface.grade(x as f32,y as f32)>elevation::GROUND_GRADE&&world.blocked(x as f32,y as f32))),"actual steep ridge is blocked");
        // Supported low-flight invariant permits safe exhaustion landing.
        g.player.qi=7.;g.command(Command::Mount).unwrap();
        step_seconds(&mut g,3.0);assert_eq!(g.snapshot().traversal.mode,"ground");
        assert!(g.snapshot().elevation.landable);assert_eq!([g.player.x,g.player.y],xy);
    }

    #[test]
    fn thanh_ha_seam_authority_actual_geometry_and_save(){
        let mut g=Game::new(World::load(),None);
        let nw="thanh_khe_tay_bac_lo";let town="thanh_ha_tran";
        assert_eq!(exterior::origin(town),Some(("thanh_khe_exterior",[-3328.,-135.])));
        let world=&g.worlds[town];assert_eq!((world.width,world.height),(1024.,832.));
        assert_eq!(world.macro_position,[6100,3940]);
        for y in (0..=832).step_by(32){assert!((g.worlds[nw].ground_z(0.,y as f32)-world.ground_z(1024.,y as f32)).abs()<0.0001);}
        for y in [-49.,-39.,-29.]{
            for x in [-2308.,-2304.,-2300.]{
                let (id,p)=exterior::locate(&g.worlds,"thanh_khe_exterior",[x,y]).expect("actual approved center aperture");
                assert_eq!(id,if x < -2304.{town}else{nw});assert!((p[1]-(y+135.)).abs()<0.0001);
            }
        }
        for y in [-80.,-55.,-50.,-28.,-23.,0.,100.,600.]{
            assert!(exterior::locate(&g.worlds,"thanh_khe_exterior",[-2304.,y]).is_none(),"off aperture y={y}");
        }
        for p in [[-3328.,100.],[-2800.,-135.],[-2800.,697.]]{
            assert!(exterior::locate(&g.worlds,"thanh_khe_exterior",p).is_none(),"unopened boundary {p:?}");
        }
        // Actual domain move and persistence on seam; full walked route is covered by WASM.
        g.enter_world(nw,[8.,96.]).unwrap();
        g.command(Command::Input{dx:-1.,dy:0.,sprint:true}).unwrap();g.tick(0.1);
        assert_eq!(g.world.id,town);
        assert_eq!(g.snapshot().chunk_interest.zone_id,town);
        let x=g.snapshot().exterior.unwrap().player_global[0];assert!(x < -2304.&&x >= -2304.-6.);
        let saved=g.save_data();
        let mut r=Game::try_new(World::load(),Some(saved.clone())).unwrap();
        assert_eq!(serde_json::to_value(&r.player).unwrap(),serde_json::to_value(&saved.player).unwrap());
        assert!(!r.snapshot().sprint.active);
        r.command(Command::Input{dx:1.,dy:0.,sprint:false}).unwrap();r.tick(0.2);
        assert_eq!(r.world.id,nw);
        assert!(r.snapshot().exterior.unwrap().player_global[0] > -2304.);
    }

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
        g.command(Command::Input{dx:1.,dy:0.,sprint:false}).unwrap();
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
        for _ in 0..10 {g.command(Command::Input{dx:1.,dy:0.,sprint:false}).unwrap();g.tick(0.1);}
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
    fn real_loot_pickup_corpse_harvest_expiry_and_monster_carry() {
        let mut g=Game::new(World::load(),None);
        skill_learning::train_fixture(&mut g,"q");
        let wallet=g.player.spirit_stones;
        g.command(Command::DropItem{item_id:"spirit_stone".into(),quantity:1}).unwrap();
        let id=g.ground_loot[0].id;
        assert_eq!(g.player.spirit_stones,wallet-1);
        assert!(g.snapshot().ground_loot[0].can_pickup);
        g.command(Command::PickupLoot{drop_id:id}).unwrap();
        assert!(g.command(Command::PickupLoot{drop_id:id}).is_err());
        assert_eq!(g.player.spirit_stones,wallet);
        g.command(Command::DropItem{item_id:"spirit_stone".into(),quantity:1}).unwrap();
        let old=g.ground_loot[0].id;
        for _ in 0..225 {g.tick(0.2);}
        let mut g=Game::new(World::load(),Some(g.save_data()));
        assert!(g.ground_loot.iter().any(|d|d.id==old&&d.expires_in>40.&&d.expires_in<50.));
        for _ in 0..230 {g.tick(0.2);}
        assert!(g.command(Command::PickupLoot{drop_id:old}).is_err());
        // Actual outdoor combat and player deliberate ground offer.
        reach_town_gate(&mut g);enter_field_by_walk(&mut g);walk_to(&mut g,630.,416.);
        let before_cult=g.player.cultivation;let before_wallet=g.player.spirit_stones;
        let mob_id="field_boar_river";
        g.command(Command::DropItem{item_id:"spirit_stone".into(),quantity:2}).unwrap();
        let offered=g.ground_loot.last().unwrap().id;
        for _ in 0..60 {
            g.tick(0.1);
            if !g.ground_loot.iter().any(|d|d.id==offered){break;}
        }
        assert!(!g.ground_loot.iter().any(|d|d.id==offered),"real live monster picked exact offered loot");
        let monster=g.mobs.iter().find(|m|m.id==mob_id).unwrap();
        assert_eq!(monster.carried_loot.as_ref().unwrap().stacks["spirit_stone"],3);
        let mut g=Game::new(World::load(),Some(g.save_data()));
        assert_eq!(g.mobs.iter().find(|m|m.id==mob_id).unwrap().carried_loot.as_ref().unwrap().stacks["spirit_stone"],3);
        for _ in 0..4 {
            let m=g.mobs.iter().find(|m|m.id==mob_id).unwrap();
            if m.hp==0.{break;}
            g.command(Command::Skill{slot:"q".into(),x:m.x,y:m.y}).unwrap();
            if g.mobs.iter().find(|m|m.id==mob_id).unwrap().hp==0.{break;}
            for _ in 0..8{g.tick(0.2);}
        }
        assert_eq!(g.player.cultivation,before_cult);
        assert_eq!(g.player.spirit_stones,before_wallet-2);
        let drop=g.ground_loot.iter().find(|d|d.payload.stacks.get("spirit_stone")==Some(&3)).unwrap().clone();
        let corpse=g.corpses.iter().find(|c|c.mob_id==mob_id).unwrap().clone();
        assert_eq!(corpse.materials["boar_meat"],2);assert_eq!(corpse.materials["boar_bone"],1);assert_eq!(corpse.materials["boar_tusk"],1);
        assert!(!corpse.materials.contains_key("demon_core"));
        walk_to(&mut g,drop.x,drop.y);
        let mut g=Game::new(World::load(),Some(g.save_data()));
        g.command(Command::PickupLoot{drop_id:drop.id}).unwrap();
        assert_eq!(g.player.spirit_stones,before_wallet+1);
        assert!(g.command(Command::PickupLoot{drop_id:drop.id}).is_err());
        g.command(Command::HarvestCorpse{corpse_id:corpse.id}).unwrap();
        assert_eq!(g.player.inventory["boar_meat"],2);
        assert!(g.command(Command::HarvestCorpse{corpse_id:corpse.id}).is_err());
        let restored=Game::new(World::load(),Some(g.save_data()));
        assert!(restored.corpses.iter().find(|c|c.id==corpse.id).unwrap().harvested);
        assert!(!restored.ground_loot.iter().any(|d|d.id==drop.id));
    }

    #[test]
    fn equipment_instances_and_repeated_pickup_are_atomic() {
        let mut g=Game::new(World::load(),None);
        let blade=loot::EquipmentInstance{id:"equipment:test-blade".into(),item_id:"blade".into(),rank:2};
        // Focused validation of authoritative transfer; actual player crafting
        // and equipment drop/pickup are exercised by real WASM regression.
        g.player.receive_equipment_instances(&[blade.clone()]).unwrap();
        assert_eq!(g.player.weapons["blade"],2);
        assert!(g.player.receive_equipment_instances(&[blade.clone()]).is_err());
        g.command(Command::DropEquipment{instance_id:blade.id.clone()}).unwrap();
        let d=g.ground_loot.last().unwrap().id;
        assert!(!g.player.weapons.contains_key("blade"));
        g.command(Command::PickupLoot{drop_id:d}).unwrap();
        assert_eq!(g.player.equipment_instances.iter().find(|e|e.id==blade.id),Some(&blade));
        assert!(g.command(Command::PickupLoot{drop_id:d}).is_err());
        assert!(g.command(Command::DropEquipment{instance_id:"equipment:starter-sword".into()}).is_err());
    }

    #[test]
    fn inactive_zone_mob_respawn_and_save() {
        let mut g = Game::new(World::load(), None);
        skill_learning::train_fixture(&mut g,"q");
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
        assert_eq!(g.player.inventory["ore"], before_ore,"kill does not create direct inventory ore");
        assert!(g.ground_loot.iter().any(|d|d.payload.stacks.get("spirit_stone")==Some(&1)));
        assert!(g.corpses.iter().any(|c|c.mob_id==id&&!c.harvested));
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
        assert_eq!(restored.inactive_zones[FIELD_ID].corpses.iter().filter(|c|c.mob_id==id).count(),1,"respawn never duplicates old corpse");
        assert_eq!(restored.inactive_zones[FIELD_ID].ground_loot.len(),1,"inactive respawn does not duplicate prior carried drop");
    }

    fn step_seconds(g: &mut Game, seconds: f32) {
        for _ in 0..(seconds * 5.).ceil() as u32 {
            g.tick(0.2);
        }
    }

    #[test]
    fn all_weapon_types_are_craftable_equippable_and_independently_practiced() {
        let mut g = Game::new(World::load(), None);
        skill_learning::train_fixture(&mut g,"q");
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
        walk_poi(&mut g,"forge_npc");
        learn_at(&mut g,"mining","forge_npc");
        learn_at(&mut g,"smithing","forge_npc");
        walk_poi(&mut g,"ore_a");
        // Legitimate mining (actual production node, repeated regrowth) supplies ore.
        for _ in 0..6 {
            g.command(Command::Interact).unwrap();
            assert!(g.command(Command::Interact).is_err());
            step_seconds(&mut g, 19.);
        }
        assert_eq!(g.player.inventory["ore"], 6);
        assert_eq!(g.player.profession_xp["mining"], 6);
        g.command(Command::DropItem { item_id:"spirit_stone".into(), quantity:g.player.spirit_stones }).unwrap();
        walk_poi(&mut g,"forge_npc");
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
        route_to(&mut g,[775.,360.]);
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
                skill: "unknown".into(),source_id:"town_han_du".into()
            })
            .is_err()
        );
        for skill in ["r", "x"] {
            assert!(g.command(Command::LearnSkill {skill:skill.into(),source_id:"town_han_du".into()}).is_err(),"remote lesson rejected");
            skill_learning::train_fixture(&mut g,skill);
            assert!(
                g.command(Command::LearnSkill {
                    skill: skill.into(),source_id:"town_han_du".into()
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

    pub(super) fn learn_at(g:&mut Game,id:&str,source:&str){
        g.command(Command::LearnProfession{profession_id:id.into(),source_kind:professions::SourceKind::Poi,source_id:source.into()}).unwrap();
    }
    #[test]
    fn professions_progress_from_real_actions_without_class_lock() {
        let mut g = Game::new(World::load(), None);
        assert!(g.snapshot().professions.is_empty());
        assert!(g.command(Command::LearnProfession{profession_id:"herbalism".into(),source_kind:professions::SourceKind::Npc,source_id:"field_tieu_kieu".into()}).is_err());
        let npc=g.snapshot().npcs.into_iter().find(|n|n.id=="town_moc_nhi").unwrap();
        // Actual same-scene NPC pose, directly test authoritative range boundary.
        g.player.x=npc.x;g.player.y=npc.y;
        g.command(Command::LearnProfession{profession_id:"herbalism".into(),source_kind:professions::SourceKind::Npc,source_id:npc.id}).unwrap();
        // Return through the real spawn/roads using the authoritative collider route.
        route_to(&mut g,[519.,281.]);
        walk_to(&mut g, 519., 281.);
        walk_to(&mut g, 952., 281.);
        walk_to(&mut g, 952., 384.);
        for _ in 0..3 {
            g.command(Command::Interact).unwrap();
            step_seconds(&mut g, 19.);
        }
        assert_eq!(g.player.profession_xp["herbalism"], 3);
        walk_poi(&mut g,"herb_npc");
        assert!(g.command(Command::Craft{recipe:"pill".into()}).is_err());
        learn_at(&mut g,"alchemy","herb_npc");
        g.command(Command::Craft {
            recipe: "pill".into(),
        })
        .unwrap();
        assert_eq!(g.player.profession_xp["alchemy"], 3);
        assert_eq!(g.player.inventory["herb"], 1);
        walk_poi(&mut g,"trader");
        learn_at(&mut g,"commerce","trader");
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
    fn profession_learning_save_migration_and_unlearned_general_actions(){
        let mut g=Game::new(World::load(),None);
        assert!(g.snapshot().professions.is_empty());
        assert!(g.command(Command::LearnProfession{profession_id:"mining".into(),source_kind:professions::SourceKind::Poi,source_id:"forge_npc".into()}).is_err());
        walk_poi(&mut g,"ore_a");g.command(Command::Interact).unwrap();assert!(!g.player.profession_xp.contains_key("mining"));
        walk_poi(&mut g,"trader");g.command(Command::Trade{action:"buy_pill".into()}).unwrap();assert!(!g.player.profession_xp.contains_key("commerce"));
        walk_poi(&mut g,"forge_npc");learn_at(&mut g,"mining","forge_npc");learn_at(&mut g,"smithing","forge_npc");
        assert_eq!(g.player.profession_xp["mining"],0);assert_eq!(g.player.profession_xp["smithing"],0);
        learn_at(&mut g,"mining","forge_npc");assert_eq!(g.player.profession_xp["mining"],0);
        let mut old=g.save_data();old.player.profession_learning_version=0;
        old.player.profession_xp=BTreeMap::from([("herbalism".into(),12),("alchemy".into(),0),("bogus".into(),999)]);
        let mut restored=Game::new(World::load(),Some(old));
        assert_eq!(restored.player.profession_xp,BTreeMap::from([("herbalism".into(),12)]));
        assert_eq!(restored.snapshot().professions[0].rank,2);
        learn_at(&mut restored,"smithing","forge_npc");
        let restored=Game::new(World::load(),Some(restored.save_data()));
        assert_eq!(restored.player.profession_xp["smithing"],0);
        assert_eq!(restored.player.profession_xp["herbalism"],12);
        let mut newer=restored.save_data();newer.player.profession_learning_version=2;assert!(Game::try_new(World::load(),Some(newer)).is_err());
    }
    #[test]
    fn unarmed_punch_kick_cost_mastery_and_save_are_independent() {
        let mut g=Game::new(World::load(),None);
        skill_learning::train_fixture(&mut g,"kick");
        skill_learning::train_fixture(&mut g,"q");
        let (x,y)=(g.player.x,g.player.y);
        // A learned armed kick consumes stamina; missing grants no XP.
        g.command(Command::Kick{x:x+36.,y}).unwrap();
        assert_eq!(g.player.stamina,91.);
        assert_eq!(g.player.qi,100.);
        assert_eq!(g.player.weapon_xp["sword"],0);
        assert_eq!(g.player.skill_mastery.get("kick").copied().unwrap_or(0),0);
        step_seconds(&mut g,1.);
        assert_eq!(g.player.stamina,100.);
        let weapons=g.player.weapons.clone();
        g.command(Command::EquipWeapon{weapon:UNARMED.into()}).unwrap();
        assert_eq!(g.player.weapons,weapons);
        assert!(g.command(Command::Skill{slot:"q".into(),x,y}).is_err());
        g.command(Command::Strike{x:x+26.,y}).unwrap();
        assert_eq!(g.player.stamina,96.);
        assert_eq!(g.player.qi,100.);
        assert_eq!(g.player.skill_mastery.get("punch"),None,"miss does not train technique");
        assert!(g.command(Command::Strike{x,y}).is_err());
        assert!(g.command(Command::Kick{x,y}).is_err(),"active body pose cannot overlap");
        assert_eq!(g.player.stamina,96.);
        step_seconds(&mut g,0.4);
        let target=g.mobs.iter().find(|m|m.id=="dummy").unwrap().clone();
        walk_to(&mut g,target.x-22.,target.y);
        let stamina=g.player.stamina;
        let qi=g.player.qi;
        g.command(Command::Strike{x:target.x,y:target.y}).unwrap();
        assert_eq!(g.player.stamina,stamina-4.);
        assert_eq!(g.player.qi,qi);
        assert_eq!(g.mobs.iter().find(|m|m.id=="dummy").unwrap().hp,target.hp-8.);
        assert_eq!(g.player.skill_mastery["punch"],2);
        assert_eq!(g.player.weapon_xp["sword"],0);
        assert_eq!(g.player.cultivation,0.);
        let effect=g.effects.iter().find(|e|e.kind=="punch").unwrap();
        assert!((effect.ttl-0.22).abs()<0.001);
        assert!((distance(effect.x,effect.y,effect.tx,effect.ty)-26.).abs()<0.001);
        step_seconds(&mut g,0.31);
        let stamina=g.player.stamina;
        g.command(Command::Kick{x:target.x,y:target.y}).unwrap();
        assert_eq!(g.player.stamina,stamina-9.);
        assert_eq!(g.mobs.iter().find(|m|m.id=="dummy").unwrap().hp,target.hp-8.-12.);
        assert_eq!(g.player.skill_mastery["kick"],2);
        let effect=g.effects.iter().find(|e|e.kind=="kick").unwrap();
        assert!((effect.ttl-0.30).abs()<0.001);
        assert!((distance(effect.x,effect.y,effect.tx,effect.ty)-36.).abs()<0.001);
        assert!(g.command(Command::Kick{x:target.x,y:target.y}).is_err());
        let restored=Game::new(World::load(),Some(g.save_data()));
        assert_eq!(restored.player.equipped_weapon,UNARMED);
        assert_eq!(restored.player.weapons,weapons);
        assert_eq!(restored.player.skill_mastery["punch"],2);
        assert_eq!(restored.player.skill_mastery["kick"],2);
        assert!(restored.cooldowns.contains_key("kick"));
        assert_eq!(restored.player.cultivation,0.);
        assert_eq!(restored.evade,0.);
        assert!(!restored.player.weapons.contains_key(UNARMED));
    }

    #[test]
    fn universal_kick_does_not_train_or_change_equipped_weapon() {
        let mut g=Game::new(World::load(),None);
        skill_learning::train_fixture(&mut g,"kick");
        let target=g.mobs.iter().find(|m|m.id=="dummy").unwrap().clone();
        walk_to(&mut g,target.x-22.,target.y);
        let weapon_xp=g.player.weapon_xp.clone();
        let stamina=g.player.stamina;
        let qi=g.player.qi;
        g.command(Command::Kick{x:target.x,y:target.y}).unwrap();
        assert_eq!(g.mobs.iter().find(|m|m.id=="dummy").unwrap().hp,target.hp-12.);
        assert_eq!(g.player.stamina,stamina-9.);
        assert_eq!(g.player.qi,qi);
        assert_eq!(g.player.equipped_weapon,"sword");
        assert_eq!(g.player.weapon_xp,weapon_xp);
        assert_eq!(g.player.sword_xp,0);
        assert_eq!(g.player.skill_mastery["kick"],2);
        assert_eq!(g.player.cultivation,0.);
        assert!(g.command(Command::Kick{x:target.x,y:target.y}).is_err());
        // Unequipping cannot reset universal kick's cooldown or mastery.
        g.command(Command::EquipWeapon{weapon:UNARMED.into()}).unwrap();
        assert!(g.command(Command::Kick{x:target.x,y:target.y}).is_err());
        step_seconds(&mut g,0.57);
        g.command(Command::Kick{x:target.x,y:target.y}).unwrap();
        assert_eq!(g.mobs.iter().find(|m|m.id=="dummy").unwrap().hp,target.hp-24.);
        assert_eq!(g.player.skill_mastery["kick"],4);
        assert_eq!(g.player.weapon_xp,weapon_xp);
        assert_eq!(g.player.cultivation,0.);
    }

    fn gesture_tap(g:&mut Game,dx:f32,dy:f32)->Result<(),String>{
        g.command(Command::DodgeGestureBegin{dx,dy})?;
        g.command(Command::DodgeGestureRelease{dx,dy})
    }
    #[test]
    fn three_dodge_gestures_authoritative_window_once_and_no_saved_pending(){
        let mut g=Game::new(World::load(),None);walk_to(&mut g,519.,281.);
        let start=g.player.x;gesture_tap(&mut g,1.,0.).unwrap();
        assert!(g.snapshot().dodge_charge.pending_tap);
        assert_eq!(g.player.stamina,100.);assert_eq!(g.player.x,start);assert_eq!(g.evade,0.);
        g.tick(0.15);assert_eq!(g.player.x,start);assert!(!g.cd("dodge"));
        g.tick(0.03);assert!((g.player.x-start-60.).abs()<0.15);
        assert_eq!(g.player.stamina,80.);assert_eq!(g.cooldowns["dodge"],0.8);
        assert_eq!(g.effects.iter().filter(|e|matches!(e.kind.as_str(),"dodge"|"blink")).count(),1);
        step_seconds(&mut g,1.4);walk_to(&mut g,519.,281.);
        let start=g.player.x;let before=g.player.stamina;
        gesture_tap(&mut g,1.,0.).unwrap();g.tick(0.10);
        gesture_tap(&mut g,1.,0.).unwrap();
        assert!((g.player.x-start-100.).abs()<0.15);
        assert!((g.player.stamina-before+BLINK_COST).abs()<0.001);
        assert_eq!(g.cooldowns["dodge"],BLINK_CD);
        assert_eq!(g.effects.iter().filter(|e|e.kind=="blink").count(),1);
        assert!(!g.effects.iter().any(|e|e.kind=="dodge"));assert!(!g.snapshot().dodge_charge.pending_tap);
        assert!(g.command(Command::DodgeGestureRelease{dx:1.,dy:0.}).is_err());
        assert!(gesture_tap(&mut g,1.,0.).is_err());
        let before=g.player.x;g.tick(0.2);assert_eq!(g.player.x,before);
        step_seconds(&mut g,1.5);walk_to(&mut g,519.,281.);
        let before=g.player.x;gesture_tap(&mut g,1.,0.).unwrap();g.tick(0.08);
        g.command(Command::DodgeGestureBegin{dx:1.,dy:0.}).unwrap();
        step_seconds(&mut g,0.8);assert!(!g.snapshot().dodge_charge.pending_tap);
        assert_eq!(g.player.x,before);assert_eq!(g.player.stamina,100.);
        g.command(Command::DodgeGestureRelease{dx:1.,dy:0.}).unwrap();
        assert!((g.player.x-before-132.).abs()<0.2);assert_eq!(g.player.stamina,64.);
        assert_eq!(g.cooldowns["dodge"],1.3);assert!(!g.effects.iter().any(|e|e.kind=="blink"));
        step_seconds(&mut g,1.6);
        let before=g.player.x;gesture_tap(&mut g,1.,0.).unwrap();g.command(Command::DodgeCancel).unwrap();
        g.tick(0.2);assert_eq!(g.player.x,before);assert!(!g.cd("dodge"));
        gesture_tap(&mut g,1.,0.).unwrap();
        let mut restored=Game::new(World::load(),Some(g.save_data()));assert!(!restored.snapshot().dodge_charge.pending_tap);
        restored.tick(0.2);assert_eq!(restored.player.x,before);assert!(!restored.cd("dodge"));
    }
    #[test]
    fn blink_sweeps_real_water_seams_and_zero_path_is_free(){
        let mut g=Game::new(World::load(),None);reach_town_gate(&mut g);
        walk_global(&mut g,1018.,281.);let start=g.snapshot().exterior.unwrap().player_global;
        gesture_tap(&mut g,1.,0.).unwrap();g.tick(0.05);gesture_tap(&mut g,1.,0.).unwrap();
        let end=g.snapshot().exterior.unwrap();assert_eq!(g.world.id,FIELD_ID);
        assert!((end.player_global[0]-start[0]-100.).abs()<0.2);
        let fx=g.effects.iter().find(|e|e.kind=="blink").unwrap();
        assert!((fx.x+end.origin_px[0]-start[0]).abs()<0.01);
        assert!((fx.tx+end.origin_px[0]-end.player_global[0]).abs()<0.01);
        step_seconds(&mut g,1.4);walk_to(&mut g,160.,416.);walk_to(&mut g,420.,416.);walk_to(&mut g,420.,480.);
        let start=g.player.x;gesture_tap(&mut g,1.,0.).unwrap();g.tick(0.04);gesture_tap(&mut g,1.,0.).unwrap();
        assert!(g.player.x>start+8.&&g.player.x<=443.01);assert!(!g.world.blocked(g.player.x,g.player.y));
        step_seconds(&mut g,1.5);let before=g.player.x;
        gesture_tap(&mut g,1.,0.).unwrap();g.tick(0.04);let st=g.player.stamina;assert!(gesture_tap(&mut g,1.,0.).is_err());
        assert_eq!(g.player.x,before);assert_eq!(g.player.stamina,st);assert!(!g.cd("dodge"));
        walk_to(&mut g,420.,416.);walk_to(&mut g,160.,416.);enter_town_by_walk(&mut g);walk_to(&mut g,1000.,320.);
        gesture_tap(&mut g,1.,0.).unwrap();g.tick(0.05);gesture_tap(&mut g,1.,0.).unwrap();
        assert_eq!(g.world.id,TOWN_ID);assert!(g.player.x<=1019.01);
        // Real West scene spawn and authored approach to the south retaining
        // wall; the straight blink stops at actual solid wall geometry.
        let mut g=Game::new(World::load_id("thanh_khe_tay_lo").unwrap(),None);
        for p in [[1072.,416.],[896.,390.],[720.,385.],[650.,385.],[650.,365.]]{
            elevation_walk(&mut g,west_global(p));
        }
        let start=g.player.y;gesture_tap(&mut g,0.,-1.).unwrap();g.tick(0.05);gesture_tap(&mut g,0.,-1.).unwrap();
        assert!(g.player.y<start&&g.player.y>=353.-0.1);
        assert!(!g.world.blocked(g.player.x,g.player.y));
    }
    #[test]
    fn charged_dash_uses_tick_time_direction_cost_and_transient_save() {
        let mut g=Game::new(World::load(),None);
        walk_to(&mut g,519.,281.);
        let start=g.player.x;
        let stamina=g.player.stamina;
        g.command(Command::DodgeBegin{dx:1.,dy:0.}).unwrap();
        assert!(g.snapshot().dodge_charge.charging);
        assert_eq!(g.player.stamina,stamina);
        assert_eq!(g.evade,0.);
        assert!(g.command(Command::DodgeBegin{dx:-1.,dy:0.}).is_err());
        assert!(!g.effects.iter().any(|e|e.kind=="dodge"));
        // Tap: no elapsed tick; modern begin/release and old direct dodge agree.
        g.command(Command::DodgeRelease{dx:1.,dy:0.}).unwrap();
        assert!((g.player.x-start-DODGE_BASE_DISTANCE).abs()<0.15);
        assert_eq!(g.player.stamina,stamina-DODGE_BASE_COST);
        assert!((g.cooldowns["dodge"]-DODGE_BASE_CD).abs()<0.001);
        assert!(!g.snapshot().dodge_charge.charging);
        assert!(g.command(Command::DodgeBegin{dx:1.,dy:0.}).is_err());
        step_seconds(&mut g,1.4);
        walk_to(&mut g,519.,281.);
        // Holding while normal movement advances; release doesn't zero input
        // or manufacture distance from client time.
        let start=g.player.x;
        g.command(Command::Input{dx:1.,dy:0.,sprint:false}).unwrap();
        g.command(Command::DodgeBegin{dx:1.,dy:0.}).unwrap();
        for _ in 0..4{g.command(Command::Input{dx:1.,dy:0.,sprint:false}).unwrap();g.tick(0.2);}
        assert!(g.player.x>start+60.);
        let view=g.snapshot().dodge_charge;
        assert_eq!(view.fraction,1.);
        assert_eq!(view.distance_px,DODGE_MAX_DISTANCE);
        assert_eq!(g.evade,0.);
        let pre=g.player.x;let energy=g.player.stamina;
        g.command(Command::DodgeRelease{dx:1.,dy:0.}).unwrap();
        assert!((g.player.x-pre-DODGE_MAX_DISTANCE).abs()<0.2);
        assert!((g.player.stamina-energy+DODGE_MAX_COST).abs()<0.002);
        assert!((g.cooldowns["dodge"]-DODGE_MAX_CD).abs()<0.001);
        assert!((g.evade-DODGE_MAX_IFRAMES).abs()<0.001);
        assert_eq!(g.movement,(1.,0.));
        let pos=g.player.x;g.tick(0.05);assert!(g.player.x>pos);
        g.command(Command::Input{dx:0.,dy:0.,sprint:false}).unwrap();
        let restored=Game::new(World::load(),Some(g.save_data()));
        assert!(!restored.snapshot().dodge_charge.charging);
        assert!(restored.cooldowns["dodge"]>1.);
        assert_eq!(restored.evade,0.);
        step_seconds(&mut g,1.4);
        g.command(Command::DodgeBegin{dx:-1.,dy:0.}).unwrap();
        g.tick(0.2);
        let before=g.player.stamina;let pos=g.player.x;
        let restored=Game::new(World::load(),Some(g.save_data()));
        assert!(!restored.snapshot().dodge_charge.charging);
        g.command(Command::DodgeCancel).unwrap();
        assert_eq!(g.player.stamina,before);assert_eq!(g.player.x,pos);
        assert!(g.command(Command::DodgeRelease{dx:1.,dy:0.}).is_err());
        g.command(Command::DodgeBegin{dx:1.,dy:0.}).unwrap();
        step_seconds(&mut g,4.2);
        assert!(!g.snapshot().dodge_charge.charging);
        assert!(g.command(Command::DodgeRelease{dx:1.,dy:0.}).is_err());
    }

    #[test]
    fn full_charged_dash_stops_at_actual_water_and_offroad_seam() {
        let mut g=Game::new(World::load(),None);
        reach_town_gate(&mut g);
        walk_global(&mut g,1018.,281.);
        g.command(Command::DodgeBegin{dx:1.,dy:0.}).unwrap();
        step_seconds(&mut g,0.8);
        let start=g.snapshot().exterior.unwrap().player_global;
        g.command(Command::DodgeRelease{dx:1.,dy:0.}).unwrap();
        let end=g.snapshot().exterior.unwrap();
        assert_eq!(g.world.id,FIELD_ID);
        assert!((end.player_global[0]-start[0]-DODGE_MAX_DISTANCE).abs()<0.3);
        let fx=g.effects.iter().find(|e|e.kind=="dodge").unwrap();
        assert!((fx.x+end.origin_px[0]-start[0]).abs()<0.1);
        step_seconds(&mut g,1.4);
        walk_to(&mut g,160.,416.);walk_to(&mut g,420.,416.);walk_to(&mut g,420.,480.);
        g.command(Command::DodgeBegin{dx:1.,dy:0.}).unwrap();
        step_seconds(&mut g,0.8);
        g.command(Command::DodgeRelease{dx:1.,dy:0.}).unwrap();
        assert!(g.player.x<=443.01&&g.player.x>420.,"no tunnel through actual river");
        assert!(!g.world.blocked(g.player.x,g.player.y));
        walk_to(&mut g,420.,416.);walk_to(&mut g,160.,416.);
        enter_town_by_walk(&mut g);walk_to(&mut g,1010.,320.);
        g.command(Command::DodgeBegin{dx:1.,dy:0.}).unwrap();step_seconds(&mut g,0.8);
        g.command(Command::DodgeRelease{dx:1.,dy:0.}).unwrap();
        assert_eq!(g.world.id,TOWN_ID);assert!(g.player.x<=1019.01);
    }

    #[test]
    fn dash_uses_swept_collision_and_correct_global_effect_across_seam() {
        let mut g=Game::new(World::load(),None);
        reach_town_gate(&mut g);
        walk_global(&mut g,1018.,281.);
        let start=g.snapshot().exterior.unwrap().player_global;
        let stamina=g.player.stamina;
        g.command(Command::Dodge{dx:10.,dy:0.}).unwrap();
        let end=g.snapshot().exterior.unwrap();
        assert_eq!(g.world.id,FIELD_ID);
        assert!((end.player_global[0]-start[0]-DODGE_BASE_DISTANCE).abs()<0.2);
        assert_eq!(g.player.stamina,stamina-20.);
        assert_eq!(g.player.facing,"right");
        let fx=g.effects.iter().find(|e|e.kind=="dodge").unwrap();
        assert!((fx.x+end.origin_px[0]-start[0]).abs()<0.1);
        assert!((fx.tx+end.origin_px[0]-end.player_global[0]).abs()<0.1);
        assert!(g.command(Command::Dodge{dx:1.,dy:0.}).is_err());
        assert_eq!(g.player.stamina,stamina-20.);
        step_seconds(&mut g,1.);
        enter_town_by_walk(&mut g);
        walk_to(&mut g,1010.,320.);
        let x=g.player.x;
        g.command(Command::Dodge{dx:1.,dy:0.}).unwrap();
        assert_eq!(g.world.id,TOWN_ID,"off-road seam collision must block dash");
        assert!(g.player.x-x<DODGE_BASE_DISTANCE);
        assert!(g.player.x<=1019.01);
    }

    #[test]
    fn mob_visual_events_from_real_combat_only_and_never_saved() {
        let mut g=Game::new(World::load(),None);
        skill_learning::train_fixture(&mut g,"q");
        reach_town_gate(&mut g);enter_field_by_walk(&mut g);
        walk_to(&mut g,660.,416.);
        let id="field_boar_river";
        let boar=g.mobs.iter().find(|m|m.id==id).unwrap().clone();
        let before_x=boar.x;let before_y=boar.y;
        // Actual moving AI travels or attacks only from its existing code.
        g.tick(0.05);
        let current=g.mobs.iter().find(|m|m.id==id).unwrap();
        let moved=before_x!=current.x||before_y!=current.y;
        assert_eq!(current.visual.moving,moved);
        if moved {assert_eq!(current.visual.facing,dir(current.x-before_x,current.y-before_y));}
        // Fresh independent run reproduces real evasion action, no fabricated damage.
        let mut g=Game::new(World::load(),None);
        skill_learning::train_fixture(&mut g,"q");
        reach_town_gate(&mut g);enter_field_by_walk(&mut g);walk_to(&mut g,660.,416.);
        let m=g.mobs.iter().find(|m|m.id==id).unwrap();let (dx,dy)=(m.x-g.player.x,m.y-g.player.y);
        let hp=g.player.hp;let prior=m.visual.attack_seq;
        g.command(Command::Dodge{dx,dy}).unwrap();g.tick(0.05);
        let m=g.mobs.iter().find(|m|m.id==id).unwrap();
        assert_eq!(g.player.hp,hp);assert_eq!(m.visual.attack_seq,prior+1);
        assert_eq!(m.visual.attack_remaining,0.35);assert!(!m.visual.attack_hit);
        assert_eq!(m.visual.facing,dir(g.player.x-m.x,g.player.y-m.y));assert_eq!(m.visual.attack_facing,m.visual.facing);
        step_seconds(&mut g,0.4);
        let m=g.mobs.iter().find(|m|m.id==id).unwrap();
        assert_eq!(m.visual.attack_remaining,0.);assert_eq!(m.visual.attack_seq,prior+1);
        step_seconds(&mut g,0.85);
        let m=g.mobs.iter().find(|m|m.id==id).unwrap();
        assert!(g.player.hp<hp);assert_eq!(m.visual.attack_seq,prior+2);
        assert!(m.visual.attack_hit&&m.visual.attack_remaining>0.);
        let (x,y,old_hp,old_hurt)=(m.x,m.y,m.hp,m.visual.hurt_seq);
        g.command(Command::Skill{slot:"q".into(),x,y}).unwrap();
        let m=g.mobs.iter().find(|m|m.id==id).unwrap();
        assert!(m.hp>0.&&m.hp<old_hp);assert_eq!(m.visual.hurt_seq,old_hurt+1);assert_eq!(m.visual.hurt_remaining,0.22);assert_eq!(m.visual.hurt_facing,m.visual.facing);
        assert!(g.command(Command::Skill{slot:"q".into(),x,y}).is_err());
        assert_eq!(g.mobs.iter().find(|m|m.id==id).unwrap().visual.hurt_seq,old_hurt+1);
        let save=serde_json::to_value(g.save_data()).unwrap();
        let stored=&save["zone_states"][FIELD_ID]["mobs"];
        assert!(stored.as_array().unwrap().iter().all(|m|m.get("visual").is_none()));
        let restored=Game::new(World::load(),Some(serde_json::from_value(save).unwrap()));
        let m=restored.mobs.iter().find(|m|m.id==id).unwrap();
        assert_eq!(m.visual,MobVisual::default());assert!(m.attack_cd>0.);
    }

    #[test]
    fn dash_evasion_is_transient_and_does_not_award_guard_mastery() {
        let mut g=Game::new(World::load(),None);
        reach_town_gate(&mut g);
        enter_field_by_walk(&mut g);
        walk_to(&mut g,660.,416.);
        // Real production boar approaching player's actual field position.
        // Set the desired dashed direction toward it from actual world coordinates.
        let m=g.mobs.iter().find(|m|m.id=="field_boar_river").unwrap();
        let (dx,dy)=(m.x-g.player.x,m.y-g.player.y);
        assert!(dx.hypot(dy)>18. && dx.hypot(dy)<70.);
        let hp=g.player.hp;
        g.command(Command::Dodge{dx,dy}).unwrap();
        assert!((g.evade-DODGE_IFRAMES).abs()<0.001);
        g.tick(0.05);
        assert_eq!(g.player.hp,hp,"ordinary attack during active iframe is evaded");
        assert!(g.mobs.iter().any(|m|m.kind=="boar"&&m.attack_cd>0.),"real boar attempted attack");
        assert_eq!(g.player.skill_mastery.get("e"),None);
        step_seconds(&mut g,0.2);
        assert_eq!(g.evade,0.);
        step_seconds(&mut g,1.3);
        assert!(g.player.hp<hp,"ordinary hits resume after transient evade");
    }

    #[test]
    fn guard_mastery_requires_absorbing_real_mob_attack() {
        let mut g = Game::new(World::load(), None);
        skill_learning::train_fixture(&mut g,"e");
        g.command(Command::Skill {
            slot: "e".into(),
            x: 520.,
            y: 359.,
        })
        .unwrap();
        step_seconds(&mut g, 6.);
        assert_eq!(g.player.skill_mastery.get("e").copied().unwrap_or(0),0);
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
            "equipment_instances",
            "equipment_layout_version",
            "gear_slots",
            "gear_right_hand_exact",
            "weapon_xp",
            "learned_skills",
            "skill_mastery",
            "profession_xp",
            "storage",
            "last_storage_drop",
            "potential",
            "technique_mastery",
            "technique_mastery_version",
            "skill_learning_version",
        ] {
            player.remove(field);
        }
        let mut restored = Game::new(World::load(), Some(serde_json::from_value(value).unwrap()));
        assert_eq!(restored.player.equipped_weapon, "sword");
        assert_eq!(restored.player.weapons["sword"], 3);
        assert_eq!(restored.player.sword_rank, 3);
        assert_eq!(restored.player.weapon_xp["sword"], 43);
        assert_eq!(restored.player.sword_xp, 43);
        skill_learning::train_fixture(&mut restored,"r");
        assert!(restored.player.learned_skills.contains(&"r".into()));
    }

    #[test]
    fn concrete_equipment_instance_beats_stale_legacy_rank_mirror() {
        let g = Game::new(World::load(), None);
        let mut value = serde_json::to_value(g.save_data()).unwrap();
        value["player"]["sword_rank"]=3.into();
        let restored = Game::new(World::load(), Some(serde_json::from_value(value).unwrap()));
        assert_eq!(restored.player.equipment_instances[0].rank,1);
        assert_eq!(restored.player.weapons["sword"],1);
        assert_eq!(restored.player.sword_rank,1);
    }

    #[test]
    fn appearance_changes_only_cosmetic_id_and_rejects_bad_commands() {
        let mut g=Game::new(World::load(),None);
        let before=serde_json::to_value(g.save_data()).unwrap();
        assert_eq!(g.player.appearance.preset_id,appearance::DEFAULT_PRESET);
        let command=|id:&str,expected:&str|Command::SetAppearance(appearance::AppearanceRequest{preset_id:id.to_owned(),expected_preset_id:Some(expected.to_owned())});
        g.command(command("female_adult_sage",appearance::DEFAULT_PRESET)).unwrap();
        let mut after=serde_json::to_value(g.save_data()).unwrap();
        assert_eq!(after["player"]["appearance"]["preset_id"],"female_adult_sage");
        after["player"]["appearance"]=before["player"]["appearance"].clone();assert_eq!(after,before);
        let actual=serde_json::to_value(g.save_data()).unwrap();
        assert!(g.command(command("nonexistent","female_adult_sage")).is_err());
        assert!(g.command(command(appearance::DEFAULT_PRESET,appearance::DEFAULT_PRESET)).is_err());
        assert!(serde_json::from_str::<Command>(r#"{"type":"set_appearance","preset_id":"female_adult_sage","outfit_id":"fake"}"#).is_err());
        assert_eq!(serde_json::to_value(g.save_data()).unwrap(),actual);
        g.command(command("female_adult_sage","female_adult_sage")).unwrap();
        assert_eq!(serde_json::to_value(g.save_data()).unwrap(),actual);
        let restored=Game::new(World::load(),Some(serde_json::from_value(actual.clone()).unwrap()));
        assert_eq!(restored.player.appearance.preset_id,"female_adult_sage");
        let mut bad=actual;bad["player"]["appearance"]["preset_id"]="unknown".into();
        assert!(serde_json::from_value::<SaveData>(bad).is_err());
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
