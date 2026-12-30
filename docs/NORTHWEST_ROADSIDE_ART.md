# Tây Bắc Thanh Khê — bộ art trạm dừng chân (ứng viên Alpha 0.21)

**Phạm vi:** hai sprite gốc do OpenAI ImageGen tạo cho tuyến tiếp nối từ Tây Lộ, chưa phải toàn bộ Thanh Hà Trấn. Không vẽ cầu/sông giả, cổng chặn đường giả, hay nội thất chưa được xây từ geometry. Cùng hướng nhìn 3/4 top-down, pixel cổ, tông mực/xám indigo/màu gỗ ấm; không sửa asset của các vùng đã phát hành. Hai ảnh gốc alpha nguyên vẹn lưu tại `art/source/northwest-roadside/` và chỉ crop theo tỉ lệ + nearest-neighbor, không vẽ đắp pixel.

| ID art runtime | Kích thước native | Footprint/collider đã thống nhất | Cửa, điểm neo |
|---|---|---|---|
| `building-guest-nw-proportional` | 180×128 | [416,272,176,128] / sàn160×112 (tường 8px mỗi bên), terrace z50 | Phía Nam, tương tác [504,415], lòng cửa opaque tối 30×33, center +1px; pivot [90,127] |
| `prop-village-nw-market-stall` | 36×32 | tâm [656,320], blocker28×16, terrace z50 | Quầy ngoài trời, không có cửa/scene, alpha dưới mái che thực, pivot [18,31] |

Cửa nhà là lòng cửa tối opaque, không phải lỗ alpha cho xuyên vật cản. Tương tác/collider và hai đầu portal do scene+Rust xác nhận; art không cấp quyền di chuyển hoặc cư trú. Nhà dùng `b.art_key=guest-nw-proportional`, whitelist client `building-guest-nw-proportional`, bounds sprite width=footprint width+4=180. Quầy dùng `decor.kind=village-nw-market-stall`, `art_width=36`, tách block_size; loader `prop-village-*` đọc file trong `web/assets/village/`. Dữ liệu chốt cuối về scene ID/portal/NPC không lấy từ PNG hoặc manifest; khi có geometry authored, kiểm actual placement bằng QA riêng.

## Nguồn và quy trình tái tạo
- `web/assets/northwest-roadside-art-manifest.json`: SHA256 nguồn và native, crop, pixel-native, pivot, contract kích thước và annotation cửa. `art/source/northwest-roadside/extract.py` chỉ crop và nearest-neighbor từ ảnh nguồn nguyên gốc.
- `python tests/verify-northwest-roadside-art.py <repo>` kiểm actual source SHA/pixel, tỉ lệ crop, kích thước native, alpha thật, visible silhouette, không có key-fringe màu đỏ/xanh opaque, lòng cửa tối và chiều rộng/chiều cao/center. Cả hai sprite PASS; đã xem native phóng nearest. Không tuyên bố browser visual/collision/engine pass trước kiểm thử thật.
- `qa/northwest-roadside-art-review.json`: hai record provenance của đợt này để QA độc lập merge vào cumulative `qa/art-provenance.json` sau kiểm nguồn. Không ghi đè provenance cũ.

**Prompt nguyên tắc:** ImageGen built-in, ảnh tham chiếu chỉ để khớp phối cảnh/chất pixel. Nhà nghỉ một tầng gỗ nâu đậm, mái indigo xám mực cong, cửa opaque đen ở giữa ít nhất30×32 native, giấy cửa sổ kem và một đèn lồng vàng đất, không nền hay người. Quầy có mái canvas kem sọc umber nhạt, cột gỗ, quầy thấp, hai giỏ đồ khô, không người/chữ/nền. Thiết kế kích thước người32px visible. Không dùng ảnh từ game thương mại.
