# Audit HUB bản đồ / địa đồ (Alpha 0.12.0 candidate)

**Phạm vi:** minimap, world-map dialog, atlas macro/local và liên kết điều hướng Nhật ký/Trợ giúp. Không đổi geometry, game engine, skill, NPC, resource, save, vùng chơi; layout/guide/journal nội dung được agent phụ trách khác review. Candidate chưa phát hành.

| Vấn đề source 0.12 | Thay đổi |
|---|---|
| Minimap dùng sx=144/(r-l) và sy=99/(b-t) khác nhau, exterior 2304×839 méo chiều, vị trí/khung camera cùng méo | Dùng một scale nhỏ hơn theo cả hai chiều, center letterbox. Tất cả footprint, POI, nhân vật, camera rectangle vẫn cùng transform. Nền tối là chưa tải/ngoài footprint; không ép khung thành đất. |
| Nút Thanh Khê Thôn trên toolbar chỉ định vị một mốc đã có trong sidebar; mobile phải qua card dưới bản đồ mới thấy nút local | Dùng chính nút cũ thành Địa đồ Thanh Khê, mở trực tiếp; từ card mốc active vẫn drilldown được. Mở focus đúng zone hiện tại nếu context là exterior thật (standalone mặc định thôn), nút Toàn cảnh xem hai zone. Không thêm nút HUD riêng. |
| Local panel chỉ nằm trong map pane 62dvh, sidebar còn chiếm chiều ngang, mobile phải scroll từ card về panel; landscape ngắn dễ mất canvas; focus có thể ra macro UI | Local fixed overlay toàn iframe, underlying macro layout/scrollbar không đổi, header/sidebar macro inert; giữ scroll và focus khi quay lại. Nút local mobile minheight 40px (landscape ngắn 36px), footer gọn, label chi tiết tối đa 2 dòng. Canvas pan/zoom/điểm chọn giữ nguyên dữ liệu. |
| Esc trong iframe local đóng toàn dialog, khó hiểu phân cấp | Esc local→macro rồi Esc macro→game; M/Đóng vẫn đóng toàn map. Native dialog focus restore/stop movement, không thêm input hành động. |
| Minimap thấy nhân vật nhưng local atlas chỉ địa hình tĩnh | Truyền snapshot read-only state.exterior.player_global + zone ID khi mở dialog. Local chỉ vẽ dấu Bạn nếu point thuộc đúng exterior zone, legend “Vị trí khi mở”; không suy tọa độ macro, không hiện NPC/resource realtime, không fake vị trí khi đang trong nhà. Đóng/mở map không sửa game state. |
| Local vector ở zoom lớn nhìn sơ đồ, game đã có prebaked ground đầy đủ nhưng eager-fetch 10 ảnh làm lãng phí | Dùng đúng WebP lossless static ground đã có, SHA/path/dimensions/source_revision/chunk_sha256/renderer_revision và renderer input hashes kiểm tra khi build. Chỉ vùng muốn xem: zoom>=180% và scale>=0.55 CSS px/local px, giao viewport, ưu tiên tâm, tối đa 6 chunks concurrent fetch 2, cancel stale, close image khi ra viewport/đóng local, hash/length/dimension verify lúc fetch, lỗi fallback vector và không retry spam. Họa tiết không quyết định collision; footprints/POIs/tree symbols vẫn vector authoritative. Không tải ground ở fit. Không thêm toggle để phô diễn. |

## Coherence / constraints

- Nhật ký là lịch sử hoạt động, Hướng dẫn/Nhiệm vụ là panel chức năng, minimap mở map M. Map dialog native giữ các HUD panel bên dưới inert, đóng trả focus; không cần duplicate thêm nút guide hoặc journal trong atlas. Phân cấp rõ: minimap hiện vùng đang resident → đại bản đồ Nhân Giới (fixed anchor macro) → địa đồ Thanh Khê (shared exterior px). Không chuyển tab, không tự teleport.
- Local atlas remains exactly 2 exterior zone, shared bounds [0,-135,2304,704], seam x1024/y266..296, bridge/road/habitat and static POI source unchanged. Không suy macro-to-local scale. Map sources keep local chunk manifest SHA, owner records, texture SHA and optional verified ground references; if stale renderer/manifest/art skip mismatched visual derivatives. Build atlas after any chunk/ground change, publish generated local-atlas.json and existing ground folder together.
- Ground detail is view-dependent map appearance only: no full ground plane allocation or map-runtime chunk prefetch. Actual UI diagnostics localCanvas data-ground-wanted/ready/pending/decoded. Cache bounded by wanted set (6), not full world. On fallback (offline/webp unsupported/hash error) exact schematic map remains usable.

