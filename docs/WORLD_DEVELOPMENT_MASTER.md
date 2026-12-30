# Nhân Giới — Master World Development / kế hoạch triển khai thế giới

**Quy hoạch, không phải bản phát hành gameplay.** Cập nhật 30-12-2026: Alpha 0.25.2 đã có Tây Bắc Lộ; 0.26 là candidate quận chợ Thanh Hà Trấn, chưa tuyên bố mở cả trấn. Xem [THANH_HA_TRAN_GEOGRAPHY.md](THANH_HA_TRAN_GEOGRAPHY.md) và charter dài hạn [WORLD_MAP_TEAM.md](WORLD_MAP_TEAM.md) (đội chuyên map độc lập, duy trì qua các đợt UI). Các mục lịch sử bên dưới giữ làm bằng chứng các pha trước. Giữ nguyên macro 12.000×8.000, 6 đại vực, 10 đảo, 19 địa danh, 4 dãy núi, 4 sông và tọa độ đã khóa. Bản đồ Nhân Giới là dữ liệu địa lý hư cấu có chủ đích, không phải khảo sát thực địa. Các vùng chưa xây không được hiện trạng thái đang chơi, kể cả đã có texture/anchor/tuyến quy hoạch. Alpha 0.20 đã phát hành Thanh Khê Thôn, Thanh Khê Ngoại Vực và Thanh Khê Tây Lộ (cùng exterior plane). Các tầng nhà hiện có là không gian riêng. Alpha 0.21 candidate bổ sung **Tây Bắc Lộ**; chưa mở Thanh Hà Trấn thực sự trước khi có thị trấn đúng quy mô và QA.

Đọc cùng [MASTER_GEOGRAPHY_V2.md](MASTER_GEOGRAPHY_V2.md), [WORLD_CATALOG.md](WORLD_CATALOG.md), [SEAMLESS_EXTERIOR_SPEC.md](SEAMLESS_EXTERIOR_SPEC.md).

## 1. Nguồn thẩm quyền và cấp thế giới

- world/world-layout.json là macro geometry canonical. SHA256 956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169. Không đổi anchor, coastline, river centerline hoặc dãy núi để thuận art/địa hình local.
- world/geography/layers.json topology tham chiếu; master.json có height index hư cấu 0..1000, biome, catchment proxy; 9 hành lang land + 1 marine quy hoạch, không cấp quyền di chuyển. Hệ cao độ macro **không** phải mét hoặc local Z.
- world/geography/expansion-plan.json (schema version 1) là registry kế hoạch: 6 region ID, 8 country ID khởi đầu, 19 anchor canonical kèm loại đô thành/thành/trấn/thôn/tông môn/bến cảng/cấm địa, trạng thái planned hoặc existing local, các nguồn SHA, phase/gates, rules. Sinh từ build_expansion_plan.py, không chỉnh derived tay. Không có quốc giới cố định vì quyền lực thuộc simulation tương lai.
- Cấp quản lý: Nhân Giới → đại lục → đại vực → quốc gia (khởi đầu, không cố định) → thành → trấn → thôn → local exterior space/zone/chunk. Tông phái, chùa/đạo quán, thành lũy, bến cảng, đảo và bí cảnh thuộc địa lý và quyền sở hữu có ID riêng. Không nhân bản macro marker cho mỗi chunk hoặc tầng nhà. Nhóm Thanh Khê giữ parent Thanh Khê Thôn; vùng mở rộng phụ có thể dùng cùng anchor parent mà không thêm marker.
- Đường tới macro Thanh Hà Trấn [6100,3940] rồi Vân Lạc Thành [5720,3740] nằm tây bắc Thanh Khê Thôn [6300,4100]. Đó là định hướng quy hoạch, không phải tỷ lệ macro↔local. Existing Ngoại Vực phía đông [6360,4100] không thay thế đường tây bắc.

## 2. Quy tắc placement và môi trường

