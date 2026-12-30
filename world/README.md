# Nhân Giới / Đại bản đồ v0.1

Bản đồ gốc để duyệt bố cục trước khi phát triển các zone chơi thực tế. Mọi vị trí, dãy núi, sông, bờ biển và vùng địa lý xuất phát từ dữ liệu tọa độ; không phải ảnh vẽ ngẫu nhiên không thể tái dựng.

- `nhan-gioi-v0.png`: ảnh đại bản đồ 1700×1060, vùng và landmark.
- `world-layout.json`: dữ liệu tọa độ macro; bờ biển Thiên Nguyên Đại Lục, 10 đảo, 6 vùng, 4 dãy núi, 4 sông, 19 landmark và tuyến giao thương đề xuất.
- `generate_world.py`: nguồn tái dựng cùng seed; chạy `python generate_world.py` khi có Pillow, NumPy, SciPy và Noto Sans/Serif.

## Phân cấp

Nhân Giới → Đại lục → Châu/Vực → lãnh thổ thế lực/quốc gia (quyền sở hữu động) → thành/phủ, trấn, làng → zone → chunk → tile. Các tông môn, cấm địa, biển đảo không bắt buộc thuộc quốc gia. Tiểu thế giới hoặc bí cảnh có map namespace độc lập; cổng liên kết giữ ID cố định.

## Tọa độ và mở rộng

- Tọa độ macro 0–12.000 x 0–8.000; gốc ở góc tây bắc. Đây là đơn vị địa lý thiết kế, không phải chiều rộng/chiều dài tile game hay kích thước vật lý đã chốt. Không biến toàn bộ 96 triệu đơn vị macro thành tile chơi.
- Mỗi map cục bộ tự chọn lưới tile (dự kiến 16x16 px), footprint trong đại bản đồ, chunk 32x32 hoặc 64x64 tile. Vị trí nhân vật lưu bằng `map_id + local_position`, liên kết với macro anchor. Map cục bộ có thể chi tiết hóa khu vực sau khi duyệt.
- Sau khi duyệt bản đồ, giữ nguyên ID, đường bờ, các mốc và hệ tọa độ. Bản đồ v0 không giới hạn kích thước Nhân Giới vĩnh viễn; có thể bổ sung đại lục ngoài biên bằng tọa độ nối tiếp, hoặc vùng biển/tiểu thế giới mới mà không dịch ID cũ.
- Các chỉ danh quốc gia được đề xuất để dựng MVP; lãnh thổ, tông môn và thành trì có thể đổi theo tiến trình người chơi. Biên giới vùng trong ảnh chỉ là địa lý; không cố định biên giới chính trị.
- Tuyến giao thương là hành lang thiết kế cấp đại bản đồ, chưa phải đường collision/pathfinding hoàn chỉnh. Bắc Hàn, Tây Hoang, Đông Vực, Nam Mộc Vực, Đông Hải đều chưa được triển khai.

## Khu bắt đầu

Trung Châu → Đại Chu Quốc → Vân Lạc Thành → Thanh Hà Trấn → Thanh Khê Thôn `(6300, 4100)`. Bắt đầu từ Thanh Khê Thôn, khu rừng, vài điểm thu thập và sân luyện kiếm. Thiết kế một thị trấn, một kiếm tu, sau đó mở map khu vực lân cận. Các địa điểm khác chỉ có tọa độ chờ xây dựng.

## Điều khiển đã chốt

- WASD mặc định, Space/phím gán tùy ý cho né tránh, chuột ngắm/chọn mục tiêu và tương tác.
- Di chuyển đi bộ, cưỡi, ngự khí, ngự kiếm và ngự không dùng cùng trục điều khiển. Trạng thái độ cao và quyền vào vùng/collision được kiểm tra bởi server. Các cảnh giới cao có thể vượt một số địa hình nhưng không vượt biên vùng nội dung chưa xây.
- Đây là thiết kế dự kiến, chưa triển khai các hệ chuyển động hay chiến đấu.

## Source-derived geography layers (candidate v1)

`geography/layers.json` is generated from canonical world-layout/catalog + actual local town/field geometry using `geography/build_geography.py`; `schema.json`, `geometry.py`, `validate_geography.py` validate source hashes and exact topology. No surveyed elevations/roads/biome masks are implied. See `docs/MACRO_GEOGRAPHY_LAYERS.md` for semantics, NW planned route, LOD and test commands. Do not hand-edit the generated layer bundle or alter canonical coordinates to fit art. It is a candidate data foundation only, not newly playable regions.
