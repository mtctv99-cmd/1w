# Thanh Khê Thôn — bản quy hoạch 0.5 (đề xuất chưa xuất bản)

## Vì sao làng hiện tại không thuyết phục

Đã kiểm tra ảnh phản hồi 10:11, content/town.json, content/npcs.json, client/game.ts, Rust domain và NPC navigation trong 1w-demo-integrated. Ảnh xác nhận một tấm cỏ lặp lại + đường đá thẳng tắp + nhiều cây cùng mật độ, nhà tách rời không có thửa đất/sân/hàng rào/lối sinh hoạt. Có thác nhưng đầu/đuôi suối đều cắt biên, không có mạng lưới nước hay cốt địa hình. Các bụi cây mọc sát đường và cửa; cây hoa, thông, trúc xuất hiện do thứ tự mảng (%13/%9/%5), không theo sinh cảnh. Nhà cùng sprite nhưng không có khác biệt về lô, công năng; quảng trường quá rộng nhưng thiếu hoạt động.

Dữ liệu design.districts đã tồn tại nhưng World struct Rust không deserialize trường design; client không nhận quy hoạch. Renderer cắt 7 PNG terrain theo hình chữ nhật path, hardcode thác ở y169 và các tảng đá. Bản đồ nhỏ vẽ ground + footprint nhà + POI; quy hoạch/địa hình/đường đi không có lớp thống nhất. NPC A* 8px chỉ tránh World::blocked, không ưu tiên đường dân sinh. World::blocked dựa cầu, dải sông x96..180, footprint nhà (trừ mái), thân cây và props radius. Vì vậy thêm ảnh đẹp vào renderer không tạo làng đúng logic.

## 1. Khóa địa lý

Giữ zone thanh_khe_thon, macro [6300,4100], 1024×704, bắc ở trên, tile 16px. Thanh Hà Trấn ở [6100,3940] về tây bắc; Ngoại Vực [6360,4100] phía đông. Sông Thanh Khê trên atlas chảy từ đông bắc về tây nam hợp Thiên Hà. Suối địa phương là phụ lưu nhỏ từ đồi bắc/tây bắc hướng nam, sau đó nhập hệ Thiên Hà ngoài zone; không đổi hình học sông vĩ mô. Không đặt tên hai con sông là cùng đoạn tỷ lệ. Cổng Đông [1004,281] / trở về [955,281], đích ngoại vực [72,416] giữ nguyên. Bờ Tây là vùng ven nước/dược liệu, không phải trục thông sang vô cực. Dự trữ lối đi tới trấn ở bắc-tây-bắc (225,5), chưa có gate/teleport nếu map chưa tồn tại.

## 2. Master plan (tọa độ local, AABB = [x,y,w,h])

| ID | Khu vực | Phạm vi | Mục đích / địa hình |
|--|--|--|--|
| river_valley | Khê Cốc | [0,0,200,704] | sườn cao đầu nguồn, thác, hai cầu, cây bản địa, bờ thấp đi bộ đánh cá |
| north_homes | Xóm Bắc | [208,16,232,224] | ba nhà quay cửa nam, lối ngõ nối ra chợ; vườn nhà nhỏ |
| north_market | Phố Chợ | [432,72,304,208] | trà quán, dược đường, sân trước và lô hàng; hàng quay ra ngõ nội bộ |
| village_square | Sân Làng | [360,288,312,120] | giếng, meeting, thương nhân lưu động, hai lô quầy; không lát kín đất đến mép bản đồ |
| forge_quarter | Xóm Lò | [752,24,240,224] | tách lò nóng khỏi nhà đông người bằng sân đất; dự trữ đống củi/lò phụ và mép đồi đá |
| west_farms | Nam Điền | [208,384,240,280] | ruộng thấp, dược viên có luống; đường từ cầu nam và nhà nông dân |
| shrine_grove | Tĩnh Viên | [464,448,192,224] | đài thờ, sân tu luyện, trúc/hoa có chủ đích; không đặt luyện võ kề nơi tĩnh tu |
| training_yard | Võ Trường | [720,304,152,112] | mộc nhân ở giữa sân đất, lối vào rộng, không có quái |
| east_homes | Xóm Đông | [712,432,280,240] | hai nhà/thửa sân/cây ăn quả; ngõ nối xóm lò và ruộng |
| east_exit | Cổng Đông | [904,240,120,88] | đường rẽ sang ngoại vực; sân trạm gác; không đặt cây che cổng |

Các khu chia chức năng nhưng không bắt buộc người chơi phải làm nghề ở một khu. Sau này các lô trống là cơ sở cho shop của người chơi; chưa quảng cáo có shop vận hành thật.

### Nhà và cửa (ID cũ giữ nguyên; tọa độ mới chính xác)