| Loại | Điều kiện trước khi xây |
|---|---|
| Thôn/nhà ở | Đất ổn định, nền phẳng, khoảng cửa/trail đủ đi, nơi cấp nước và canh tác, chỗ ngủ/bếp/sinh hoạt của NPC thực. |
| Trấn/thị trường | Nút đường liên thông, nhà nghỉ, chợ, xưởng, nước và đường vận chuyển. Mỗi nghề chỉ có khi gameplay authority hỗ trợ. |
| Thành/đô thành/thành lũy | Địa hình có lợi phòng thủ, tường/cổng mở thực và collider độc lập sprite; đường cứu hộ/tiếp tế, khu dân, thương mại, công cộng. Không vẽ tường phủ suối/cầu. |
| Tông phái | Vị trí núi/đồi/linh mạch phù hợp, nền bậc thang, cầu thang/độ dốc thật, luyện công, phòng cư trú và nguồn tài nguyên rõ. Tông phái do người chơi sở hữu là hệ riêng tương lai. |
| Chùa/đạo quán/waystation | Nền terrace tiếp cận được, cửa và sân không chắn đường chính, chỗ nghỉ; không mặc định có NPC, thương mại hay faction nếu engine chưa hỗ trợ. |
| Rừng/đồng cỏ/đá | Biome địa phương theo nước/độ cao/đường, tree/collider và habitat/resource riêng; không rải texture giả thành tài nguyên. |
| Sông/hồ | Polygon nước/độ sâu/level/bed, nguồn và dòng ra/lưu vực nếu có bằng chứng; bridge/ford/shore tiếp cận thực, đường không chạy xuyên nước. Ao/hồ kín có thể để macro basin unknown. |
| Biển/cảng | Coastline canonical, shoreline và sea datum local đã duyệt; bến tiếp đất, đường thủy/thuyền/flight thực, không giả phà/teleport. |

Asset theo quy trình ImageGen pixel cổ/Thủy Mặc, 16px terrain grid, PNG transparency/pivot/manifest provenance. Collision geometry source data độc lập ảnh. Mỗi công trình có ID, footprint, cửa/đường dẫn, nếu nội thất playable có paired entrance/exit và floor/lock policy. Art lớn tái sử dụng được nhưng không giả volume playable.

## 3. Phần đã triển khai: Thanh Khê Tây Lộ (phát hành 0.18)

Mục tiêu vertical slice thực, không mở toàn thế giới cùng lúc. Dữ liệu kế hoạch tay_lo-elevation-design.json và tay_lo-elevation.json, tạo bằng build_tay_lo_elevation.py. Trạng thái authored_planned_local_geometry trong nguồn kế hoạch ban đầu; gameplay thực đã phát hành từ 0.18 sau engine/derivatives/QA độc lập. Giữ dữ liệu cũ trừ nối đường đi Tây Bắc additive ở 0.21 candidate.

