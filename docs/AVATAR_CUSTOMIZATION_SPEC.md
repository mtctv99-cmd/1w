# Tạo hình nhân vật — kế hoạch và gói ảnh sản xuất A1

**Trạng thái:** ứng viên asset riêng, chưa đưa vào Alpha0.19, chưa có màn chọn hình hoặc lưu ngoại hình trên engine. Kiểm thử ảnh không thay thế kiểm thử game thực tế.

## 1. Đề xuất thiết kế

- Khi bắt đầu hoặc đổi ngoại hình: giới tính/tạo hình nam, nữ; kiểu tóc; y phục; độ tuổi *ngoại hình* trẻ/trưởng thành/lão thành. Tất cả chỉ là diện mạo, không khóa nghề, kỹ năng, vũ khí hay chỉ số. Không đánh đồng tuổi nhân vật thực tế và ngoại hình cho đến khi vòng đời tồn tại.
- Màn chọn lọc các tổ hợp thật đã hoàn thiện. Nếu kiểu tóc/y phục chưa có đủ pose tương thích thì không cho chọn. Không hiển thị nút giả, không vẽ lại người mặc đồ mặc định khi thi triển.
- Giữ palette mực, kem, xám xanh, đất trầm; không tăng scale nhân vật để tôn đồ trang trí. Phong cách 16px tile, thân người trưởng thành cao nhìn thấy khoảng30–35px trong ô32×40. Đồ tóc dài hoặc vũ khí có thể vượt silhouette, không đổi collider/range/map.
- Tạo hình không phải trang bị: kiếm/đao/quạt/ấn đều dùng được bất kể ngoại hình. VFX và vật lý vẫn do gameplay điều khiển.

## 2. Gói ảnh A1 thực tế

| ID | Tóc | Y phục | Độ tuổi nhìn | Trạng thái |
|---|---|---|---|---|
| male_adult_van_du | black_topknot | white_robe | Trưởng thành | Vân Du bản cũ; giữ nguyên |
| female_adult_sage | black_half_up_long | sage_ivory_robe | Trưởng thành | Ảnh A1 đủ cels của các hành động có body riêng; chờ tích hợp và QA thực |
| Nam/nữ trẻ; nam/nữ lão thành; tóc & y phục riêng | — | — | Trẻ/lão | Kế hoạch, chưa mở |

Hai tổ hợp đầu tiên khác thật về thân, tóc, áo. **Không phải** hai tóc và hai áo có thể trộn độc lập. Không tuyên bố đã hoàn tất toàn bộ tính năng tùy biến.

Các cels nữ cảnh giới độc lập với tiến trình; ảnh do ImageGen tạo, cắt từ nguồn gốc, nearest-neighbor cố định trên từng sheet, chỉ đệm alpha. Không lật gương để giả direction hoặc co giãn tùy khung.

| Asset trong web/assets/player-customization | Cels | Ô, pivot, bố trí |
|---|---:|---|
| female-sage-walk.png | 16 | 32×40; (16,38); idle cột0 / đi cột1..3 |
| female-sage-posture.png | 8 | 32×40; (16,38); thiền cột0, nghỉ cột1 |
| female-sage-strike.png | 16 | 64×64; (32,46); 4 phase kiếm thường |
| female-sage-punch.png | 16 | 64×64; (32,46); 4 phase quyền |
| female-sage-kick.png | 16 | 64×64; (32,46); 4 phase cước |
| female-sage-dodge.png | 16 | 64×64; (32,46); 4 phase lướt |
| female-sage-horse.png | 16 | 96×96; (48,76); idle + 3 gait |
| female-sage-flying-sword.png | 16 | 96×96; ground(48,76), platform(48,60); idle + 3 travel |
| female-sage-portrait.png | 1 | 96×112, chân dung đồng nhất |

Mọi atlas bốn hàng theo down/left/right/up. Ảnh ngự kiếm trước/sau dùng **source tạo lại đúng foreshortening**, không dùng hàng có kiếm ngang của sheet cũ. 16px altitude có sẵn trong pose ngự kiếm; không cộng thêm lần hai. Bóng ngựa/kiếm hiện có là hình không phụ thuộc nhân vật, có thể dùng lại. Kích thước native gần bản Vân Du: ví dụ ngựa hướng trái A1 phủ 31×42 px, Vân Du 34×43 px. Không dùng bộ cels chạy riêng vì runtime hiện tại chọn walk/dash; không bịa skills mới.

Những phép Q/E/R/X và body vũ khí không có pose riêng trong renderer hiện tại phải tiếp tục dùng **body nữ đúng preset** với VFX hiện có, không gọi body Vân Du. Nếu phiên bản tương lai thêm animation riêng cho đao/quạt/ấn, phải thêm pose tương ứng cho mọi preset trước khi mở tính năng. Chết/hồi sinh phải giữ đúng ngoại hình.

