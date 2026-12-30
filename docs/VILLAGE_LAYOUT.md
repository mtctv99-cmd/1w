# Thanh Khê Thôn — Master plan vNext.1
**Phạm vi:** phương án thiết kế, chưa thay thế bản đang chạy.  
**Nguồn dữ liệu chơi thử:** `design/town-vNext.json` — JSON cùng kiểu `World` của lõi Rust hiện hành; phần `design` là metadata quy hoạch, không phải chức năng đã mở.

## 1. Vị trí trong Nhân Giới

Giữ nguyên đại bản đồ đã khóa: Nhân Giới → Thiên Nguyên Đại Lục → Trung Châu → Đại Chu Quốc (thế lực khởi đầu, biên giới có thể thay đổi) → Vân Lạc Thành (5720,3740) → Thanh Hà Trấn (6100,3940) → **Thanh Khê Thôn (6300,4100)**. Ngoại Vực sát phía đông, anchor **(6360,4100)**. Tất cả số là đơn vị tọa độ vĩ mô, không quy đổi 1:1 với pixel map chơi.

- **Bắc:** hướng tây bắc lên Thanh Hà Trấn/Vân Lạc Thành; địa hình đồi thấp, nhà dân, nghề lò rèn và dược.
- **Tây:** nhánh suối địa phương thuộc lưu vực Thanh Khê, bờ tây thấp và có dược liệu; đường Tây Bắc là kết nối tương lai đến Thanh Hà. Tuyến sông Thanh Khê chính trên đại bản đồ đi từ (6880,3300) qua (6180,3820) về ngã ba với Thiên Hà ở (5320,4140). Làng nằm phía đông nam đoạn sông đó, do vậy suối trong làng là một nhánh nhỏ địa phương, không thể coi là đường chính của sông tại cùng tỷ lệ.
- **Đông:** tiếp giáp Ngoại Vực, nơi có Sơn Trư và tài nguyên hoang dã; suối ở Ngoại Vực là một nhánh địa phương khác, không ghép hai đoạn sông thẳng thành một sông lớn sai địa lý.
- **Nam:** vùng vườn/nhà dân và đường bờ hướng đồng bằng Thiên Hà; dòng Thiên Hà chính trên đại bản đồ đi ở phía nam làng, qua (6300,4420).
- Không tự đặt thủ phủ mới, sông lớn mới hay biên giới quốc gia cố định chỉ để phù hợp một bức tranh.

## 2. Kích thước và hướng nhìn

- 1024×704 đơn vị local/pixel gameplay (64×44 ô 16px); gốc tây bắc (0,0), x tăng về đông, y tăng về nam. Đây là cùng kích thước và hệ tọa độ Alpha 0.2.
- Nhân vật bắt đầu **(519,359)** trong quảng trường, trước giếng, có thể đi thẳng lên trục chính và chọn hoạt động tự do.
- Sông local: x=96 đến x=180, chạy bắc–nam; trục đoạn nước đi tới phía nam địa phương. Hai cầu được khóa là **Cầu Bắc y=256..304** (tâm đường y=280/281), **Cầu Nam y=520..568** (tâm y=544/546). Không mở lối cắt sông ngoài cầu.
- Cổng Đông **(1004,281)** là cổng đang hoạt động. Cổng Tây Bắc **(22,281)** và đầu đường nam **(418,695)** chỉ là địa điểm dự trữ; chưa có map đích thì không tạo portal giả.
- Không dựng tường thành bao quanh thôn như đô thành. Hàng cây, bờ suối, rìa đồi và đường giao thông tạo cảm giác làng tự nhiên.

## 3. Bố cục duyệt

| Khu vực | Khung local (xmin,ymin…xmax,ymax) | Công năng |
|---|---|---|
| Phố Bắc | (265,120)…(790,260) | Trà quán, hiệu thuốc, lò rèn dọc phố, dễ tìm từ trục chính |
| Quảng trường Chợ Thanh Khê | (355,295)…(673,390) | Spawn, giếng, tụ họp, dự trữ gian hàng người chơi; tâm làng nhìn thấy ngay khi đăng nhập |
| Sân Luyện Kiếm | (699,305)…(783,363) | Mộc nhân, không có quái tấn công; luồng luyện kỹ năng tách xa đài tu luyện |
| Tĩnh Viên · Linh Khê Đài | (450,457)…(595,595) | Vận công, ngồi thiền, nghiên cứu công pháp; lối vào từ trục quảng trường |
| Xóm Nam Viên | (205,380)…(400,676) | Nhà dân, vườn thảo dược, đường sau nhà tới cầu nam |
| Xóm Đông | (650,425)…(950,605) | Nhà dân, sân thủ công tương lai, đường vòng phía đông nam |
| Bờ Tây | (0,0)…(96,704) | Dược liệu, đường bộ, bến đánh cá dự trữ |
| Đầu đường Ngoại Vực | (950,230)…(1024,330) | Cổng Đông, điểm đón khi trở về |

