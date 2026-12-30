# 1W — UI Style Guide · Thủy Mặc

**Version:** 2.4 · 30/12/2026
**Trạng thái:** chủ dự án chọn phương án C (Thủy Mặc, xám mực, ít màu); thay thế Jade Lacquer v1.x.  
**Tham chiếu duyệt:** `art/reference/thuy-mac-approved.png` (concept AI, không phải screenshot runtime). Ưu tiên phản hồi mới nhất: bỏ viền vàng dày, họa tiết rườm rà, chữ và thanh trang trí chiếm không gian.

## Bổ sung hướng UI Đạo đồ (đã chọn B, 30/12/2026)
Hợp đồng mới: [DAO_DO_HUB_CONTRACT.md](DAO_DO_HUB_CONTRACT.md), ảnh thiết kế gốc [B-Dao-Do.png](../art/source/dao-do/B-Dao-Do.png), đặc tả 16 hệ thống [CULTIVATION_SIMULATION_MASTER.md](CULTIVATION_SIMULATION_MASTER.md). Đây là concept được chọn cho overlay avatar tiếp theo, chưa phát hành runtime. Sáu nút vòng quanh nhân vật và panel chi tiết liên kết, paper-doll 22 slot và lưới hành trang 10 ô/5kg; giữ HUD graphite Thủy Mặc và gameplay controls, dùng giấy mực ngà dịu cho overlay B. Không lấy số liệu/nhân vật/map/chữ trong ảnh minh họa làm dữ liệu hoặc panel runtime. Các quy tắc và mô tả lịch sử bên dưới tiếp tục chuẩn cho bản Alpha hiện tại; những bố cục mâu thuẫn với B chỉ được thay thế khi bản B thật qua QA.

## Quy tắc cứng
- Art khung, icon, hoa văn, nút/slot, joystick và texture được tạo bằng ImageGen, lưu atlas gốc và PNG đã cắt. HTML/CSS/Canvas chỉ bố trí, hiển thị, chia slice và xử lý tương tác/trạng thái thật. Không dùng ảnh concept chứa chữ/số giả làm một panel runtime.
- Nền đồ họa cổ trang tu tiên 2D pixel, màu đồ vật/hiệu ứng được giữ nhận diện; UI trung tính không cạnh tranh với môi trường. Không mô phỏng giống một game thương mại cụ thể.
- Máy tính WASD, ẩn joystick hoàn toàn; mobile joystick tròn, phải dừng khi nhả hoặc hủy chạm. Không dùng D-pad.
- Game full-bleed, bỏ thanh tiêu đề trên, footer dưới và dòng hướng dẫn phím thường trực. Nhấn minimap hoặc M mở đại bản đồ; Lưu thủ công ở Chân dung → Cài đặt (giữ tự động lưu).
- Mọi control hiển thị chức năng có thật trong Rust. Không bịa số lượng vật phẩm, túi đồ 40 ô, nút Bỏ, thiết lập quickbar, hoặc quyền sử dụng chưa triển khai.

## DNA hình ảnh
- Xám mực/graphite sâu (`#202322`, `#252827`, `#323532`); bề mặt matte giấy mực hoặc sơn đen rất nhẹ, không bóng gương.
- Chữ ngà `#e7e1d4`, chữ thứ cấp `#b5b6af`; màu nhấn nâu đồng xỉn `#a28f73` chỉ cho mức chọn/điểm nhấn, không dùng vàng đậm làm viền.
- Nét khung mảnh, xám tro, góc vuông đơn giản; không góc cuộn mây, trang sức, hoa sen lớn, ngoại vi dày. Một điểm trang trí nhỏ được chấp nhận nếu không ảnh hưởng khả năng đọc.
- HP đỏ trầm, linh lực lam xám, thể lực vàng đất dịu, tu vi ngả xanh/áo ngà để phân biệt chức năng; icon pixel gốc giữ silhouette nhận diện. Không phủ gradient neon.
- Tỉ lệ neo sprite không đổi; nearest-neighbor khi phóng icon/sprite. Text hiển thị bằng font đọc tốt tiếng Việt, không bake chữ thành ảnh. Tên nhân vật và tiêu đề có thể dùng serif hỗ trợ dấu; số liệu và điều khiển phải dễ đọc.

