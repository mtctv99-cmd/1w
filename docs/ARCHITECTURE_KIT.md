# Bộ kiến trúc địa hình Nhân Giới — đợt Thanh Khê Tây Lộ
**Trạng thái:** Bộ art thật đã hoàn thành; bố trí Tây Lộ là ứng viên đang được đội bản đồ/scene tích hợp và kiểm thử. Chưa có xác nhận playable hay thay đổi bản đồ Nhân Giới đã ghim.

## Quy chuẩn
- Bám pixel cổ gốc 16px/tile, camera top-down 3/4 nhìn mái và mặt trước hướng Nam. Màu xám lam đá/ngói, gỗ trầm, rêu olive. Nhà dân hiện có rộng ~100px, nhân vật ~35px. Không dùng perspective chéo kiểu isometric hoặc kéo giãn sprite.
- Asset thật là PNG RGBA tạo bằng built-in ImageGen, nguồn art/source/world-architecture/foothill-{architecture,elevation}-sheet.png. Exact crop nearest-neighbor tại extract.py, manifest web/assets/world-architecture-manifest.json chứa native size, pivot, footprint/entry gợi ý, nguồn và SHA256. Chạy python tests/verify-world-architecture-art.py để so trực tiếp từng pixel với ảnh nguồn. Không thêm pixel trang trí bằng code.
- Building: footprint và va chạm thực do Rust quản lý; mái cao chỉ che khuất theo depth-sort, không phải khối va chạm toàn bộ silhouette. Entry phải đúng hướng mặt cửa, POI tại sân/hiên đi được. Decor: pivot chân bottom-center; collider tâm khác pivot khi module dọc.
- Cổng có lối trống thực và hai trụ/tường chắn thật. Không lấy toàn bộ rectangle cổng làm collider. Không cho lọt khe giữa tường, không chặn giữa lối. Gate collider cần hai AABB gắn vào cùng prop (hoặc cấu trúc side-wall có collider chuẩn); chiều rộng đi được kiểm bằng bán kính nhân vật/horse hiện hành.

## Kit sẵn sàng tích hợp ứng viên Tây Lộ
| Asset ID | Native px | Vai trò & đặt |
|---|---:|---|
| building-waystation | 112×87 | Nhà trạm/miếu nhỏ, cửa giữa phía Nam; footprint ứng viên [650,208,112,82], POI front [706,305]. |
| prop-checkpoint-gate | 120×104 | Cổng trạm mái thấp, pivot [60,103]. Ảnh có gap alpha địa phương x37..83 (46px) ở 21 hàng dưới. Anchor đề xuất [706,344] ⇒ gap x683..729. Trụ trái/phải vật lý riêng. |
| prop-retaining-wall-h | 64×18 | Tường thấp Đông–Tây, block đáy 64×8 (đội scene xác nhận). |
| prop-retaining-wall-h-short | 32×18 | Module nửa Đông–Tây, crop đúng nửa nguồn; khép chu vi không stretch. |
| prop-retaining-wall-v | 14×64 | Tường thấp Bắc–Nam; pivot ở đầu Nam; tâm block 32px về Bắc so với pivot. |
| prop-retaining-wall-v-short | 14×32 | Module nửa Bắc–Nam; tâm block 16px về Bắc. |
| prop-foothill-rock-outcrop | 40×20 | Đá rêu thấp tùy chọn, chặn [27,10] tại chân, không lấn đường hoặc mép nước. |

Không tạo cổng mới hoặc vị trí thật trong repo chính: thanh_khe_tay_lo 1280×832, origin[-1280,-135] và nối Đông sang Tây của làng là proposal do map lead quản lý. Manifest art không đăng ký địa danh/đổi tọa độ. Renderer mới cần whitelist/lazy tải các ID đúng, cùng depth sort/budget với art cũ; không silent fallback hình chữ nhật thay art mới trong release.

## Bộ art chờ cơ chế địa hình (chưa được đặt)
| Asset | Native | Điều kiện sử dụng |
|---|---:|---|
| prop-stone-stairs | 48×36 | Rust có bậc lên xuống thật, kết nối hai lớp cao độ và collider; không tự nâng Y khi nhìn ảnh. |
| prop-retaining-ledge-h | 64×28 | Có edge cao độ thực, mặt trên/chân vách và đường vòng hợp lệ. |
| building-watchtower | 58×102 | Pháo đài/trạm canh tương lai; footprint đáy gợi ý52×42, cửa Nam; chỉ dùng khi khu vực thực được duyệt. |

## Thứ tự mở rộng sau Tây Lộ
1. Hoàn thiện đường, compound trạm/miếu, nhà trọ và cổng/tường. Browser QA thấy cửa đúng chỗ, đi xuyên lối mở nhưng không xuyên trụ/tường; nhập nội thất chỉ khi domain có thật. Lối đường vòng không giao cắt tường. NPC/quest thực ở vị trí đã được duyệt.
2. Địa hình bậc cao/vách/núi: dữ liệu cao độ có đơn vị rõ, cầu thang/ramp là liên kết có hướng và độ dốc hợp lệ; camera chiếu z riêng, hitbox chân nằm plane x/y, line-of-sight/hit/collision theo z thật. Ngự kiếm chọn cao độ qua lệnh Rust, tiêu hao/tháo cưỡi/hạ cánh trên mặt đất thật. Hạ cánh phải validate mặt đỡ, độ cao và vật cản; không biến z thành teleport.
3. Sông, hồ, biển: kế thừa và mở rộng typed water polygons/collider/shoreline; phân biệt đi bộ, bơi/thuyền/ngự kiếm theo capability thực, bờ dốc/cầu/cảng có hợp lệ. Cảnh biển không đồng nghĩa bay qua nước hoặc bơi được khi domain chưa hỗ trợ. Bộ cảng/bờ/thuyền sẽ ImageGen khi slice bờ biển được thống nhất (không gen trước).
4. Tông môn và kiến trúc lớn: compound module sân, cổng tông môn, đại điện, hành lang, nhà ở và đường leo hợp nhất quy chuẩn. Thành trì: tường/cổng/tháp góc có chiều dài module thống nhất, cửa chính có collider mở theo trạng thái; NPC guard/economy/garrison chỉ theo state thật. Các vùng/khối cỡ lớn tải theo chunk, không nạp atlas toàn thế giới.
5. Gate phát hành: catalog + chunk validation, thực Rust/WASM đi lại cửa/va chạm/tường, kiểm visual tại native pixel và camera zoom, chuyển cảnh/save cũ, portrait/landscape đang di chuyển, stream seam hai chiều. Chỉ đánh dấu active khi đầy đủ art thật, domain test thật và browser QA. Không mock hoặc tạo địa danh mới trái danh mục đã duyệt.
