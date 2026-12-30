# Nhân Giới — địa hình, thủy hệ, đường, thảm thực vật và cấp bản đồ

**Trạng thái 30-12-2026:** candidate dữ liệu/validator dựa trên Alpha 0.6.1. Chưa tạo vùng gameplay mới, chưa có heightmap khảo sát, chưa đổi atlas/runtime đang chạy. Dữ liệu hỗ trợ kế hoạch địa lý cố định, mở rộng có kiểm chứng. Chủ dự án yêu cầu macro Nhân Giới rộng và zoom tới từng cấp, xem đường đi, cao độ, núi/sông/cây cối; chỉ xây vùng chơi theo quá trình triển khai, không sinh toàn bộ Nhân Giới trong RAM.

> V2 thêm quy hoạch địa hình hư cấu/cao độ tương đối, thảm phủ và corridor theo lưới trong [MASTER_GEOGRAPHY_V2.md](MASTER_GEOGRAPHY_V2.md); thông tin surveyed/actual của V1 vẫn chưa thay đổi.

## 1. Phân biệt các loại bản đồ

| Cấp | Dữ liệu đang có | Biểu diễn hợp lệ | Cần bổ sung trước khi coi là chi tiết thật |
|---|---|---|---|
| L0 Nhân Giới / đại lục | 12.000×8.000 macro, canonical bờ đại lục + 10 đảo, 6 vực, 4 trục núi/4 đường tim sông, 19 địa danh | Bản đồ địa hình tổng quan, sông/núi/biển/địa danh + art nền ImageGen clip kín | Không gắn chiều cao mét hoặc ảnh mờ phóng lớn thành địa hình |
| L1 Vực/quốc gia | catalog, vùng địa lý, hành lang giao thương dự kiến, chủ đề biome | Chọn lớp sông/núi, tuyến dự kiến nét đứt, chủ đề rừng/sa mạc/băng/đầm bằng nhãn/chú giải | Biên giới quyền sở hữu động, survey bồn lưu vực và cao độ, đường đi thực |
| L2 Thành/trấn/làng | anchor chính xác, chưa footprint macro | Zoom vẫn giữ anchor, chỉ hiện detail đã authored/survey | DEM/contours có datum, đường/đèo/cầu, footprint settlement, canopy/habitat polygon, land use surveyed |
| L3 Zone/chunk/tile | 2 exterior gameplay Thanh Khê, 4 interior thực | Sơ đồ zone local thật, đường/sông/cầu/cây/điểm tài nguyên; render viewport/chunk | Mở thêm zone local theo kế hoạch, schema/geometry/QA, không tự suy rộng từ art |

Giữ **macro world units** x đông, y nam, gốc tây bắc; **local gameplay px** riêng, tile 16 px hiện tại, exterior shared plane với local zone offsets được chốt. Không có tỷ lệ macro→local px, không có mét cao độ chuẩn, không biến toàn bộ 96 triệu macro units thành tile gameplay. 4 tầng nhà là local spaces, không tăng số macro landmarks. Chỉ data versioned và kiểm thử thực mới mở vùng chơi.

## 2. Nguồn thẩm quyền + tầng dữ liệu

`world/world-layout.json` byte hash cố định 956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169, `content/world-layout.json` bản sao phải khớp. `world/catalog.json` authored registry → `content/world-catalog.json` xây từ dữ liệu thật; local `content/town.json`, `content/field.json`. Candidate xuất file `world/geography/layers.json` (schema v1, revision 0.1.0, source SHA256 từng input); `schema.json` ràng buộc contract hiện tại, `geometry.py` phép giao hình chính xác theo phân số, `build_geography.py` dựng deterministic, `validate_geography.py` kiểm tra independent invariants và freshness. File layers là index/layer derived, không chỉnh tay. Source hiện có không đổi.

**Các trạng thái (không đánh đồng):** `canonical_geometry`/`canonical_centerline` = tọa độ đã chốt; `derived_topology` = quan hệ giao điểm suy từ tọa độ thật; `planned_corridor` = hành lang chưa khảo sát, không playable; `concept_theme` = mô tả biome/resource khu vực, không phải diện tích phủ; `actual_local_geometry` = dữ liệu map đang chơi theo local px; `unknown` = chưa biết. Art generated là hình minh họa, không tự quyết định địa lý/collision. Khi núi/sông/art lệch, canonical data thắng.

