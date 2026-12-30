# Alpha v0.2 — Thanh Khê Thôn và Ngoại Vực

## Phát triển theo giai đoạn

- **A0 — nền tảng**: Rust + TypeScript, cấu hình map từ JSON, phiên bản địa lý ổn định, sprite và tile pixel, server giữ quyền xác thực hành động.
- **A1 — vòng chơi**: WASD, camera, HUD và thanh kỹ năng; combat có linh lực/cooldown/thể lực; tu vi độc lập mastery; hấp thu linh khí, đột phá; nghề thu thập/luyện đan/luyện khí/trader; save local. Đây là nội dung được dựng trong alpha hiện tại.
- **A2 — đồ họa và trải nghiệm**: sau duyệt alpha, bổ sung sprite attack, bế quan ngồi thiền, NPC lịch sinh hoạt, shader nhẹ hiệu ứng ngũ hành, tile autotile, trang bị nhân vật, giao diện thiết bị/công pháp sâu hơn, map ngoại ô. Không chỉ mở rộng số lượng asset; giữ quy chuẩn pivot/collision.
- **A3 — hệ thống sandbox sâu**: tạo linh căn/thiên phú và nhiều nhân vật, kỹ năng versioned, sáng tạo công pháp và truyền thừa, crafting modular, kinh tế ledger, xác thực/nhân vật riêng, WebSocket & multi-zone.
- **A4 — xã hội và thế giới lâu dài**: tông môn, cửa hàng do người chơi mở, quan hệ, trùng sinh/đoạt xá với điều kiện cảnh giới, quản lý lãnh thổ, ngự khí/ngự kiếm/ngự không theo địa hình và cảnh giới. Mở thêm vùng theo tọa độ macro đã duyệt.

## Bài kiểm thử đã hoàn thành trước khi đóng gói

- Rust unit: 7 assertions/test cases: tu luyện tách khỏi chiến đấu, va chạm, đủ điều kiện đột phá, công thức chế tạo và phạm vi NPC, chống thu thập lại khi chưa hồi, vận tốc/timeout input, vòng lưu và phục hồi nhân vật.
- HTTP thật trên máy dot với save test riêng: di chuyển từ 519 đến 735.2, dùng Q tăng thuần thục nhưng tu vi giữ nguyên, vận công tích tu vi, đột phá không đủ bị từ chối, xác nhận file save được tạo.
- Browser desktop: mở game thấy server Rust kết nối; giữ phím D, vị trí 519→694; hướng chuột vào mộc nhân và bấm Q, chỉ số mastery 0→3, tu vi 0/40; mở bảng tu luyện, vận công đủ 40, bấm đột phá thành Luyện Khí, thanh tu vi mới 0/120. Đã kiểm tra camera, HUD, bảng kỹ năng và công pháp. Sau thay asset nhà/cây/giếng/đèn/mộc nhân, mở lại game thấy vị trí và cảnh giới được khôi phục, kiểm tra panel hành trang và nút Lưu. Chạy lại Rust tests, TypeScript build và HTTP smoke (519→739.8) đều đạt.
- Cần thêm kiểm thử mobile thật, nhiều người chơi, mạng yếu, reconnect, asset chuyển động đầy đủ và cân bằng. Không tuyên bố các phần chưa làm là hoàn tất.

## Quyết định kỹ thuật còn mở

Backend hiện một phiên người chơi local, game simulation 20Hz; client gửi intent bằng HTTP cho alpha. Khi mở multiplayer sẽ tách account/session và WebSocket thay thế polling. Các action chế tạo đang đồng bộ cơ bản, cần chuyển thành recipe versioning và jobs trong giai đoạn sandbox sâu. Dữ liệu save v0.2 lưu nhân vật, world_id, trạng thái yêu thú và cooldown tài nguyên từng zone; save cũ mặc định Thanh Khê Thôn. Chưa triển khai hệ đoạt xá/trùng sinh thật; nút hồi sinh chỉ dùng để không khóa prototype khi bị chết.

## Alpha 0.2 — Swarm mở rộng thế giới

- Hai map dữ liệu thật, lối đi hai chiều, va chạm theo Rust, khu vực giữ nguyên trạng thái xuyên qua cổng; không reset quái/tài nguyên để farm.
- Cổng Đông Thanh Khê Thôn dẫn tới Thanh Khê Ngoại Vực (1280×832), vị trí macro [6360,4100]. Tại Ngoại Vực có thảo dược, linh khoáng, hai Sơn Trư, đài tu luyện và đường trở về.
- Phạm vi hiện tại: single-player; Rust native hoặc Rust WASM chạy trực tiếp trong trình duyệt. Chưa có multiplayer, kinh tế liên người chơi hoặc chiến đấu đồng bộ qua mạng.

