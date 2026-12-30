# 1W — Kế hoạch xây dựng bản đồ Nhân Giới và Thanh Khê Thôn

**Trạng thái:** đề xuất triển khai tiếp theo Alpha 0.4. Các nhánh kỹ thuật và quy hoạch bên dưới đang làm độc lập; chưa xuất bản. Quy hoạch làng còn chờ chủ dự án duyệt. Bản này không thay đổi địa lý đã chốt.

## 1. Mục tiêu sản phẩm

- **Yêu cầu kiến trúc đã chốt:** Nhân Giới rộng lớn, mở rộng qua nhiều năm nhưng chỉ tải những vùng cần thiết để chơi mượt. Không phát hành hay nạp toàn bộ địa hình, asset, NPC và state toàn thế giới vào RAM/trình duyệt. Mỗi vùng chỉ thành nội dung chơi được sau khi zone được thực hiện và kiểm thử. Chunk streaming gameplay và tile streaming đại bản đồ là hai cơ chế độc lập.
- Đại bản đồ không chỉ là ảnh: kéo, zoom quanh con trỏ, chụm hai ngón trên mobile, chuyển cấp địa lý liền mạch. Nhìn tổng thể phải hiểu địa hình; zoom gần phải có chi tiết thật, không chỉ phóng ảnh mờ.
- Làng là một nơi người dân có lý do sinh sống: đường tới nhà/chợ/lò, ruộng và dược viên, địa thế và nguồn nước, cửa vào thực tế, NPC tự đi làm. Không bố trí nhà/cây ngẫu nhiên. Không có cốt truyện bắt buộc.
- Phong cách pixel cổ trang, Thủy Mặc đã chọn cho UI. Dùng artwork tạo bằng ImageGen; code chỉ bố trí/vẽ texture, cắt và render dữ liệu có thật. Giữ WASD, mobile joystick, đại bản đồ mở trong game, avatar hub và combat HUD gọn.

## 2. Hệ tọa độ và dữ liệu

| Phần | Hiện trạng xác minh | Quy ước phát triển |
|---|---|---|
| Địa lý macro | `world/world-layout.json`: gốc tây bắc, giới hạn 0–12.000 × 0–8.000, đại lục, 6 vực, 10 đảo, 19 landmark, 4 dãy núi và 4 sông | Khóa tọa độ/mốc/ID/coastline hiện tại; không dịch địa danh để khớp ảnh. Hỗ trợ vùng ngoài biên và bí cảnh bằng namespace riêng về sau. |
| Catalog runtime | Có bản sao macro trong `content/world-layout.json`, `world/atlas/world-layout.json`; atlas có bản sao `field.json` | Chọn `world/world-layout.json` làm nguồn duy nhất địa lý; `content/town.json`, `content/field.json` làm nguồn zone. Artifact atlas/runtime tạo bằng build từ nguồn, không sửa tay bản sao. |
| Bản đồ nhỏ | `thanh_khe_thon` [6300,4100], kích thước 1024×704; `thanh_khe_ngoai_vuc` [6360,4100], 1280×832; tile 16px | Tách tuyệt đối đơn vị macro và local px; vị trí cất bằng zone ID + local x/y. Macro anchor là liên kết địa lý, không phải tile pixel. Thêm footprint khi khảo sát/duyệt, không suy ra kích thước vật lý từ ảnh. |
| Bản đồ chơi | World Rust sở hữu collision và điều phối NPC; TypeScript render, minimap; `content/town.json` có design metadata chưa nối hết vào runtime | Geometry, collider, road graph, POI, district, typed decor cùng một hợp đồng schema. Minimap, engine và NPC dùng dữ liệu chung. |
| Chính trị | Đại Chu Quốc và cấp hành chính dự kiến; tuyến trao đổi hàng cấp macro chưa phải tuyến di chuyển thực tế | Quyền sở hữu quốc gia/tông môn/lãnh địa là lớp mutable riêng, không biến đổi bờ biển hoặc ID vùng tự nhiên. |

