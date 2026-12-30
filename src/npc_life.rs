use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum AgeGroup {
    Infant,
    Child,
    Youth,
    Adult,
    Elder,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Sex {
    Male,
    Female,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Job {
    Farmer,
    Cook,
    Herbalist,
    Guard,
    Student,
    Dependent,
    Elder,
    Apprentice,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Profile {
    pub age_years: u8,
    pub age_group: AgeGroup,
    pub sex: Sex,
    pub job: Job,
    pub household_id: String,
    pub appearance_id: String,
    #[serde(default)]
    pub caregiver_id: Option<String>,
}

#[derive(Debug, Clone, Copy, Default, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Task {
    #[default]
    Resting,
    Traveling,
    Sleeping,
    TendingCrop,
    Harvesting,
    TransportingCrop,
    CookingMeal,
    Eating,
    Feeding,
    Playing,
    Learning,
    Dependent,
    Guarding,
    TendingHerbs,
    Cultivating,
    WaitingFood,
    DeliveringMeals,
    WaitingMarket,
    VisitingMarket,
    Working,
    HarvestingHerbs,
    DeliveringHerbs,
    PreparingRemedy,
    TakingRemedy,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct HouseholdDefinition {
    pub id: String,
    pub world_id: String,
    pub home_building_id: String,
    pub members: Vec<String>,
    pub initial_meals: u32,
}

pub const CROP_MAX: u32 = 8;
pub const GRAIN_MAX: u32 = 16;
pub const MEAL_MAX: u32 = 16;
pub const PANTRY_MAX: u32 = 6;
pub const INITIAL_CROP: u32 = 2;
pub const INITIAL_GRAIN: u32 = 2;
pub const INITIAL_MARKET_MEALS: u32 = 6;
pub const FOOD_HUNGER: f32 = 55.;
pub const HERB_MAX:u32=8;
pub const REMEDY_MAX:u32=8;
pub const INITIAL_HERBS:u32=2;
fn initial_herbs()->u32{INITIAL_HERBS}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VillageLifeSave {
    pub crop_ready: u32,
    pub market_grain: u32,
    pub market_meals: u32,
    pub pantries: BTreeMap<String, u32>,
    pub crop_produced: u64,
    pub grain_harvested: u64,
    pub grain_delivered: u64,
    pub grain_cooked: u64,
    pub meals_eaten: u64,
    pub meals_delivered: u64,
    // Dedicated cultivated NPC stock; no mutation or duplication of player POI loot.
    #[serde(default="initial_herbs")] pub herb_ready:u32,
    #[serde(default)] pub remedies:u32,
    #[serde(default)] pub herbs_grown:u64,
    #[serde(default)] pub herbs_harvested:u64,
    #[serde(default)] pub herbs_processed:u64,
    #[serde(default)] pub remedies_taken:u64,
}
impl VillageLifeSave {
    pub fn new(defs: &[HouseholdDefinition]) -> Self {
        Self {
            crop_ready: INITIAL_CROP,
            market_grain: INITIAL_GRAIN,
            market_meals: INITIAL_MARKET_MEALS,
            pantries: defs
                .iter()
                .map(|h| (h.id.clone(), h.initial_meals))
                .collect(),
            crop_produced: 0,
            grain_harvested: 0,
            grain_delivered: 0,
            grain_cooked: 0,
            meals_eaten: 0,
            meals_delivered: 0,
            herb_ready:INITIAL_HERBS,remedies:0,herbs_grown:0,herbs_harvested:0,herbs_processed:0,remedies_taken:0,
        }
    }
    pub fn pantry(&self, id: &str) -> u32 {
        self.pantries.get(id).copied().unwrap_or(0)
    }
    pub fn eat_market(&mut self) -> bool {
        if self.market_meals == 0 {
            return false;
        }
        self.market_meals -= 1;
        self.meals_eaten += 1;
        true
    }
    pub fn eat_home(&mut self, id: &str) -> bool {
        let Some(stock) = self.pantries.get_mut(id) else {
            return false;
        };
        if *stock == 0 {
            return false;
        }
        *stock -= 1;
        self.meals_eaten += 1;
        true
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct HouseholdView {
    pub id: String,
    pub home_building_id: String,
    pub world_id: String,
    pub members: Vec<String>,
    pub pantry_meals: u32,
}
#[derive(Debug, Clone, Serialize)]
pub struct VillageLifeView {
    pub economy: VillageLifeSave,
    pub households: Vec<HouseholdView>,
    pub crop_lot_id: String,
    pub market_lot_id: String,
    pub herb_lot_id:String,
    /// Actual resident directory for household ledger/UI; not renderable scene clones.
    pub residents:Vec<super::NpcView>,
}