Mái hiển thị tự do dựa sprite; footprint va chạm theo nền, cửa phía nam. Lối trước cửa tối thiểu 24px thông. Các nhà dùng w/h cũ và vị trí mới:

| ID | x,y,w,h | Cửa (feet) | Vai trò |
|--|--|--|--|
| home_c | 224,32,96,70 | 272,120 | hộ dân làng đầu ngõ |
| home_a | 336,48,96,70 | 384,136 | nhà Lâm Tâm |
| home_d | 224,152,96,70 | 272,240 | nhà phụ, sân dân cư |
| tea | 448,112,112,74 | 504,204 | thương nhân trước cửa |
| apothecary | 584,120,111,75 | 640,213 | dược sư phía trước |
| forge | 800,104,110,82 | 855,204 | sân nghề và quặng phía bắc |
| home_e | 240,408,96,70 | 288,496 | nhà nông, kho nong trống |
| sect_shrine | 512,536,98,64 | 561,618 | điện thờ, khu linh khí phía trước (nam), sân hành lễ phía bắc; path vòng tránh footprint |
| home_b | 720,480,96,70 | 768,568 | Mộc Nhi + Châu Sơn; sau này chia hộ |
| home_f | 872,464,96,70 | 920,552 | nhà hộ đông |

Không đẩy vị trí đổi chỉ trong renderer. Asset metadata phải nêu pivot chân và footprint; ảnh nhà có thể tràn qua mái nhưng cửa phải khớp mặt đất. Dùng generated sprite hiện có với biến thể bối cảnh, không kéo méo.

### Giao thông có trục–ngõ–sân

Sửa road graph trước khi đặt cây. Mặt đường chính đá 32px (xấp xỉ 2 tiles); ngõ dân đất 24px; đường mòn vườn 16–24px. Đường không cần là polyline nhẵn hoàn hảo, cho phép rìa bất quy tắc ±3px nhưng footprint không đổi. Tim đường:
- Đường làng [8,281] → [224,281] → [352,281] → [432,281] → [656,281] → [720,267] → [896,267] → [952,281] → [1004,281]. Khớp cầu bắc y256..304; mặt cầu không lát tràn bờ.
- Ngõ xóm bắc [272,281] → [272,240] → [336,240] → [336,136] → [272,136] và [384,136]; tránh xuyên nhà home_d. Đường dự trữ tới trấn chạy x=208 ở mép xóm từ y=281 đến 8.
- Trục chợ [504,204]→[504,281], [640,213]→[640,281]; sân đá chủ yếu [392,296,244,96], nối đường 2 đầu, giữ giữa quảng trường đi xuyên.
- Ngõ lò [855,204]→[855,267]. Lối tới quặng quay ra mép đồi phía đông x936, không đi xuyên lò.
- Võ trường [796,267]→[796,320], sân [736,320,120,88]; mộc nhân (796,360).
- Bờ Tây x=36; [36,281]→[36,545] tới cầu nam; lối bờ tới dược liệu. Hai cầu y256..304 và 520..568.
- Đường cầu nam [8,544]→[224,544]→[352,544]→[352,408]→[416,408]→[416,392]; nhánh x288 từ cửa home_e đến y544. Đặt ruộng và luống về nam của y544, giữ hành lang từ cầu.
- Tĩnh Viên [560,392]→[560,496]→[496,496]→[496,624]→[560,624]; lối vòng phần tây cho cửa đài nam, sân vận công trước mặt bắc không xuyên building [512..610,536..600].
- Xóm Đông [896,267]→[896,424]→[840,424]→[840,568]→[768,568] và [920,568]; nhà home_f ở đông của đường x840; lối từ ngõ y568 đến sân nghề/dược thảo.
- Bến/góc sông chỉ là điểm cảnh quan tới khi có nghề câu cá thật.

## 3. Nước, ruộng, đất, thảm cây (dữ liệu, không hardcode trong renderer)

### V1 tương thích cấu trúc River hiện tại

Giữ x=96..180 và hai cầu. Khai báo feature north_falls [103,64,70,112] với flow south; dải đá vách nguồn [100,20,70,120] nằm bên trong dải blocked river. Mép bờ tây [0..96], bờ đông [180..208] không dựng nhà; không lấy từng cây phủ đều. Cây bản địa tập trung ở bờ ẩm thành cụm, trống đầu cầu ít nhất 32px. Dòng chảy animated cùng direction từ metadata; thác là node, không phải hardcode y169. V1 chưa tạo bờ quanh co ảnh giả lệch collider.

### V2 sau khi chốt schema (không đổi collision lén)