Phân cấp: **Nhân Giới → Đại lục → Châu/Vực → Quốc gia hoặc thế lực → Thành/Phủ → Trấn → Thôn → Zone → Chunk → Tile.** Không ép đảo, cấm địa, bí cảnh vào một quốc gia. Catalog đề xuất gồm `id,parent_id,kind,name,macro_anchor,bounds?,status,zone_id?,layout_revision`; `status=planned|surveyed|playable` do manifest build xác thực. Chỉ hai zone hiện có được hiển thị là đã mở. Các đề xuất hành chính/landmark phụ cần duyệt, không được coi là biên giới đã chốt.

## 3. Roadmap (thứ tự phụ thuộc, không phải lịch cam kết)

| Pha | Việc bàn giao | Điều kiện chuyển pha |
|---|---|---|
| P0 — Khóa nguồn | Catalog một nguồn, tool build projection, ID/anchor/geometry validation và manifest status. Cấm sửa các bản JSON sinh ra. | So sánh canonical trước/sau, tất cả mốc cũ trùng; Rust và atlas đọc chung dữ liệu. |
| P1 — Ổn định zoom | Camera dùng một phép world→screen và inverse; fit, focus, pan, wheel, pinch, minimap, search, resize; candidate atlas precision. P0/P1 có thể chạy song song với review nhưng phải hợp nhất bằng chung contract. | Round-trip và thao tác browser thật đạt. Không đổi macro root. |
| P2 — Duyệt quy hoạch làng | Bản vẽ top-down có lô đất, footprint, cửa/đường/POI/cầu, điểm hoạt động NPC. Đối chiếu hướng địa lý và ảnh gameplay mong muốn; chủ dự án duyệt trước khi di chuyển nhà/cơ sở. | Sơ đồ được duyệt, không lấy ảnh concept làm map gameplay. |
| P3 — Dựng Thanh Khê thật | Domain: schema optional, collider/roads/NPC nav, save migration. Content: tọa độ, lots, typed decor. Art: bộ asset ruộng/đất/viền cỏ/cầu/quầy/đá. Client: renderer và minimap từ same geometry. Chạy song song sau khi đóng contract P2; QA độc lập sau merge. | Mọi cửa/POI có đường tiếp cận; bridge collision chính xác; NPC đi làm thật; mọi action/quest/save cũ giữ được. |
| P4 — Chi tiết đại bản đồ | LOD và icon/texture tile generated, tải theo viewport, cache giới hạn. Dùng footprint zone P3 thật khi zoom cấp làng/cánh đồng. Cấp vùng/quốc gia chỉ thêm địa danh bảo toàn bố cục đã duyệt. | Deep zoom thấy thông tin theo cấp; địa danh chưa xây không giả playable. Profile thực trên desktop/mobile. |
| P5 — Streaming gameplay | Thiết lập chunk manifest, truy xuất lười, active set và halo, prefetch theo hướng/tốc độ, quản lý vòng đời và state bền vững; thử ngay ở hai zone hiện có và vùng liên kết trước khi làm vùng lớn. | Trình duyệt/server chỉ tải working set cục bộ; seam, NPC, combat, lưu/khôi phục và tải chậm vượt qua kiểm thử thực tế bên dưới. |
| P6 — Mở rộng | Duyệt Thanh Hà Trấn → Vân Lạc Thành và vùng kết nối; overlay ownership; sau đó ngự kiếm/ngự khí/độ cao theo gameplay authority Rust, điều chỉnh prefetch cho tốc độ cao. | Mỗi zone mới có gate pair, scale, nav, asset license/provenance, save compatibility và test trước khi công bố. |

P0/P1 không chờ art; P2 thiết kế có thể chạy ngay. **Không chờ sinh cả Nhân Giới rồi mới có map chơi.** Tập trung P3 cho làng đầu tiên chuẩn trước khi nhân rộng.