### Kết quả nghiệm thu thực tế
- Native Rust: 11/11 unit tests; HTTP E2E chạy Axum thật, tạo file save riêng, restart và kiểm tra tiến độ; qua cổng, thu thảo, cooldown qua map, vận công, đánh Sơn Trư, chiến lợi phẩm và trở về làng đều đạt.
- WebAssembly: E2E cùng engine Rust biên dịch thật; XP kiếm 0→9, tu vi 7.20 giữ nguyên sau khi hạ Sơn Trư; save/restore đạt. Save tạo từ WASM phiên bản cũ mở được trên phiên bản mới, giữ cảnh giới Luyện Khí, XP, tọa độ và hành trang.
- Browser desktop: WASD từ (731,359) đi đến (979,281), F sang Ngoại Vực (72,416), reload giữ zone, trở về thôn (955,281), giữ 30/40 tu vi. Mobile joystick đã kiểm thử trên phiên bản trước; chưa chạy trên thiết bị Android vật lý.

## Staging Alpha 0.3 — lõi Rust tích hợp

- Ghép NPC tự vận hành, vũ khí/kỹ năng/nghề không khóa class và candidate Thanh Khê Thôn 10 nhà trong cùng một build. Làng an toàn: chỉ còn mộc nhân; Sơn Trư ở Ngoại Vực. Hai cầu, spawn, cổng và tọa độ macro không đổi.
- Kiểm thử bằng Rust/Axum và WebAssembly thật, không dùng dữ liệu mock hoặc lưu nhân vật tự dựng. Hai WASM hiện vật triển khai trước đó (v2 và Alpha 0.2) tự tạo dữ liệu bằng lệnh chơi thật rồi nạp vào build tích hợp.
- Kết quả lõi: 18 Rust tests; WASM zone roundtrip/loot/tu vi giữ nguyên khi chiến đấu; 4 loại vũ khí, 2 kỹ năng học, chi phí, cooldown, mastery và reload; NPC tự di chuyển qua 11 trạng thái hoạt động trong một ngày; migration giữ nhân vật và trang bị. Kiểm tra riêng bố cục làng: vị trí save cũ bị footprint mới chặn tự về spawn an toàn, tài sản giữ nguyên, boar trong save cũ không tái sinh; qua cầu bắc, hái thảo bờ tây, cooldown hoạt động.
- Phạm vi tích hợp lõi nêu trên không bao gồm UI; kết quả browser tích hợp tiếp theo được ghi bên dưới. Không triển khai đè bản đang chạy.
- Axum native thật: 2 E2E suites đạt. Qua cổng hai chiều, save/restart giữ tiến độ và cooldown, hạ Sơn Trư tăng XP kiếm 0→9 mà tu vi vẫn 7.21. NPC tự đi khi người chơi đứng yên và khôi phục sau restart (đồng hồ khoảng 06:12).


### Staging Alpha 0.3 — Web client và kiểm thử trình duyệt thật

