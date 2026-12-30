# Thanh Khê Thôn — Đời sống, nghề nghiệp, nhà và tầng

**Ngày:** 30-12-2026 · **Trạng thái:** định hướng theo yêu cầu chủ dự án; thiết kế kỹ thuật dưới đây là đề xuất, chưa phải toàn bộ gameplay đã triển khai.  
**Tài liệu ràng buộc:** [Master plan](THANH_KHE_VILLAGE_MASTERPLAN.md), [NPC](NPC_AI.md), [Chunk](CHUNK_STREAMING_DESIGN.md), [Art](ART_GUIDE.md), [UI Thủy Mặc](UI_STYLE_GUIDE.md), [Gameplay](GAME_DESIGN.md), [Trạng thái phát triển](IMPLEMENTATION_STATUS.md).

## 0. Quyết định mới nhất — ngoại cảnh nối liền

Chủ dự án yêu cầu đi từ làng sang Ngoại Vực liên tục bằng WASD/joystick, không F qua cổng, không màn hình chuyển map, không nhảy tọa độ/camera. Zone ID là dữ liệu nội bộ. Chỉ interior/tầng/bí cảnh là space riêng. Xem [Seamless Exterior](SEAMLESS_EXTERIOR_SPEC.md); thay mọi mô tả cũ F qua cổng ngoại cảnh. Giữ Alpha 0.5.0 live cho đến khi candidate seamless qua QA.

## 1. Mục tiêu và nguyên tắc

Thanh Khê phải là làng có dân cư thực, đủ thế hệ: trẻ nhỏ, người trẻ, người trưởng thành, người cao tuổi; con người có nhà, sinh hoạt, công việc, thời gian nghỉ, quan hệ và lý do đi lại. Tạo hoạt động quan sát được, không chỉ NPC đi từ A đến B để trang trí. Nhà có thể vào, có nội thất với chức năng thực, công trình có tầng khi phù hợp thiết kế. Người chơi tự chọn mục đích, nghề/công pháp tự do; không có cốt truyện bắt buộc, không khóa class. Không lấy tiêu diệt quái để tăng tu vi.

Mọi sinh hoạt được Rust xác thực và mô phỏng theo dữ liệu, không trao quyền cho ảnh AI, nhãn UI hoặc LLM. Trẻ em không bị gán lao động nặng/combat; ưu tiên vui chơi, học, đi cùng người lớn và giúp việc nhẹ tùy bối cảnh. Người cao tuổi có thể nghỉ, trò chuyện, dạy nghề, tu luyện phù hợp khả năng. Không ép tất cả NPC tu tiên. Số lượng dân, quan hệ gia đình, tuổi cụ thể, cân bằng kinh tế và lịch từng người cần duyệt nội dung trước khi chốt.

## 2. Hiện trạng và ranh giới chưa làm

| Phần | Hiện trạng / mốc |
|---|---|
| Thế giới | Alpha 0.5.0 catalog, atlas chunk tile và camera đã phát hành; Nhân Giới giữ nguyên canonical 12.000×8.000 macro. Thanh Khê Thôn (6300,4100), Ngoại Vực (6360,4100), hai zone có gameplay. |
| Làng | Candidate master plan dựng lại layout thật: 10 khu, 19 đoạn đường, 12 lô, 10 công trình, 69 props; địa hình và nhà/cầu/POI/collision lấy từ content; bộ ruộng, rau, dược viên, cầu và props từ art generated. Candidate đã qua QA native/WASM và browser integration theo báo cáo tích hợp; chưa công nhận là release khi chưa bàn giao/publish. Không đồng nghĩa mọi nhà có interior hoặc mọi lô sản xuất thật. |
| NPC hiện hữu | 6 NPC ổn định trên hai zone; lịch, năng lượng, di chuyển theo A*, trao đổi thật, 2 nhiệm vụ tự nguyện. Các job mô tả hoạt động hiện tại chưa tạo nền kinh tế sản xuất–tiêu thụ. |
| Streaming candidate | Client lấy manifest/chunks thật, giữ dữ liệu đúng khu nhìn, LRU; WASM+HTTP test viewport hẹp tải đầu Ngoại Vực 2/6 chunks; chưa unload simulation phía Rust/server. Không có FPS/độ trễ production đã đo. |
| Đang làm / chưa xong | Prototype dân cư nhiều tuổi và chu trình sản xuất/tiêu dùng thực, nội thất trà quán/nhà khách có tầng; chưa release. Lifecycle động, lương/kinh tế người chơi, cold simulation/worker, multiplayer chưa triển khai. |

