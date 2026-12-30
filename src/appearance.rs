//! Cosmetic, append-only authored presets. Player saves retain one stable ID,
//! never untrusted asset paths or uncontrolled hair/outfit tuples.
use serde::{Deserialize, Deserializer, Serialize};
use std::sync::OnceLock;
pub const DEFAULT_PRESET: &str = "male_adult_van_du";
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct DiagonalArt {
    pub walk:String,pub walk_columns:u8,pub idle_column:u8,pub walk_sequence:Vec<u8>,
    pub strike:String,pub punch:String,pub kick:String,pub dodge:String,
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct AppearanceArt {
    pub portrait:String,pub walk:String,pub walk_columns:u8,pub idle_column:u8,pub walk_sequence:Vec<u8>,
    pub strike:String,pub punch:String,pub kick:String,pub dodge:String,pub posture:String,
    pub horse:String,pub flying_sword:String,
    #[serde(default,skip_serializing_if="Option::is_none")]
    pub diagonal:Option<DiagonalArt>,
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct Preset {
    pub id:String,pub name:String,pub body_id:String,pub sex:String,pub age_style:String,
    pub hair_id:String,pub hair_name:String,pub outfit_id:String,pub outfit_name:String,
    pub animation_variant:String,pub art:AppearanceArt,
}
pub fn catalog()->&'static [Preset] {
    static C:OnceLock<Vec<Preset>>=OnceLock::new();
    C.get_or_init(||serde_json::from_str(include_str!("../content/player_appearance.json")).expect("verified authored appearance catalog"))
}
pub fn known(id:&str)->bool{catalog().iter().any(|p|p.id==id)}
fn validate<'de,D:Deserializer<'de>>(d:D)->Result<String,D::Error>{
    let id=String::deserialize(d)?;
    if known(&id){Ok(id)}else{Err(serde::de::Error::custom(format!("Diện mạo chưa được hỗ trợ: {id}")))}
}
#[derive(Debug,Clone,PartialEq,Eq,Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PlayerAppearance {
    #[serde(deserialize_with="validate")]
    pub preset_id:String,
}
impl Default for PlayerAppearance {fn default()->Self{Self{preset_id:DEFAULT_PRESET.to_owned()}}}
#[derive(Debug,Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AppearanceRequest {
    pub preset_id:String,
    #[serde(default)]pub expected_preset_id:Option<String>,
}