## Layout & thao tác
- Cụm nhân vật bên trái trên: avatar, tên, cảnh giới, HP/linh lực/thể lực và tu vi bố trí liền khối; đủ độ tương phản chữ và số, không chia thành nhiều card.
- Minimap bên phải trên: hình chữ nhật gọn, viền mỏng, tên khu vực và tọa độ, nút toàn màn hình cạnh khung, không nút map/save trùng. Tránh che khu vực đánh; không hiển thị header riêng.
- Thanh đánh, kỹ năng, thân pháp và item nhanh cùng một dải thấp. Nhấn avatar mở bảng nhân vật chung với 5 tab Tu luyện, Hành trang, Kỹ năng, Nghề nghiệp, Cài đặt. Không đặt menu nhân vật trên thanh skill. Thanh dưới chỉ có kỹ năng chiến đấu/né/item nhanh; phím tắt vẫn hoạt động. Nhấn/khóa/hồi chiêu phân biệt rõ.
- Hành trang desktop: lưới item có số lượng thật, mục trang bị và chi tiết món đã chọn, nút hành động thật (trang bị/dùng/...). Mobile: chọn item dễ bằng ngón tay, chi tiết và nút thao tác trong cùng panel cuộn, đóng luôn thấy. Focus keyboard rõ ràng.
- Khung desktop và mobile có padding đủ nhưng không rườm rà. Mobile dùng vùng chạm đủ lớn, không đặt skill/menu trên vùng joystick. Cỡ tham chiếu 360/390/430 px và landscape. Không tạo chữ debug/performance thường trực trên playfield.
- Log/hint ngắn theo ngữ cảnh, có thể ẩn/thu nhỏ nơi không cần. Màn hình bản đồ giữ tọa độ gốc, tone chrome xám đồng bộ; không chỉnh địa lý để khớp họa tiết tạo ảnh.

## Asset runtime
- Atlas khung tạo bởi ImageGen lưu tại `art/source/ui-thuy-mac.png`, atlas joystick `art/source/ui-thuy-mac-joystick.png`; đế 112×112 và núm 56×56 alpha. PNG khung/slot/control nằm `web/assets/ui/thuy-mac/`. Manifest trong thư mục đó là nguồn kích thước, slice, alpha. Không ép góc viền kéo giãn; border-image 9-slice giữ nét mảnh, tránh lặp hoa văn.
- Icon kỹ năng/vật phẩm, nhân vật, NPC và môi trường từ atlas đã tạo của dự án; icon có thể tái dùng khi hợp palette. Mỗi asset mới ghi đường dẫn, kích cỡ, source, trạng thái alpha.
- Không dùng lại bộ khung Jade Lacquer dày viền vàng ở các màn mới. Archive v1.x chỉ để truy lịch sử, không dùng làm chuẩn.

## Nghiệm thu không mock
[x] Kiểm tra desktop và mobile mô phỏng 390 px trên bản Rust WASM thật; mở/đóng panel, chọn/dùng item, học/thi triển skill, map, save và reload. Các kích cỡ còn lại/thiết bị vật lý là bước kiểm tra mở rộng.  
[x] Desktop không joystick; mobile 390 px joystick không chồng skill, kiểm thử nhả dừng.  
[x] Số lượng item, state skill, progress và save lấy từ Rust thật. Save cũ được giữ; không dùng dữ liệu giả.  
[x] Kiểm thử Axum thật và WASM thật; giao diện chỉ là presentation, không thay đổi hitbox/tu vi/skill rule.  
[x] Ghi rõ giới hạn chưa được nghiệm thu (thiết bị thật, multiplayer, tải lớn) và không publish nếu lỗi chức năng.

Mọi thay đổi phong cách lớn phải được chủ dự án duyệt trước khi trở thành chuẩn.

**Asset dimensions:** panel 144×128 (4 px slice); slots 64×64; map frame 96×96 (4 px slice); buttons 96×30 (4 px slice); meter 128×14 (4 px slice); ink-paper 160×76. Joystick generated 112/56 px. Asset manifest includes SHA-256, source crop and format.