## 4. Chuẩn camera và LOD

Một camera canonical trong atlas: scale CSS px trên một macro unit, center world, viewport CSS px; DPI chỉ nhân kích thước backing canvas. Giữ điểm dưới chuột/tâm pinch đứng yên khi không bị clamp; pan/resize/clamp dùng cùng transform. Minimap đặt khung viewport từ phép inverse, không tự tính tỷ lệ riêng. Fit theo viewport, focus theo bounds và khoảng cách marker (không mặc định tăng zoom vô hạn).

| Cấp | Hiển thị khi đủ chỗ đọc | Nguồn |
|---|---|---|
| Nhân Giới | Biển, đại lục, vực, núi/sông chính, tên mốc lớn | Canonical polygon, river, route + texture |
| Vực/quốc gia | Địa hình phụ chi tiết, đường/hành lang, quốc gia/thành/trấn | Layer địa lý và chính trị tách biệt; dữ liệu surveyed |
| Thành/trấn | Đường, cụm công trình, vị trí cổng/phố/đất | Surveyed data, không tạo thêm cảnh quan giả |
| Thôn/zone | Sông, cầu, footprint nhà, POI, đường, cổng, vùng đang chơi | Dữ liệu Rust/content thực P3, chuyển hệ bằng zone bounds đã duyệt |

Ngưỡng chuyển cấp theo mật độ px đơn vị, độ dài đường viền và tránh trùng label; dùng hysteresis để không nhấp nháy. Không nhất thiết dùng bốn phần trăm zoom cứng. Khi chưa đủ local footprint, vùng chỉ có marker/ghi rõ “Chưa mở”; không biến ảnh AI tưởng tượng thành sơ đồ. Giữ lựa chọn/search khi thay LOD.

Art từ palette nguyên bản: PNG texture không có bờ biển, chữ, ranh giới, sông giả; clip vào hình học thật. Lớp vector canonical giữ nét ở độ phân giải thiết bị, chất pixel nhất quán của texture. Chỉ render tile/label trong visible extent; cache LRU khóa `layer,level,chunk,art_revision`. Mục tiêu cấu hình thử chunk 32 hoặc 64 tiles, không khóa cứng trước profile; giữ ngân sách cache đề xuất ≤64 MiB desktop/≤24 MiB mobile và có giới hạn tuyệt đối. Đo p95 frame <16,7ms desktop, <33,3ms mobile khi pan/zoom ở thiết bị kiểm thử; nếu không đạt, giảm tải chi tiết/draw call và công bố thiết bị đo. Không coi mục tiêu là kết quả đã đo.

## 4a. Kiến trúc tải vùng theo nhu cầu (yêu cầu bắt buộc)

**Hiện trạng Alpha 0.4:** Rust `World::load_id` deserialize cả JSON zone bằng `include_str!`, WASM cùng engine; client lấy cả World từ `/api/world` hoặc WASM rồi render phần thấy được. Chỉ hai zone nhỏ đang hoạt động. Culling sprite/camera không đồng nghĩa streaming. Hai ứng viên atlas kỹ thuật và world catalog hiện tách riêng/staging, không phải cơ chế tải chunk địa hình gameplay đã phát hành.

### Hai hệ streaming riêng

| | Atlas (đại bản đồ) | Gameplay (zone/chunk) |
|---|---|---|
| Đơn vị | Raster/vector tile theo LOD, texture và overlay | Tilemap, static geometry/collider, nav cell, POI cục bộ; delta dynamic thực |
| Khóa | `(world_id,map_version,layer,lod,col,row,art_revision)` | `(namespace,zone_id,layout_revision,cx,cy)` |
| Khi tải | Camera đại bản đồ hoặc viewport đổi zoom | Vị trí người chơi/camera, hướng di chuyển, tương tác, cổng, vùng chiến đấu |
| Khi thiếu | Coarse ancestor/ảnh deterministic, vẫn đúng địa danh; báo lỗi chi tiết nếu cần | Không cho đi vào collision chưa sẵn sàng. Prefetch trước biên, nếu chậm báo đang tải, không xuyên tường/biển |
| Dữ liệu tuyệt đối chủ | Canonical macro (coast, polygon, river, marker) | Rust simulation, một nguồn world geometry + mutable state |
| Khi rời | Hủy request ngoài viewport, LRU decoded | Lưu state thay đổi, hủy fetch stale, unload render; server giảm/đóng simulation theo chính sách |