Feature stream source/banks từ một polygon/centerline spline; nếu làm uốn khúc hoặc mương ruộng, server kiểm tra polygon/grid nước với player radius, cầu là walkable override chính xác; render clip, minimap, NPC cùng data. Prototype nước uốn khúc x138→122→147→135→122→140 (y=0,130,280,400,545,704), width=84; nếu áp dụng phải cập nhật cầu xuyên suốt bờ và port tests. Kênh nông nghiệp thực chỉ thêm khi collider/bridge thật. V1 ruộng tưới bằng gầu/mương khô, không vẽ dòng nước có thể đi xuyên.

### Lô và môi trường

| Stable ID | Bounds | Nội dung |
|--|--|--|
| market_stall_w | [402,304,48,24] | hai lô dự trữ, để hành lang trung tâm và mặt tiền thương nhân |
| market_stall_e | [584,304,44,24] | như trên |
| market_well | [618,366,24,24] | giếng nước dùng chung, chân [630,382], radius12; không được ở giữa trục đi |
| farm_paddy_a | [216,580,112,72] | luống lúa theo hàng, glyph texture ảnh generated, không harvest giả |
| farm_herbs | [376,488,72,112] | dược viên chứa herb_a (400,520), mặt cỏ thuốc và rãnh đất |
| farm_orchard | [352,592,96,72] | cây ăn quả theo hàng thưa, lối thu hoạch trống |
| forge_yard | [784,200,136,48] | sân nền đất nện trước lò, kho củi/quặng ở mép; chừa cửa và ngõ |
| forge_ridge | [928,32,80,188] | gò khô đá, ore_a [959,180]; đá thật có radius hoặc polygon chắn |
| east_ore_edge | [936,596,64,84] | bãi lộ đá rìa xóm; ore_b [970,626], tiếp cận từ x920 |
| shrine_front | [528,464,64,64] | sân đài, altar [561,496]; không đẩy vào tường |
| east_herb_patch | [920,352,64,64] | herb_b [952,384], lối rẽ x896→[952,384] |
| west_herb_patch | [55,432,35,72] | herb_west_bank [65,464]; không đặt cây chắn |

**Tree placement:** chuyển từ array index sang typed `decor_instances` có stable id, kind, feet x/y, radius, asset_key, district_id. Ưu tiên tái dùng prop-tree/pine/bamboo/cherry hiện có: bờ thấp cây lá rộng (mật độ 55–85px/nhóm), đầu suối và mép đồi thông + đá cụm 2–4, hàng trúc sau đài và dọc rìa sân, hoa chỉ 2 cây trước đài [506,626],[616,626] và tối đa một cây hộ dân. Cây ăn quả dùng sprite lá rộng; hàng thưa. Cấm dùng modulo index đổi species khi thêm cây. Khoảng trống 16px từ đường, 24px từ cửa, 24px POI, 32px hai đầu cầu; canopy overhang cho phép tối đa 8px đường ngoài trời nếu không che người. Tối đa khoảng 55 cây trong lô rõ mục đích; ít hơn 84 hiện tại. Đèn đặt cạnh đường thật ở cầu, cổng, chợ và đài; không xếp 4 đèn ngẫu nhiên giữa quảng trường. Fence/gate/crop/field overlay assets phải generated image-based theo Thủy Mặc retro pixel, chưa có PNG thì không thay bằng đồ vẽ code.

## 4. POI và NPC

Giữ ID cũ và mục đích. Các service POI dịch đến cửa: trader (504,218), herb_npc (640,227), forge_npc (855,218); altar (561,496); herb_a (400,520), herb_b (952,384), herb_west_bank (65,464); ore_a (959,180), ore_b (970,626); world_gate và spawn giữ. dummy (796,360), không đánh ra quảng trường.

NPC anchors dùng stable IDs, vị trí chân cửa và offset. Hành trình tự chủ:
- Lâm Tâm (town_lam_tam): home_a → trader (offset[-24,22]) làm việc → chợ (point[468,344]) → giếng (point[606,376]) nghỉ → về nhà.
- Mộc Nhi (town_moc_nhi): home_b → herb_a (offset[-18,-8]) chăm dược liệu → herb_npc (offset[20,24]) → altar (offset[-32,-22]) → nhà. Quest ID moc_nhi_thanh_linh_thao không đổi, người chơi trao tận nơi theo 34px.
- Châu Sơn (town_chau_son): home_b (offset[24,18]) → world_gate (offset[-47,0]) trực cổng → forge_npc (offset[24,22]) → điểm [926,314] nghỉ gác → nhà. Quest ID chau_son_linh_thiet không đổi.
- Hàn Du (town_han_du): home_a (offset[30,18]) → altar (offset[-24,-24]) → trader (offset[-20,34]) → shrine_front (point[598,492]) → về nhà.