- Stable zone ID: thanh_khe_tay_lo, parent location thanh_khe_thon, same exterior space thanh_khe_exterior. Origin global local px [-1280,-135], 1280×832; existing town origin [0,0], field [1024,-135] không đổi. Macro anchor parent-only, không thêm địa danh thứ 20, không giả tỷ lệ macro/local.
- Walk seam west of village: global x0 y266..296, Tây Lộ EAST x1280 local y401..431. IDs thanh_khe_west, town_west_path [20,281] và tay_lo_east_path [1260,416]. Dùng gate legacy catalog compatibility nhưng walk seam thật, không F, portal/loading jump. Chỉ corridor approved đi bộ; west/north/south boundary mới đóng cho pha kế tiếp. Town road x0 y266..296 đã authored.
- Đường chính local [1280,416]→[1072,416]→[896,390]→[720,385]→[608,385]→[568,354]→[544,300]→[352,248]→[64,224], đi tây bắc và kết thúc trước edge tương lai. Đường detour phía nam courtyard tránh tường. Spur rocky/hill, herb, temple/lodging trong design.
- Local grid cao độ spacing32, 41×27 sample inclusive, datum sea_level_v1 dùng local gameplay px Z. Giá trị 0..98.201 (không mét), dải phía đông x1216..1280 đúng z0 khớp implicit flat town; không retroactively claim master elevation/grade cũ. Road plus both sides max longitudinal gradient .285438, full-width analytic gradient norm .303137 <.35 (grade-constrained road cells edge delta≤7.5px/32, flat foundations fixed), heel/foot transition actual engine cần kiểm chứng. Terrace temple + lodging phẳng z28. Các ridge cao phía tây bắc, woodland/grass/rock và hồ kín phía tây nam tạo địa hình đa dạng.
- Nhà nghỉ (footprint [400,96,176,128], floor160×112), đạo quán/temple hall ([642,194,128,96], floor112×80), terrace/wall/checkpoint local, cửa nam [706,305] (hall) và [488,242] (nhà nghỉ), sân; hall giữ base290 và doorway, nhà nghỉ dời để không ép vào tường/đường, plateau z28 được mở rộng có kiểm chứng; sprite manifest separate. Chỉ kích hoạt nội thất khi paired local geometry actual. Hồ Tĩnh Sơn: polygon organic 15 đỉnh, level14, bed≤level; 31 sample cao độ quanh bờ sửa tối đa 7.973px, giữ địa hình còn lại; các ô lưới 32px cắt qua đường bờ có cả 4 vertex z14 nên nội suy bilinear trên bờ chéo đúng level14, macro basin unknown, không giả nối sông làng. 3.436 bilinear water samples + shoreline exact trong validator; independent QA khác kiểm tra dày hơn. Không cho bơi/boat/fly over water hoặc hạ cánh nếu chưa có authority riêng.

## 4. Cao độ, ngự kiếm, nước và cảm giác

Giữ shared world XY và thêm local Z quan hệ height surface bilinear. Engine kiểm tra terrain gradient/step/collider, ví dụ road <=.35, ground <=.6, horse <=.5 nếu engine triển khai đúng hợp đồng. Đường bậc thang/đèo có actual geometry. Ngự kiếm có clearance trên terrain, render theo world Z, shadow/scale/screen projection phải từ actual state; đáp xuống cần vùng khô, dốc và khoảng trống hợp lệ. Không fake flight bằng tăng speed. Mặt hồ là polygon authoritative, Z level độc lập bed; không cho đi xuyên nước để đẹp. Biển level0 local chỉ khi datum/shoreline/route được duyệt, không suy macro height index ra mực biển.

## 5. Lộ trình triển khai

1. Existing playable thôn/ngoại vực: giữ save, ID, nội thất, compiler/streaming, chỉnh asset/UI không thay tọa độ.
2. Tây Lộ liền seam: temple/waystation, hồ/đồi, dốc và flight từng phần được engine support; QA collision/passage/terrain/doors/save/streaming.
3. Tây Bắc Lộ (0.21 candidate): tiếp nối đường về Tây Bắc, địa hình khô, nhà nghỉ/quầy buôn và hành lang liên thông thật; **không phải Thanh Hà Trấn**. Xem [TAY_BAC_LO_GEOGRAPHY](TAY_BAC_LO_GEOGRAPHY.md). Xa hơn mới xây Thanh Hà Trấn với approved extent, local grade, sông/cầu nếu tuyến thực cần, chợ/xưởng/nhà đúng quy mô.
4. Vân Lạc Thành rồi Thiên Đô: survey cầu/đèo tuyến macro, thành lũy/cổng/district/economy, nội thất và NPC chức năng. Không dựng nguyên thành giả trước khi có extent.
5. Dãy núi/tông phái (Thiên Kiếm Sơn, Phong Tuyết, Linh Dược Cốc): đường dốc/đèo, terrace, altitude/flight/landing, professions và truyền thừa.
6. Đông Vực/cảng Hải Môn/đảo Đông Hải: coastline, bãi triều, marine layer, thuyền/ngự kiếm crossing thực, nước sâu/sea authority. Tất cả planned, không mở cùng lúc.