Ứng viên tile pipeline hiện dùng 512px logical + gutter 2px mỗi cạnh, L0 1536×1024, L1 3072×2048, L2 6144×4096, tải tile viewport, tối đa 6 fetch song song và LRU 64 decoded tiles. Chưa xác minh browser của ứng viên đó. Giới hạn số entry phải đi cùng ngân sách **bytes resident**: 64 bitmap RGBA 516² đã ~65 MiB chưa kể backing canvas; bắt buộc điều chỉnh cache theo thiết bị và số tile đang dùng (không gọi 64 tile là đảm bảo mobile). Vector canonical vẽ bên trên raster, thiếu raster vẫn thấy địa lý. Atlas đóng thì release bitmap/fetch; mở lần nữa lấy mức coarse trước. Không tải atlas detail trong lúc combat trừ khi người chơi mở map.

### Working set gameplay

- Chọn chunk gốc đề xuất 32×32 hoặc 64×64 tile 16px; thử đo cả hai. Tọa độ chunk theo phép floor(local px / kích thước chunk px) nhất quán kể cả namespace mở rộng âm; mỗi object có stable ID, footprint và **owner chunk** quyết định duy nhất; các chunk lân cận có spatial reference cho mái/vật cản/vùng ảnh hưởng tràn biên. Global zone manifest nhỏ có bounds, chunk dimensions, geometry hash/revision, base terrain, gate/entry, các chunk có nội dung; không nhúng toàn bộ zone vào manifest.
- **Active set:** chunk giao camera rect + chunk chứa player + những vùng Rust đang có người chơi/đối tượng giao tranh. Client chỉ nhận các chunk/player-relevant entity cần thiết; server simulation realtime chỉ giữ active + interaction halo. **Halo:** ít nhất một vòng chunk (tham số đo đạc) hoặc đủ radius tấn công/va chạm/vision/NPC route hiện tại; chọn phần lớn hơn. Không có hitbox/skill đi qua vùng chưa nạp collision. Render có overlap gutter đủ sprite/canopy để không mất hình tại seam.
- **Prefetch ring:** thêm vùng theo hướng vận tốc, kích thước viewport, tốc độ cao nhất hiện tại × thời gian tải p95 + margin; ưu tiên collision/nav/terrain trước art high-res, actors và ambient. Khi tiếp cận gate, tải chunk spawn + halo của đích bình thường; chỉ chuyển world ID khi Rust đích đã chuẩn bị xong. Khi đổi hướng nhanh hoặc dịch chuyển, hủy request cũ bằng generation/epoch, không commit gói của zone/revision trước. Hạn chế concurrent fetch và giải mã texture trên mỗi frame.
- **LRU + hysteresis:** vùng đã đi qua giữ ngắn hạn ngoài active ring để tránh tải đi tải lại; giới hạn cache theo số chunk + tổng bytes. Pin active/halo cho đến hết action, pin chunk có delta dirty cho đến khi commit. Khi bộ nhớ thiếu, evict cache ngoài active trước, hạ chất lượng art, không evict collision bắt buộc. Asset bundle tham chiếu bởi manifest deduplicate; cùng sprite không tải lại ở mỗi chunk. Khi đóng zone, giải phóng texture, actor view và request không còn sử dụng.
- Ưu tiên endpoint/transport tải theo chunk (`/api/world/{zone_id}/manifest` và `/api/world/{zone_id}/chunks/{revision}/{cx}/{cy}` là contract đề xuất, chưa có). Dữ liệu immutable dùng ETag/hash/cache; state delta theo sequence/tick và interest set. WASM offline tương lai tải static chunk theo fetch/module bridge thay literal `include_str!` toàn bộ dữ liệu lớn; dùng chính Rust kiểm tra gameplay. Không tải mọi PNG/JSON ngay khi khởi động; backend native cũng truy xuất lazy, không parse toàn bộ map vào mỗi process.
- **Ngự khí/ngự kiếm/ngự không:** cùng hệ coordinate/zone. Prefetch kéo dài theo vận tốc dự báo và đường bay; camera zoom out thì chỉ lấy low-LOD art cho vùng nhìn thấy, giữ collider/authority trong vùng tương tác. Khi phía trước chưa sẵn sàng, giảm tốc/đợi hợp lệ có thông báo (không teleport, không cho đi xuyên địa hình). Chính sách độ cao, obstacle và quyền vào vùng Rust kiểm tra, không để client tự quyết.