### Candidate đang phát triển

- Domain prototype: 8 cư dân làng, 2 Ngoại Vực; hộ lam_household (Lâm Tâm, Lâm Yên, Lâm Vy, home_e), chau_household (Châu Sơn, Mộc Nhi, Châu Nam, home_b), han_household (Hàn Du, home_a), ly_household (Lý Minh, home_f). Authored age_group/age_years, không tự aging; sex, job, task, household_id, hunger 0..100, carried_by, indoors, appearance_id. npc_save.life serde-default. Chuỗi thực đang phát triển: farm→carried grain→market stock→cooking consumes grain→meal stock→cá nhân/hộ ăn; ledger/tác vụ lưu bền. Các vai khác có task, không khẳng định sản xuất rèn/tiền lương/thương mại chưa thực hiện. Test đang thực hiện.
- Nội thất prototype: trà quán và nhà khách home_d public_demo (không sở hữu). Trệt trader thực, tầng hai 2 giường nghỉ timed hồi HP/Qi không tăng tu vi, áp mái kho trang trí (không fake inventory), stairs/cửa hai chiều; nhà khách trệt có giường. ID thanh_khe_tea_ground/second/attic và thanh_khe_home_d_ground ổn định; cùng macro anchor, parent_zone_id/building_id/floor/floor_bounds/access. Rust kiểm tra adjacency/collider và giữ save/quest. Chờ art + native/WASM QA.

## 3. Thiết kế dân cư (đề xuất, không định nghĩa số dân giả)

- Mỗi cư dân có ID ổn định, household, tên, nhóm tuổi/life stage (child, youth, adult, elder), ngoại hình, nghề hoặc vai trò sinh hoạt, địa điểm nhà/làm, lịch và khả năng; có thể sống đời phàm nhân. Nhóm tuổi là hồ sơ xã hội/hành vi, không phải class hay cấp tu luyện. Tuổi năm/ngày, tốc độ già đi, sinh–tử và biến cố truyền thừa chưa chốt; v1 có thể dùng giai đoạn tuổi authored và không tự aging, không báo có aging engine.
- Gia đình là dữ liệu quan hệ stable ID, không chỉ cùng tên/nhà. Cư dân không được tồn tại hai bản ở các tầng hoặc chunk biên. Khi cần tăng dân số, author danh sách bằng dữ liệu riêng, thanh ghi stable ID với nhà và giường/chỗ nghỉ đủ năng lực. Không nhân bản NPC chỉ để lấp map.
- Lịch gồm mốc ngày, thời gian (đơn vị phút game rõ ràng), điều kiện ưu tiên, đích (zone/interior/floor + anchor ID), thời lượng, hành động. Khi đến thật mới bắt đầu việc; nếu không thể đến thì blocked/chọn phương án hợp lệ, không dịch chuyển âm thầm. Không bắt NPC đi làm nếu không có chỗ/công cụ/điều kiện. Lịch đổi theo ngày, nghề, nhu cầu và tình cảnh; thời gian thực ↔ game dùng cùng đồng hồ Rust.
- Ví dụ phù hợp quy hoạch: nông dân chăm ruộng và kho thóc; người hái/làm dược đi dược viên → dược đường; thợ rèn mang vật liệu tới lò; thương nhân đến quầy/trà quán, người giao hàng nối kho–chợ; hộ vệ tuần tra cổng; thư sinh/học sinh tới chỗ học; người cao tuổi dạy nghề, dạo làng; tu sĩ bế quan tại Tĩnh Viên. Nội dung minh họa này là danh mục thiết kế, không khẳng định mọi job đã chạy.
- Job theo chu trình: nhận công việc/đi tới đích → thao tác theo thời gian → xác thực nguyên liệu/công cụ/công suất → cấp output/tiêu hao một lần trong Rust → nghỉ hoặc vận chuyển. Không chỉ đặt label “đang làm”. Chỉ khi mô phỏng thực, ledger và inventory được kiểm thử mới quảng cáo sản xuất; giai đoạn trước chỉ ghi activity authored/scheduled. Job động không tạo vật phẩm/vàng từ label, không trả thưởng lặp khi save/reload hoặc chu kỳ lạnh.

## 4. Dữ liệu và quyền sở hữu (contract đề xuất; agent domain chốt tên schema)

