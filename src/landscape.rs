//! Authored field geography, not inferred by client art.
use super::World;
use serde::{Deserialize,Serialize};
use std::collections::BTreeSet;

#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct FieldLandscape {
    pub revision:String,
    pub status:String,
    pub river:LandscapeRiver,
    pub habitats:Vec<FieldHabitat>,
    pub resource_habitats:Vec<ResourceHabitat>,
    pub mob_habitats:Vec<MobHabitat>,
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct LandscapeRiver {
    pub flow:String,
    pub macro_basin_ref:Option<String>,
    pub grade_status:String,
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct FieldHabitat {
    pub id:String,
    pub name:String,
    pub kind:String,
    pub bounds:[f32;4],
    pub surface:String,
    #[serde(default,skip_serializing_if="Vec::is_empty")]
    pub surface_outline:Vec<[f32;2]>,
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct ResourceHabitat {pub poi_id:String,pub habitat_id:String}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct MobHabitat {pub mob_id:String,pub habitat_id:String}
impl FieldLandscape {
    pub(super) fn validate(&self,w:&World){
        let contains=|b:[f32;4],p:[f32;2]| p[0]>=b[0]&&p[1]>=b[1]&&p[0]<=b[0]+b[2]&&p[1]<=b[1]+b[3];
        let mut ids=BTreeSet::new();
        for h in &self.habitats {
            let [x,y,ww,hh]=h.bounds;
            assert!(ids.insert(&h.id)&&h.bounds.iter().all(|x|x.is_finite())&&ww>0.&&hh>0.&&x>=0.&&y>=0.&&x+ww<=w.width&&y+hh<=w.height,"invalid field habitat {}",h.id);
            assert!(matches!(h.surface.as_str(),"grass"|"meadow"|"forest_floor"|"rocky_ground"|"riparian_grass"|"shrine_ground"|"water"));
            assert!(matches!(h.kind.as_str(),"entry_meadow"|"forest"|"shrine_clearing"|"riverbank"|"rocky_edge"|"river_channel"|"open_meadow"));
            assert!(h.surface_outline.is_empty() || h.surface_outline.len()>=3&&h.surface_outline.iter().all(|p|contains(h.bounds,*p)));
        }
        let mut resources=BTreeSet::new();
        for r in &self.resource_habitats {
            assert!(resources.insert(&r.poi_id),"duplicate resource habitat");
            let p=w.pois.iter().find(|p|p.id==r.poi_id&&matches!(p.kind.as_str(),"herb"|"ore")).expect("authored resource");
            let h=self.habitats.iter().find(|h|h.id==r.habitat_id).expect("resource habitat");
            assert!(contains(h.bounds,[p.x,p.y])&&!w.blocked(p.x,p.y),"resource outside habitat or blocked: {}",p.id);
            let near=|kinds:&[&str],range:f32|w.props.iter().any(|d|kinds.contains(&d.kind.as_str())&&contains(h.bounds,[d.x,d.y])&&super::distance(p.x,p.y,d.x,d.y)<range);
            if p.kind=="ore" {
                assert!(h.kind=="rocky_edge"&&near(&["rock","forest-rock-cluster"],48.),"ore must have an actual nearby rocky habitat: {}",p.id);
            } else {
                match h.kind.as_str(){
                    "forest"=>assert!(near(&["tree","pine","bamboo","cherry","forest-pine","forest-broadleaf","forest-pine-cluster","forest-tree-cluster"],56.),"forest herb lacks authored grove: {}",p.id),
                    "riverbank"=>assert!(p.x<w.river.x || p.x>w.river.x+w.river.width,"bank herb must be outside water"),
                    _=>panic!("herb habitat not suitable: {}",p.id)
                }
            }
        }
        assert_eq!(resources.len(),w.pois.iter().filter(|p|matches!(p.kind.as_str(),"herb"|"ore")).count());
        let mut mobs=BTreeSet::new();
        for r in &self.mob_habitats {
            assert!(mobs.insert(&r.mob_id),"duplicate mob habitat");
            let m=w.mobs.iter().find(|m|m.id==r.mob_id).expect("authored mob");
            let h=self.habitats.iter().find(|h|h.id==r.habitat_id).expect("mob habitat");
            assert!(contains(h.bounds,[m.x,m.y])&&!w.blocked(m.x,m.y),"mob outside habitat or blocked: {}",m.id);
            if m.kind=="boar" {assert!(matches!(h.kind.as_str(),"forest"|"open_meadow"),"boar spawn habitat invalid: {}",m.id);}

        }
        assert_eq!(mobs.len(),w.mobs.len());
    }
}