### Seam, mô phỏng và tính bền vững

- Player và projectile kiểm tra collider theo swept path qua biên chunk; lấy geometry hai phía, deduplicate ID. Combat ở seam có một authoritative entity/tick, không phát hai hit, không reset cooldown, không có bức tường vô hình chỉ vì chia lưới. Với crossing sang zone khác, giữ gate rule và không mặc nhiên nối qua biên không có nội dung.
- NPC có nav graph liên chunk và điểm anchor ổn định. NPC active qua seam chuyển interest/owner simulation không nhân đôi; đường hẹp/cầu dùng cùng collider. NPC không nằm trong active set có lịch/nhu cầu coarse với timestamp, không tick sprite/AI/pathfinding mọi nơi 20Hz. Khi vùng được đánh thức tính lại trạng thái từ delta thời gian và lịch deterministically; không replay hàng triệu tick, không teleport NPC đang quan sát, không sinh lại vật phẩm tùy ý.
- Lưu entity ID, zone/local position, health, action/cooldown/quest/resource timers, ownership và world clock độc lập khỏi cache tải. Ưu tiên absolute in-game timestamp cho respawn/maturation/cooldown. Eviction không phải reset: flush delta bền vững trước unload, reload lấy snapshot + delta đúng revision. Nếu vùng có người chơi khác, server giữ simulation theo working set **tất cả** người chơi; hệ multiplayer còn là tương lai, không tuyên bố đã hỗ trợ. Cache client chỉ presentation, không cấp quyền hoặc thay drop/tu vi.
- World clock liên tục dù zone ngủ: định rõ hành vi offline (điều gì có tiến triển theo game time/server time, không tự động reset). Save/migration cũ giữ layout revision, realm, inventory, profession, mastery, quest và cooldown. Kịch bản thiếu mạng: retry/backoff có giới hạn, giữ state hiện tại, không dùng fake geometry che lỗi.

### Kiểm thử và ngân sách của P5

