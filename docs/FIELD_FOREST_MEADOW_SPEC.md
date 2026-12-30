# Thanh Khê Ngoại Vực — đồng cỏ và rừng liền kề (candidate 0.6.2)

**Trạng thái:** authored local candidate, native/WASM + content/asset/stream tests đã đạt. Chưa publish, cần root browser QA hình ảnh, di chuyển, mobile và integration cùng các đợt phát triển khác. Không mở vùng xa hoặc thêm marker macro. Đầu mối gameplay giữ Thanh Khê Ngoại Vực hiện có, không menu teleport/map jump.

## Khóa không gian và vai trò

- Giữ `thanh_khe_ngoai_vuc`, macro anchor [6360,4100], local 1280×832, tile16, spawn [72,416]; village macro [6300,4100], field exterior origin [1024,-135]. Shared seam global x1024, y266–296 (field local y401–431), WASD/joystick đi liên tục, không F gate. Không đổi thôn, catalog, macro geography hay interior.
- Local river x448..528, two bridge lanes y384..448 và y656..720; giữ cả hai. Dòng chảy south là **hướng thiết kế địa phương**, macro basin reference null vì chưa survey/định danh chắc chắn, grade/DEM chưa biết. Không đặt nguồn/sông mới, không dùng ảnh thác như thẩm quyền địa hình. Không đoán macro→local scale hoặc cao độ mét.
- Dần rời thôn: đồng cỏ dẫn nhập sáng thoáng, dải rừng phía Bắc/Tây, sân Tĩnh Mộc có pavilion và điểm tu luyện, bờ Đông suối/dược thảo, bãi đá gần cầu Nam và triền đá Đông có quặng thật, đồng cỏ Đông và rừng Sơn Trư phía Đông-Nam. Điều này tạo hai cảnh quan khác biệt trong chính field cũ, không thêm vùng xa.

## Habitats và nguồn dữ liệu thực

`content/field.json.landscape` revision `0.6.2-field-forest-v1` là authoritative authored local metadata: 16 AABB [x,y,w,h] phân hoạch kín 1280×832, optional authored polygon `surface_outline` nằm trong bounds chỉ clip texture (không xác định collision). Rust `landscape.rs` serde optional/default, startup xác thực habitat/ID/actual resource/spawn position và collision. Compiler `field_habitats` lưu exact record owner/halo; zone manifest summary revision/status/river/resource_habitats/mob_habitats. Renderer lấy records từ chunks resident, không tải full zone.

| Khu | Bounds local | Công năng thật |
|---|---|---|
| northwest_grove / west_scrub | [0,0,448,184] / [0,184,128,168] | Cụm thông, cây/trúc bóng râm, rễ/mushrooms trang trí |
| shrine_clearing | [128,184,176,168] | Tiểu Các, sân hiện hữu và Tĩnh Mộc Đài, tu luyện thật |
| herbal_grove | [304,184,144,168] | Dược thảo thật field_herb_grove giữa cây |
| entry_meadow | [0,352,448,112] | Dải đường nối từ thôn; giữ generated grass chung, không texture seam đột ngột |
| west_low_meadow / herb_edge / west_low_meadow_east | [0,464,120,128] / [120,464,144,128] / [264,464,184,128] | Đồng cỏ, bìa dược field_herb_west, khoảng trống xen bóng râm |
| south_west_meadow | [0,592,448,240] | Đồng cỏ rộng và đường sang cầu Nam; cây rìa thưa |
| river_channel | [448,0,80,832] | Nước, collision và cầu giữ nguyên |
| east_riverbank | [528,0,176,600] | Bãi bồi/dải cây chịu ẩm, field_herb_river thật |
| south_rocky_bank | [528,600,176,232] | Bãi đá cầu Nam, field_ore_south thật |
| north_east_forest | [704,0,320,352] | Rừng dược, field_herb_north_east thật |
| east_rocky_slope | [1024,0,256,450] | Triền đá, field_ore_east thật; height chưa đo |
| east_meadow | [704,352,320,480] | Đồng cỏ thoáng, spawn field_boar_river vẫn [720,440] |
| east_south_grove | [1024,450,256,382] | Rừng Sơn Trư, spawn field_boar_east vẫn [1050,568] |

