# Quy chuẩn tỷ lệ kiến trúc và báo cáo sai lệch — Nhân Giới
**Mục tiêu:** nhà có kích thước phù hợp thân người, cửa, đồ đạc, sàn, tầng và cổng/tường; không kéo giãn mọi sprite hoặc toàn thế giới tùy ý. Kiểm trên dữ liệu thật town/field và ứng viên Tây Lộ world017. **Không đạt quy chuẩn tỷ lệ vật lý hiện nay.** Các dữ liệu chơi hiện hữu giữ nguyên cho đến khi có migration/kiểm thử thật được duyệt.

## 1. Đơn vị và projection
- Một tile =16 ground px; một người trưởng thành chuẩn =32px chiều cao nhìn thấy (2 tile), art người chơi thực 32×40 cell nhưng silhouette 30–33px; NPC trưởng thành 35–38px. Đây là đơn vị hư cấu để thống nhất, không tuyên bố mét ngoài đời.
- Người chơi hiện radius va chạm 5 ground px (đường kính 10); silhouette rộng 14–17px, NPC adult tới25px. Chiều rộng cơ thể nhìn thấy, radius chân, height/eave và bề mặt x/y là các đại lượng khác nhau. Không lấy kích thước PNG cell làm kích thước chân hoặc độ cao vật lý.
- Cùng scale ground x/y trong nội thất/ngoại thất. Camera zoom để dễ nhìn không được biến nhà thành không gian lớn hơn. Floor_bounds tính bằng px ground và cần nằm trong footprint công trình, với margin tường thiết kế 8px mỗi phía. Nếu art mái/eave vươn ra ngoài, ghi roof bounds riêng, không tăng collider toàn silhouette. Các tầng phía trên phải nằm trong footprint tầng dưới hoặc có phần vươn được thiết kế vật lý.
- Door visual target dân dụng tối thiểu rộng20×cao30px; cửa công cộng≥24×32px; center cửa art lệch POI ≤4px. Eave underside cho nhà bình thường khoảng 32–44px trên sill (projection chỉ là visual guideline). Cổng lớn đường đi≥46px giữa hai trụ. Bậc thang/vách phải có cao độ ground thật (authority Rust), không dùng mái hoặc sprite đè làm height.
- Cửa nội thất hiện tương tác F radius34 và chuyển scene, không phải lỗ đi xuyên collider building. Cần đo đúng art/POI phía mặt cửa và đường đến POI. Cổng qua lại thật thì đo khoảng trống alpha + hai collider trụ/tường và test bán kính actor. Cưỡi thú/ngự kiếm cần clearance height được thiết kế thật sau này; renderer hiện thấp/cao không tạo luật hạ ngự tự động.

## 2. Kết quả đo thực
Files: building-scale-contract.json chứa ngưỡng và **annotation thủ công thận trọng** của cửa/eave từ PNG thật; building-scale-audit-manifest.json là snapshot lịch sử frozen trước sửa Tây Lộ, chứa SHA content/art, kích thước native, phép render theo code hiện tại, AABB ground, door/POI, floors, fixture block sizes, tỷ lệ và mismatch. Chạy:
- python tests/architecture-scale-audit.py <repo> --scope legacy (mặc định; chỉ town/field đã phát hành, loại đúng vùng Tây Lộ đang thiết kế).
- python tests/architecture-scale-audit.py <repo> --scope legacy --strict (hiện **exit2** vì chưa đạt).
- python tests/architecture-scale-audit.py <frozen-old-world-candidate> --scope world-candidate (chỉ snapshot Tây Lộ cũ trước sửa tỷ lệ; không dùng để certify Tây Lộ mới).
Legacy đã phát hành: integrity PASS 11 buildings, 10 doors, 12 floors; strict gate FAIL. Snapshot historical world-candidate: integrity PASS 13 buildings, 12 real entry doors, 14 actual floor scenes; **13 visual/physical flags** (12 công trình enterable có floor lớn hơn footprint, 1 đình ngoại vực visual door cao31px thay vì target32). Không diễn giải integrity PASS thành proportional PASS. Renderer thực draw W=w+4, H=round(native_h×W/native_w), x=b.x−2, bottom=b.y+b.h+2; collider ground hiện b.x+5..b.x+w−5, b.y+20..b.y+h+2 (thêm radius5). Tỷ lệ dưới đây dùng footprint W×H khai báo, không dùng mái hoặc box collider để làm tỷ lệ tốt giả.