- Hành trang có ô vật phẩm theo số lượng sở hữu thật, lựa chọn bằng chuột/cảm ứng hoặc bàn phím, chi tiết, trang bị và dùng đan; chỉ gửi lệnh Rust hợp lệ. Mục trang bị hiển thị vũ khí hiện tại. Kỹ năng thường và Q đổi theo vũ khí, kỹ năng R/X học bằng linh thạch, chỉ số thuần thục và nghề lấy từ trạng thái Rust. Không có hành động giả.
- NPC thật từ `State.npcs`: vị trí/lịch hoạt động/đối thoại do Rust quyết định. Atlas PNG tạo bằng AI, 3 hàng vai trò × 4 hướng, không phải walk-cycle nhiều frame. Hiệu ứng từ hai dải PNG AI, 4 frame mỗi dải, chuyển động theo TTL/hướng/phạm vi Rust. Đao/quạt/ấn dùng chung clip linh khí hướng trong staging; chưa có animation nhân vật/tay vũ khí riêng hoàn chỉnh. Bố cục chỉ dùng bộ Jade Lacquer hiện có, chờ duyệt phong cách HUD mới.
- Tối ưu viewport: crop nền, chỉ sort/render vật thể trong vùng nhìn có vùng đệm, cache nền minimap, cập nhật DOM khi giá trị thay đổi, đo FPS thật. Không thay đổi quy tắc simulation. Không bật lại header/footer/hướng dẫn thường trực; nút bản đồ và lưu đặt trong minimap.
- TypeScript build đạt. Manifests alpha/PNG được kiểm tra kích thước thực tế. Native HTTP phục vụ đúng index, game.js, 2 clip hiệu ứng, NPC atlas và 4 icon vũ khí (HTTP 200); trạng thái mới có 4 NPC trong thôn, trang bị kiếm, q/e đã học. WASM thực trên hai binary cũ/mới kiểm tra migration, thu quặng/chế tạo/trang bị 4 vũ khí và học 2 kỹ năng đạt; không dùng mock.
- **Desktop (native Rust/Axum chạy thật qua preview dev, save riêng mới):** WASD y359→433, x519→496; thấy sprite Hàn Du thật và trạng thái tu luyện chuyển đến chợ, F trả lời "Hàn Du đang đến chợ. Thể lực 52/100." Chọn/dùng Hồi Xuân Đan trong hành trang làm số lượng 1→0 và nhật ký thật. Học R từ bảng kỹ năng: linh thạch 12→10, R mở khóa; thi triển thấy vòng linh khí PNG, linh lực 100→78, hồi chiêu 6.0s. Đến linh khoáng bằng WASD, thu 2 lần sau chu kỳ hồi tài nguyên 18s: quặng 2, Khai khoáng 2. Đi đến Luyện Khí Phường, chế Trảm Phong Đao: quặng 2→0, Luyện khí 3, vũ khí vào túi, trang bị làm đổi thanh kỹ năng thành Đao pháp/Đao khí. Q vào mộc nhân hiện sát thương 34, linh lực 100→87, hồi chiêu 1.4s; thuần thục vũ khí và Q cùng 3, tu vi vẫn 0/40.
- **Mobile mô phỏng 390×780 (cùng native engine với save test riêng):** joystick xuất hiện và ẩn trên desktop; giữ sang phải 980ms, vị trí (731,271)→(823,274), nhả và vị trí giữ nguyên khi mở túi. 7 nút kỹ năng, menu và joystick không chồng vùng chạm trong khung đã kiểm thử. Chọn kiếm trong túi tự cuộn tới chi tiết, trang bị thật (đao→kiếm), thanh kỹ năng đổi lại Kiếm pháp/Kiếm khí. Sau tải lại, dữ liệu đang chạy vẫn giữ vị trí/trang bị/linh thạch. Nút đóng sticky thấy được khi cuộn panel; nút Lưu xác nhận lưu trên máy chủ. Một mẫu đo FPS tại khung này là 59, 41 sprite trong vùng nhìn; số liệu không phải benchmark toàn bộ thiết bị. Không có lỗi/cảnh báo game trên localhost trong console đã đọc (tiện ích trình duyệt có lỗi metadata riêng).
- Sửa lỗi QA: nhật ký loại `item` không dùng nhầm CSS ô đồ; chữ trạng thái kỹ năng khóa rõ hơn; ô vật phẩm có đủ chỗ cho tên và trạng thái trang bị; nút đóng panel luôn thấy khi cuộn. QA wrapper tạm đã xóa, preview đã dừng.
- **Giới hạn:** chưa thử Android/iOS vật lý, mạng thật, multiplayer, hoặc browser WASM của build tích hợp này; chỉ kiểm thử browser native và trực tiếp WASM E2E riêng. Chưa duyệt thiết kế HUD mới và chưa xuất bản Alpha 0.3.

### Alpha 0.3 – giao diện Thủy Mặc (đã duyệt)
- Chủ dự án chọn concept C. Tạo atlas ImageGen 8 khung/slot/nút/meter + 2 PNG joystick; viền mảnh graphite, không viền vàng dày, không header/footer/dòng hướng dẫn cố định. Cụm nhân vật + tu vi, minimap/map/lưu, action belt và menu liền khối. Hành trang lưới + chi tiết theo item thực, không có nút giả. Label trên map tránh chồng nhau.
- Bản browser **WASM thật** từ site preview: save alpha trước load đúng Phàm nhân 30/40 tu vi, tọa độ (731,359). Chọn Hồi Xuân Đan trong túi, dùng 1→0, nhật ký cập nhật; học Linh Chấn linh thạch 12→10; thi triển Linh Chấn hiện vòng effect PNG, linh lực 100→78, cooldown 5.9s. Save xác nhận; load lại trong viewport mobile giữ skill, đan 0, linh thạch 10, tu vi 30/40.
- Mobile mô phỏng 390×780 dùng joystick Thủy Mặc mới: giữ phải 1000ms (731,359)→(823,359), nhả position giữ nguyên khi mở hành trang. Nút Đóng thấy và chạy, item/chi tiết đúng dữ liệu, joystick và cụm 7 kỹ năng/menu không chồng lên nhau. Desktop ẩn joystick.
- Đại bản đồ dùng cùng skin, giữ dữ liệu chuẩn và họa tiết ImageGen; 11760 phép đổi tọa độ xác thực, trình duyệt chọn Ngoại Vực định vị 1200% tại X6360/Y4100.
- Chưa test trên Android/iOS vật lý hoặc multiplayer. Giới hạn NPC: mô phỏng tự hành theo lịch, năng lượng và pathfinding, không phải LLM.


