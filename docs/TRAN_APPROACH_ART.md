# Thanh Hà Trấn — bộ sprite cổng lộ và chợ

**Phạm vi ứng viên:** hai asset mới nguyên bản bằng ImageGen, dùng trong khu tiếp nối tuyến Thanh Khê Tây Bắc Lộ. Không tuyên bố một thị trấn hoàn chỉnh từ art. Kiến trúc còn lại dùng lại các công trình tỷ lệ tốt, hướng Nam và geometry thực đã có; art không quyết định địa hình hoặc collision.

Chuẩn 16px/tile, silhouette người lớn 32px; góc nhìn 2D top-down 3/4, phía trước Nam. Màu mực indigo, đá xám, gỗ nâu ấm, giấy/canvas kem. Tham chiếu `building-guest-nw-proportional.png`, `prop-checkpoint-gate-low.png` và `village-nw-market-stall.png` để đồng bộ phối cảnh và palette. Không có chữ giả, người, mô phỏng bản đồ, hay nền phong cảnh kèm.

| kind / runtime file | Native pixel / anchor | Footprint collider thiết kế |
|---|---|---|
| `village-tran-gate-post` / `web/assets/village/village-tran-gate-post.png` | 28×42 / [14,41], footing nhìn thấy rộng 12px, x8..20 | [12,10] trên mỗi điểm neo, **không có collider ngang hai trụ**. Mái nhỏ rộng hơn chân, không tính là mặt đất. |
| `village-tran-market-stall` / `web/assets/village/village-tran-market-stall.png` | 64×52 / [32,51], mặt quầy phía Nam, khoảng trống alpha thật dưới mái | [48,24] cho khối quầy, không door/scene. |

Hai trụ dùng chung sprite riêng biệt đặt hai bên đường vào trấn theo tọa độ do nhóm môi trường chốt. Không ghép mái/cổng ngang qua con đường sai hướng. Lối đi, collider, cao độ, hướng cảnh trí và khoảng cách giữa quầy tiếp tục được QA trên runtime thực. `prop-village-*` loader tìm file trong thư mục `web/assets/village/`; whitelist của client phải có asset tương ứng.

## Nguồn và tái tạo

* Gốc nguyên vẹn RGBA 1536×1024 lưu `art/source/tran-approach/tran-market-entry-sheet.png`.
* `art/source/tran-approach/extract.py`: crop theo đúng tỷ lệ, nearest-neighbor và loại alpha haze xuất hiện trong bản ImageGen (alpha<128 trở thành 0 và RGB=0; alpha≥128 thành 255; RGB hữu hình lấy nguyên nguồn). Không vẽ đắp pixel.
* `web/assets/tran-approach-art-manifest.json` ghi SHA256, đối chiếu nguồn, native, crop, silhouette và chân neo.
* Chạy `python tests/verify-tran-approach-art.py <repo>` kiểm tra SHA nguồn/output, tái tạo từng pixel, alpha, tỷ lệ, bounding box, chân trụ và khoảng trống quầy. **PASS 2 sprite**. Đã kiểm tra native phóng nearest; đây chưa phải chứng nhận runtime.
* `qa/tran-approach-art-review.json` giữ provenance riêng cho đợt này, nhóm QA merge vào cumulative provenance khi tích hợp. Browser placement, collision, seam và độ cao là cổng kiểm thử độc lập.

Prompt nguyên tắc: một sheet trong suốt gồm hai vật thể độc lập, trụ mốc đơn không có xà; quầy chợ mở với mái canvas, gốm và rau dược liệu, tông màu cổ ít màu, hướng Nam; tỷ lệ người lớn 32px và nhà hiện có ~180px chiều rộng; không vẽ nền, bóng, người hoặc chữ.