## 3. Hợp đồng runtime/persistence (đề xuất phối hợp demo_ui)

`Player.appearance` là tuple đã kiểm tra:
```json
{"body_id":"female_adult_sage","hair_id":"black_half_up_long","outfit_id":"sage_ivory_robe"}
```
Catalog authoritative chỉ nhận exact tuple, không nhận asset path tùy ý. Save cũ thiếu trường => default Vân Du không thay đổi. Save có tuple lạ => báo không được hỗ trợ và áp dụng migration có ghi nhận, không âm thầm đổi ngoại hình. `set_appearance` đề xuất với kiểm tra alive/ground/unmounted; giữ tu vi, chỉ số, kỹ năng, trang bị, tọa độ; serialize đúng tuple. Client lọc lựa chọn theo catalog, preload toàn bộ preset và kiểm tra atlas trước khi cho áp dụng. Cần loading state thật, không nhấp chọn mà vẫn thấy nam. Lỗi tải asset phải báo thật và không render nhầm body; asset giới hạn có thể từ chối chuyển trước command. Lấy trạng thái authoritative làm nguồn duy nhất.

Renderer áp dụng identity resolver vào mọi body và chân dung, không chỉ idle. Ưu tiên mount > posture > dash > attack > walk/idle theo logic hiện hữu, không đổi timing. Mỗi preset tự mô tả cols/cell/anchor; walk mặc định cũ 3 cột không sửa nhầm thành 4. Camera/collider/foot world coordinate giữ nguyên. Hình nữ xuất đúng 1 body hoặc 1 composite mount, không vẽ đè male; portrait đồng nhất Avatar HUD/tab. Chưa có hiện thực domain/TS, tài liệu này không phải chứng nhận tích hợp.

## 4. Mở rộng tóc/y phục thực sự

Pha A2: thêm tổ hợp cùng một body có tóc/áo khác bằng generated pose sheets đã đồng bộ; nếu dùng sprite ghép thì tạo rig 2D với head/hair-back/body/outfit/front-hair/hands/held-item theo từng hướng và phase. Phải đo anchor chân, cổ, tay cầm, chiều cao và z-order từng pose, mask tách thật; layer không đè che vật phát sáng, kiếm, tay/áo hoặc xuyên ngựa. Ngự kiếm/ngựa có thể cần composite riêng vì tóc/y phục/góc nhìn/đùi che yên. Không cho arbitrary mix khi chưa qua kiểm định. Chọn 1–2 lựa chọn tóc và áo **cùng một body** trước, hoàn thiện mọi hành động; rồi nhân rộng.

Pha A3: tạo hình trẻ trưởng thành và lão thành cho nam/nữ, tránh dùng sprite trẻ em cho hệ combat hiện hành nếu chưa thiết kế vòng đời phù hợp. Tuổi biểu kiến không tự đổi stats; domain tuổi thật sau này tách field riêng. Kiểm tra quần áo theo body, không chỉ đổi màu.

## 5. QC và gate

Asset test thật: `python tests/verify-avatar-appearance-art.py` (Pillow). Kiểm hash 8 nguồn, dựng lại 120 cels từ crop + scale nearest + offset, so bytes toàn atlas, 4 direction, không cels trùng byte, hình không tràn ô và native foot anchors; portrait source-exact. Rebuild `python art/source/player-customization/extract.py` (Pillow/numpy/scipy). Manifest ghi exact crop, hash, scale, source pivot, output offset. Test pixel chỉ chứng minh source và geometry; không tự chứng minh animation đẹp.

QA độc lập trước release: xem từng direction ở scale gameplay thật; không lật đầu, nhảy chân, cắt vũ khí; chuỗi action thực trong WASM; cùng nữ portrait/body trên PC/mobile, held aim/dash, mount horse/flying, rest/meditate, kill/death/respawn, save/reload, đổi scene/seam. So inventory, stats và tu vi trước/sau đổi; save cũ tự migrate đúng Vân Du. Từ chối tuple và asset không tương thích. Chỉ mở tính năng khi tất cả hành động giữ nguyên identity, chưa test thì không mở. Không claim touch đa điểm thật nếu chỉ emulation.

Nguồn: tám PNG gốc trong art/source/player-customization (ImageGen tạo các sheet walk, melee, strike/dash, posture, horse, flight, corrected flight front/back và portrait). Prompt nhất quán: nữ tu sĩ trưởng thành tóc đen dài buộc nửa đầu, y phục cổ kem/mực viền xanh xám, pixel retro top-down 3/4 bốn hướng, transparent, không text VFX, không nền; ngựa nâu và ngự kiếm phù hợp asset bản hiện tại. Cắt/resize được ghi trong manifest; không vẽ decorative pixels bằng code.