### Cao độ và núi (topography)
- Bảo toàn 4 đường tim dãy Thiên Sơn, Vạn Nhẫn Sơn, Thanh Vân Sơn, Nam Linh Sơn, giữ chỉ số height gốc 1.0/0.8/0.7/0.78 dưới tên relative_profile_index: dimensionless visual index, **không phải mét**. `generate_world.py` có noise/height dùng vẽ bóng art, không có nguồn DEM, vertical datum, contour hay grade hiện thực. Không xuất giá trị mô phỏng như cao độ chính xác.
- Hiện elevation_raster/slope_raster/datum là null, contours/survey_cells/pass rỗng; UI có thể dùng icon trục núi và legend “Chưa khảo sát cao độ”. Không tô cao độ theo biome hay độ tối pixel.
- Pha khảo sát tiếp: chủ dự án duyệt local extents và vertical datum/đơn vị; author control samples (stable ID, x,y, elevation, confidence/provenance), ridge/valley constraints và địa hình đất/biển. Tính slope/contour deterministic từ đúng sample version, không đổi canonical tim núi/bờ; ghi cell no-data rõ. Tính pass là vị trí độ cao trũng trên ridge có lối tiếp cận, không mặc định mỗi giao chord/ridge là pass đi được. Map mới chỉ dùng slope/grade khi survey đủ; ngự không/ngự khí altitude riêng là luật Rust, không suy từ màu địa hình.

### Thủy hệ (hydrology)
- Đường tim 4 sông nguyên vẹn, kiểm tra exact geometry. Thanh Khê chảy theo thứ tự điểm tới Thiên Hà đúng vertex [5320,4140] (confluence topology), Thiên Hà qua bờ vào biển ở giao chính xác [1966820/227,1127160/227], Nam Giang tới bờ [5660,7240], Hàn Giang (ID bac_giang) tới bờ [6340,920]. Không đổi alias hay đường tim. Bốn mạch có hình học nguồn nằm trong đất; mạng không có cycle và chỉ giao nhau tại đúng junction đã biết. Hướng theo thứ tự vertex phù hợp topology nhưng **chưa xác minh độ dốc nước hay lưu lượng**.
- Không có basin polygon, discharge, chiều rộng macro, cao độ nguồn/cửa sông, floodplain/lake survey. Nearest ridge trong layer là bằng chứng gần nhau theo geometry, không phải nguồn nước đã xác minh. Các terminal biển chưa đặt tên biển riêng.
- Sau khi có elevation survey, kiểm tra downhill hoặc tuyên bố ngoại lệ có thật (hồ/đập/thác), phân lưu/hợp lưu, basin divide không cắt sai ridge, biển endpoint; chỉ khi được duyệt mới tạo riverbanks, nguồn/nước, độ sâu, cầu thuyền và floodplain. Không ép nguồn sông vào chân núi vì art. Local suối thôn có north_falls/`macro_basin=thanh_khe` theo authored data, nhưng không suy ra suối field thuộc lưu vực nào khi chưa có metadata.

### Đường đi, cầu, đèo (transport)
- 6 proposed trade corridor sequences, 10 legs, 11 landmark kết nối một graph. 8 canonical landmark chưa có route, giữ unresolved. Mỗi leg là **chord tham chiếu đầu–cuối**, không phải centerline surveyed; phép giao kiểm tra 6 river-intersection, 4 ridge-intersection, một marine/mixed leg Hải Môn→Hải Lam (land→sea→land). Không dựng cầu/phà/đèo từ giao hình học; bridge_ids/pass_ids rỗng, playable=false, chưa cấp quyền travel.
- Sau author survey: road/path có stable ID, waypoint polyline thật, surface, width, allowed travel modes, slope/grade, adjacency, transition/shared edge. Giao sông phải có bridge/ford/ferry đã duyệt với width/deck/approach/clearance, giao ridge có pass/slope/hạn chế, shoreline có cảng/đường thủy. Không dùng chord straight-line làm đường collision. Local road network phải tới cửa/POI, giữ elevation/grade/road edge và collider đồng nhất giữa adjacent chunks; không teleport/F gate ngoại cảnh.
- **Bước mở rộng đầu tiên**: Thanh Khê Thôn [6300,4100] → Thanh Hà Trấn (`thanh_ha` [6100,3940]) → Vân Lạc Thành [5720,3740] là tây bắc (x,y giảm). `survey_thanh_khe_northwest` trong dữ liệu giữ planned/unsurveyed, tham chiếu 2 leg canonical; đoạn Thôn→Trấn không giao sông/ridge chord; đoạn Trấn→Thành giao chord sông Thanh Khê tại [1203640/199,778660/199], chưa biết cầu/ford/path cụ thể. Giao điểm chỉ là nơi **cần khảo sát**, không phải site đã duyệt. Không lẫn route này với đường đi bộ **phía đông** Thanh Khê Ngoại Vực [6360,4100] đang hoạt động.