NavGrid kiểm tra World::blocked thật hiện có; thêm weighted terrain cost cho NPC (đường 1, sân 1.05, cỏ 2–3, ruộng tránh nếu không phải nơi làm việc). A* hiện có line-of-sight shortcut; phải kiểm tra đoạn shortcut không cắt ruộng/sân hộ dân không phù hợp, không chỉ collider. Player vẫn được đi tự do, không bị ép theo route. Endpoint phải reachable trong 34px; không tự động teleport. Service NPC cố định khác living NPC, đừng nhân đôi. Chưa thêm lịch kinh tế giả hoặc quest bắt buộc. Các role/nhiệm vụ giữ đúng sandbox.

## 5. Quy trình làm bản thật

1. Freeze macro IDs and save data. Định schema versioned World: districts/lots, road graph segments, surfaces/ground masks, river features, decor instances/feet/asset, POIs/gates/actors. Dùng một source `content/town.json`; field có optional defaults. `World` Rust parse geometry/typed decor; client TS types đồng contract; render map/minimap đọc từ state. Không bỏ lại design metadata chết. Generate collision occupancy/nav from same dataset; thống nhất feet anchors.
2. Content agent dựng footprint, road graph, lots, doors POI trước. Kiểm tra width/height, overlaps và flood-fill. Chrome atlas/minimap cùng ID. UX review sơ đồ top-down (không render concept thành background).
3. Art agent tạo generated terrain pack cho ruộng luống, đất khô, bờ cỏ chuyển màu, hàng rào, quầy, kho củi, rocks và bridge texture; reuse house sprites. Art sử dụng spritesheet theo pivot chuẩn. Clip textures theo canonical footprint, loại nền cỏ xanh lặp phủ mọi khu. Không tạo asset bằng code; CSS/canvas chỉ render/mask.
4. Domain + client tách file: collider/roads/NPC route vs renderer/minimap; chuyển riêng kiểm thử. Lưu `layout_revision` trong world/save; ID không đổi, cooldown và quest giữ. Khi save cũ tọa độ đụng collider mới, tìm điểm an toàn gần nhất bằng BFS (nếu không tìm thấy về spawn). Không đổi scene gate pair; preserve exterior data.
5. QA thực trước merge/deploy: native Rust tests, HTTP với save tạm, WASM cùng Rust, browser desktop và mobile viewport. Cập nhật test hành trình các POI đã dịch (không nới assertion). Xác minh trên ảnh gameplay thật, không dựa concept art.

## 6. Nghiệm thu cụ thể

- Flood-fill bằng World::blocked thực (bước 4px): mọi door/POI/NPC work/rest/spawn có điểm reachable; phiến cầu đúng width, nước ngoài cầu không đi được, không xuyên nhà/cây/đá. Kiểm tra graph road edges sampled mỗi 4px với clearance ≥5px, cửa/roads không chồng footprint. Terrain polygon không tách tầng render/collider.
- Test tất cả lộ trình: spawn→chợ→trà quán→đan sư→lò→mộc nhân→đài→ruộng→cầu tây→herb→đông gate, cả hai chiều bridge; đi tới cổng trả về chính xác tọa độ không teleport ngược.
- Test real NPC 1 game day (240s engine time): đi theo đường hợp lý, không bị stuck, chạm endpoint, không xuyên trời/ruộng cấm. Giao quest cho Mộc Nhi và Châu Sơn sau khi harvest thật; ra ngoại vực và về không reset quest; save/reload giữ log/cooldown/inventory/realm; nếu vị trí cũ bị block, migrate tới điểm hợp lệ. Giữ old quest status.
- Browser gameplay thật: spawn, camera WASD/joystick, map mở tại chỗ, map marker đúng địa hình và POI; kiểm tra từ cầu bắc, chợ, ruộng, đài, cổng, xóm đông. Mobile không có HUD che đường chính; không mất FPS do 55 decor + texture. Chụp từng góc, kiểm tra cửa nối đường, mật độ giảm, cây không che nhãn/nhân vật và mộc nhân không cạnh tĩnh tu.
- Ảnh mock, test giả và file blueprint này **không phải** bằng chứng đã chạy gameplay. Bản quy hoạch chưa thay canonical code/content. Cần hiện thực hóa và test ở staging.


## Cập nhật 30-12-2026
Master plan materialize thật trong candidate (10 district/19 road/12 lot/10 nhà/69 props), native/WASM và browser integration candidate qua theo báo cáo tích hợp, chưa publish. Thiết kế F/cổng cũ là lịch sử, thay bằng [Seamless Exterior](SEAMLESS_EXTERIOR_SPEC.md): thôn/field liên tục shared space, Rust kiểm tra seam, không loading/teleport. Gate mới trước release. Dân cư/nội thất/job thật phát triển theo [Village Life](VILLAGE_LIFE_SPEC.md).
