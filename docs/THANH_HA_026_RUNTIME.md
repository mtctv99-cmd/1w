# Alpha 0.26 · Khu chợ Đông, Thanh Hà Trấn

Phạm vi: khu chợ Đông đầu tiên của trấn, không toàn bộ Thanh Hà; các phường còn lại/Vân Lạc đóng. Macro `thanh_ha` [6100,3940] được gắn đúng vùng thực `thanh_ha_tran`, không tạo mốc thứ 20, không đổi Nhân Giới 12.000×8.000.

- Origin [-3328,-135], bounds 1024×832, surface datum sea_level_v1; seam x=-2304 và global y [-54,-24], body center [-49,-29]. Cả 27 mẫu cao độ trùng khớp tuyệt đối Tây Bắc Lộ. Không F hoặc teleport qua seam; Shift, lướt, ngự và pet dùng cùng quyền di chuyển thật. Các biên khác không mở.
- Hai nhà, khách điếm, lò rèn có bốn cửa đối ứng đến interior thật; khách điếm 2 chỗ nghỉ; nghề tại bàn rèn/học Giao thương thực hiện theo nguồn POI đồng scene và bán kính giao tiếp cũ. Hạ Lan dùng luật người dạy thảo dược thật, không tạo NPC giả. Hai NPC mới (guard/herbalist) dùng lịch và nhà thật.
- Không đổi schema save/currency/gear. Save 0.25.2 tải nguyên ID, vị trí, túi tiền, tiến độ và dân cũ; mở world registry additive. Đường cũ chỉ thêm phần cuối và gate. Tu vi không phụ thuộc quái/gather.
- Catalog/registry, layers/master, chunk index và raster tạo dẫn xuất từ đúng content. 43 chunk JSON, 24 raster lossless, client prefetch theo camera/halo; server hiện vẫn giữ các world trong bộ nhớ, không tuyên bố streaming server vô hạn.
- Kiểm thử native 76 passed, 0 failed, 1 fixture lịch sử bỏ qua; E2E Rust WASM thực từ previous release 638 bước, 5 lần giao biên, không dịch chuyển bất hợp lệ, old/new save, tiền vật lý và nguồn nghề thật; geometry QA 16.802 mẫu toàn bề rộng các tuyến và biên. Independent release gate trước publish.