## Alpha 0.4 — theo ảnh duyệt của chủ dự án
- Cảnh làng thật: 4 texture generated (cỏ, đất, đá, nước) và 3 sprite địa hình (đá, bờ, thác). Tinh chỉnh hình dáng đường/làng, 10 công trình cũ, tọa độ POI/cổng/spawn/đại bản đồ không đổi. Lõi Rust kiểm tra va chạm; không dùng ảnh nền toàn màn hình thay thế gameplay.
- UI: ảnh portrait riêng, biểu tượng menu mới, HUD nhân vật giảm desktop 367→280px theo phản hồi; túi đồ dock khi desktop, thu gọn mobile; 4 nhóm lọc và tìm không dấu, chỉ hiện item/số lượng thật. Nhật ký dưới minimap có nút ẩn/hiện; Trợ giúp gồm điều khiển và nhiệm vụ NPC. Không có cốt truyện bắt buộc.
- Map: lazy iframe mở trong dialog trò chơi, M/nhấn minimap; đóng và giữ vị trí. Nhà nước bản đồ canonical 12000×8000 không đổi.
- VFX: đòn kiếm thường dùng PNG ImageGen 4 cel, xoay theo hướng đánh, thời gian sống Rust 0.22s và tầm 48, tốn 4 linh lực; kỹ năng khác giữ nguyên.
- Hai optional NPC quests do Mộc Nhi/Châu Sơn thực hiện; điều kiện đứng gần NPC thật, trừ đúng 2 vật liệu thật và +8/+10 linh thạch một lần, persistence save cũ.
### Kiểm thử thực tế
- Native Rust 19/19 cho phiên bản có nhiệm vụ; kiểm thử Axum thật đầy đủ giao/nhận Mộc Nhi, từ chối khi xa/thiếu item, thu vật liệu, thưởng một lần và process restart. Compiled WASM E2E cả 2 nhiệm vụ, save từ WASM cũ, trạng thái qua zone/reload và từ chối duplicate. Các suite zone, combat, village, NPC và legacy trên terrain build cũng đạt.
- Browser thực WASM: mở và đóng nhật ký dưới minimap; bảng Trợ giúp hiển thị 2 nhiệm vụ thật và nút nhận vô hiệu khi xa. Map mở trong cùng tab, zoom 100→140%, định vị Ngoại Vực 1200% (X6360,Y4100), đóng giữ (519,359). Đòn kiếm thường thực tế tiêu 4 linh lực; asset riêng 4 frame kiểm tra alpha, test Rust xác nhận sát thương 15/tu vi không đổi. Desktop HUD thu 280px quan sát được.
- Mobile mô phỏng 390×780: joystick, menu không chồng vùng; nhật ký bật/tắt; map phủ tràn màn hình, nút đóng rõ, đóng giữ (519,359), di chuyển joystick 650ms → (579,359). Không dùng mock API; file QA riêng và key lưu riêng, không đóng gói vào bản live.
- Chưa kiểm thử Android/iOS vật lý, multiplayer/LLM NPC, chưa có hệ thống nhiệm vụ đa bước, chưa tạo animation thân nhân vật vung kiếm riêng.

### Alpha 0.4.1 – gộp nhân vật vào avatar và debug
- Avatar là nút truy cập 5 tab Tu luyện, Hành trang, Kỹ năng, Nghề nghiệp, Cài đặt. Phím C/B/K/J vẫn mở trực tiếp. Chỉ skills chiến đấu/né/đan nhanh trên belt dưới.
- Cài đặt hiển thị lưu riêng trên trình duyệt; không ảnh hưởng tiến độ. Browser WASM thật desktop kiểm tra avatar mở 5 tab, phím B mở túi, tắt tọa độ và reload vẫn ẩn rồi bật lại. Mobile mô phỏng 390×780 mở avatar/túi bằng chạm, chọn Hồi Xuân Đan và dùng thật số lượng 1→0. Không thay luật Rust.

### Alpha 0.4.2 – Gợi ý tương tác
- Chuyển panel ngữ cảnh NPC/địa điểm lên vùng HUD trên cùng. Không đổi cơ chế chọn mục tiêu, F, nút tương tác mobile, save hoặc lõi Rust.

### Alpha 0.4.3 – Bố cục gợi ý mobile
- QA browser thật: desktop hiện đúng dưới tên thôn; mobile 390×780 đặt dưới Nhật ký/Trợ giúp, tránh che nút. Thử Tương tác tại Linh Khê Đài và tu vi tăng thật.

### Alpha 0.5.0 – Nền tảng địa lý và đại bản đồ tải tile
- Catalog địa lý chung cho Rust và atlas; giữ nguyên tọa độ và 2 zone hoạt động, không thay bố cục làng.
- Camera xử lý focus, wheel/pan/pinch math, giới hạn và resize bằng phép tọa độ duy nhất. Atlas 3 mức tile (126 tile), chỉ tải tile đang nhìn; zoom sâu hơn dữ liệu khảo sát chuyển vector thật, không phóng noise.
- QA thực: 7 catalog, 19 Rust, 11.760 phép tọa độ, 4.634 camera, 126 hash tile/217 đường nối/17.824 điểm địa lý, WASM thực và save migration; browser desktop 6 tile ở toàn cảnh, 16 ở zoom trung gian, 0 lỗi; wheel, kéo, tìm không dấu, focus hai địa danh, overlay và đóng giữ vị trí; mobile 390px focus 1.959% không vỡ texture. Chưa thử multi-touch trên thiết bị vật lý, chưa đo FPS production.
- Quy hoạch mới Thanh Khê Thôn, art môi trường và streaming gameplay theo chunk đang phát triển riêng; chưa triển khai runtime chunk unload.

