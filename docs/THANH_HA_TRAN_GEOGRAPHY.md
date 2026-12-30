# Thanh Hà Trấn – Alpha 0.26, hợp đồng địa lý quận giao thương đầu tiên

**Trạng thái:** candidate được thiết kế và kiểm chứng dữ liệu thật. Không phải toàn bộ Thanh Hà Trấn. Chỉ ghi active/quyền chơi sau kiểm thử tích hợp; vùng còn lại tiếp tục planned. Giữ nguyên tuyệt đối Nhân Giới macro 12.000×8.000, SHA 956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169, 6 đại vực/19 mốc. Canonical `thanh_ha` [6100,3940] đã tồn tại, vùng cục bộ là `thanh_ha_tran`. Không tạo địa danh thứ 20 hoặc thay tọa độ Thanh Khê/Tây Lộ/Tây Bắc Lộ; không suy ra tỷ lệ macro:local. Toàn bộ tuyến tiến NW về macro Vân Lạc còn planned.

## Hình học và seam
- Exterior plane `thanh_khe_exterior`: origin mới [-3328,-135], 1024×832 local px, tile 16. Tây Bắc Lộ giữ [-2304,-135] và 1024×832. Link `thanh_ha_approach_seam` toàn cục x=-2304, y=-54..-24; local y81..111; tâm y96. Body radius 5, corridor center y86..106. Chỉ hai cạnh tương ứng có cửa đi, các cạnh tây/bắc/nam vẫn thật sự đóng; không tương tác F/portal/camera reset.
- `tay_bac_west_path` [20,96] target `thanh_ha_tran` [1000,96]; `thanh_ha_east_path` [1000,96] target Tây Bắc Lộ [24,96]. Cả hai POI chỉ là chỉ dẫn seam. Old path bổ sung [0,81,64,30], append trail [64,96]→[0,96] và POI cuối file. Bất kỳ chỉnh sửa khác đều bị normalized SHA test loại bỏ.
- `world/geography/thanh_ha_tran-elevation-design.json` là source địa hình; generator spacing32, 33×27, datum sea_level_v1. Toàn 27 cao độ biên đông chính xác bằng biên tây trước đó, blend trong 160 px. Đất khô, không thêm stream/lake/bridge/ford vô căn cứ. Cao độ local trong khoảng 44.533..86.770.
- Main dirt road width30: [1024,96]→[896,96]→[768,72]→[640,72]→[512,112]→[416,144]→[320,144]→[224,144]. Phần địa hình còn lại có đồi/rừng/đồng cỏ; nền phẳng tuyệt đối z64 [32,32,608,544] dùng cho nhà và chợ. Branch width24: market spine [224,144]→[224,552]→[440,552], cross lane [112,342]→[560,342], residential lane [128,342]→[128,370], south lane [128,552]→[224,552]. Toàn bộ đường và vùng thân người được kiểm analytic grade ≤.35.
- Thị trấn thực cần giao thương, nhà nghỉ, xưởng nghề/nhà dân, đường vào cửa thực, nơi sinh hoạt và tài nguyên/sản xuất có authority. Vườn khô dành chỗ chứ không mô phỏng cây trồng nếu chưa có gameplay. Nguồn nước ngầm/giếng nếu có chỉ đại diện asset trừ khi cơ chế khai thác thực đã kiểm; không tuyên bố nối lưu vực. Không tường/cổng đóng kín chặn road.

## Kiểm chứng
```
python world/geography/build_thanh_ha_tran_elevation.py --check
python world/geography/extend_tay_bac_lo_west.py --check
python world/geography/build_expansion_plan.py --check
python tests/world_expansion_plan_validation.py
python tests/tay_bac_lo_geography_validation.py --require-runtime
python tests/thanh_ha_tran_geography_validation.py
python tests/thanh_ha_tran_geography_validation.py --require-runtime
```
Dữ liệu actual: 27 node và 1665 interpolation samples exact; 158 full road/body cells analytic max .054798; 23.922 shoulder samples max .054607; 2.870 old corridor geometry samples max .093167; 83.265 pad samples exact z64. SHA elevation e815120a85d5e99557705bd02ce1148ddf6f1facefa2bbdc142ff1274ec248d8, old content normalized after append exactly original 0.25.2 SHA 0e9dd54332d7fd7b73154a3b56f2856e779ddb7a928b01ce90cddc93ae670697. Native/WASM movement, save/reload, visual art, NPC trade/interior, chunk and real browser QC are independent requirements, not implied by this document. The new test --require-runtime verifies actual scene/roads/collision/flat footprints/registered seam; a failed test is a blocker, not waived. For future map updates follow WORLD_MAP_TEAM.md.