| Dữ liệu | Author/owner |
|---|---|
| Cư dân, nhóm tuổi, household, job template, chỗ làm, tài sản ban đầu, cửa/anchor | Content; stable ID từ registry, versioned |
| Vị trí, hoạt động, năng lượng, job instance và deadline, inventory/ledger, trạng thái bất hoạt | Rust domain/save; không dùng texture làm dữ liệu |
| Asset NPC body/đầu/tóc/quần áo, props nghề, animation và pivot | Art manifest stable asset_id; source/reference từ ImageGen, crop/frame/hash/alpha/feet bounds |
| Chỉ hiển thị actor đang resident, interpolation/foot sort, animation theo activity, HUD thông tin thật | TypeScript client; không quyết định output hoặc vị trí hợp lệ |
| Trạng thái gameplay/migration và QA | Integrator + độc lập QA; actual native, WASM, browser |

Kiểu dữ liệu cụ thể thuộc schema Rust/JSON đã duyệt. Định danh đề xuất: npc_id, household_id, job_id, job_instance_id, workplace_id, anchor_id, zone_id, interior_id, floor_id. Không dùng display name/tên file PNG làm khóa. Đơn vị local world px, tile 16px cho hai zone hiện tại, macro unit tách biệt, AABB [x,y,w,h] khác bounds chunk [l,t,r,b]. Mọi thay đổi cư dân/nhà phải versioned và giữ ID có sẵn; không thay vị trí lưu bằng migration thiếu minh chứng.

## 5. Nhà, nội thất, tầng và cửa (đề xuất)

- Ngoại thất dùng footprint, cửa feet và collision thực từ master plan. Mỗi không gian nội thất là zone/space riêng có sơ đồ authored, phòng chức năng, đồ đạc và collider; không đơn giản mở ảnh nền tĩnh. Nhà dân: phòng nghỉ/bàn ăn/kho nhẹ; trà quán: quầy, bàn, chỗ chế biến; dược đường: kệ dược, bó thuốc và bàn làm; lò: bàn nghề/kho; có phòng riêng nếu phù hợp quy mô. Không tự thêm tầng sai tỷ lệ.
- Định danh ổn định site/building/interior/floor và transition_id. Mỗi tầng có local bounds, tile/grid, floor anchor, nav/collision và asset manifest; có thể có basement/tầng trên nếu authored. Một tọa độ (x,y) chỉ có nghĩa khi biết world/zone/space/floor. Link cửa ngoài hai chiều, stair pair hai chiều tới đúng điểm đứng; không dùng cửa chưa xây như teleport giả. Mỗi đích phải có collider đã kiểm tra, safe spawn và đường tới điểm tương tác.
- Điều khiển giữ WASD, joystick tròn mobile, context F/touch. Nội thất có cơ chế mái/tường cắt che theo renderer, depth sort feet, cùng pixel palette & UI Thủy Mặc. Chỉ mô phỏng phòng/tầng hiện có; minimap ghi tầng hiện tại và vùng chưa tải tối; UI đổi tầng tối giản, không thêm HUD rời rạc. NPC đi vào/ra nhà theo lịch thật; có thể quan sát họ đang ngủ/học/làm nếu đang ở cùng tầng; không nhân actor để làm cảnh.
- Rust kiểm tra cả world/space/floor và khoảng cách khi tương tác/thu hoạch/combat; không đánh qua tường/tầng hoặc giao tiếp xuyên tầng ngoài quy tắc có thật. Không cho đi vào phòng chưa tải chỉ vì sprite cửa đã hiện. Transition preload đích và mã epoch; hủy command từ tầng cũ, cập nhật save/actor occupancy atomic tại điểm chuyển. Vị trí save cũ thiếu interior/floor mặc định exterior, giữ x/y nếu vẫn hợp lệ; nếu bị collider mới thì safe fallback có log và giữ tài sản, tu vi, tiến độ NPC.
- Cửa đóng/mở, khóa/quyền sở hữu, công năng nhà, shop/tông môn của người chơi, nhiều tầng và vật phẩm nội thất có thể thực hiện theo pha; không quyết định giá/đặc quyền trước khi kinh tế và quyền sở hữu được thiết kế.

## 6. Art và animation

1. Duyệt style sheet đủ dải tuổi, role/silhouette, chiều cao tương đối và palette thống nhất cổ trang pixel 2D 3/4; không đồng nhất NPC mọi lứa tuổi cùng sprite đổi màu. Không dùng ảnh minh họa chứa text/số làm dữ liệu gameplay.
2. Body/facing, idle/walk, feet pivot; animation nghỉ, ngồi, học, làm ruộng, hái dược, rèn, bán hàng, canh gác suy ra activity Rust. Một model có các frame và anchor thật; không tự nhận idle sprite là walk-cycle. Dùng ImageGen asset, lưu original/crop, alpha, dimensions/hash, frame rect, pivot/envelope/collider reference.
3. Công trình/nội thất cùng tile grid và ánh sáng; chiều cao mái/cây khác collision footprint. Props và silhouette phải khớp kích thước authored; ảnh crop không thay đổi nav/collider. Assets tải theo chunks/tầng/role đang resident; shared UI và player atlas có thể pin; không preload toàn bộ hình ảnh dân cư/thế giới. LOD/low-detail chỉ đại diện nội dung có thật.
4. Thực hiện preview chọn phong cách bằng ảnh trước khi thay nhiều asset; ghi owner-approved revision trong Art Guide và manifest. Không drift palette UI hoặc scale sprite trong lần thêm tầng.

