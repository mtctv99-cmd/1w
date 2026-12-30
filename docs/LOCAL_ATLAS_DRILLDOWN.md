# Địa đồ Thanh Khê (macro → local)

**Candidate** trên Alpha 0.9.0, không phải vùng gameplay mới. Audit 0.12 tiếp nối ở [MAP_HUD_AUDIT.md](MAP_HUD_AUDIT.md). Chỉ hai ngoại cảnh đã xây được xem ở độ chi tiết local. Chọn Thanh Khê Thôn hoặc Thanh Khê Ngoại Vực trên đại bản đồ rồi **Xem địa đồ địa phương**. Không chuyển trang, không teleport, không đụng state/save/collision của game. Địa đồ tĩnh (0.12 candidate có snapshot vị trí người chơi khi mở) không phải radar realtime vị trí người chơi/NPC/quái, không báo resource đang hồi hay cửa đang mở.

## Authority và tọa độ

- `web/chunks/index.json` + đúng 10 payload/hash/source_revision exterior. `build_local_atlas.py` lấy chỉ bản ghi do chunk sở hữu (owned_ids, owner), bỏ bản sao halo; thứ tự source_ordinal ổn định. Chỉ 2 zone trong shared space `thanh_khe_exterior`. 12 interior/floor không được xuất.
- `web/local-atlas.json` schema v1, 87 KiB compact, build deterministic. Chứa source manifest SHA, từng chunk SHA và source revision, các bản ghi exact ID/geometry (không tự vẽ đường/cây/nhà); source texture PNG SHA. `build_atlas.py` tái tạo và embed revision vào HTML; runtime chỉ fetch data khi mở local, có content hash URL + SHA kiểm tra qua WebCrypto khi available, validate schema/space/manifest, báo retry nếu lỗi. Không request chunk gameplay hoặc toàn bộ ground rasters khi xem local.
- Local shared-plane bounds [0,-135,2304,704], x đông, y nam; thôn origin [0,0], 1024×704 px; field origin [1024,-135], 1280×832 px. Map riêng giữ đúng macro anchor thôn [6300,4100] và field [6360,4100]; không suy tỷ lệ macro-to-local hoặc mét, không gán elevation. 0 point local thôn không phải origin macro.
- Seam x1024, y266..296 (field local y401..431), khoảng đi bộ thực không portal. Đường paint thôn có verge 5px trước seam trong bản dữ liệu hiện tại, không lấp giả vì atlas không có collision authority. Vẽ hai perimeter với aperture đúng, ký hiệu nét đứt tại aperture. Hai kênh sông không tự nối vì hai vùng tiếp giáp. 4 cầu là đúng river bridge intervals.
- Vùng ngoài hai footprint không có data, hiển thị nền tối; không mở map chưa xây. Chỉ thật sự có dữ liệu mới được phép drilldown (không render detail giả cho Thanh Hà/Vân Lạc hay mốc macro chưa chơi).

## Cartography / UI

- Tái hiện 263 path surface rectangles, 11 building footprints, 53 authored habitat/ground patch outlines, 202 tree/rock symbols theo vị trí source, 28 static POIs (legacy gate không vẽ như portal; door ký hiệu theo zoom). Cartographic marks là biểu tượng, không phải collider/radius art. Bốn texture gốc tạo bằng ImageGen đã có trong game (`natural-grass`, `natural-forest`, `natural-earth`, `water`) dùng low-alpha làm nền. Không dựng ảnh giả địa hình; footprint/habitat/path authoritative.
- Canvas riêng với camera local độc lập, zoom 100–1200% theo fit local, wheel anchored, pinch hai ngón, kéo, phím mũi tên/+/-/Home. Toàn cảnh 2 zone, nút Thôn/Ngoại Vực để focus extent. Compass bắc, thước px, cursor global-local px (tên zone nếu nằm trong footprint). Tap địa danh/nhà để xem tên/vị trí tĩnh, không tương tác gameplay.
- Thủy Mặc, panel nằm trong atlas cùng trang/iframe, quay lại Nhân Giới giữ nguyên camera macro, selected marker. Macro controls nằm dưới local được inert khi open, sidebar vẫn dùng đổi địa danh. Mobile open scroll tới panel. Escape/M trong game vẫn đóng world-map overlay như hiện có; local back trên panel riêng trả về macro. Chưa thêm save hay navigation mới.
- Candidate 0.12 kiểm chứng ground prebake cùng source revision, chỉ tải đúng viewport ở zoom chi tiết, cap 6 / concurrency 2, no ground at fit; không đổi geometry authoritative, không eager-load 10 terrain images vào atlas.

## Rebuild / QA

```
python world/atlas/build_local_atlas.py
python world/atlas/build_local_atlas.py --check
python tests/local_atlas_validation.py
python world/atlas/build_atlas.py
node world/atlas/verify-local-atlas.mjs
node world/atlas/verify-atlas.mjs
node world/atlas/verify-camera.mjs
node world/atlas/verify-render-lod.mjs
node world/atlas/verify-master.mjs
```

PASS 3 independent source/owner/chunk/source-art tests, exact local origins/2 zones/10 owner chunks/bridge intervals/shared seam, 19,550 camera/roundtrip/zoom/pan/resize/bounds assertions on actual camera source; existing macro geometry and LOD regression tests. PASS actual HTTP 200 and bytes/SHA of HTML, versioned compact local data and 4 actual terrain PNG. No simulated DOM or fake gameplay acceptance. Browser desktop/mobile **pending**: open from both playables, verify actual road/bridge/forest labels after pan/zoom/pinch, check local canvas fit mobile, back restores exact macro camera, close game overlay/reopen retains source view, no new tab or game state change. Test lazy request not issued on macro-only browse and cold load/error/retry. Candidate only; do not release without browser QA.

Alpha 0.11 integrated with exact prior 0.10 content/engine. Rebuilt `web/local-atlas.json` SHA `4869ba1ab352fccd73178c512b90e3839a4be55223e0763a1f837d07e305e781` (87,298 bytes), exact source ownership/geometry + local camera and all macro tests passed. `python tests/local_static_http_e2e.py` served and checked actual atlas data/art, runtime JS and terrain derivatives via HTTP. Browser acceptance pending.

## Tây Lộ candidate expansion

Local atlas now derives exterior zone list and validated ID whitelist from active catalog/chunks, not fixed count two. Candidate 3 zones have 16 actual exterior chunks in shared bounds [-1280,-135,2304,704], two walk apertures (old east and new west), no new macro landmark (parent-only Tây Lộ). Sidebar playable list can open the actual west zone directly, with Tây Lộ focus only if present in data. Actual elevation grid and water polygon drawn as data-backed cartographic relief and lake, no fake topography; optional ground rasters only if source/renderer/hash match, stale data fall back to vector. Any projected_top_px raster is explicitly excluded from logical XY atlas even if its pixel dimensions happen to match; elevated west remains actual vector relief/shoreline/footprints until an authentic top-down derivative is supplied. Existing macro marker counts unchanged, new zone test-active only; browser interaction and ground rebuild pending integrated QA.