- Chạy Rust native/Axum thật và Rust WASM thật với chunk assets/endpoint thực, save riêng. Ghi network/decoded bytes và cache resident, active simulation count, thời gian fetch/parse/decode p50/p95, frame time, thời gian boot và tiếp cận seam. Thiết lập budget theo profile thiết bị; chứng minh footprint bộ nhớ ổn định khi đi xuyên nhiều vùng, không tăng tuyến tính theo toàn bộ map. Không coi fixture nhỏ 2 chunk hay mock network là nghiệm thu thế giới lớn.
- Route qua đường/cầu/collider cắt seam theo cả hai hướng, chạy/né, combat xuyên seam, NPC đi từ nhà sang chợ khác chunk; mỗi projectile/hit/quest/reward đúng một lần. Đi qua gate nhiều lượt, quay lại chunk đã evict, xác minh HP/tài nguyên/thời gian/cooldown/NPC/quest vẫn đúng.
- Throttling thực bằng browser/network test, request fail/retry, đổi hướng khi fetch đang chờ, resize/camera nhanh, preload khu kế và speed stress cho dự kiến flight. Khi tính năng bay thật chưa tồn tại, speed stress chỉ chứng minh loader, không tuyên bố đã nghiệm thu bay. Đo cold/warm cache, desktop/mobile emulation và điện thoại thật trước release vùng lớn.
- Kiểm tra atlas độc lập: mở/đóng, pan/zoom nhiều LOD chỉ yêu cầu visible set, ancestor fallback, cache có trần bytes, thiếu tile không nhầm thành khu vực playable; overlay không làm thay đổi trạng thái gameplay. Cần browser thật ghi network timeline; unit test math và test bytes tile chỉ là kiểm tra cấu trúc.

## 5. Quy hoạch Thanh Khê Thôn (đề xuất duyệt, không phải bản hiện tại)

Địa lý: làng ở Trung Châu, tuyến phát triển Đại Chu Quốc → Vân Lạc Thành → Thanh Hà Trấn → Thanh Khê Thôn. Trấn nằm tây bắc, Ngoại Vực ở phía đông; hệ sông macro giữ nguyên. Suối local là phụ lưu từ vùng cao bắc/tây bắc xuống nam, không phải bản thu nhỏ nguyên xi sông Thanh Khê macro.

- **Tây:** Khê Cốc, thác đầu nguồn và hai cầu; lối bờ, dược liệu, cây sinh cảnh ẩm.
- **Bắc:** Xóm Bắc, ba lô nhà có sân/ngõ nối Phố Chợ; trà quán, dược đường quay cửa ra ngõ. Giữ hành lang dự trữ phía bắc-tây-bắc tới trấn nhưng chưa đặt gate cho map chưa tồn tại.
- **Giữa:** Sân Làng có giếng và lô quầy dự trữ, đất/đá lát vừa phải; trục đường chính 32px từ cầu tới Cổng Đông, ngõ 24px, đường vườn 16–24px. Không đặt vật cản giữa trục.
- **Đông bắc:** Xóm Lò với sân, kho củi, quặng sát gò đá, cách khu nhà.
- **Đông và đông nam:** Võ Trường riêng mộc nhân, Xóm Đông nhà có sân, cổng gác và lối về Ngoại Vực.
- **Nam:** Nam Điền, luống trồng và dược viên; Tĩnh Viên riêng cho Linh Khê Đài/tu luyện, trúc hoa dùng có chủ đích. Lô dự trữ cho shop tương lai không phải shop đã hoạt động.

Giữ zone 1024×704, spawn [519,359], đường cổng Đông [1004,281] → Ngoại Vực [72,416], cổng tây Ngoại Vực [25,416] → [955,281]. Giữ ID NPC, quest, nhà/POI; bản quy hoạch chi tiết (bảng tọa độ/lô/door/road graph) nằm trong *THANH_KHE_VILLAGE_MASTERPLAN.md*, ứng viên đang chờ duyệt. Khi chưa triển khai collider sông polygon, giữ dải sông x96..180 và cầu y256..304, 520..568; không render bờ uốn/mương nước khiến người chơi thấy khác collision. P3.2 mới xem xét polygon nước uốn khúc và bridge override thật.

NPC đi giữa nhà–nơi làm việc–điểm nghỉ theo route graph và NavGrid có terrain cost; player đi tự do. Chừa cửa 24px, POI 24px, đầu cầu 32px; tree instance có stable ID và species, không gán loại bằng index modulo. Trước khi render art, flood-fill geometry, kiểm tra lối vào từng nhà và đường NPC.

## 6. Hợp đồng engine, art và migration

