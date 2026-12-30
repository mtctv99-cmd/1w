# 1W — Tu Tiên Sandbox | Alpha 0.22

**Bản chơi thử cục bộ với bốn khu vực ngoại cảnh liên thông.** Rust + Axum chịu trách nhiệm trạng thái nhân vật, di chuyển, va chạm, chiến đấu, kỹ năng, tu luyện, chế tạo và lưu dữ liệu. TypeScript + Canvas hiển thị game 2D pixel cổ điển. Chưa phải máy chủ MMO hoặc bản game hoàn chỉnh.

## Alpha 0.22 — Di chuyển và hiệu ứng 8 hướng
- Bốn hướng chéo cho nhân vật: di chuyển, đứng, kiếm, tay/chân, lướt và bóng dịch chuyển đúng hướng, giữ nguyên tốc độ/va chạm. NPC/quái và composite ngự hành/ngồi chưa thêm bộ chéo, vẫn dùng đúng art cũ.

## Alpha 0.21.3 — Chữ bản đồ nhỏ và tên nhân vật
- Tên khu vực gọn một dòng trên minimap, tọa độ mặc định ẩn (có thể bật trong Cài đặt); tên trên đầu nhân vật nhỏ hơn, có thể ẩn/hiện trong Cài đặt mà không ảnh hưởng NPC, quái hoặc thông tin chân dung. HUD cảm ứng nhỏ gọn hơn, vẫn giữ vùng bấm kỹ năng tối thiểu 44px.

## Alpha 0.21.2 — Space phản hồi ngay
- Space trên PC lướt ngay một lần khi bấm xuống theo WASD hoặc hướng đang nhìn, không đợi nhả phím hay nhận lần chạm thứ hai. Nút Lướt cảm ứng giữ chạm/giữ/chạm hai lần.

## Alpha 0.21.1 — Bảng nhân vật
- Bảng chung nằm sát đáy minimap, rộng 1/4 màn hình desktop và cao 2/3; chuyển tab không làm đổi camera hay dời minimap. Hành trang có tên vật phẩm, bộ lọc đơn giản, chi tiết chỉ hiện khi chọn. Mobile giữ bảng đọc an toàn như cũ.

## Alpha 0.21 — Thanh Khê Tây Bắc Lộ
- Tây Lộ tiếp nối Tây Bắc Lộ trên cùng mặt phẳng ngoại cảnh. Đường núi dry 1024×832, cao độ nối chính xác tại x−1280, y74..104; đi qua bằng WASD/joystick, không bấm F.
- Có nhà nghỉ thật hai giường, thương nhân, ba điểm tài nguyên, một Sơn Trư và một lính canh lịch ngày/đêm. Lính canh chưa tham gia kinh tế liên vùng. Thanh Hà Trấn vẫn quy hoạch; mép tây mới chưa mở.
- Bốn ngoại cảnh, 15 nội cảnh, 35 chunk JSON, 20 raster WebP. Client chỉ tải vùng cần và giới hạn bộ nhớ; server Rust/WASM hiện giữ nội dung đã xây dựng, chưa phải kiến trúc máy chủ streaming toàn Nhân Giới.
- Save revision1, khóa lưu site và tiến trình/cosmetic/lướt cũ giữ nguyên.

## Alpha 0.18 — Thanh Khê Tây Lộ
- Đi bộ trực tiếp về phía tây Thanh Khê Thôn, không portal. Đường núi, Tĩnh Sơn Hồ (hồ nội địa), Tĩnh Quán và nhà nghỉ có lối đi/vật cản/cửa thật.
- Độ cao Z từ địa hình dữ liệu cùng datum; đi lên dốc chậm hơn, phi kiếm thấp cao 16 px trên địa hình khô hỗ trợ. Vẫn chưa mở biển hoặc bay qua mặt nước/vách không có chỗ hạ cánh.
- Cảnh dùng ảnh pixel đã tạo, ground chiếu theo cao độ và bake lossless, từng chunk tải đúng phạm vi. Lưu XY cũ giữ nguyên.
- Lướt: chạm một lần 60px, giữ tối đa 0,75 giây rồi nhả tới 132px, chạm nhanh hai lần dịch chuyển một lần tới 100px. Rust kiểm thể lực/hồi và đường đi thật; kỹ năng và tiến trình trước đó giữ nguyên.