| Công trình | Footprint W×H | Floor hiện có (ground bounds) | Diện tích floor/footprint | Ngoại thất tối thiểu nếu giữ nguyên floor, thêm tường 8px, snap16 |
|---|---:|---:|---:|---:|
| Trà Quán tầng trệt | 112×74 | 288×208 | 7.23× | 304×224 |
| Trà Quán tầng 2 và gác mái (mỗi tầng) | 112×74 | 224×176 | 4.76× | 240×192 |
| Bách Thảo Đường | 111×75 | 224×176 | 4.74× | 240×192 |
| Luyện Khí Phường | 110×82 | 224×176 | 4.37× | 240×192 |
| Nhà A/C/D/F | 96×70 | 160×144 | 3.43× | 176×160 |
| Nhà B/E | 96×70 | 192×160 | 4.57× | 208×176 |
| Tông Môn Miếu | 98×64 | 192×144 | 4.41× | 208×160 |
| Tây Lộ Tĩnh Quán | 112×82 | 224×176 | 4.29× | 240×192 |
| Tây Lộ Nhà nghỉ | 90×64 | 192×144 | 4.80× | 208×160 |

Ngoại vực đình nhỏ 98×64 không có interior nên không tuyên bố chứa phòng. Trà Quán art 2 tầng thấy được + mái, gác mái hiện rộng gần tầng 2 trong khi mái dốc không có clearance; cần thiết kế lại thật.

Door annotation visual đo trên contact sheet PNG phóng nearest, không phải alpha aperture: nhà A rõ khoảng15×25px, lệch tâm POI ~6.5px; nhà B khoảng13×23px, lệch ~10.5px; nhà nghỉ Tây Lộ 14.1×23.6px, lệch ~6.1px. Trà Quán ~27×24; dược đường18×27; forge21×30; Tĩnh Quán16.6×23.8. Pavilion/miếu khoảng25×31 (gần mục tiêu). Nhiều nhà hiện cửa nhìn thấp/hẹp hơn người. Không chỉnh x/y cửa theo ánh nhìn mà không kiểm actual routes và return.

Cổng thấp Tây Lộ đã duyệt art120×60: alpha clear x37..83 trong 21 hàng dưới =46px; authored wall bounds x683..729 cũng46px; radius5 tâm actor có bề rộng đi 36px. Không cảnh báo sai tỷ lệ ngang cổng. Chiều cao silhouette rider không đồng nghĩa với clearance vật lý chưa được engine mô hình.