### Candidate sau Alpha 0.5.0 — master plan + gameplay chunk streaming + đời sống làng
- Master plan materialize thật: 10 district, 19 road, 12 lot, 10 nhà, 69 props, nguồn nước/ruộng/vườn/cầu generated art; native/WASM regression và browser integration candidate qua theo báo cáo tích hợp, chưa publish. Alpha 0.5.0 đang live.
- Client streaming thật: manifest/hash/halo+prefetch/LRU chunk, không /api/world; HTTP + WASM test viewport hẹp field 2/6 chunks, 14 request/190.772 bytes cả route/cold reload, peak4 resident/2 visible test cap4, 2 evictions; 29.856 static comparisons. Rust vẫn giữ vùng state/definitions; chưa server cold unload hoặc FPS production.
- Candidate đời sống NPC và nội thất riêng đang làm: 8 cư dân làng đủ nhóm tuổi/household/job, grain→meal ledger; trà quán/nhà khách, stairs và nghỉ timed HP/Qi. Xem [Village Life](VILLAGE_LIFE_SPEC.md), không coi đã release.
- **Owner feedback mới nhất:** bỏ jump map, F qua cổng ngoại cảnh, màn hình loading/teleport. Đi thôn ↔ field liên tục WASD/joystick. [Seamless Exterior](SEAMLESS_EXTERIOR_SPEC.md) là gate mới: exterior global world-px, per-zone offsets, Rust seam + render đồng thời, camera không reset. Interior/tầng/bí cảnh riêng. Chưa release candidate tới khi QA đạt.

- Visual integration QA reported by root: walk exterior x978→1079→973 (same camera, both zones visible, chunkMissing=0), real interior door/stairs/return; NPC appearance assets loaded with none missing. Follow-up candidate polish hides legacy duplicate field return arch and uses blended authored vertical aperture without inventing terrain, caps interior zoom, filters interior catalog entries from macro atlas. Source/atlas regenerated from actual six-zone catalog with 2 macro playable markers, exact 11,760 coordinate/4,634 camera and LOD tests passed. Re-test polished rendering in desktop/mobile actual browser before release; no production FPS/mobile physical claim.

### Alpha 0.6.0 – Thanh Khê Thôn có đời sống, streaming và ngoại cảnh liền mạch
- Bố cục sửa theo quy hoạch đã thảo luận: chợ, ruộng/dược viên, xóm nhà, lò, võ trường và đài tu luyện; nhà/cây/ruộng/đường và collider cùng dữ liệu tọa độ, 12 asset village nguyên gốc.
- 8 cư dân làng bằng 4 hộ; tuổi/tác vụ/nhu cầu dựa Rust. Trẻ nhỏ học/chơi, em bé phụ thuộc người bế, trưởng thành nghề nông/nấu/hái dược/gác, thiếu niên học nghề, người già sinh hoạt phù hợp. Vòng thực phẩm thóc→chợ→nấu→bữa ăn có ledger, không bịa sản lượng. Nghề rèn/bán hàng đã có dịch vụ, vòng kinh tế NPC mới tập trung thực phẩm (không tuyên bố mọi nghề vận hành).
- 9 atlas NPC, 14 ảnh nguồn ImageGen, 272 pose đã đối chiếu, 179 chuỗi. Animation chọn theo actual movement/task, không kích hoạt nhảy/chạy khi AI không thực hiện. Đầy đủ sprite age riêng và em bé chỉ hiện tại người chăm.
- Trà quán 3 tầng và một nhà khách có cửa, cầu thang, nghỉ hồi HP/Qi không tăng tu vi, lưu đúng tầng; các nhà còn lại chưa mở interior. 16 sprite nội thất nguồn generated.
- 14 chunk thuộc 6 local scene, gồm 2 zone ngoài trời cùng một plane và 4 floor interior riêng. Client không lấy full zone API, tải theo camera và prefetch, LRU; Rust vẫn giữ toàn bộ 6 vùng để mô phỏng, chưa phải server streaming scalable. Ngoại cảnh dùng cùng terrain theo global origin, đi thẳng qua cổng, không teleport/nhấn F; chỉ chuyển scene hợp lý khi qua cửa nội thất. Cross-zone combat chưa triển khai.
- Kiểm thử Rust 24/24; catalog, manifest, WASM thật với save cũ, cửa/cầu thang/tầng/giao dịch/giường nghỉ, hai chiều đi bộ seam, NPC công việc và bảo toàn kinh tế; atlas 11.760 tọa độ + 4.634 camera + 42.040 aperture checks; kiểm tra tài nguyên thật.
- Browser thực: desktop tọa độ global x978→1079→973, cùng 2 zone tại camera, 0 chunk thiếu; mobile 390×780 joystick x973→1038, vẫn 4 chunk resident, không lấy thêm dữ liệu ở ngay seam. Đã xem cổng gọn, không label/cổng trùng, đại bản đồ chỉ 2 địa danh ngoài trời, NPC sprite đã tải. Chưa thử thiết bị vật lý, mạng chậm thực hoặc đo production FPS. Không dùng mock.