## Chạy game (Windows / Linux / macOS)

Cần [Rust và Cargo](https://www.rust-lang.org/tools/install). Mở terminal/PowerShell tại thư mục này:

```sh
cargo run
```

Mở `http://127.0.0.1:4173/` trong Chrome, Edge hoặc trình duyệt tương thích. JavaScript đã biên dịch nằm trong `web/`, nên chỉ cần Cargo để chạy bản này. Lần chạy đầu tải dependencies và biên dịch.

Nếu sửa source giao diện TypeScript, cài Node.js rồi:

```sh
npm ci
npm run build:web
cargo run
```

Có thể dùng `cargo run -- --port 8080` để chọn cổng khác. Lưu nhân vật nằm tại `data/save.json`, không commit dữ liệu save vào GitHub. Có thể đặt biến môi trường `GAME_SAVE_PATH` để dùng một save riêng khi thử nghiệm. `start-game.cmd` là lối tắt chạy server trên Windows; sau khi server báo sẵn sàng, mở URL trên.

## Điều khiển

| Phím | Hành động |
|---|---|
| WASD | Di chuyển; server giữ va chạm và vị trí |
| Chuột trái | Kiếm pháp theo hướng chuột |
| Q | Kiếm khí tầm xa |
| E | Hộ thể kiếm khí |
| Space | PC: lướt ngay khi bấm xuống (60px, 20 thể lực, hồi 0,8 giây); giữ phím không lướt lặp |
| F | Tương tác NPC, hái thuốc, khai khoáng, đài tu luyện, qua cổng |
| T | Bật/tắt vận công |
| C | Bảng tu luyện, công pháp, đột phá |
| K | Kỹ năng và độ thuần thục |
| B | Hành trang |
| J | Luyện đan, luyện khí, thương mại |
| 1 | Dùng Hồi Xuân Đan |
| M | Đại bản đồ Nhân Giới tương tác |

## Vòng chơi thử

1. Bắt đầu tại Thanh Khê Thôn, Trung Châu. Không có nhiệm vụ cốt truyện bắt buộc.
2. Đi tới mộc nhân ở phía đông sân làng để luyện kiếm. Đánh trúng mộc nhân tăng mastery; tu vi không đổi. Đi bộ theo đường qua Cổng Đông để sang Thanh Khê Ngoại Vực (không F). Ở đó có thêm hai Sơn Trư, linh thảo, linh khoáng, cầu qua suối và đài tu luyện an toàn. Đi bộ theo đường cổng phía tây để trở lại làng.
3. Bấm C hoặc T để vận công. Linh Khê Đài tăng 50% tốc độ hấp thu. Đủ 40 tu vi có thể đột phá Phàm nhân → Luyện Khí; cần 120 tu vi cho Trúc Cơ. Đây là tham số tăng tốc alpha, không phải tốc độ game cuối.
4. Học Linh Chấn (R) và Phong Nhận (X) trong bảng kỹ năng bằng linh thạch. Đến Luyện Khí Phường chế tạo và trang bị kiếm, đao, quạt hoặc ấn. Kỹ năng/nghề và vũ khí không bị khóa theo nhân vật; mỗi người tự luyện.
5. Tìm linh thảo, linh thiết và dùng F để thu thập; nguyên liệu sẽ hồi phục theo thời gian. Tới Bách Thảo Đường hoặc Luyện Khí Phường để chế tạo. Đứng gần thương nhân ở trà quán để mua bán.
6. Bấm Lưu hoặc thoát và mở lại server. Nhân vật lưu vị trí, tu vi, cảnh giới, hành trang, linh thạch và skill mastery; khu vực hiện tại và trạng thái yêu thú/tài nguyên từng khu vực. Save cũ tự chuyển đổi khi mở; trên site tiến độ lưu riêng trong trình duyệt.
7. Mở bản đồ thế giới bằng M. Họa đồ minh họa và địa hình tọa độ chuẩn là hai lớp khác nhau. Bốn ngoại cảnh Thanh Khê Thôn, Ngoại Vực, Tây Lộ, Tây Bắc Lộ mở gameplay; Thanh Hà Trấn và các vùng còn lại vẫn quy hoạch.

## Kiến trúc

- `src/domain.rs`: mô hình dữ liệu + luật game thuần + unit tests.
- `src/main.rs`: máy chủ Rust, HTTP API, tick 20Hz, lưu JSON định kỳ, phục vụ web tĩnh.
- `content/town.json` và `content/field.json`: hai map liên thông, kiến trúc, tài nguyên, đường, NPC, yêu thú. Có thể thay đổi mà không viết lại luật game.
- `content/world-layout.json`: tọa độ đại bản đồ, dữ liệu gốc của thế giới.
- `client/game.ts`: render, điều khiển, HUD, network client và UI. `web/game.js` là kết quả biên dịch. `web/assets/` là atlas sprite sử dụng thật; `art/source/` giữ hình nguồn.
- `web/world-map.html`: bản đồ tương tác offline, có zoom/pan 100–1200%, mini-map, định vị và tìm kiếm.
- `docs/`: Game Design, Technical Design, Art Guide, World Map và Roadmap; `docs/IMPLEMENTATION_STATUS.md` ghi rõ mức độ triển khai.
- `tests/http_smoke.py`: kiểm thử qua HTTP thật với save dùng riêng; không chạy trên tài khoản đang chơi.

## Kiểm thử

```sh
cargo test
npm run build:web
```

Để kiểm thử HTTP với save sạch, chạy `GAME_SAVE_PATH=/tmp/1w-test.json cargo run -- --port 4188` trên Linux/macOS, sau đó trong terminal khác `python tests/http_smoke.py http://127.0.0.1:4188`. Trên PowerShell đặt `$env:GAME_SAVE_PATH="test-save.json"` trước khi chạy. Không dùng save thật để chạy smoke test.

## Phạm vi alpha

Thực hiện: HUD, một map, sprite kiếm tu 4 hướng, WASD, di chuyển/collision, kiếm pháp, kiếm khí, hộ thể, né tránh, HP/linh lực/thể lực, quái/yêu thú thử nghiệm, tu luyện/đột phá, một số nghề, tài nguyên, giao dịch đơn giản, lưu, đại bản đồ. Chưa thực hiện: tạo nhiều nhân vật, multiplayer/auth, sự kiện thế giới đầy đủ, trùng sinh/đoạt xá thật, công pháp tự tạo, tông môn/ngự kiếm/ngự không, kết nối multi-zone và cân bằng. Tiếp tục mở rộng theo thiết kế, không giả định prototype đã sẵn sàng production.

**UI art lock:** [UI_STYLE_GUIDE.md](docs/UI_STYLE_GUIDE.md). Read it before UI changes.

## Kiểm thử tích hợp không mock

```sh
cargo build
node tests/zone_e2e.mjs native
cd wasm
cargo build --release --target wasm32-unknown-unknown
cd ..
node tests/zone_e2e.mjs wasm
```

Kiểm thử chạy binary Rust thật trên cổng riêng và lõi WASM thật. Không giả lập API hay dùng save người chơi. Bản web host hiện chạy đơn người chơi, không phải server MMO.

## Alpha 0.4 — Thủy Mặc

- Làng an toàn được mở rộng thành 10 công trình, giữ nguyên tọa độ thế giới và cổng. NPC có lịch, thể lực và tự tìm đường thực tế (simulation Rust, không phải chatbot LLM).
- Hành trang chọn vật phẩm, xem thông tin, dùng đan và trang bị vũ khí thật. Bốn loại vũ khí có cách tấn công riêng, hai kỹ năng mới, năm nghề có tiến trình luyện tập.
- Giao diện Thủy Mặc dùng atlas ImageGen do chủ dự án chọn; xem docs/UI_STYLE_GUIDE.md v2.0. Desktop WASD; điện thoại joystick. Không có header/footer cố định.
- Web online chạy cùng Rust qua WASM; tiến độ vẫn lưu cục bộ trong trình duyệt. Chưa có máy chủ multiplayer, kinh tế liên người chơi hoặc chat NPC bằng LLM.

## Alpha 0.4 — làng, giao diện và nhiệm vụ NPC
- Cảnh thật dùng texture cỏ/đá/nước và sprite bờ suối/thác nước ImageGen; không phải ảnh landing page. Va chạm, tọa độ cổng và tiến độ giữ nguyên.
- HUD co gọn theo phản hồi, portrait mới, hành trang dock trên máy tính và bảng chồng trên mobile; có tìm kiếm và nhóm vật phẩm thật. Nhật ký dưới minimap, bật/tắt; Hướng dẫn & Nhiệm vụ mở khi cần. Đại bản đồ mở trong game, không mở tab khác.
- Đòn kiếm thường có sprite vung kiếm 4 frame mới, theo hướng và thời gian đòn đánh thực của Rust. Các kỹ năng khác không đổi.
- Hai việc NPC tùy chọn: Mộc Nhi nhờ 2 linh thảo, Châu Sơn nhờ 2 linh thiết. Nhận và trả gần NPC, trừ vật liệu và nhận thưởng đúng một lần, lưu tiến độ. Không cốt truyện bắt buộc.

Alpha 0.4.1: nhấn avatar để mở bảng nhân vật 5 tab. Thanh dưới chỉ chứa kỹ năng chiến đấu. Cài đặt hiển thị riêng theo trình duyệt.


### Optional static terrain optimization (candidate)
Generated lossless outdoor ground rasters are a presentation-only cache. See `docs/TERRAIN_PREBAKE.md` for pinned offline build tools, exact hash/revision verification and fallback; normal Rust + `npm run build:web` needs no new runtime dependency.

## Alpha 0.17.1 — joystick nổi (ứng viên)

Chạm vùng dưới-trái 1/4 màn hình để đặt joystick động, kéo để di chuyển; thả/hủy trả về vị trí mặc định. Vẫn giữ chọn mục tiêu và giữ nút Lướt bằng ngón thứ hai. PC WASD không đổi. Xem [FLOATING_JOYSTICK](docs/FLOATING_JOYSTICK.md). Không đổi engine hay save.

## Alpha 0.17.2 — hồi chiêu trên nút kỹ năng (ứng viên)

Mặt nút phủ mực theo vòng hồi chiêu và số thời gian còn lại thật từ engine. Tách hồi chiêu khỏi chưa học, thiếu tài nguyên, mounted và tụ lực Lướt. Không đổi combat, save, hitbox. Xem [SKILL_COOLDOWN](docs/SKILL_COOLDOWN.md).

## Alpha 0.20 — Diện mạo và ba thao tác Lướt
Avatar → Cài đặt → Diện mạo, chọn tổ hợp đã hoàn thiện đầy đủ art; xem rồi áp dụng, giữ tu vi/nghề/vũ khí. Bản lưu cũ giữ đúng Vân Du. [Thiết kế](docs/PLAYER_APPEARANCE_SPEC.md).

Xem [Lướt ba thao tác](docs/DOUBLE_DODGE_GESTURES.md) và [Hủy ngắm ×](docs/COMBAT_AIM.md). Chạm nhanh hai lần dùng chung hồi chiêu Thân pháp; một lần dịch chuyển thật, một phí thể lực, không vượt vật cản. Dấu × hủy ngắm nhỏ nhưng vùng thao tác không thu nhỏ.

### Alpha 0.22.1 — Compact avatar tabs
Single graphite tab strip with existing icons and full labels, no redundant visible panel title; 44px corner close target. All shared panel content scrolls below the fixed strip; nested appearance and journey retain explicit return. See [docs/AVATAR_TABS_0221.md](docs/AVATAR_TABS_0221.md).

### Alpha 0.22.2 — Avatar content hierarchy
All five actual avatar content panels reorganized into clear, flat Thủy Mặc sections while retaining the 0.22.1 header and panel footprint. Wallet, owned items, skills, profession actions, cultivation and settings use real state and original authoritative controls. [Design & QA](docs/AVATAR_CONTENT_0222.md).

### Alpha 0.22.3 — Approved avatar reference
Live avatar tabs follow the selected ink-and-ivory reference, with original decorative pixel illustrations, real stat/skill/profession details, a four-column inventory and compact navigation. [Reference design & QA](docs/AVATAR_REFERENCE_0223.md).

### Alpha 0.22.4 — Compact character equipment disclosure
The inventory retains real equipped weapon shortcut and a 44px arrow to open/close current character and gear, without changing the grid, selected item, storage or shared gameplay panel. [Design and QA](docs/INVENTORY_EQUIPMENT_0224.md).

The final 0.22.4 annotation revision also shrinks the inventory disclosure, places the real wallet in the item grid, opens a separate item detail popover and puts the real minimap title/clock/coordinates inside its full raster card. See [Inventory annotation revision](docs/INVENTORY_ANNOTATED_0224.md) and [Minimap full-bleed](docs/MINIMAP_OVERLAY_0224.md). The next capacity mechanic (10 real slots/5kg plus cultivation/treasure bonuses) is not faked in this UI-only release.

### Alpha 0.23.0 — Physical inventory capacity

The default is now ten actual logical item slots and 5,000 grams of carry capacity, not a decorative grid. Cultivation increases weight capacity continuously; rings and spatial treasures add actual slots and kilograms. The inventory shows Rust's authoritative stack cells, active equipment, mass and independent overflow warnings. Wallet currency is separate; old saves retain exact valid items and receive a versioned recovery backup. See [the capacity contract](docs/INVENTORY_CAPACITY_023.md) and [live inventory UI](docs/INVENTORY_CAPACITY_UI_023.md). Profession unlocking/rank progression is an intentionally separate next release.

### Alpha 0.23.1 — Learnable professions and real mastery

A new character begins with no learned professions. Learn any of the five existing professions at a real same-scene mentor or service, with no class lock and no free XP. Common gathering and trade still work before learning; alchemy, weapon crafting and flying-sword crafting require the appropriate known profession. Successful learned actions accumulate XP, ranking at 0/10/30/75/150. Legacy positive XP becomes learned, exact physical inventory is retained, and independent versioned backups preserve old saves. See [profession learning and progression](docs/PROFESSIONS_023_SPEC.md).

### Alpha 0.23.2 — Inventory layout annotations
Inventory character/gear effectively moves into a collapsible left rail, duplicate capacity control removed, compact search, and true slot/kg capacity pinned at the bottom. See [inventory layout contract](docs/INVENTORY_LAYOUT_0232.md). Engine, save and carrying rules remain identical to 0.23.1.

### Alpha 0.24 — Actual learnable skills + mastery
Fresh characters start with only normal attack and dash. Cước pháp, weapon art, Hộ thể, Linh Chấn and Phong Nhận require real nearby mentors; old characters retain actual learned skills. Real rank/progress, automatic mobile bindings, contextual lesson controls, and Ngự management in inventory. See [skill rules](docs/SKILL_LEARNING_024.md) and [UI contract](docs/SKILL_PANEL_024_UI.md).

### Alpha 0.24.1 — Paper-doll gear view
The inventory gear rail now shows the real character sprite and three implemented icon-first equipment categories, with focused mount/storage management. No fictitious armor slots or engine changes. See [gear visual contract](docs/GEAR_PAPER_DOLL_0241.md).

### Alpha 0.24.2 — Distinct PC and touch HUD
PC uses a compact key-labelled dock and desktop vitals/minimap; touch keeps joystick and four arc slots. Actual capabilities and real input select Auto; Cài đặt offers a persistent explicit PC/Cảm ứng override. See [desktop layout contract](docs/DESKTOP_LAYOUT_0242.md).

### Alpha 0.24.3 — Shared character and equipment drawer
The independent character/equipment window opens beside the same avatar panel from all five tabs. On narrow screens it overlays the body without resizing the chosen tab. Actual gear management stays available on every tab, and inventory retains its full width. See [shared drawer contract](docs/SHARED_GEAR_0243.md).

### Alpha 0.25 · Trang bị nhân vật

The shared drawer now exposes 18 engine-backed equipment slots, including equipment layers, independent hands and feet, four rings, belt plus three conditional attachments and a real noncombat companion. Mount and storage retain their own managers. Physical gear and cosmetic portrait remain distinct. See [equipment rules](docs/EQUIPMENT_LAYOUT_025.md) and [equipment UI](docs/EQUIPMENT_UI_025.md) for the authoritative slot contract, assets, inventory projection and regression requirements.

### Alpha 0.25.1 · Cổ tay và giao diện tinh gọn

Four actual wrist/bracelet slots expand equipment to 22. Revised order is clothing, avatar with both hands/wrists/feet, pet/mount/storage, belt and independent ring pairs. A single arrow controls the shared Tu vi nhân vật window. Cultivation uses a compact live profile and default method, while HUD layout is automatically detected, with fullscreen shown only in touch mode. See [UI](docs/EQUIPMENT_UI_0251.md) and [engine rules](docs/EQUIPMENT_LAYOUT_0251.md).

### Alpha 0.25.2 · Linh thạch và chạy

Linh thạch is a real inventory stack, 100 per cell and 5 g per stone, using the same balance as trading. Drop count is selected and confirmed against the actual stack. PC hold Shift with WASD to sprint on foot; Rust controls movement/collision/stamina and the client uses published sprint state for visual cadence. See [UI contract](docs/CURRENCY_SPRINT_UI_0252.md).

### Alpha 0.26 · Thanh Hà Trấn — Khu chợ Đông
- Một khu chợ đầu tiên đã authored và kết nối ngoại cảnh liên tục với Tây Bắc Lộ. Không đại diện toàn trấn; các phường khác và Vân Lạc vẫn chưa mở.
- Đường nối global x=-2304, y=-54…-24; địa hình cao độ khớp đủ 27 mẫu biên; 4 phòng thật (2 nhà, khách điếm, lò rèn) có cửa đối ứng.
- Thương nhân giao dịch và học Giao thương; lò rèn có bàn dạy Luyện khí/Khai khoáng và dịch vụ chế tạo đã có; Hạ Lan có thể truyền nghề Hái dược bằng luật NPC hiện hành. NPC giữ lịch lao động/nghỉ, không nhân bản.
- 24 zone thật (5 ngoại cảnh, 19 nội thất), 43 chunk, 24 raster ngoại cảnh. Atlas giữ 19 mốc Nhân Giới, không biến lộ trình macro thành đường đi chưa dựng. Xem tài liệu Thanh Hà trong docs/.

### Alpha 0.26.1 · HUD và trang bị cơ bản

Bản debug tập trung cân chỉnh chữ/cỡ biểu diễn HUD, trả focus đúng để Space
lướt sau khi đóng cửa sổ bằng chuột, đồng nhất đường dẫn quản lý ngự hành,
và bảo toàn trình chiếu vật phẩm rơi khi đang ngự. Kế thừa bản đồ 0.26,
không thêm địa hình hay asset mới. Thiết kế và tiêu chí QA:
[HUD debug](docs/HUD_DEBUG_0261.md),
[Equipment debug](docs/EQUIPMENT_DEBUG_0261.md),
[Feature regression baseline](docs/FEATURE_DEBUG_BASELINE.md).