## 3. Ưu tiên sửa có kiểm soát (không resize hàng loạt)
**P1 — Tây Lộ:** hai phòng mới không thể coi đã đồng tỷ lệ. Giữ candidate frozen theo root, nhưng không certify scale. Đề xuất:
- Tĩnh Quán ngoài 128×96, floor112×80. Giữ center706 và base290, tentative rect[642,194,128,96]; entry [706,305] hiện có, actual collider/tường/đường cần recheck. Scene144×128, floor [16,32,112,80], spawn[72,66], altar[72,44], exit[72,105], remap hai shelf/candle, giữ door/altar IDs. Khoảng cách spawn→exit39px, >34px. Art hall mới phải đúng footprint/door, không kéo PNG cũ phóng to tùy tiện.
- Nhà nghỉ giữ 2 giường/nghỉ, hearth, shelf, table. Ngoài tối thiểu176×128 cho proposed floor160×112; scene192×160, floor[16,32,160,112], spawn[96,85], exit[96,137], 2 bed rest[43,116] và[149,116], blocks giữ đúng kích thước gốc. Giữ logical door/rest IDs, tăng footprint và dời lot về phía Tây theo map lead; center525 hiện tại sẽ đụng tường x600 nếu rộng176. Không chọn tọa độ ngoại thất mới khi chưa khảo sát thực địa. Không ép 2 giường+các dịch vụ vào floor74×48; nếu muốn giữ nhà ngoài90×64 sẽ phải biến thành một cabin nhỏ 1 giường (thay đổi gameplay cần duyệt).
- proposed-west-room-layouts.json có vị trí fixture/collider ứng viên cụ thể. tests/verify-proposed-west-room-layouts.py thực static BFS radius5 trên các block (PASS 5,367 và8,271 điểm thông nhau, mọi POI). Đây là thiết kế có kiểm tra hình học, **chưa phải** actual Rust/scene/quest/save/browser test. Journal/map/sword đã được thông báo.

**P1 — Thanh Khê Thôn:** room và làng phải cùng redesign. Nhà nhỏ target144×112 ngoài /128×96 floor; nhà gia đình lớn176×128 /160×112, hoặc giữ floor cũ và footprint theo bảng. Không chỉ kéo chiều cao facade mà để phòng rộng hơn ngoài. 4 nhà phía bắc đang chật; map lead khảo sát phương án dời 2 nhà về district meadow Đông. Giữ home_id/door_id/NPC home/household, di chuyển cả đường, sân, collider, cây/prop và entrance/return có định danh. Dịch vụ tea/herb/forge cần lot lớn hơn và room layout sát công năng; trà quán real 3 tầng có attic headroom/đường lên xuống rõ. Công trình lớn mới dùng đúng art native width dựa footprint được duyệt.
**P2 — Visual art:** sau khi chốt footprint+door sizes, ImageGen lại từng loại (nhà ở, quán, xưởng, tông môn/temple, fortress) theo tỷ lệ người. Optional facade đã tạo thật building-home-proportional.png 100×69, silhouette/cell như home_b, lối cửa đen thận trọng22×31 center50, không tích hợp cây đào rời để facade cân. Có PNG source/hash/nearest và test pixel pass. Chỉ là ứng viên sửa visual một nhà có geometry không đổi; không chữa mismatch floor. Không thay toàn bộ nhà B/D/E chung asset; nếu chọn pilot thì ghi asset key riêng cho một lot, root duyệt screenshot. Cây/props phải là art và collider thật, không giả như footprint mới.

## 4. Data, migration, QA gate
- Mỗi building v2: stable building ID, zone ID, ground footprint, physical blocked pieces, door ID/orientation/floor target & visual doorway anchor, art native size/pivot/roof overhang/eave, floor_bounds room/level, stairs connected endpoints, target clearances. Author source contract checked by machine; art manifest preserves original PNG/crop/no procedural new decorative pixels. Chỉ cấp tọa độ phù hợp world catalog hiện có.
- Dữ liệu hiện trạng không có version nội thất riêng. Nếu đổi floor: add explicit migration/revision; old saves giữ world_id/quests/items/tuvi, map normalized previous floor coord to validated new ground point, if blocked/outside relocate to authored safe spawn. NPC resident/task anchors, door/return/stairs, pickup/ground items/corpses and movement state must relocate/validate deterministically (never dupe or silently lose). Exterior relocations need safe old building-foot positions and zone seam remain fixed.
- Release gate: actual cargo test and WASM position/door/collider/quest/NPC/loot/save migration and tile chunks, rooms fit physical envelopes (strict checker), no interior stair door overlap, real NPC household day and scene crossing, mounted clearance if new mechanics are implemented, actual managed browser daytime + night/player proportions, all views 390×780/780×390/PC. Don't certify full physical proportional architecture until strict gates pass. Never represent a test fixture as world content.
