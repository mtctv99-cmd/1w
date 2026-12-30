//! Authored, local-coordinate terrain elevation. Elevations are world pixels
//! above a fixed sea datum; XY remains the existing collision/save plane.
use serde::{Deserialize,Serialize};

pub const GROUND_GRADE:f32=0.60;
pub const HORSE_GRADE:f32=0.50;
const R:f32=5.;
const MAX_ADJACENT_GRADE:f32=1.5;
const EPS:f32=0.001;

#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct WaterRegion {
    pub id:String,pub name:String,pub level_px:f32,pub outline:Vec<[f32;2]>,
}
#[derive(Debug,Clone,Serialize,Deserialize)]
pub struct ElevationSurface {
    pub datum:String,pub spacing_px:f32,pub columns:usize,pub rows:usize,
    pub heights_px:Vec<f32>,
    #[serde(default)] pub water:Vec<WaterRegion>,
}
fn finite_point(p:[f32;2])->bool{p.iter().all(|v|v.is_finite())}
fn segment_distance(p:[f32;2],a:[f32;2],b:[f32;2])->f32{
    let d=[b[0]-a[0],b[1]-a[1]]; let q=[p[0]-a[0],p[1]-a[1]];
    let len=d[0]*d[0]+d[1]*d[1];
    let t=if len>EPS{((q[0]*d[0]+q[1]*d[1])/len).clamp(0.,1.)}else{0.};
    (q[0]-d[0]*t).hypot(q[1]-d[1]*t)
}
impl WaterRegion{
    fn contains_or_near(&self,p:[f32;2],radius:f32)->bool{
        let mut inside=false;
        for (i,a) in self.outline.iter().copied().enumerate(){
            let b=self.outline[(i+1)%self.outline.len()];
            if segment_distance(p,a,b)<=radius{return true}
            if (a[1]>p[1])!=(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]{inside=!inside;}
        }
        inside
    }
}
impl ElevationSurface{
    pub fn validate(&self,w:f32,h:f32)->Result<(),String>{
        if self.datum!="sea_level_v1"||self.spacing_px!=32.||self.columns<2||self.rows<2
            ||self.columns>257||self.rows>257
            ||self.columns*self.rows!=self.heights_px.len()
            ||((self.columns-1) as f32*self.spacing_px-w).abs()>EPS
            ||((self.rows-1) as f32*self.spacing_px-h).abs()>EPS
            ||self.heights_px.iter().any(|z|!z.is_finite()||*z< -128.||*z>256.){
            return Err("invalid authored elevation grid/datum".into())
        }
        for y in 0..self.rows{for x in 0..self.columns{
            let z=self.at(x,y);
            if (x+1<self.columns&&(self.at(x+1,y)-z).abs()>MAX_ADJACENT_GRADE*self.spacing_px+EPS)
                ||(y+1<self.rows&&(self.at(x,y+1)-z).abs()>MAX_ADJACENT_GRADE*self.spacing_px+EPS){
                return Err("elevation grid exceeds safe projected slope".into())
            }
        }}
        let mut ids=std::collections::BTreeSet::new();
        for water in &self.water{
            if water.id.is_empty()||!ids.insert(&water.id)||!water.level_px.is_finite()
                ||water.level_px<0.||water.level_px>256.||water.outline.len()<3
                ||water.outline.iter().any(|p|!finite_point(*p)||p[0]<0.||p[1]<0.||p[0]>w||p[1]>h){
                return Err("invalid authoritative water polygon".into())
            }
            let area=water.outline.iter().enumerate()
                .map(|(i,a)|{let b=water.outline[(i+1)%water.outline.len()];a[0]*b[1]-a[1]*b[0]})
                .sum::<f32>().abs()*0.5;
            if area<=4.{return Err("degenerate water polygon".into())}
            // The visible surface is the water datum rather than bed height.
            // A mismatched shoreline would create a discontinuity/fake step.
            for (i,a) in water.outline.iter().enumerate(){
                let b=water.outline[(i+1)%water.outline.len()];let n=((a[0]-b[0]).hypot(a[1]-b[1])/4.).ceil().max(1.) as usize;
                for j in 0..=n{let t=j as f32/n as f32;
                    let z=self.sample(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
                    if (z-water.level_px).abs()>0.02{return Err("water edge not continuous with authored datum".into())}
                }
            }
            // No emergent terrain inside a declared water region.
            let [mut l,mut t,mut r,mut b]=[f32::INFINITY,f32::INFINITY,f32::NEG_INFINITY,f32::NEG_INFINITY];
            for [x,y] in &water.outline{l=l.min(*x);t=t.min(*y);r=r.max(*x);b=b.max(*y);}
            let mut x=l;
            while x<=r{let mut y=t;while y<=b{
                if water.contains_or_near([x,y],0.)&&self.sample(x,y)>water.level_px+0.02{return Err("water bed above level".into())}
                y+=4.;
            }x+=4.;}
        }
        Ok(())
    }
    fn at(&self,x:usize,y:usize)->f32{self.heights_px[y*self.columns+x]}
    fn cell(&self,x:f32,y:f32)->(usize,usize,f32,f32){
        let u=(x/self.spacing_px).clamp(0.,(self.columns-1)as f32);
        let v=(y/self.spacing_px).clamp(0.,(self.rows-1)as f32);
        let i=(u.floor()as usize).min(self.columns-2);
        let j=(v.floor()as usize).min(self.rows-2);
        (i,j,u-i as f32,v-j as f32)
    }
    pub fn sample(&self,x:f32,y:f32)->f32{
        let (i,j,u,v)=self.cell(x,y);let a=self.at(i,j);let b=self.at(i+1,j);let c=self.at(i,j+1);let d=self.at(i+1,j+1);
        (a*(1.-u)+b*u)*(1.-v)+(c*(1.-u)+d*u)*v
    }
    /// Norm of actual local analytic derivative; grades are rise/run,
    /// independent of movement direction and no arbitrary visual colour.
    pub fn grade(&self,x:f32,y:f32)->f32{
        let (i,j,u,v)=self.cell(x,y);let a=self.at(i,j);let b=self.at(i+1,j);let c=self.at(i,j+1);let d=self.at(i+1,j+1);
        (((b-a)*(1.-v)+(d-c)*v)/self.spacing_px).hypot(((c-a)*(1.-u)+(d-b)*u)/self.spacing_px)
    }
    pub fn water_level(&self,x:f32,y:f32,radius:f32)->Option<f32>{
        self.water.iter().find(|w|w.contains_or_near([x,y],radius)).map(|w|w.level_px)
    }
    /// Full support for the existing five-pixel body radius. Flight in this
    /// milestone remains above dry supported land so exhaustion can land.
    pub fn supports(&self,x:f32,y:f32,max_grade:f32)->bool{
        if !finite_point([x,y])||self.water_level(x,y,R).is_some(){return false}
        [[0.,0.],[-R,0.],[R,0.],[0.,-R],[0.,R]].iter()
            .all(|[dx,dy]|self.grade(x+dx,y+dy)<=max_grade+EPS)
    }
}

#[derive(Debug,Clone,Serialize)]
pub struct ElevationView{
    pub datum:&'static str,pub ground_z_px:f32,pub player_z_px:f32,
    pub clearance_px:f32,pub ground_grade:f32,pub landable:bool,
}
impl super::World{
    pub fn ground_z(&self,x:f32,y:f32)->f32{self.elevation.as_ref().map_or(0.,|s|s.sample(x,y))}
    pub(super) fn elevation_supports(&self,x:f32,y:f32,max_grade:f32)->bool{
        self.elevation.as_ref().map_or(true,|s|s.supports(x,y,max_grade))
    }
}
impl super::Game{
    pub(super) fn elevation_view(&self)->ElevationView{
        let p=&self.player;
        let z=if let Some(floor)=&self.world.interior{
            // Ground-floor interiors inherit the actual exterior foundation
            // height; legacy upper floors have no authored absolute datum yet.
            self.worlds.get(&floor.parent_zone_id)
                .filter(|w|floor.floor==0&&w.elevation.is_some())
                .and_then(|w|w.buildings.iter().find(|b|b.id==floor.building_id)
                    .map(|b|w.ground_z(b.x+b.w/2.,b.y+b.h)))
                .unwrap_or(0.)
        }else{self.world.ground_z(p.x,p.y)};
        let clearance=if matches!(p.active_mount(),Some(super::traversal::MountKind::FlyingSword)){16.}else{0.};
        ElevationView{datum:"sea_level_v1",ground_z_px:z,player_z_px:z+clearance,clearance_px:clearance,
            ground_grade:self.world.elevation.as_ref().map_or(0.,|s|s.grade(p.x,p.y)),
            landable:if let Some((space,_))=super::exterior::origin(&self.world.id){
                super::exterior::to_global(&self.world.id,[p.x,p.y])
                    .and_then(|g|super::exterior::locate(&self.worlds,space,g)).is_some()
            }else{!self.world.blocked(p.x,p.y)}}
    }
}
#[cfg(test)]
mod tests{
 use super::*;
 fn surface()->ElevationSurface{
   ElevationSurface{datum:"sea_level_v1".into(),spacing_px:32.,columns:3,rows:3,heights_px:vec![0.,8.,40.,0.,8.,40.,0.,8.,40.],water:vec![]}
 }
 #[test]fn bilinear_and_grade(){
    let s=surface();assert!(s.validate(64.,64.).is_ok());assert_eq!(s.sample(16.,26.),4.);
    assert_eq!(s.sample(32.,20.),8.);assert_eq!(s.sample(48.,26.),24.);
    assert!((s.grade(16.,26.)-0.25).abs()<EPS);assert_eq!(s.grade(48.,26.),1.);
    assert!(s.supports(16.,16.,GROUND_GRADE));assert!(!s.supports(32.,16.,GROUND_GRADE));assert!(!s.supports(48.,16.,GROUND_GRADE));
 }
 #[test]fn water_footprint_and_validation(){
    let mut s=surface();s.heights_px.fill(3.);s.water.push(WaterRegion{id:"lake".into(),name:"Lake".into(),level_px:3.,outline:vec![[8.,8.],[24.,8.],[24.,24.],[8.,24.]]});
    assert!(s.validate(64.,64.).is_ok());assert!(!s.supports(4.,16.,GROUND_GRADE));assert!(!s.supports(16.,16.,GROUND_GRADE));
    assert!(s.supports(16.,30.,GROUND_GRADE));s.heights_px[0]=100.;assert!(s.validate(64.,64.).is_err());
 }
}