### Cây cối / biome / habitat / tài nguyên
- Region description cố định: Bắc Hàn băng/tuyết; Tây Hoang sa mạc; Trung Châu đồng bằng; Đông Vực rừng núi; Nam Mộc dược lâm/đầm; Đông Hải biển/đảo. Chỉ tags concept, không phủ nguyên polygon thành rừng/sa mạc thực; marine domain không phát sinh cây trên biển, đảo reserved giữ unknown. Tông môn/thành/linh mạch/cổ mộ là theme, không phải vị trí deposit/habitat đã khảo sát.
- Survey local cover: patch polygon/slope, species/biome, canopy/spacing, terrain moisture/wetland, ecology/habitat polygon, resource node/deposit stable ID, respawn and simulation ownership. Rừng theo soil/water/grade và clearance đường/nhà/cầu, không rải cây đều vô nghĩa. Habitat tương thích nước/đất/cover, không gán spawn point thành vùng sinh cảnh. Resource output thực do Rust quản lý, art không tạo vật phẩm.
- Existing local maps có thật: 11 resource nodes thuộc 2 zone, tree/typed plant points, actual mobs spawn positions (mộc nhân không phải wildlife habitat). Không suy polygon sinh cảnh hoặc độ phủ macro từ vài điểm local.

## 3. Local seam proof và giới hạn

Actual local east link `thanh_khe_east` global seam x1024, corridor y266..296; field origin [1024,-135] nên field local y401..431 khớp. Authored bridge intervals 4 chiếc trên hai sông local, mỗi interval có path tiếp cận hai bờ thật. Existing town surface rectangle cuối đường có đến x1019 (5px visual paint verge trước seam), field path tới local x0. Ghi nhận gap footprint trong `seam_audit` chứ không sửa canonical hoặc suy collider từ PNG/paint; Rust đã kiểm tra seam đi liên tục. Grade profile còn unknown. NW link chưa authored local origin/footprint, không được tạo corridor collision từ hai điểm macro.

## 4. Cách triển khai map mới từ dữ liệu mà không drift

1. Khóa source/revision, chọn đúng catalog stable ID + planned route, khai báo local extent và namespace, không chọn tùy ý tỷ lệ macro→px. Đánh dấu surveyed/planned riêng.
2. Khảo sát/duyệt smoothed terrain elevation samples theo datum/version, canonical ridge/river control points, hydrology và surface boundary. Không thay source world để vừa art. Chạy validation height/slope/drainage trước khi vẽ contour. Chỉ contour tile từ data đã duyệt, no-data rõ.
3. Vẽ road hierarchy (trục chính, ngõ, trail) với exact endpoint/bridge/pass, shared edge road/grade/collision. Kiểm tra path connectivity và nguồn nước–lưu vực; authored data chứ không model sinh road tự động theo chord. Chia settlement lots, river/flood constraints, vegetation/habitat; cây che không được thay collision.
4. Art ImageGen style đã duyệt, crop terrain assets từ manifest, không bake địa lý giả vào texture. Renderer chọn LOD theo độ phân giải CSS/world unit; cùng source tọa độ, layer có legend source/status; unknown được biểu diễn “chưa khảo sát”. Không zoom sâu phá nét/khẳng định địa hình chưa xây. Overlay concept/planned phải bật riêng.
5. Tạo gameplay content/chunks từ local geometry đã duyệt, stable IDs/offset/seam, collision/NPC/resource authority Rust, prefab art/pivot, browser stream view+halo/velocity. Nội thất/tầng local spaces. Kiểm thử actual native/WASM/browser, save migration, route/river geometry, shared-edge grade/collision, sprite clearance, load performance thật. Ghi docs/code comments/manifest/validation cùng commit, chỉ push/release sau đạt.

## 5. Kiểm thử tái lập

Cài Python jsonschema trong môi trường test (không cần server/browser cho data validation). Từ repo:
```
python world/geography/build_geography.py
python world/geography/build_geography.py --check
python world/geography/validate_geography.py
python tests/macro_geography_validation.py
```
Kết quả candidate: source SHA256 canonical nguyên vẹn; 19 landmark/10 đảo/6 vực, 4 ridge/4 river, exact confluence và shoreline, 6 planned routes/10 legs/11 nodes connected, 6 river/4 ridge intersection evidence, 1 marine mixed leg, 4 local bridges/11 resources và 4 interior excluded. 10 tests trên bundle/source thật, gồm reject thay mốc, fake elevation/bridge/road/biome/scale, reverse NW, paint→collision. Đã pass deterministic generation + validation; không có map mới/DEM surveyed/browser overlay/production performance release claim. Chỉ tích hợp file dữ liệu/docs sau review; UI overlay và khảo sát NW là pha tiếp theo.

## Tây Lộ candidate update

V1 topology source now supports local authored elevation metadata separately from macro survey. Candidate Tây Lộ local edge profiles match west seam z0 exactly, plus legacy town implicit flat physics (no macro conversion). Old east seam grade profile still unknown. Elevation/water actual authored local data can now appear in local detail only; canonical rivers/ridges/landmarks and planned corridors stay unchanged. QA-branch-only 3 outdoor/14 interior registry; no live activation until independent tests.
