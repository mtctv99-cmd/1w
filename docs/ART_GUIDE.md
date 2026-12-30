# Art Guide — Pixel RPG cổ điển

## Định hướng

Hình ảnh 2D top-down góc 3/4, cảm giác RPG 16-bit cổ điển; không dựng full 3D, không giả isometric. Thế giới tu tiên cổ trang với làng nhỏ, mái ngói, núi rừng, suối, trúc, linh thạch, tông môn. Tránh gắn phong cách với một game/bản asset có bản quyền cụ thể; xây nhận diện nguyên bản.

## Chuẩn đề xuất (chốt sau duyệt mẫu)

- Ground grid 16×16 px; nhân vật khoảng 32×48 px canvas có chân neo cùng ô. Công trình và cây sử dụng nhiều tile, collision theo footprint, hình ảnh có thể cao hơn footprint.
- Sprite 4 hướng, idle và walk (4–6 frame), attack (4–8 frame), hit/death, meditating. Bổ sung animation nghề nghiệp sau. Mỗi animation của cùng nhân vật giữ nguyên pivot, kích thước frame, bảng màu và hình dáng.
- Tách body, tóc, áo, vũ khí, phụ kiện thành layer khi khả thi. Không cần tạo sprite mới cho mọi item; dùng slot/equipment overlay theo cùng pivot.
- Nearest-neighbor, zoom số nguyên khi phù hợp, không blur/smoothing, không bóp tỉ lệ; depth sorting theo chân nhân vật. Camera không phối cảnh; render theo viewport, không kéo giãn toàn bộ màn hình.
- Bảng màu: jade/trúc xanh, đất/đá nâu xám, mái ngói xanh đen, ánh vàng ấm; màu ngũ hành nhận diện rõ nhưng không neon quá mức; có màu sáng/tối có chủ đích.
- UI pixel: panel tối giấy/khung gỗ, biểu tượng rõ nét, chữ Việt dễ đọc. Tách font UI khỏi texture pixel nếu cần cho khả năng đọc và accessibility.

## Bộ asset v0: Thị trấn nhỏ và kiếm tu

- 1 map phố nhỏ: đường đất/đá, cỏ, bờ sông, cầu, cây/trúc, hàng rào, 4–6 căn nhà mái ngói, cửa hàng, lò rèn, hiệu thuốc và sân luyện.
- 1 nhân vật kiếm tu: áo trắng ngà viền ngọc, tóc đen búi, kiếm đeo sau lưng; sprite theo scale chung.
- 1 bộ tile nền/viền/autotile, 1 bộ prop, 1 atlas nhân vật, icon kiếm/linh thạch/dược liệu, hiệu ứng kiếm đơn giản.
- Mẫu hình ảnh ban đầu là art direction, chưa coi là spritesheet cắt sẵn. Chốt style → tạo asset gốc → cleanup/pixel-grid → tách alpha → align/pivot → atlas/manifest → preview trong game → kiểm tra animation/collision.

## Mở rộng sau MVP

Mỗi vùng có tile set modular, NPC/hướng tu luyện khác nhau, yêu thú, linh thú, công trình tông môn, động phủ, đạo cụ luyện đan/luyện khí/chế phù, hiệu ứng ngũ hành, icon inventory. Không thay đổi tiêu chuẩn grid/pivot tùy ý giữa các đợt sản xuất.

## Nghiệm thu asset

Kích thước đúng; alpha sạch; không răng cưa ngoài pixel grid; không watermark/chữ thừa; cạnh tile nối khớp; sprite không nhảy chân giữa frame; palette đồng bộ; hướng đổ bóng nhất quán; mỗi asset khai báo nguồn và quyền sử dụng. Chỉ đưa asset đã duyệt vào bản build. Không dùng lại asset từ game thương mại nếu chưa có quyền.

## Manifest và giữ phong cách mỗi đợt phát triển (30-12-2026)
Mọi art mới tuổi/NPC, nghề, nhà/phòng/tầng, ruộng và UI theo approved style reference. Manifest ghi asset_id, ImageGen/reference source, original sheet, crop/cleanup, dimensions/hash, alpha/grid/facing/frame timing, feet anchor, render envelope và collider/author ID, trạng thái concept/authored/runtime/approved. Không coi ảnh là geometry hoặc idle là walk-cycle, không thay UI bằng code-generated art. Cùng patch code/content ghi screenshot QA và nguồn art. Chỉ đổi palette/scale/layout đã chốt khi owner duyệt và ghi quyết định/tác động. Xem [Village Life](VILLAGE_LIFE_SPEC.md).