- World schema versioned: district/lots, road graph, surfaces, river features, decor instance, door/actor/POI/gate/footprint. Các field mới optional để đọc map trước đó; Rust xác thực geometry và phát qua API/WASM, TypeScript render cùng contract. Nghề/quest/cultivation không thay logic.
- `layout_revision` cho save. ID tài nguyên, quest, inventory, cảnh giới, tu vi, cooldown và world_id giữ nguyên. Nếu vị trí cũ rơi trong collider mới, tìm điểm đi được gần nhất bằng BFS; trường hợp không có điểm hợp lệ mới về spawn. Migration lặp lại phải ổn định; chỉ chạy khi layout revision đổi, không tăng/reset tài nguyên. Không dùng save thật làm test.
- Art agent tạo ruộng/luống, đất, cỏ viền, hàng rào, quầy, kho củi, đá, cầu, foliage; dùng nhà/sprite đã tạo nếu phù hợp. Manifest ghi file, nguồn atlas ImageGen, kích cỡ, alpha, feet anchor, collision footprint tham chiếu và SHA. Không kéo méo sprite, không dùng PNG nguyên concept có chữ hoặc map giả. Tách art phủ mái khỏi footprint.
- Tầng macro không sửa alpha gameplay; zone migration không cập nhật mốc macro; phân tách file ownership để tránh ghi đè.

## 7. Swarm / file ownership

| Vai trò | Phạm vi |
|---|---|
| Catalog / tool build | `world/world-layout.json` đọc-only, script xác thực/generate artifact từ canonical và source content; phối hợp atlas |
| Atlas camera / LOD | `world/atlas/atlas-{geometry,interaction,render}.js`, template & tests; artifact build do integrator |
| Village planner/content | masterplan, `content/town.json`, `content/npcs.json` sau duyệt; ID và anchors chung |
| Rust domain / nav / migration | `src/domain.rs`, `src/npc*.rs` (theo module thực tế), save serde, WASM/native cùng contract |
| Client gameplay map | `client/game.ts`, minimap/renderer; tránh ghi đè avatar hub/UI |
| Art | `art/source/`, PNG runtime và manifest; không tự đổi collision |
| QA độc lập / integrator | patch review, build tất cả artifacts, test real runtime, screenshot, release gate |

Một owner mỗi file; đóng schema trước khi lập trình; các nhánh candidate cô lập. Thảo luận với chủ dự án về thiết kế song song; không merge bố cục làng chưa duyệt.

## 8. Checklist nghiệm thu / release gate (không mock)

