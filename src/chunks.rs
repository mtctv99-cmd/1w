//! Phase-1 spatial interest; this does not change ownership or collision rules.
use super::World;
use serde::Serialize;
use std::collections::BTreeSet;

pub const CHUNK_TILES: u32 = 32;
pub const AUTHORITY_HALO: f32 = 192.;
const PREFETCH_MARGIN: f32 = 320.;
const PREFETCH_SECONDS: f32 = 1.25;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
pub struct ChunkCoord {
    pub cx: u32,
    pub cy: u32,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChunkInterest {
    pub zone_id: String,
    pub chunk_px: u32,
    pub current: ChunkCoord,
    pub authority: Vec<ChunkCoord>,
    pub prefetch: Vec<ChunkCoord>,
}

fn chunk_px(world: &World) -> u32 {
    CHUNK_TILES * world.tile_size
}

fn coord(world: &World, x: f32, y: f32) -> ChunkCoord {
    let size = chunk_px(world) as f32;
    let nx = (world.width / size).ceil() as u32;
    let ny = (world.height / size).ceil() as u32;
    ChunkCoord {
        cx: ((x / size).floor() as u32).min(nx - 1),
        cy: ((y / size).floor() as u32).min(ny - 1),
    }
}

/// Bounded chunk coverage for half-open local rectangles; independent of physical macro scale.
/// Used for server simulation/authority AOI. Future renderer passes its real camera world rectangle.
fn cover(world: &World, rect: [f32; 4]) -> BTreeSet<ChunkCoord> {
    let [left, top, right, bottom] = rect;
    if !rect.iter().all(|v| v.is_finite())
        || right <= 0.
        || bottom <= 0.
        || left >= world.width
        || top >= world.height
        || right <= left
        || bottom <= top
    {
        return BTreeSet::new();
    }
    let size = chunk_px(world) as f32;
    let min = coord(world, left.max(0.), top.max(0.));
    // ceil minus one is exact even when right/bottom lie on a seam.
    let max_x = ((right.min(world.width) / size).ceil() as u32).saturating_sub(1);
    let max_y = ((bottom.min(world.height) / size).ceil() as u32).saturating_sub(1);
    (min.cy..=max_y)
        .flat_map(|cy| (min.cx..=max_x).map(move |cx| ChunkCoord { cx, cy }))
        .collect()
}

/// Interest derives from the Rust-authoritative position and validated movement.
/// No client is allowed to choose its attack/collision region. Rendering later
/// adds visible camera coverage separately; current simulation still loads full zones.
pub(super) fn interest(world: &World, position: [f32; 2], velocity: [f32; 2]) -> ChunkInterest {
    let [x, y] = position;
    let current = coord(world, x, y);
    let authority = cover(
        world,
        [
            x - AUTHORITY_HALO,
            y - AUTHORITY_HALO,
            x + AUTHORITY_HALO,
            y + AUTHORITY_HALO,
        ],
    );
    let next_x = (x + velocity[0] * PREFETCH_SECONDS).clamp(0., world.width);
    let next_y = (y + velocity[1] * PREFETCH_SECONDS).clamp(0., world.height);
    let predicted = cover(
        world,
        [
            x.min(next_x) - PREFETCH_MARGIN,
            y.min(next_y) - PREFETCH_MARGIN,
            x.max(next_x) + PREFETCH_MARGIN,
            y.max(next_y) + PREFETCH_MARGIN,
        ],
    );
    ChunkInterest {
        zone_id: world.id.clone(),
        chunk_px: chunk_px(world),
        current,
        authority: authority.iter().copied().collect(),
        prefetch: predicted.difference(&authority).copied().collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    #[test]
    fn exported_chunks_keep_real_collision_at_seams() {
        let index: Value = serde_json::from_str(include_str!("../web/chunks/index.json")).unwrap();
        // Dynamic manifest traversal means adding a registered zone adds test
        // cases without hardcoded lists. Read actual generated payloads from disk.
        assert_eq!(index["tiles_per_chunk"], CHUNK_TILES);
        assert_eq!(
            index["collision_halo_px"].as_f64().unwrap(),
            AUTHORITY_HALO as f64
        );
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
        let root = if dir.join("web/chunks/index.json").exists() {
            dir
        } else {
            dir.parent().unwrap()
        };
        let files = index["zones"].as_array().unwrap().iter().flat_map(|z| {
            let id = z["zone_id"].as_str().unwrap();
            z["chunks"]
                .as_array()
                .unwrap()
                .iter()
                .map(move |entry| (id, entry))
        });
        let mut checked = 0;
        for (id, entry) in files {
            let source = World::load_id(id).unwrap();
            let cx = entry["cx"].as_u64().unwrap();
            let cy = entry["cy"].as_u64().unwrap();
            let data = std::fs::read_to_string(
                root.join("web/chunks")
                    .join(entry["path"].as_str().unwrap()),
            )
            .unwrap();
            let c: Value = serde_json::from_str(&data).unwrap();
            assert_eq!(c["zone_id"], id);
            assert_eq!(c["cx"], cx);
            assert_eq!(c["cy"], cy);
            let mut subset = source.clone();
            subset.buildings.clear();
            subset.trees.clear();
            subset.props.clear();
            subset.paths.clear();
            if let Some(design) = &mut subset.design {
                design.road_graph.clear();
                design.lots.clear();
                design.districts.clear();
                design.ground_patches.clear();
            }
            subset.river = serde_json::from_value(c["river"].clone()).unwrap();
            subset.interior = serde_json::from_value(c["interior"].clone()).unwrap();
            for r in c["records"].as_array().unwrap() {
                match r["category"].as_str().unwrap() {
                    "buildings" => subset
                        .buildings
                        .push(serde_json::from_value(r["data"].clone()).unwrap()),
                    "paths" => subset
                        .paths
                        .push(serde_json::from_value(r["data"].clone()).unwrap()),
                    "roads" => subset
                        .design
                        .as_mut()
                        .unwrap()
                        .road_graph
                        .push(serde_json::from_value(r["data"].clone()).unwrap()),
                    "lots" => subset
                        .design
                        .as_mut()
                        .unwrap()
                        .lots
                        .push(serde_json::from_value(r["data"].clone()).unwrap()),
                    "districts" => subset
                        .design
                        .as_mut()
                        .unwrap()
                        .districts
                        .push(serde_json::from_value(r["data"].clone()).unwrap()),
                    "ground_patches" => subset.design.as_mut().unwrap().ground_patches.push(serde_json::from_value(r["data"].clone()).unwrap()),
                    "trees" => subset
                        .trees
                        .push(serde_json::from_value(r["data"].clone()).unwrap()),
                    "props" => subset
                        .props
                        .push(serde_json::from_value(r["data"].clone()).unwrap()),
                    _ => {}
                }
            }
            let b = c["bounds_px"]
                .as_array()
                .unwrap()
                .iter()
                .map(|v| v.as_u64().unwrap() as u32)
                .collect::<Vec<_>>();
            // Closed bounds include both sides' evaluations at the exact seam.
            for y in (b[1]..=b[3]).step_by(4) {
                for x in (b[0]..=b[2]).step_by(4) {
                    assert_eq!(
                        source.blocked(x as f32, y as f32),
                        subset.blocked(x as f32, y as f32),
                        "{id} seam ({x},{y})"
                    );
                    assert_eq!(
                        source.npc_walk_cost(x as f32, y as f32),
                        subset.npc_walk_cost(x as f32, y as f32),
                        "{id} road/lot cost mismatch at seam ({x},{y})"
                    );
                    checked += 1;
                }
            }
            for prop in source.props.iter().filter(|p| p.block_size.is_some()) {
                let [w, h] = prop.block_size.unwrap();
                let edges_x = [prop.x - w / 2. - 5., prop.x + w / 2. + 5.];
                let edges_y = [prop.y - h / 2. - 5., prop.y + h / 2. + 5.];
                for x in edges_x
                    .into_iter()
                    .flat_map(|v| [v - 0.1, v, v + 0.1])
                    .chain([prop.x])
                {
                    for y in edges_y
                        .into_iter()
                        .flat_map(|v| [v - 0.1, v, v + 0.1])
                        .chain([prop.y])
                    {
                        if x >= b[0] as f32
                            && y >= b[1] as f32
                            && x <= b[2] as f32
                            && y <= b[3] as f32
                        {
                            assert_eq!(
                                source.blocked(x, y),
                                subset.blocked(x, y),
                                "{id} exact AABB edge ({x},{y})"
                            );
                            checked += 1;
                        }
                    }
                }
            }
        }
        assert!(
            checked > 100000,
            "partition verifies actual full-zone collision grid"
        );
        eprintln!("Checked {checked} real collision points including exact seams");
    }

    #[test]
    fn half_open_coverage_and_prefetch_bounds() {
        let w = World::load_id("thanh_khe_ngoai_vuc").unwrap();
        assert_eq!(cover(&w, [0., 0., 512., 512.]).len(), 1);
        assert_eq!(
            cover(&w, [512., 0., 1024., 512.]),
            BTreeSet::from([ChunkCoord { cx: 1, cy: 0 }])
        );
        assert!(cover(&w, [-50., -50., 0., 0.]).is_empty());
        assert!(cover(&w, [1280., 0., 1400., 100.]).is_empty());
        let i = interest(&w, [1050., 568.], [92., 0.]);
        assert_eq!(i.current, ChunkCoord { cx: 2, cy: 1 });
        assert!(i.authority.contains(&i.current));
        assert!(
            i.prefetch
                .iter()
                .all(|c| c.cx < 3 && c.cy < 2 && !i.authority.contains(c))
        );
        assert!(i.authority.contains(&ChunkCoord { cx: 1, cy: 1 }));
    }
}