## Điều chỉnh đã duyệt (Alpha 0.4)
- Tham chiếu toàn cảnh mới: `art/reference/approved-demo-20261230.png`. Ưu tiên địa hình thật, portrait riêng, panel hành trang dạng dock có lưới/lọc/tìm kiếm và chi tiết. Khung nhân vật desktop 280px thay vì 367px; dùng portrait 55×67 hiển thị từ PNG 96×112. Không khôi phục header/footer.
- Minimap chiến thuật nhìn vùng quanh nhân vật (không nhồi cả Nhân Giới hoặc toàn plane), tối đa 680 px địa phương ngang, cùng tỷ lệ x/y; marker mũi tên hướng theo facing thật, tọa độ/đường/cầu/nhà và dữ liệu resident chunk thực. Không thêm request toàn-world, không bịa radar/vị trí quái. Bấm mở đại bản đồ trong game bằng dialog cùng origin, giữ vị trí nhân vật. Từ 0.16 thay bằng Hành trình trong Chân dung → Cài đặt (Nhiệm vụ, Nhật ký, Điều khiển), không nút riêng trên HUD.
- Giao diện chỉ hiển thị số liệu thực; không dùng ảnh minh họa 12/40 hay item mẫu làm dữ liệu. Không có chuyện bắt buộc.

### Alpha 0.4.1 – Bảng nhân vật qua avatar
- Chỉ một panel nhân vật với tab chung; desktop hành trang dock, mobile panel cuộn. Cài đặt hiển thị lưu riêng trong key `1w-ui-settings-v1` (tọa độ, label NPC/POI, mở nhật ký khi vào game), không đụng save Rust. Bản đồ vẫn mở trực tiếp từ minimap; 0.16 bỏ nút Trợ giúp/Nhiệm vụ trên HUD. Icon cài đặt từ atlas portrait/menu ImageGen đã duyệt.

### Alpha 0.4.2 – Gợi ý tương tác
- F / tên NPC hoặc địa điểm / hoạt động hiện dưới tên khu vực ở HUD trên cùng. Mobile đặt dưới cụm HUD, không che trận đánh ở giữa hay thanh kỹ năng. Chỉ hiện khi có mục tiêu trong tầm; thông báo hệ thống tránh chồng lên gợi ý.
- Mobile 0.16: một nút ngữ cảnh mang đúng tên thao tác/mục tiêu khi trong tầm, không nút Tương tác chung và không che kỹ năng. Toast có khoảng cách riêng.

## Thay đổi giao diện/nội thất 30-12-2026
Đợt thêm nhà/tầng, NPC tuổi/nghề, trạng thái tải vùng/minimap phải ghi visual design + asset manifest + screenshot QA cùng change set. Giữ palette/pixel pivot/HUD, tránh panel rời rạc; không bao outdoor seam bằng loading screen/popup. Exterior camera liên tục; interior/floor context gọn, M/joystick nhất quán. Chỉ trạng thái Rust xác thực; chưa tải dark hoặc dữ liệu thật, không art giả playable. Owner-approved deviation ghi decision/date và cập nhật guideline trước phát hành.

## Chu kỳ ngày/đêm (đề xuất bản tiếp theo 0.6.1)
- Giờ/ngày là `world_hour` / `world_day` do Rust cung cấp cùng NPC schedule, 10 giây thực/giờ trò chơi (240 giây/ngày trong Alpha). Không dùng thời gian máy người chơi, không reset khi qua vùng hay tầng; lưu/khôi phục theo engine.
- Ngoài trời: bình minh nâu hồng dịu, ngày sáng giữ palette pixel gốc, hoàng hôn đồng đất, đêm lam mực có thể nhìn đường. Blend theo mốc giờ, không chuyển filter đột ngột. Bóng đổ rất nhẹ là alpha của chính sprite ImageGen được chiếu từ pivot chân; không thêm art giả. Đèn lồng chỉ tăng sáng vào tối/đêm, đúng vị trí ngọn đèn của prop thật đang tải, không mọc đèn ngẫu nhiên. Trong nhà dùng ánh sáng ấm riêng, không chìm thành nền đen khi đêm.
- Lớp ánh sáng chỉ tác động Canvas game (world terrain/sprite); tên, skill effect, UI, HUD, minimap và vùng tải chưa hoàn tất vẫn rõ. Không thêm banner hoặc khung giờ lớn. Đồng hồ Ngày/giờ gọn ở góc trong minimap, không tăng chiều cao HUD.
- Kỹ thuật: mask camera-sized, hai kernel chiếu sáng có giới hạn, không allocate map lớn; dùng silhouette cache yếu từ ảnh đã tạo. Canvas gradient thực hiện illumination, không phải hình trang trí mới. Không đổi hitbox, NPC, tu vi, tài nguyên hay lịch.
- Chỉ xuất bản sau khi actual browser xem bình minh/ngày/chạng vạng/đêm, đèn thật bật/tắt, room không quá tối, HUD dễ nhìn và profile frame desktop/mobile; selector/test Rust không thay thế nghiệm thu hình.

