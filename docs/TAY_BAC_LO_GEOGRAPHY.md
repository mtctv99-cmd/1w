# Thanh Khê Tây Bắc Lộ — Alpha 0.21 candidate, geography contract

**Phạm vi có dữ liệu thực, chưa tuyên bố phát hành.** Đây là hành lang rời Tây Lộ tiến dần về hướng Thanh Hà Trấn, không phải trấn hoàn chỉnh. Macro Thanh Hà Trấn (`thanh_ha`, [6100,3940]) vẫn `planned`; thế giới giữ nguyên 19 mốc và SHA canonical của Nhân Giới. Không coi macro-px là mét hoặc tỷ lệ game. Tây Bắc Lộ dùng parent-only anchor Thanh Khê Thôn [6300,4100], không thêm mốc đại địa đồ. Xây thêm thị trấn, thành, bến cảng, sông/cầu thực ở milestone riêng sau survey phù hợp.

## Địa hình liên tục

- Stable zone `thanh_khe_tay_bac_lo`, same exterior `thanh_khe_exterior`, global origin [-2304,-135] (local 1024×832, tile 16 px). Tây Lộ hiện hữu `thanh_khe_tay_lo` origin[-1280,-135], 1280×832 giữ nguyên.
- Link `tay_bac_approach_seam` nối cạnh đông mới/cạnh tây cũ global x=-1280, y74..104 (cả hai local y209..239). Tâm y224; body radius 5 px nên tâm hợp lệ khi xuyên biên nằm trong [214,234] local. Qua seam bằng di chuyển thật, không nhấn F, không teleport, không reset camera. Old `tay_lo_west_path` [20,224], target new [1000,224]; new `tay_bac_east_path` [1000,224], target old [24,224]. Chỉ là hướng dẫn/catalog, không kích hoạt teleport. Cạnh tây, bắc, nam mới đều đóng. Road terminus [64,96] giữ khoảng cách với mép tây để không vẽ cổng vào map chưa xây.
- `world/geography/build_tay_bac_lo_elevation.py` sinh `tay_bac_lo-elevation.json` từ design JSON, datum sea_level_v1, local gameplay-pixel Z, grid 33×27 spacing32. **Tất cả 27** mẫu mới x1024 giống từng giá trị cũ x0; do bilinear cùng y-breakpoint nên toàn bộ mép bằng nhau. Khoảng 160px về đông blend mép cũ vào dốc mới. Mọi elevation cũ giữ nguyên tuyệt đối. New dry height ~23.8..80.7, road rises from z48 at seam toward ~z64 west; hill and woodland/meadow relief outside road remains actual. Không giả bay hoặc thêm mực nước.
- Main `tay_bac_main` width30 points [1024,224]→[960,224]→[768,192]→[608,154]→[416,122]→[192,96]→[64,96]. Slope constrained per complete road-width cell plus player radius5, not merely centerline; all touched-cell edge differences cap7px/32 so conservative analytic gradient norm ≤.31 < .35. Terrace and seam sample vertices fixed. Ground/horse limits unchanged .6/.5, supported dry sword clearance16 only. `tay_bac_service_branch` width20 leads from [608,154] via [608,208],[608,240],[624,264],[624,424],[504,424],[504,417] toward centered lodging door; real authored terminal according to design JSON.
- Service pad local [384,224,288,256] z50 exact. Lodge footprint [416,272,176,128], center door [504,415], physical return [504,417], proportional floor within footprint. Roadside stall center [656,320], trader near it; designed non-overlap and actual trade/lodging require layout/runtime QA.
- No new river/lake authority. New zone `river.width=0`, `elevation.water=[]`, macro basin reference null. Hydrology for further northwest route unverified; do not imply drainage into Tĩnh Sơn Hồ or Thanh Khê. No bridge, ford, shoreline or boat claims for this region. Old Tĩnh Sơn Hồ remains exactly the previously released independent local water.

## Preservation and reproducibility

`world/geography/extend_tay_lo_west.py` adds **one** existing West road rectangle [0,209,64,30], append-only `tay_lo_west_extension` trail [64,224]→[0,224], and new west guide gate. Existing buildings, trees, props, resource nodes, mobs, old routes, all existing geometry/IDs/height arrays remain exact. Validator removes only those three named additions and hashes prior content normalized (baseline 0.20), preventing drift hidden by JSON formatting; no manipulation of save positions.

```bash
python world/geography/build_tay_bac_lo_elevation.py --check
python world/geography/extend_tay_lo_west.py --check
python world/geography/build_expansion_plan.py --check
python tests/world_expansion_plan_validation.py
python tests/tay_bac_lo_geography_validation.py
# only after actual content/catalog integrated: require scene data binding
python tests/tay_bac_lo_geography_validation.py --require-runtime
```

Static source evidence from geography-only stage: 27 exact edge vertices and 1,665 interpolated edge checks; 107 analytically bounded road cells including full width + body radius; 16,977 sampled shoulder points; 2,870 old open-corridor geometry samples all clear (old max .013875); 18,705 pad samples all z50. Candidate max analytic norm ~.0689 and sampled ~.0549. All four older West plan validations pass, preserving lake and geometry. Actual authored environment placement, runtime movement on real WASM/native, save persistence, dual-way seam, collision at closed edges, resource/room, cache and mobile/desktop visual tests remain mandatory to label zone playable. See release evidence when built and independent QC accepted.

## Tiếp nối 0.26 (candidate)
Hợp đồng lịch sử cạnh tây đóng ở 0.21 được mở duy nhất theo seam Thanh Hà ở x=-2304 y=-54..-24 sau QA thực; append-only path/trail/guide, toàn bộ elevation và object cũ giữ nguyên. Xem THANH_HA_TRAN_GEOGRAPHY.md và test mới.