## Tests

    npm run build:web
    python world/atlas/build_local_atlas.py --check
    python tests/local_atlas_validation.py
    node world/atlas/verify-map-hud.mjs
    node world/atlas/verify-local-atlas.mjs
    node world/atlas/verify-atlas.mjs
    node world/atlas/verify-camera.mjs
    node world/atlas/verify-render-lod.mjs
    node world/atlas/verify-master.mjs

PASS actual TypeScript compile, 4 independent actual chunk/ground source-binding tests, 92 mini/viewport assertions (uniform scale/center, max wanted6/no requests fit, exact visible bounds), 19,550 local camera tests, existing macro geometry/camera/tile/master tests. Actual static HTTP test selected by runtime viewport policy: fit 0 ground requests/bytes; mobile field detail 2 real WebP / 562,950B; desktop town detail 4 real WebP / 985,342B. Image bytes SHA/dimensions verified. This is geometry/data policy + real HTTP, not actual browser interaction.

Browser QA required before release: desktop and phone in same game, click minimap / M, single-tap Thanh Khê toolbar, focus current zone, zoom & pan/pinch, no hidden scroll and no macro camera change on back, check local viewport ground diagnostics and no requests at fit, compare actual road/river/forest with gameplay, tap POI, Esc local→macro→game, M closes entire map, player movement stops and resumes via inputs, no phantom snapshot in interior, journal/guide open/close still work. Landscape 844×390 / small portrait. If visuals fail, keep schematic fallback rather than invent features.

**Integrated cache hardening.** The two decode/fetch slots count canceled but still finishing work (not just the current pending-key map). Rapid pan, local close/reopen, and stale decode completion cannot start a third active request. Real timeout 4s and expected length / SHA / decoded dimensions guards select schematic fallback; unsupported secure crypto or ImageBitmap falls back instead of claiming verified rasters. Actual test `node tests/local_ground_stream_http.mjs` uses HTTP actual WebP + real Canvas2D decoder adapter, deliberately delays decode completion for pan/release; PASS fit0, peak2 real decoders, all actual decoded resources closed exactly once (4/4 initial run, 5/5 final rerun), hash and timeout fallback without retries. This is not a browser-performance result.
- Closing the entire game dialog also releases local detail images and pending pointers/RAF without losing the selected local camera or landmark; open restores the same local view and updates the read-only exterior snapshot. Standalone atlas behavior unchanged. This deliberately avoids retaining decoded tiles in a hidden reused iframe.

**Browser-driven quality fixes.** Actual PC showed abruptly mixed rectangular detailed/schematic terrain at 187%/262% and off-center camera shifted to map middle after closing/reopening. Planner now checks *all* intersecting authoritative owner chunks (not just available derivative list), selects detail only if all fit ≤6 and all pass fetch/decoder verification, otherwise draws an entirely schematic viewport. Never combines partial ready rasters with vector patches; on detail, original opaque raster for all visible terrain, source footprints/icons/POI remain. Tests cover actual over-cap geometry, missing descriptor and partial real decoded images (no raster draw until complete). Pure local-camera resize no longer clamps temporary zoom-1 center before reinstating zoom: actual same 1366×750 off-center town x519/y281 at 262% remains exact through close/reopen; hidden iframe resize is ignored. 117 actual viewport/minimap/camera assertions PASS; actual HTTP real decoder partial coverage fallback / complete raster / hash+timeout / rapid pan PASS, peak2, all5 resources closed. Browser final visual acceptance separate.