## Chiến lợi phẩm / vật trữ / tiềm năng (candidate)
- Context tương tác trên HUD cũ: “Nhặt vật phẩm”/“Thu lấy nguyên liệu” và tên/số lượng thật, F/mobile nút tương tác chỉ khi server cho phép. Không tự nhặt. Art xác yêu thú/đồ rơi dùng ImageGen đã đăng ký; không tạo ô/mob/item giả.
- Avatar hub vẫn là nguồn Hành trang/Tu luyện/Kỹ năng. Vật trữ hiển thị dung lượng/nhận chủ thực; bỏ vật trữ xác nhận hai bước, last drop là vị trí lần cuối chứ không phải marker/recoverable chắc chắn. Tháo vũ khí chuyển tay không; Cước pháp dùng cả khi cầm vũ khí và tay không; Q chỉ hiện khi có vũ khí, joystick giữ nguyên; Kỹ năng hiển thị mastery/rank/cost thực, Tiềm năng cộng trong Tu luyện bằng số điểm Rust xác thực. Không thêm khung UI dày hoặc màu neon.

## Ngắm chiêu (candidate)
PC giữ dải phím kỹ năng và mobile đúng 7 mục tiêu/joystick; PC quickcast hoặc giữ phím theo cài đặt; mobile tap-auto hoặc hold-drag. Chỉ khi giữ/ngắm mới hiện vòng/sector từ range+padding/cone của Rust và nút Hủy khung Thủy Mặc; màu dịu, không thêm HUD rườm rà. Lock chỉ mục tiêu hợp lệ, dấu viền mảnh; không auto farm. Pointer IDs riêng biệt, hủy không tiêu hao; kiểm thử real WASM và browser actual, không gọi touch emulation là điện thoại thật.