### Alpha 0.6.1 – Làng V2, sinh cảnh tài nguyên và động tác vung kiếm
- Cụm nhà và sân có ngõ chia sẻ; chợ bám tuyến đường, giếng lệch trục, ruộng/dược viên/gò khoáng bám công năng. 24 tuyến đường, 32 anchor NPC kiểm bằng collider thật.
- Khai báo habitat cho 5 POI tài nguyên, xác thực trong Rust và compiler: dược viên, cây/rừng ẩm, bờ suối, gò đá; quy tắc lô và vị trí thu hoạch khớp asset/POI. Giữ nguyên macro, gate seam, nhà/tầng, ID quest và cooldown.
- Sửa kiểm tra đoạn đường NPC: giao AABB/circle chính xác, bước kiểm tra 0.5px bổ sung; audit 20Hz 9.600 tick hai ngày và reload, 0 mẫu blocked. Không thay bằng teleport.
- Vân Du: 16 cel ImageGen thân đánh kiếm, 4 hướng × 4 tư thế, fixed feet. Dùng cùng event Rust/TTL với hiệu ứng vung kiếm, không thay sát thương/cooldown/tu vi/lõi chiến đấu. Bản vá có diagnostics không hiện UI.
- Actual Rust 25/25, WASM real: cả 4 hướng, đúng 4 frame, cooldown từ chối, Q tách riêng; 2 ngày kinh tế và save; nghề/quest/interior/seam/migration/sword regressions. Browser desktop game vẽ đủ 4 khung hướng phải và trái, Q không đổi ID strike; mobile 390px joystick + strike hướng xuống đủ 4 frame, dữ liệu NPC/chunk không thiếu. Không phải thiết bị vật lý, chưa đo production FPS.

### Alpha 0.7.0 – Hoàn thiện lát cắt làng, ngoại vực và ngày đêm
- 10 công trình có thể vào qua cửa thật; trà quán ba tầng, tổng 14 scene (2 ngoài trời nối liền và 12 nội thất). Cửa, đồ đạc, giường, dịch vụ và vị trí lưu do Rust xác thực. Nhà trong bản thử nghiệm chưa khóa quyền sở hữu.
- 8 cư dân thật có nhà, giờ làm, đi qua cửa và quay về nghỉ; trẻ sơ sinh đi cùng người chăm, không nhân đôi NPC. Thêm vòng dược liệu → chế thuốc → dùng thuốc, có tồn kho hữu hạn. Không tuyên bố mọi nghề đã có kinh tế đầy đủ.
- Ngoại vực: 16 habitat, đồng cỏ, rừng, lối đi, hai cầu, 6 điểm tài nguyên thật và 2 lợn rừng; địa hình cùng vị trí quy hoạch, không chuyển cảnh khi qua biên ngoài trời. 22 chunk tải theo camera; server vẫn mô phỏng cả vùng. Chi tiết cao độ/đường macro chưa khảo sát không tự bịa.
- Đồng hồ Rust (4 phút thực/ngày Alpha), màu sáng bình minh/ban ngày/hoàng hôn/đêm, bóng và đèn từ vật thể thật, nội thất ánh sáng riêng; HUD không bị tối.
- Kiểm thử thực tế: Rust 26/26; WASM E2E 10 cửa/12 tầng, chuyển cảnh, lưu cũ, 2 ngày kinh tế (0 mẫu bị kẹt), 46.300 kiểm tra halo/chunk, 2 lần qua nửa đêm. Browser desktop đi từ thôn sang ngoại vực qua cầu (0 chunk thiếu), đêm 9 đèn, nhà dân mở vào nội thất; mobile 390×780 hồi sinh, joystick và NPC bế em, không dùng mock. Chưa đo thiết bị vật lý; combat/storage/loot và PvP chưa thuộc bản này.