## 7. Streaming và NPC lạnh

- Tách tile LOD đại bản đồ (macro) khỏi gameplay chunk 32×32 tile (512px trong zone hiện tại), không ép các tầng vào atlas macro. Khóa chunk (zone/space/floor + revision + cx/cy) cần cập nhật hợp đồng trước triển khai interior; các key zone hiện có phải còn hiệu lực.
- Chỉ tải geometry + props + ảnh + actor data cần cho camera/halo, authority/combat, gần người chơi & prefetch theo hướng. NPC chủ sở hữu chunk/floor duy nhất, halo là tham chiếu tĩnh không nhân state. Manifest hash và revision bất biến; trên transition hủy fetch/command cũ và không trộn tầng.
- Candidate hiện tại có client visual streaming và server chunk_interest, chưa có durable unload. Pha tiếp HOT (gần người chơi/tác vụ thực), WARM (tiến trình gần deadline), COLD (state lưu bền, các deadline và thời gian) để người dân làm việc không bắt server tick toàn Nhân Giới. Khi resume tính event/deadline theo luật Rust; tránh tạo vật phẩm/giao dịch trùng. Người chơi đi xa rồi về nhà, NPC và hàng hóa phải giữ đúng state. Không tuyên bố NPC chạy toàn thế giới sau khi chỉ có cache client.
- Chuyển tầng/cửa nội thất riêng. Ngoại cảnh đi bộ/ngự khí/phi hành dùng shared space liên tục, không F gate/loading/teleport; authority kiểm tra dữ liệu trước biên, prefetch làm đường nối liền, không placeholder playable. Không hứa hiệu năng trước profile thiết bị thật.

## 8. Roadmap và nghiệm thu

| Pha | Phạm vi | Gate bắt buộc |
|---|---|---|
| L0 — Duyệt thiết kế | Quy hoạch, danh sách vai trò/tuổi, nhà và phòng/tầng phù hợp; thống nhất schema ID/place/job/asset; chia file ownership | Owner duyệt các điểm thay đổi, không sửa geography theo ảnh. |
| L1 — Cư dân thật | Dữ liệu cư dân/households, sprites theo lứa tuổi, lịch–đích–nav, home/work anchor. Chưa có output economy | Native/WASM nhiều chu kỳ ngày, đến mục tiêu qua collision, tương tác, save/reload, không teleport/nhân đôi; browser sprite/feet/palette desktop/mobile. |
| L2 — Nội thất 1–2 mẫu trước | Nhà dân và một cơ sở nghề làm vertical slice, tầng/cửa/stair pair, collision, actor schedule qua interior | Entry/exit roundtrip, tương tác đúng tầng, từ chối tầng chưa mở, tải chậm, save bên trong và migration save cũ; joystick và WASD. Chỉ mở thêm nhà sau vertical slice. |
| L3 — Lao động tạo giá trị | Job instances, nguyên liệu, thời gian, công cụ, inventory/output, kho/nhu cầu và công việc giao nhận. Trẻ/già task phù hợp. | Ledger/time invariants, no duplicate output, thiếu đầu vào/capacity từ chối thật, save/reload và chuyển zone/chunk. |
| L4 — Quan hệ/lifecycle và mở rộng | Gia đình/friend/work roles, tuổi thay đổi khi luật thời gian chốt, cold/warm/hot jobs, định cư và cửa hàng người chơi, nội dung tầng theo nhu cầu | Migration và reproducible time catch-up, không tick toàn vùng lạnh, actual profile và regression. Không tuyên bố kinh tế/MMO trước kiểm chứng. |

Mọi pha: cập nhật spec/schema/manifest/changelog và comment invariants trong chính change set code; ghi test command, commit/build, môi trường native/WASM/browser, dữ liệu save disposable, vấn đề chưa xác nhận. Cần desktop và mobile viewport kiểm thử; thiết bị vật lý và multiplayer là các bài riêng, không mô phỏng thay thực tế.