## Bố cục điều khiển cảm ứng — Alpha 0.15 (vị trí giữ nguyên ở 0.16)
- PC giữ dải kỹ năng compact, WASD/chuột, Q/E/R/X, Space/Lướt, V/Ngự, 1/Hồi Xuân và không joystick. Mobile joystick bên trái; cụm ngón cái phải không khung nền lớn.
- **Một nút đánh thường tròn lớn neo góc dưới-phải** (72px dọc, 64px ngang), không đặt ở tâm một vòng cung đối xứng. Icon/tên vũ khí hiện tại hoặc Quyền pháp tay không từ State. Hai tiện ích sát đánh thường theo đường chéo: **Lướt dưới-trái** (dễ với ngón cái khi né), **Ngự/Xuống trên-phải**. Mặt nhìn thấy tròn 36px dọc/32px ngang, đúng 1/2 mặt đánh thường; mỗi nút vẫn có vùng chạm riêng 44×44 CSS px. Không xếp cùng hàng ngang hoặc xa đánh thường.
- **Bốn ô kỹ năng tạo cung ngoài ôm phía trái nút đánh**, từ dưới-trái lên trên-trái rồi đến ngay phía trên nút đánh: ô 1, 2, 3, 4. Không tạo cung U đối xứng hai bên; không chặn hai tiện ích chéo. Mỗi ô 48px dọc/44px ngang, thành 7 mục tiêu thật tổng cộng. Cước/Q/E/R/X chỉ xuất hiện theo cấu hình thực và điều kiện học/vũ khí; ô chưa dùng được để trống rõ ràng, mở Chân dung → Kỹ năng; không tự thay skill khác. Đổi trùng hai cấu hình thì đổi chỗ như cũ. Cấu hình UI lưu local, phím PC vẫn độc lập.
- Tất cả hit box ≥44 CSS px, khoảng cách không giao nhau, safe-area, không chồng joystick, tương tác, minimap, nhật ký, quick rail hoặc Hủy ngắm. Mặt tròn nhỏ không thu nhỏ hit box. Giữ icon và bề mặt Thủy Mặc, màu trung tính; không thêm viền hoa văn dày. Pointer capture, giữ/kéo-thả, thời gian hồi chiêu, quickcast, tầm thật và hủy chiêu không đổi.
- Tham chiếu ergonomics vị trí (không sao chép art, UI hoặc tài sản nhận diện): ảnh gameplay chính thức [Liên Quân](https://lienquan.garena.vn/chi-tiet-ban-cap-nhat-le-hoi-5v5-ngay-23-04-2025/) và [Tốc Chiến](https://wildrift.leagueoflegends.com/pl-pl/news/game-updates/badz-swoim-adc-jako-tristana/). Chỉ áp dụng cách bố trí ngón cái, giữ hoàn toàn art ImageGen Thủy Mặc và kỹ năng 1W.
- Bốn mặt tròn normal/active/disabled/empty là PNG ImageGen RGBA gốc 64×64, dùng icon thật ở giữa; viền than mảnh, ngắm/đang Ngự dùng mặt sáng nhẹ, không neon hoặc viền vàng. Nguồn `art/source/ui-skill-hub/skill-circle-sheet.png` và manifest `web/assets/ui/thuy-mac/skill-round-manifest.json`; kiểm tra crop/hash thật. Skill tab chỉ một khung ngoài tạo sẵn, hàng kỹ năng phẳng/dải phân cách mảnh; không khung lồng khung, PC giữ dải nút chữ nhật.
- QA trình duyệt `node tests/verify-mobile-combat-layout.mjs <actual isolated URL>` thử 320×568, 360×640, 390×780, 430×932, 568×320, 640×360, 780×390, 844×390 và PC; xác nhận neo góc dưới-phải, hai tiện ích chéo và đường kính nhìn thấy, 7 mục tiêu, 4 ô cung ngoài, nhãn vũ khí thật, không chồng nhau hoặc control khác. Root kiểm tra thực tế chạm, kéo/hủy, joystick đồng thời. Giả lập không phải thiết bị thật.
- Ngự / Xuống (V) follows actual traversal state. Mount ownership, realm, vendor/forge location, selection and affordable acquisition derive from `State.traversal`; no local mount toggle. Mounted combat actions disabled until actual dismount. A mounted player and ordinary player share actual movement and collision logic.
- Hồi Xuân is not a persistent combat button; retain Hành trang and PC 1. Right-side compact collapsed quick-items rail lists owned items explicitly advertised by `item_catalog.quick_action`. Currently only actual Hồi Xuân Đan supports quick use; future talismans or treasures must expose real authoritative actions before listing. Count is actual inventory; hide rail if no usable owned records. Disable if dead/mounted/pending. Native vertical scroll with one deliberate pointer-owned tap (≤8 px, ≤550 ms), scene/viewport guard and single commit; swipe/cancel/aim gestures never consume. Rail hides during aiming, journal and character panels to avoid interference.
- Validate with `tests/traversal-quick-tap-wasm.mjs` using actual Rust WASM, plus `tests/verify-mobile-combat-layout.mjs <isolated actual URL>` and actual browser emulated touch tap/swipe, joystick + aiming/cancel across rail. Do not claim device hardware multitouch from emulation.

### Xoay màn hình và toàn màn hình
- Canvas game theo kích thước viewport động và safe-area thiết bị; bố cục 7 nút combat và dải vật phẩm tự chuyển portrait/landscape, không ép hoặc khóa hướng máy.
- Resize/orientation/fullscreen change hủy ngắm đang giữ, hủy tap vật phẩm chưa hoàn thành, xóa joystick và phím di chuyển giữ; gửi input dừng nếu đang di chuyển. Không đổi tọa độ hay save nhân vật. Người chơi tiếp tục bằng lần chạm mới.
- Nút toàn màn hình nhanh 44×44 là nút duy nhất cạnh minimap (ngang ≤410px cao đặt sát trái đáy khung để không tăng chiều cao), cùng API chuẩn với Chân dung → Cài đặt → Toàn màn hình. Click thực vào/thoát, icon/nhãn đồng bộ trạng thái native; unsupported/từ chối báo lý do thật. Không tự ép fullscreen hoặc orientation lock; xoay viewport hủy aim/joystick/tap đang giữ.

- Touch portrait/landscape khi Chân dung đang mở: panel chiếm chiều cao an toàn thực tế (không chừa vùng combat dưới), chiều rộng tối đa 540px với safe gutters; HUD/cụm thao tác bị che tạm ẩn, đóng panel khôi phục. Bộ lọc/điều khiển tối thiểu 44 CSS px, toast nằm dưới. Desktop dock và logic gameplay giữ nguyên.


## Alpha 0.16 — HUD gọn và Lướt có tụ lực (chốt mới nhất)
- Không còn nút/khung HUD Nhật ký, Trợ giúp, Tương tác chung hay tên khu vực lặp. Chân dung → Cài đặt → Hành trình giữ ba trang Nhiệm vụ (tự chọn), Nhật ký thật và Điều khiển; H/L trên PC. Một nút ngữ cảnh có động từ + mục tiêu xuất hiện khi trong tầm và đủ điều kiện, chạm hoặc F thực hiện cùng thao tác; không lén chọn mục tiêu khác nếu nút lỗi thời.
- Minimap player-centered giữ backing 192×128, phủ khung 3:2 đủ chiều rộng và chiều cao ở mọi hướng, không cắt/letterbox; thu gọn cả card chứ không ép canvas. Tên, đồng hồ và tọa độ thật. Fullscreen duy nhất cạnh bản đồ: ngang thấp ≤410px đặt bên trái khung, đủ 44×44.
- Vị trí 7 nút 0.15 không đổi. Lướt hỗ trợ chạm-thả/giữ-thả bằng pointer độc lập joystick; giữ Space PC. Rust bắt đầu/tích lũy theo tick/thả/hủy; tap 60px/20 thể lực, tối đa sau 0.75 s 132px/36 thể lực (vẫn kiểm va chạm và đủ tài nguyên), hồi 0.8→1.3 s. Meter dùng art Thủy Mặc hiện thời và giá trị thật. Hủy khi rời focus/viewport/scene thực, Escape, mở bảng/bản đồ, mất pointer, chết/ngự; không tiêu hao khi hủy; không lưu trạng thái tụ lực, lưu vị trí/thể lực khi lướt thành công. Không giả định điện thoại vật lý đã kiểm thử đồng thời hai ngón. Xem DASH_CHARGE.md và HUD_SIMPLIFICATION.md.

### Joystick cảm ứng nổi (0.17.1 candidate)

Giữ giao diện joystick đã duyệt, nhưng cho phép chạm kéo linh hoạt ở vùng dưới-trái 1/4 màn hình. Tâm và toàn bộ đế ở trong vùng an toàn, không che nút điều khiển; pointer riêng với nút Lướt. Thả/hủy trả về tâm mặc định. Không thêm lớp hit-target che bản đồ hoặc nút. PC vẫn ẩn joystick, WASD. Chi tiết và QA trong `FLOATING_JOYSTICK.md`.

### Hồi chiêu trên nút (0.17.2 candidate)
Mặt nút Thủy Mặc hiện phủ mực dạng quạt theo thời gian còn lại thật; số giữa nút, tên/kbd rõ trên lớp phủ, không thanh/nhãn nổi. Nút utilities vẫn giữ hitbox44px và overlay đúng mặt art32/36px. Lướt tụ lực vẫn riêng meter, không phải hồi chiêu. Nút chưa học/mounted/thiếu tài nguyên không giả thời gian hồi.

### Diện mạo (0.20 candidate)
Avatar → Cài đặt → Diện mạo. Một bảng phụ có chân dung pixel và thân xem thử, lựa chọn tóc/y phục/tuổi kiểu hoàn chỉnh, lọc giới/tuổi có thật, nút áp dụng xác nhận Rust. Không trộn art chưa có đủ pose, không thêm nút HUD/tăng kích thước tab. Asset Thủy Mặc và bố cục thoại hiện tại giữ nguyên.

- Khi giữ ngắm kỹ năng, chỉ hiện ký hiệu × nhỏ (24×24 CSS px, viền mảnh xám mực), không ô chữ Hủy lớn. Vùng kéo-thả hủy vô hình vẫn 64×48 trên cảm ứng, 64×44 PC, không giảm dung sai hoặc thay đổi vị trí; màu nhấn nhẹ chỉ khi con trỏ ở vùng hủy. Ẩn ngay khi kết thúc ngắm, nhả trong vùng hủy không tiêu hao.

### Lướt ba thao tác (0.20 candidate)
Vẫn một nút Lướt/Space, một hồi chiêu thật. Khi chạm nhanh lần đầu, chỉ nháy gợi ý ×2 ngắn trong cửa sổ .18s; chưa giả di chuyển/hồi chiêu. Giữ hiển thị meter thật tới 132px, chạm hai lần tạo một hiệu ứng thật tại vị trí xuất phát/đích và bóng ảnh đúng diện mạo. Không thêm nút, không đổi hitbox hoặc joystick.