1. **Địa lý:** so sánh hash/toạ độ/ID geometry đã khóa, 6 vực, 10 đảo, 19 landmark; field là playable anchor riêng. Không có bản sao drift. Chế độ zoom/LOD không đổi vĩ độ giả hoặc di chuyển địa danh.
2. **Atlas thật:** build `python world/atlas/build_atlas.py`, chạy `node world/atlas/verify-atlas.mjs`, browser thật trong overlay game (không mở tab khác). Wheel anchor sai lệch <0,5 CSS px khi không clamp, inverse zoom không drift, search/focus/minimap/fit/drag/resize/reopen. Touch pinch hai ngón có translation, bỏ một ngón vẫn kéo, ngón thứ ba bỏ qua, cancel dừng. Kiểm tra 360/390/768/1366/1920 CSS px và DPR 1/1,25/2/3; mobile 390px focus marker giữa hai map cách ≥36 CSS px. Candidate precision báo 11.760 lượt round-trip pass; browser còn chưa xác minh, không gọi là hoàn tất.
3. **Geometry làng:** flood-fill và sample real `World::blocked` bước 4px, lối tới mọi cửa/POI/gate/NPC; road clearance ≥5px. Nước ngoài cầu không đi được, cả hai chiều cầu đi được, không xuyên nhà/cây/đá; minimap trùng terrain. Test chuỗi spawn–chợ–trà–đan–lò–mộc nhân–đài–ruộng–cầu tây–herb–cổng và quay về chính xác. 
4. **NPC:** real engine ít nhất 1 ngày game (240s engine time theo proposal, xác minh thời lượng thực). Route không mắc kẹt, tới anchor và đi đúng vùng phù hợp; giao quest Mộc Nhi/Châu Sơn thật, không ép nhiệm vụ; đi zone khác rồi về không reset tiến độ/cooldown.
5. **Save & game domain:** `cargo test`, build Rust WASM; HTTP Axum với save tạm, WASM exports cùng Rust, các test `tests/zone_e2e.mjs`, `legacy_save_e2e.mjs`, `village_wasm_e2e.mjs`, NPC/quest/HTTP/combat hiện có; cập nhật tuyến đường test theo layout mới nhưng không bỏ assertion. Reload save cũ ở tọa độ an toàn và bị block; giữ realm, tu vi, inventory, mastery, quest, zone. Giết quái chỉ tăng kỹ năng, không tăng tu vi.
6. **Visual + hiệu năng:** gameplay thật từ cầu, chợ, ruộng, đài, cổng, xóm đông; chụp ảnh desktop/mobile map overview/region/detail; không nhà chắn đường/nhãn, joystick không chồng HUD, avatar hub/bản đồ trong game hoạt động. Ghi p95 frame/cache và thiết bị test. Mobile giả lập không thay thiết bị thật.
7. **Streaming (khi P4/P5 vào release):** network trace atlas và gameplay độc lập, active set/halo/prefetch đúng, cache bytes bị chặn, stress tốc độ/seam và state eviction theo §4a; đo tài nguyên qua nhiều zone thực. Không dùng 2 zone nhỏ làm bằng chứng đã chịu được toàn Nhân Giới.
8. **Release:** tích hợp staging, review artifact & screenshot, QA độc lập đạt mọi đường dẫn liên quan. Chỉ lúc đó mới hợp nhất Git/deploy; nếu lỗi giữ last good và báo mục đang chờ. Không quảng cáo multiplayer, vùng chưa xây hoặc map mới chưa qua test là đã hoàn thành.

**Tài liệu ứng viên để đối chiếu:** MAP-PRECISION-HANDOFF.md (precision và tiêu chí zoom), THANH_KHE_VILLAGE_MASTERPLAN.md (quy hoạch chi tiết). Khi duyệt và merge, lưu cả tài liệu liên quan cùng roadmap trong docs và cập nhật `docs/WORLD_MAP.md` + `docs/IMPLEMENTATION_STATUS.md` theo kết quả thực.

## Revision sau owner QA 30-12-2026
Alpha 0.5.0 catalog/atlas tile đã live. P2/P3 master plan dựng và QA candidate; P5 client streaming HTTP/WASM thật (field 2/6 viewport hẹp), chưa server cold unload. **Gate mới P3/P5 [Seamless Exterior](SEAMLESS_EXTERIOR_SPEC.md)**: không F gate, jump map, teleport hoặc full loading screen ngoại cảnh. Zone là partition nội bộ, chunks trong shared exterior coordinate liên tục. Interior/floor/bí cảnh riêng. Không publish trước browser seam+migration đạt. [Village Life](VILLAGE_LIFE_SPEC.md) thêm dân cư tuổi/nghề, nhà nhiều tầng và công việc thật, chưa release.

### Khóa địa hình theo đại bản đồ (chủ dự án 30/12)
Nhân Giới là nguồn địa lý gốc, không phải ảnh trang trí. Mỗi map local phải có macro anchor, quan hệ địa hình vùng, hướng, lưu vực/hướng sông, đường nối và sinh cảnh đá/cây/đất/nước; dùng dữ liệu có ID và version. Đối chiếu trục đường, collider, sprite/POI tài nguyên, đường NPC giao nhận. Không dời địa danh để khớp ảnh, không suy diễn scale macro khi chưa khảo sát và không dựng cả map như screenshot. Mọi mở rộng cần qua validator địa lý và test game thật.