Các khu vực là hình chữ nhật **quy hoạch/wayfinding**, không tự biến toàn bộ vùng thành collision. Collision chân nhà, thân cây, đá và phạm vi sông vẫn do Rust xác thực.

### Nhà và dịch vụ

Tọa độ theo [x, y, width, height]; điểm cửa tiếp cận = (x+w/2, y+h+16). Giữ nguyên 6 công trình hiện tại, thêm 4 nhà độc lập, không dịch chuyển NPC gốc.

| ID | Tên | Footprint | Cửa tiếp cận | Asset |
|---|---|---|---|---|
| tea | Thanh Khê Trà Quán | 272,158,112,74 | 328,248 | building-tea |
| apothecary | Bách Thảo Đường | 438,126,111,75 | 493.5,217 | building-herb |
| forge | Luyện Khí Phường | 670,149,110,82 | 725,247 | building-forge |
| home_a | Nhà dân tây nam | 266,385,96,70 | 314,471 | building-home_a |
| home_b | Nhà dân đông nam | 670,442,96,70 | 718,528 | building-home_b |
| sect_shrine | Linh Khê Đài | 472,506,98,64 | 521,586 | building-shrine |
| home_c | Nhà dân ven bắc | 204,56,96,70 | 252,142 | reuse building-home_a |
| home_d | Nhà dân xóm lò rèn | 818,84,96,70 | 866,170 | reuse building-home_b |
| home_e | Nhà dân nam viên | 276,574,96,70 | 324,660 | reuse building-home_b |
| home_f | Nhà dân xóm đông | 842,438,96,70 | 890,524 | reuse building-home_a |

**Lưu ý cho renderer:** hiện hàm `house()` tra `building-${b.id}` với loại home. Nếu bật candidate, cần cập nhật resolver asset theo `design.art_key_overrides` hoặc thêm PNG generated art cho home_c..f. Không dùng fallback vẽ bằng code cho bốn nhà mới. Cửa, sân, cây, path phải theo cùng footprint; không đưa phối cảnh isometric lên bản đồ top-down.

Các điểm chức năng cũ được giữ nguyên: thương nhân (327,252), đan sư (485,221), luyện khí sư (724,250), đài tu luyện (520,483), mộc nhân (751,335), giếng (583,324), thảo dược (360,535)/(836,380), linh khoáng (846,184)/(889,548). Bổ sung **thảo dược bờ tây (65,464)** có cùng công thức thu thập thực tế. Chỉ Ngoại Vực sinh Sơn Trư; thôn còn duy nhất mộc nhân vô hại.

### Đường phố

- **Đường ngang chính:** x=0..1024, y=267..293, qua cầu bắc, tiếp cận phố Bắc, chợ và Cổng Đông.
- **Trục quảng trường–đài:** x=490..528, y=215..467; kết thúc trước bậc đài, không chạy xuyên qua điện thờ.
- **Đường cầu Nam:** x=0..472, y=534..558; phục vụ nam viên và bờ tây, không dẫn thẳng vào nhà.
- **Đường bờ Tây:** x=22..45, y=281..546; nối 2 cầu, giữ phía ngoài thân cây và lối vào dược liệu.
- **Lối nhà dân và ruộng vườn:** nhánh phía bắc x243..265 (nhà home_c), x855..877 (home_d và linh khoáng); đường nam viên x241..265 → y653..675; đường x418..442 quanh Tĩnh Viên.
- **Đường Đông:** x=800..830, y=290..590; dẫn tới linh thảo/nhà dân, nối đường vòng y577..601 về xóm Đông. Không đặt cây hoặc hàng hóa che toàn bộ đường.
- **Gian hàng tương lai:** các khung (384,310)…(433,336) và (611,310)…(650,335) hai cạnh quảng trường, giữ khoảng trống cho người đi bộ và giếng. Chưa tự tạo kinh tế hay NPC thương nhân giả. Bến đánh cá tây (52,343)…(88,385), sân nghề dự trữ (562,151)…(643,198) cũng chỉ là lô quy hoạch.

