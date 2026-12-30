# Thanh Khê Tây Lộ — Alpha 0.18

Một vùng đường núi/điểm nghỉ có công năng thật, không mở toàn bộ Nhân Giới. Địa lý vĩ mô, quốc gia và 19 địa danh khóa trước giữ nguyên; không quy đổi giả từ tọa độ macro sang world-px.

## Địa hình, đường và dữ liệu

- Zone ổn định `thanh_khe_tay_lo`, kích thước1280×832px, tile16, thuộc `thanh_khe_exterior`, origin toàn cục [-1280,-135]. Ranh đông x1280/y401..431 nối Thanh Khê Thôn ở global x0/y266..296 bằng di chuyển thật, không portal/F, không tái tạo nhân vật. Biên Tây chưa mở.
- Dữ liệu cao độ thực `world/geography/tay_lo-elevation.json` (41×27, spacing32px, datum sea_level_v1). Dải đông z0 khớp làng; hai nền công trình phẳng z28. Đường lên núi có độ dốc định lượng, đường chính/nhánh và hai bên đều được kiểm tra toàn bộ body radius 5px. Đại bản đồ vẫn là địa lý quy hoạch; không suy diễn độ cao/đường chưa xây từ hình ảnh.
- Đường thật từ [1280,416] qua [1072,416], [896,390], [720,385], [608,385], [568,354], [544,300], [352,248] tới [64,224]. Nhánh sân điện [720,385]→[706,344]→[706,305]; nhánh nhà nghỉ [544,300]→[508,284]→[488,242]; nhánh quặng [352,248]→[336,208]→[312,168]→[288,120]; hai nhánh dược giữ nguyên ID/vị trí.
- Tĩnh Sơn Hồ là hồ nội địa, mặt nước z14; đường bờ hữu cơ 15 đỉnh và bậc thềm cao độ thật, không vẽ hồ giả trên đất. Nước ngăn body radius, toàn bộ bờ khớp nguồn cao độ; nền đất trong hồ không cao hơn mặt nước. Phi kiếm thấp theo địa hình khô, clearance16px, hạ ngự an toàn; không bay qua nước/vách không hỗ trợ, chưa mở biển/đường đi xa.
- Renderer chiếu Y theo cao độ, bake từng chunk lossless từ art tạo thật, tải vùng nhìn thấy. Local atlas dùng XY thật và relief từ height grid; không kéo giãn bitmap chiếu cao độ như dữ liệu XY.

## Công trình cùng tỉ lệ thực

| Công trình stable id | Footprint ngoại cảnh | Floor usable | Cửa ngoài / về ngoài | Cửa trong / spawn |
|--|--|--|--|--|
| tay_lo_tinh_quan | [642,194,128,96] |112×80|[706,305] / [706,306]|[72,105] / [72,66]|
| tay_lo_guest_house | [400,96,176,128] |160×112|[488,242] / [488,244]|[96,137] / [96,85]|

Hai công trình có cửa, tương tác/đường, collision và nội thất thật, giữ đúng ID. Tĩnh Quán có altar vận công; nhà nghỉ có 2 giường hồi phục HP/Qi, không tăng tu vi. Cửa có recess opaque 24×32/30×32 native, độ lệch tâm 0/4px, façade tạo thật132×104/180×128. Phòng nhỏ hơn footprint để chừa tường, không còn nội thất lớn gấp nhiều lần ngoại cảnh. Sân điện dùng cổng thấp120×60, aperture46px giữ nguyên collision hai bên, không block toàn gate. Không thêm chủ sở hữu/NPC/tông môn/shop giả. Công trình làng cũ không sửa ở 0.18; tái tỷ lệ và migration đã tách thành công việc tiếp theo.

127 prop authored, actual ore ridge [288,120], herb hồ [447,620], herb đông [1034,528] đủ habitat, respawn thật. Một Sơn Trư ở [1160,690] nhận cùng combat/loot; không thêm quái giả hay nhiệm vụ bắt buộc.

## Source và kiểm thử

Source canonical: `content/tay_lo.json`, `content/thanh_khe_tay_lo_tinh_quan_ground.json`, `content/thanh_khe_tay_lo_guest_ground.json` và một POI west seam bổ sung vào town. Dữ liệu cao độ quyết định bởi `world/geography/build_tay_lo_elevation.py`, thiết kế nguồn cùng thư mục. Catalog/chunks/atlas/ground là rebuild từ nguồn, không chỉnh tay derivative.

- Artifact scene SHA 297e7d978b9b789703eff52024963c878b1ee278fe75afd0f06c6c403c9467c3; grid SHA7447043fc951482b7f5906ca1e19559841db59ffd240f5c0fac12a316dbb13b6. Room hall e20d2e90471db90199266cc9ccc584efb97e13427ba479fce0c7c29f8580c434; inn c1468c8e674d0a33c273c4ffabf1089a5b09b32de5a4333023b914a3005cd2c3.
- Source/asset verification: full analytic usable road width grade max0.303, zero obstacles; both actual floors/fixture anchors/door/body-clearance pass, exact water boundary, authored lake dry/inside checks; new building/door measured independently. Existing legacy scale audit remains unresolved, not declared fixed.
- Engine actual SHA7afa1dda9f1b06a259926decec0639ae6b07b820dfccfffcdb687fdab959afc2: Rust50/50, actual WASM paired hall/inn doors, altar, both beds separately, rest no tu vi, old actual 0.17.1 save, seam both ways, wall/shore collision, near-water herb, ore/cooldown, actual horse/flight support. 71/71 actual regression commands pass; streaming and all six West projected raster seams verified.
- Final managed desktop review confirms actual proportional hall+inn outside/inside, organic lake, ridge/low flight and physical west walk crossing, exact map atlas fit/zoom/negative-X retest. Mobile browser CSS viewport390×780 và780×390 actual floating joystick, skill/dash cooldown, map open/zoom/close, terrain elevation and no missing terrain; no game-origin errors after atlas relief fix. This is actual browser emulated touch layout/real pointer behavior, **not physical device multitouch certification**. Compact-room/older map label density remains polish debt; no new P0/P1 in this release scope.