### Alpha 0.8.0 – Vòng chơi chiến đấu, thu hoạch xác, trữ vật và tiềm năng
- Đòn thường theo vũ khí, tháo vũ khí để đấm tay không, chuột phải/cước pháp dùng được cả khi cầm vũ khí, Space lướt 38px có va chạm và khoảng né 0,18s. Animation ImageGen 4 hướng × 4 pose cho đấm/đá/lướt, 3 hiệu ứng va chạm, cùng event authoritative.
- Quái nhặt vật phẩm ở đất và giữ payload thật; khi chết rơi đúng linh thạch/trang bị đã mang, không tự cộng vào túi, xác thu hoạch riêng một lần. Sơn Trư phàm rơi thịt/nanh/xương; không có Yêu đan nếu không phải yêu thú hợp lệ. Hình nhân không rơi loot. Người chơi giết quái không tăng tu vi; kỹ năng thuần thục theo hành động thật.
- Pháp khí trữ vật: túi 24, nhẫn 96, không gian 256 đơn vị. Túi/nhẫn chưa nhận chủ rơi nguyên payload khi chết PvE; quái có thể nhặt đúng vật trữ và người chơi thu hồi. Không gian đã nhận chủ giữ đồ. Bảo hộ trang bị đang sử dụng, kiếm khởi đầu và vật phẩm nhiệm vụ riêng; rơi/truy xuất nguyên tử, chống nhặt trùng, migration save cũ không mất vật phẩm. Không phải PvP multiplayer.
- 5 điểm tiềm năng mỗi đột phá, phân vào thể chất, sức mạnh, thân pháp, linh lực, ngộ tính; giới hạn và công thức thật do Rust, tu vi vẫn do vận công. Thuần thục tách theo vũ khí/kỹ năng, không khóa nghề/class.
- Minimap chỉ còn click trực tiếp để mở đại bản đồ, không nút Bản đồ/Lưu trùng; lưu thủ công Avatar > Cài đặt, giữ auto-save. Bản đồ tổng vẫn đúng anchor; cảnh quan đất đai còn cần tinh chỉnh tự nhiên trong milestone tiếp theo.
- Native Rust 40/40. Real WASM c1fca6e26878011f8e89ce8ce0118e9b2007ceccad2bbe3c9645e92aed5493c1: loot/gear identity, scavenge, corpse, expiry, no tu vi, storage bound/unbound/death/capacity/migration/reclaim, potential CAS/caps, mastery, old real save, day/night, NPC, doors, seam/chunks đều được kiểm thử. Browser: desktop đánh/đá 4 frame, damage cước 12/9 stamina, lướt 38px, rơi/nhặt lại túi và Hồi Xuân Đan, nhặt loot và xác; mobile mô phỏng 390×780 8 slot, joystick +9px và lướt +38px; click minimap mở atlas cùng trang, đóng giữ tọa độ và Cài đặt lưu thành công. Không mock; chưa phải MMO, chưa đo mobile vật lý.
- Tiêu chuẩn nghiệm thu dài hạn: docs/PRODUCTION_QUALITY_GATE.md.
- Gate tích hợp cuối: 34 bộ E2E/hồi quy actual native HTTP/WASM/data/client đều đạt; bao gồm nhiệm vụ NPC thật di chuyển, hai lần thu dược thật, thưởng một lần và restart native; 40/40 Rust. WASM rebuild cuối có SHA trùng. Mỗi lần publish kiểm lại bản lưu, không dùng save/fixture QA trên live.

### Alpha 0.9.0 – Cảnh quan tự nhiên và đại bản đồ Master Geography V2
- Thanh Khê Thôn: 37 mảng đất hữu cơ, 42 props vườn/cây/bờ đất; giữ 10 cửa, 24 đường và toàn bộ anchor địa hình, NPC, vật phẩm. Ngoại Vực: 11 đường có tim tuyến được tác giả hóa, 236 props, thêm 37 collider cây/đá hợp lý; 6 tài nguyên, 2 quái, cầu/suối và lối nối giữ nguyên. NPC ưu tiên đường thật, không thay tốc độ/teleport hay tự tạo tài nguyên.
- Bốn texture ImageGen mới cho cỏ/đồng ẩm/rừng/đất mòn; hòa trộn mask theo tọa độ global, đất/đá viền mềm, không đổi luật va chạm. Kiểm thử thực tế Canvas2D 7,143,424 RGBA exact whole/chunk, 2,061,824 mẫu alpha toàn cục và 49,336 halo equivalence. Bờ x1023/1024 cùng phase, sai khác tối đa 1 kênh compositor. Dữ liệu game 22 chunk/14 scene, tải theo vùng nhìn và prefetch.
- Master địa hình hư cấu tác giả hóa 150×100 ô (80 đơn vị macro mỗi ô), 10 loại thảm phủ, 4 hồ sơ sông dốc xuôi, lưu vực receiver graph; 9 hành lang đường bộ và 1 đường biển dự kiến nối 11 địa danh, 8 chưa có hành lang. Không tự nhận đã xây đường/cầu/đèo; cao độ tương đối không phải mét, chưa có tỷ lệ macro→local thống nhất. Tất cả bờ, đảo/đại vực/19 địa danh và anchor 2 vùng đang chơi giữ nguyên.
- Atlas mặc định texture ImageGen được phối theo relief/biome, làm mềm chuyển tiếp, nét sông/ridge nhẹ, không chia mảng màu cứng theo đại vực. Lớp Cao độ / Sinh cảnh và Đường dự kiến tùy chọn, minh bạch độ phân giải macro. 126 tile mới được xác minh hash, 217 đường nối, 17.824 mẫu coastline, 19 anchor; zoom 1200% vector-detail không phóng ảnh thấp.
- Gate Rust 41/41 + 34/34 actual E2E/regression, thêm save thực Alpha0.8→0.9 ring, kỹ năng, điểm, blade/scavenged loot, xác và vị trí toàn cục còn nguyên; đồng nhất catalog/layers/chunks. Hai ngày NPC 20Hz zero blocked; toàn bộ luồng kỹ năng/loot/storage/quest/door/day-night/seam đạt. WASM SHA 40eaca61acc9242da388ce8cbee63fe855c1e2224f9533fac1fed5e556b8393d.
- Browser desktop cloud: cảnh quan làng/rừng không đường nối lộ rõ, đi x519→1074→1653 qua seam và cầu, 0 chunk thiếu, 60fps/P95 16,7–16,8ms khi ổn định, 10 chunk exterior 521926B, 8 ground canvases 6.29MB; cold build vẫn có đỉnh 153–200ms, chưa production performance/mobile vật lý. Kế tiếp chuyển ground render nặng khỏi main thread/prebake và hệ thống aim/cast. Atlas browser 6/6 tile decoded, 0 lỗi, đường dự kiến, relief/biome, tọa độ thôn 6300,4100 khi zoom 1200% đúng.
- Chưa có nội dung vùng khác hay MMO. Phần phân cấp chi tiết quốc gia/thành/thôn vẫn sẽ mở theo địa lý master và bản đồ địa phương đã xây; không tự nhận mọi vùng có gameplay.
- Browser mobile mô phỏng 390×780: load field save đúng x1653, joystick tới x1644, quái tấn công thật; 4 chunk/259426B, canvas 3.41MB, 60fps/P95 16,8ms, cold max 102,5ms, không chunk thiếu. Không phải đo điện thoại thật.