## 4. Tuyến đi và kiểm thử hành vi

- Thôn → Ngoại Vực: từ spawn (519,359) lên (519,281), đi đông (990,281), F/tương tác với cổng (1004,281) → spawn ngoại vực (72,416).
- Ngoại Vực → thôn: cổng tây (25,416), đứng (49,416), tương tác → **(955,281)**. Cặp vị trí đích giữ khoảng cách >34px khỏi cổng tương tác, tránh dịch chuyển ngược tức thì. Chưa thay đổi `field.json`.
- Dược liệu bờ Tây: theo đường y281 qua cầu bắc tới (33,281), đi nam trên đường bờ tới (33,464), rẽ đông đến (65,464) rồi tương tác. Không đi thẳng y từ x65 vì có cây tại y351. Cầu nam cũng nối được đến vườn.
- Tu luyện: đi theo trục x519 đến gần (520,483), vận công; nhà ở và chợ không ép phải giết quái để tiến bộ.
- Sân luyện: theo đường chính tới lối nối sân, tương tác/đánh mộc nhân (751,335) để luyện kỹ năng; tu vi chỉ tăng khi tu luyện.
- Cổng Tây Bắc trong quy hoạch đi về Thanh Hà Trấn qua map tương lai, không phải dịch chuyển giả đến tọa độ chưa có game.

## 5. Khóa địa lý và phương án vẽ lại atlas

Nguồn thẩm quyền: `world/world-layout.json`, SHA-256 **956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169**, schema v1; bản WORLD nhúng trong `web/world-map.html` hiện khớp dữ liệu nguồn. **Hình nền art chỉ biểu diễn dữ liệu, không thay đổi hình học hay dấu mốc.**

Vấn đề cần bỏ ở bản cũ: chế độ art mặc định dùng `fromLogical(x,y)=[1.055*x-710,1.005*y-45]` và inverse tương ứng, làm điểm (6300,4100) hiển thị bằng tọa độ nền khác (5936.5,4075.5) khi chuyển lớp; các đường địa lý chính xác chỉ được vẽ khi không ở art mode. Vẽ đẹp phải không đánh đổi độ chính xác.

### Pipeline redraw

1. Đóng băng tọa độ 0..12000 × 0..8000, hướng bắc lên trên. Đọc trực tiếp 1 polygon bờ đại lục, 10 polygon đảo, 6 vùng địa lý, 4 trục dãy núi, 4 polyline sông, 19 mốc, 6 tuyến thương mại từ JSON. Không sửa vertex, scale x/y khác nhau, crop làm lệch hoặc tạo polygon khác.
2. Bản nền mới có tỷ lệ 3:2 cố định (khuyến nghị 2400×1600, 3600×2400 hoặc 4800×3200, 1 px tương ứng cùng tỷ lệ hai chiều), không perspective. Gán ánh xạ world→pixel = (x*W/12000,y*H/8000); nền, terrain, coastline, marker, minimap, lựa chọn và click/hittest dùng chung hệ tọa độ.
3. Nếu dùng imagegen tạo texture địa hình/mountains/forests, khóa silhouette và clip art vào mask land/sea lấy trực tiếp từ polygon canonical; tạo màu địa hình theo khu vực; sông và đường địa lý quan trọng overlay từ dữ liệu chính xác. Tuyệt đối không lấy coastline/biên giới/đảo/địa danh nhận dạng từ tranh sinh tự do. Art không tự chèn chữ; nhãn Việt, UI và marker tách khỏi artwork.
4. Vẽ vùng theo polygon, cắt bên trong bờ/đảo; nét đứt ghi rõ ranh giới địa lý, **không phải biên giới chính trị**. Phần Đông Hải là vùng biển/đảo; không tô chồng thành hai vùng sở hữu đất. Các đảo 07–09 là reserved theo nguồn.
5. Dãy núi chỉ trang trí quanh trục canonical, dòng sông giữ điểm đầu–cuối/hướng chảy và hợp lưu. Tuyến thương mại là đường quy hoạch, nét riêng không trùng sông, không khẳng định là đường có thể đi thật. Hải tuyến Hải Môn→Hải Lam qua biển.
6. Marker click luôn đúng `world_position`; nhãn có thể dời tránh đè nhưng giữ leader line tới marker ở mức zoom phù hợp. Thanh Khê Thôn (6300,4100) và Ngoại Vực (6360,4100) cách nhau 60 macro unit nên ở toàn cảnh chỉ nên gộp thành cụm khai mở, zoom tách hai marker. Chỉ thêm lớp khu vực đã chơi từ registry `content/town.json`, `content/field.json`, không ghi đè 19 mốc canonical.
7. Ở cấp zone, dùng rectangle/grid riêng theo local dimensions, không coi hình minh họa Nhân Giới là collision map. Cho phép dẫn từ Nhân Giới → Trung Châu → cụm Thanh Khê → sơ đồ làng; giữ hướng bắc giống nhau xuyên cấp. Map_id+tọa độ local là lưu vị trí nhân vật.

