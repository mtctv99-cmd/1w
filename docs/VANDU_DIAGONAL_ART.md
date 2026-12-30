# Vân Du — bốn góc di chuyển mới, Alpha 0.22 candidate

Bộ art **gốc ImageGen** cho `male_adult_van_du`, giữ tóc đen búi cao dây xanh ngọc, áo bạch y viền ngọc hoạ tiết xoắn và kiếm sau lưng. Tham chiếu duy nhất art Vân Du hiện có và các động tác trục ngang/dọc để giữ thân, tóc và áo; không xoay/lật sprite cardinal để giả góc chéo. Các PNG cardinal, chân dung, ngồi/cưỡi/ngự gốc không đổi.

| Atlas | Native | Cell, feet pivot | Bố cục |
|---|---:|---|---|
| `van-du-diag-walk.png` | 128×160 | 32×40; [16,38] | 4 hướng × 4 cel, idle col0, gait1,2,3 |
| `van-du-diag-strike.png` | 256×256 | 64×64; [32,46] | 4 hướng ×4 pha vung kiếm thật |
| `van-du-diag-punch.png` | 256×256 | 64×64; [32,46] | 4 hướng ×4 pha quyền thật |
| `van-du-diag-kick.png` | 256×256 | 64×64; [32,46] | 4 hướng ×4 pha cước thật |
| `van-du-diag-dodge.png` | 256×256 | 64×64; [32,46] | 4 hướng ×4 pha lướt thật |

Row order: `down_right`, `down_left`, `up_right`, `up_left` (góc nhìn trước nghiêng phải/trái, sau nghiêng phải/trái). 80 hình gốc khác nhau. Góc nhìn sau vẫn có má nghiêng nhỏ và thấy bao kiếm/lưng, không hiện mặt chính diện; 4 frame lệnh lướt thực tách khỏi hiệu ứng ripple. Không có bóng, hào quang hoặc trail giả trong ảnh gốc. Không tuyên bố art diagonal cho tọa kỵ hoặc tư thế ngồi; runtime có thể dùng góc cardinal cùng diện mạo.

Nguồn `art/source/player-diagonal-vandu/*-source.png` và `extract.py`; tách thành phần alpha, cố định một scale nearest cho từng sheet, clean alpha nền/viền sinh ảnh (alpha <170 và pixel key quá bão hoà ở biên, loại component nhiễu), không chỉnh RGB pixel còn hiển thị. Foot y khớp pivot đúng mọi cel, walk/dodge x theo thân dưới để giữ tâm ổn định, các đòn theo dải chân trụ. Không thêm pixel trang trí. Manifest `web/assets/player-customization/van-du-diag-manifest.json` lưu source hash, crop, native sheet, anchor, frame offset và hướng. Independent `python tests/verify-vandu-diagonal-art.py <repo>` chạy tái tạo source/alpha clean/nearest từng cel, kiểm toàn bộ native sizes/pivot/tính khác nhau; PASS 80 cel riêng. Đã mở và xem thật ảnh native phóng nearest trên nền cỏ; QA runtime/gameplay theo đội tích hợp.

Prompt: giữ identity gốc trong 4 hàng hướng chéo (trước 3/4 Đông Nam/Tây Nam, sau 3/4 Đông Bắc/Tây Bắc), 4 khung chronological của đi bộ, vung kiếm, quyền/cước, lướt; đủ chân/tóc/áo, không chữ/khung/nền/FX; tạo ảnh trong suốt với OpenAI built-in ImageGen. Không dùng bộ sprite thương mại ngoài repo.
