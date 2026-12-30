//! One continuous local outdoor plane, with stable persisted zone-local coordinates.
use super::{World, npc, world_registry, loot};
use serde::Serialize;
use std::collections::BTreeMap;

pub(super) const RADIUS: f32 = 5.;

#[derive(Debug, Clone, Serialize)]
pub struct ExteriorZoneView {
    pub zone_id: String,
    pub origin_px: [f32; 2],
    pub npcs: Vec<npc::NpcView>,
    pub mobs: Vec<loot::MobView>,
    pub resource_timers: BTreeMap<String, f32>,
    pub ground_loot:Vec<loot::GroundDropView>,
    pub corpses:Vec<loot::CorpseView>,
}
#[derive(Debug, Clone, Serialize)]
pub struct ExteriorView {
    pub space_id: String,
    pub origin_px: [f32; 2],
    pub player_global: [f32; 2],
    pub visible_zones: Vec<ExteriorZoneView>,
}
pub(super) fn origin(id: &str) -> Option<(&'static str, [f32; 2])> {
    world_registry::EXTERIOR_ZONES
        .iter()
        .find(|(z, _, _)| *z == id)
        .map(|(_, s, o)| (*s, *o))
}
pub(super) fn to_global(id: &str, p: [f32; 2]) -> Option<[f32; 2]> {
    origin(id).map(|(_, o)| [p[0] + o[0], p[1] + o[1]])
}
pub(super) fn is_seam(a: &str, b: &str) -> bool {
    world_registry::EXTERIOR_SEAMS
        .iter()
        .any(|(x, y, _, _)| (*x == a && *y == b) || (*x == b && *y == a))
}

/// Resolve a center in the same exterior space; at shared edges validate both
/// geometry footprints with the exact old collision rules, and only the approved corridor
/// allows the 5px player radius to overlap another zone.
pub(super) fn locate<'a>(
    worlds: &'a BTreeMap<String, World>,
    space: &str,
    p: [f32; 2],
) -> Option<(&'a str, [f32; 2])> {
    if !p.iter().all(|v| v.is_finite()) {
        return None;
    }
    let (world, local) = world_registry::EXTERIOR_ZONES
        .iter()
        .filter(|(_, s, _)| *s == space)
        .find_map(|(id, _, o)| {
            let w = worlds.get(*id)?;
            let q = [p[0] - o[0], p[1] - o[1]];
            (q[0] >= 0. && q[0] < w.width && q[1] >= 0. && q[1] < w.height).then_some((w, q))
        })?;
    if local[1] < RADIUS
        || local[1] > world.height - RADIUS
        || world.blocked_geometry(local[0], local[1])
    {
        return None;
    }
    if local[0] < RADIUS || local[0] > world.width - RADIUS {
        let &(a, b, seam, [low, high]) =
            world_registry::EXTERIOR_SEAMS.iter().find(|(a, b, x, _)| {
                (*a == world.id || *b == world.id) && (p[0] - *x).abs() <= RADIUS
            })?;
        if p[1] - RADIUS < low || p[1] + RADIUS > high {
            return None;
        }
        debug_assert!((p[0] - seam).abs() <= RADIUS);
        let other_id = if world.id == a { b } else { a };
        let other = worlds.get(other_id)?;
        let (_, o) = origin(other_id)?;
        let q = [p[0] - o[0], p[1] - o[1]];
        if other.blocked_geometry(q[0], q[1]) {
            return None;
        }
    }
    Some((world.id.as_str(), local))
}