Bốn herb + hai ore và hai boar giữ nguyên ID, tọa độ, cooldown và stats. `resource_habitats`/`mob_habitats` link đúng existing POI/mob. Đây là **habitat assignment/spawn evidence**, không quảng cáo simulated ecosystem, mob territorial confinement hoặc new gathering. Trẻ lá/cỏ/nấm/rễ/bãi đá nhỏ là vật trang trí radius0, không POI/item/thu hoạch; chỉ resource nodes cũ sinh vật phẩm thật. Không thêm game job/resource giả. Tu vi chỉ tu luyện, combat tăng mastery không đổi. NPC Tiểu Kiều/Lý Vệ giữ IDs/lịch/anchors; không sửa AI/clock/house hoặc nhiệm vụ.

## Layout và art contract

`world/design_field_v1.py` deterministic author: explicit clusters, không random tree scatter. Bỏ 89 generic trees, tái sử dụng phần lớn chân cây cũ (old y+9, prop radius6 cho collider 9 tương đương), giữ toàn bộ 18 props cũ; thêm cây typed tree/pine/bamboo và ground accents có ID theo habitat. 111 props tổng, 28 accent radius0 (số thực xem data); có kiểm tra clearance với paths, building, resource/interact và mob. Một vài cây được authored mới để herb có bóng cây thật; save vị trí cũ nếu còn hợp lệ giữ y nguyên, nếu bị collider mới chặn fallback theo Rust đã có. Content `world/field_layout_lock.json` giữ chính xác các field cốt lõi cũ và props cũ để validate không drift; không dùng ảnh làm geometry.

Generated art: `art/forest-meadow/{source,assets,extract.py,verify.py}`, provenance gốc ImageGen và manifest đủ 18 tiles/props; deployed subset 4 tile RGB64×64 (`meadow`, `forest-floor`, `forest-edge`, `scree`) ở `web/assets/biome/`, 5 alpha decor PNG ở `web/assets/prop-*`; runtime manifest nêu hash/path/source. Meadow RGB delta với grass thật chỉ [0.34,0.16,0.79]. Repeat edge exact, props feet bottom-center, no fake resources. Existing grass/dirt/cobble/water/shore asset giữ nguyên và shared global phase qua seam. Field overlay clip authored polygon và alpha blend texture, không tự vẽ cảnh background procedural. Paths, rivers, bridge/decor actual draw sau biome texture. Chỉ lazy fetch biome art khi visible field chunks tham chiếu, không tăng resident toàn thế giới; snap/overlay không đổi.

## Kiểm thử

```
python world/design_field_v1.py --check
python world/validate_field_landscape.py
python art/forest-meadow/verify.py
python world/build_chunks.py --check
python world/geography/build_geography.py --check
python world/geography/validate_geography.py
python tests/macro_geography_validation.py
npm run build:web
cargo test
cargo build
python tests/chunk_http_smoke.py
cd wasm && cargo build --release --target wasm32-unknown-unknown && cd ..
node tests/field_landscape_wasm_e2e.mjs wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm /path/to/real-prior-engine.wasm
node tests/exterior_seam_wasm_e2e.mjs wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm
node tests/plane_stream_wasm_e2e.mjs wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm
```

Verified in isolated candidate: 16 nonoverlapping habitats, 111 props, 6 actual resources/2 mobs, 14,967 reachable 8px grid cells, 8 real NPC anchor neighborhoods, two bridges + seam clear; native 25 tests passed, native actual HTTP manifest/chunk smoke. Generated 14 chunk payloads (6 active zones), **only field six payloads + index changed**, other town/interior chunk bytes identical. Macro layer built exact from revised source; schema/coordinate/topology 10 tests passed. Actual WASM field test from real deployed prior binary save: harvested cooldown/inventory/quest/tu vi retained, traversed seam, both bridge approaches, all six existing resources with duplicate harvest rejected, shrine cultivation and save/reload/return. Actual seamless authority two directions/no F/off-lane rejected. Actual loader 46 placements, prefetch both zones, 8 requests/231,981 bytes, peak8 chunks, exact save/reload. TypeScript build passed. These are not browser visuals/performance proof. Root QA should inspect forest/meadow visual distinction, texture seams, loaded assets, collisions/joystick, NPC statuses, and save retention using disposable preview. No production FPS/physical-device claim. Do not publish or push until combined tests pass.

Follow-up final semantic startup checks validate rock shade/resources/boar habitat against actual authored props; rebuilt native 25/25 and WASM test again. Fixed existing visibility regression test to use actual catalog content_file for all six zones rather than accidentally comparing interior chunks to field source. It also verifies exact visible `field_habitats` records; 38,956 actual layer/halo comparisons pass. This is a source test, not a browser draw claim.