Nghiệm thu atlas: so sánh toàn bộ ID/tọa độ/polygon/polyline trước và sau; mỗi đảo/đất phải nằm đúng polygon mask; 19 marker canonical click đúng ở 100%, zoom cao và các góc; mọi route bám đúng đầu–cuối; lớp art/geography đổi không xê dịch marker, camera hay minimap. Không hạ thấp tiêu chuẩn này vì tranh đẹp.

## 6. Nâng cấp save / tích hợp không phá Alpha 0.2

- File này **chưa thay thế** `content/town.json`; live game vẫn hoạt động như trước. Chỉ merge khi UI/asset, collision, domain, QA cùng khớp.
- Giữ `world_id=\"thanh_khe_thon\"`, `macro_position=[6300,4100]`, spawn và kích thước. Giữ mọi ID POI/service/resource cũ và vị trí cũ; giữ cổng, bridge, vị trí đích trả về. Không thay đổi save key trình duyệt hoặc vị trí Ngoại Vực.
- Save cũ không có world_id được Rust default về thôn; save đã ở Ngoại Vực vẫn mở đúng Ngoại Vực. Save thôn nếu vị trí còn đi được giữ nguyên; nếu nay nằm trong footprint nhà mới thì cơ chế hiện tại đưa về spawn hợp lệ (giữ tu vi, cảnh giới, inventory, log/cooldown); đề xuất phiên bản sau tìm điểm trống gần nhất theo BFS ổn định trong vùng an toàn, rồi mới fallback về spawn. Không sửa file save người chơi khi lập kế hoạch.
- Mộc nhân ID `dummy` ổn định; Sơn Trư ID `boar` trong thôn được retire, không tái sinh từ save cũ vì ZoneState::restore khớp theo danh sách định nghĩa map mới. Hai Sơn Trư Ngoại Vực không đổi.
- Asset map trong metadata mới chỉ hướng renderer: map bốn ID nhà mới đến PNG tạo ảnh, không fallback vẽ code. Nếu thêm NPC, dùng điểm cửa trong bảng và POI ổn định; không chạy lịch NPC qua collision hoặc qua gate đóng.
- Không dùng art khái niệm làm collision thật. Candidate có collision Rust thực, hình nền phải ăn khớp dữ liệu. Chuẩn QA dự án vẫn là native + WASM + browser entry point, không mock.

## 7. Kết quả kiểm thử thiết kế thực

Chạy một harness tạm độc lập biên dịch bằng Rust (dùng **`src/domain.rs` thật**, đọc candidate JSON và content cũ thật, không sửa live):

- Duyệt lưới 4px bằng `World::blocked` và flood-fill từ spawn: **35.083 điểm reachable**; toàn bộ 10 POI, mộc nhân, điểm cửa của 10 nhà đều tiếp cận được. Spawn và 2 cầu không bị block. Trục chính y281 thông với dung sai ±8px, trục cầu nam y546 cũng thông với dung sai ±8px.
- Thử di chuyển/vận công/thu thảo bằng `Game::command` + `tick` thật; save JSON từ bố cục đang chạy, nạp candidate: tọa độ hợp lệ, tu vi, hành trang, cooldown thu thảo vẫn giữ; Sơn Trư cũ bị loại khỏi thôn.
- Điều khiển nhân vật qua Cổng Đông tới Ngoại Vực và trở lại bằng lệnh thật: [72,416] và [955,281] chính xác, map ID đúng.
- Đi tới thảo dược bờ Tây bằng đường qua cầu, thu được nguyên liệu; lần tương tác ngay sau bị cooldown thật từ chối.
- Tạo một save thực ở vị trí cũ mà nay có nhà mới (252,115); khôi phục candidate đưa nhân vật về spawn hợp lệ, hành trang không mất.
- Phạm vi kiểm thử này chỉ xác nhận hình học và lõi domain của **candidate**, chưa tích hợp renderer, build browser/WASM candidate, hoặc kiểm thử thiết bị thật. Không tuyên bố release đã hoàn tất.