### Alpha 0.10.0 – Aim/cast và bố cục combat mobile

- Rust cast command `{type:"cast",slot,aim}` adds authoritative pointer, direction and auto targeting on existing combat law; instant cast preserves WASD/joystick movement. Eligible current-scene mobs are selected by actual range and swept collider LOS; explicit eligible lock takes precedence only for auto mode, fallback hostile nearest, then dummy. No target rejects before resource/CD; manual misses spend normal resources and never redirect; self/radial skills ignore aim. No new save fields or auto-walk/auto-farm/channel mechanics. Ordinary kill still no cultivation.
- Client PC default pointer and keyboard quickcast; optional keyboard auto-aim or hold-release, mobile tap-auto/hold-drag with distinct joystick pointer and cancellation. Preview uses actual cone/circle/self Rust metadata; lock is not a persistent state or automatic cast. Compiled `combat-aim.js` required beside `game.js`. Hosted persistence bridge must recognize `cast` as a mutating command (same treatment as strike/kick/skill), not store transient lock/preview.
- Final engine SHA `64af2fd06224b187077c637f7ca002e85cc3cbb8e28a47c94cc7836444aa23e3`: actual native 42/42 PASS, actual Axum moving auto/denial/manual miss/save-restart, real WASM aim manual/auto/no target/cooldown/obstacle LOS, two hostile explicit lock, actual 0.9 save/mastery and cooldown migration, actual client gesture state machine and no manual redirection under lock. 38/38 actual integrated E2E regression commands PASS (including new aims, previous loot/storage/progression/death, actual old saves, native HTTP quest/economy/floors/world, two-day NPC routing). Terrain 2,061,824 exact mask samples / 7,143,424 exact RGBA and master geography 6/6 PASS; final browser acceptance below.
- Preserved Alpha 0.9 physical layout/environment/master/atlas and all prior IDs; no new geography. LOS uses actual movement colliders, intentionally conservative. VFX remains nominal endpoint even when wall blocks damage; true projectile obstruction/VFX clipping is a later refinement. No multiplayer authority claim, no physical mobile test claim.

- Browser desktop thật: Shift-click khóa bia; Q ngắm chuột trúng (29 damage/13 Qi), LMB ngắm trái khỏi đích khóa không bị chuyển hướng, bật auto Q ngắm bia phía phải khi chuột ở trái; giữ W+Q 500ms di chuyển y360→314 đồng thời thi triển/hồi chiêu.
- Browser mobile mô phỏng 390×780: cụm nút 72px đánh thường thật từ vũ khí hiện tại; chạm kiếm trúng 15 damage, kéo Q sang phải trúng 29; kéo vào vùng Hủy không tiêu Qi/cooldown; joystick độc lập x775→784. Màn ngang 780×390 nút 64px tự đổi Quyền pháp khi tay không, Q ẩn đúng, chạm đấm trúng 8 damage/tiêu thể lực. Nút kỹ năng/cước/lướt/hồi phục bố trí quanh ngón cái phải; PC giữ belt gọn. Không tuyên bố thử đồng thời hai ngón trên thiết bị vật lý.