## 6. Phân công và cổng QA (đội độc lập)

- **World geography lead:** giữ master/country/anchor/extent/route/elevation/hydrology, catalog/chunk/atlas derived; không tự đánh active trước có evidence.
- **Environment:** làm content local, path/lot/footprint/collider/door/POI/habitat, resource và mob spawn theo exact approved geometry; sửa conflict trước image art.
- **Art/architecture:** generated art/pivot/collision handoff; cung cấp hall, waystation, retaining wall/gate, stone/shore/forest, reusable sect/fortress kit; không claim map built vì asset đã có.
- **Traversal/Rust:** exact seam, height/water collision/flight/landing/save migration, read-only client visual state; không thay macro.
- **QA độc lập:** kiểm source hash, exact edge elevations/bank levels/collision, road width & passage, bridge/doors, wet/dry/reachability, two-way seam and stop wrong boundary, actual native/WASM save/reload and resource/actor behavior, browser desktop/mobile streaming (wanted only), frame/terrain/asset visual QA and regression; reject critical/high issues. Không mock, không tự bỏ regression test để release. Báo rõ missing art/authority vs planned.
- **Integration:** source/schema/docs/manifest cùng commit sau QA; chỉ push/publish sau root. Dữ liệu planned có thể commit riêng trước runtime, không đổi active catalogs/available maps.

## 7. Kế hoạch có thể kiểm chứng ngay (không bật gameplay)

    python world/geography/build_tay_lo_elevation.py --check
    python world/geography/build_expansion_plan.py --check
    python tests/world_expansion_plan_validation.py

4 test actual authored Tây Lộ plan PASS (giữ regression sau 0.18): frozen macro and all 19 anchors, elevations/grid/edge/datum, center+road width edge grade and exact terraces, lake bed/shoreline. Đây là data validation, không phải chứng nhận world Tây Lộ đi được. Các file này không chỉnh header runtime catalog/chunks/atlas/game. Tất cả cảnh, assets, engine và test tích hợp thuộc branch world release riêng.

## 8. Alpha 0.21 candidate Tây Bắc Lộ

`world/geography/expansion-plan.json` revision v2 giữ 6 vùng, 19 anchor, macro canonical SHA và quốc gia. Existing release includes Tây Lộ (0.18). `candidate_next` là Thanh Khê Tây Bắc Lộ, parent-only Thanh Khê Thôn, local origin [-2304,-135], 1024×832, seam x=-1280 y74..104, toàn bộ 27 mẫu cao độ biên giữ exact với Tây Lộ. Hành lang đi Tây Bắc từ y224 đến y96 trong vùng mới; west/north/south đều đóng ở candidate. Cao độ local và mặt bằng nhà nghỉ/quầy buôn z50 riêng, không suy tỷ lệ từ macro. Thanh Hà Trấn vẫn `planned_unbuilt`, không có mốc chơi/màn hình chuyển map giả.

Nguồn geometry và lệnh kiểm tra: xem `docs/TAY_BAC_LO_GEOGRAPHY.md`. Dữ liệu candidate không thay thế QA runtime trước khi release. Mỗi phiên bản phát hành phải ghi lại actual native, WASM, browser và independent evidence riêng.

## 9. World/Map team sau 0.25.2
Team tiếp tục xây dựng chuyên biệt, roadmap và climate/architecture/atlas/streaming/QA xem WORLD_MAP_TEAM.md; expansion-plan v3 ghi NW đã phát hành, candidate tiếp theo Thanh Hà quận chợ đầu tiên. Mọi trạng thái active chỉ từ catalog + actual release evidence; không sửa frozen macro.
