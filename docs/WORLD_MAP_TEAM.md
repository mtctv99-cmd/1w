# Đội World/Map – charter và backlog lâu dài

Quyết định chủ dự án 30-12-2026: một đội chuyên bản đồ/thế giới hoạt động độc lập với nhóm HUD/combat, tiếp tục mỗi milestone dù nhóm UI hoàn thành. Đây là chương trình dài hạn, không cam kết hoàn thiện toàn bộ Nhân Giới trong một phiên. Lead bàn với các agent trước khi khóa geometry; bản đồ tổng và minimap đều thuộc nhóm world. Mỗi bàn giao gồm nguồn, docs, test trên dữ liệu thật, snapshot, QA độc lập và commit/push riêng sau pass.

## 1. Các lớp nguồn và chủ sở hữu
| Lớp | Nguồn / giới hạn |
|---|---|
| Canonical macro | world/world-layout.json 12000×8000, SHA 956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169: 6 đại vực, 10 đảo, 19 anchors, 4 dãy núi, 4 sông. Không dịch vị trí, coastline, centerline để hợp asset. |
| Phân khu/biome/cao độ | world/geography/master.json và layers.json từ source master_design: chỉ số height 0..1000 vô thứ nguyên và catchment proxy; 9 route đất + 1 route biển planned. Không lấy tọa độ macro để tính mét hoặc Z cục bộ. |
| Hierarchy quyền sở hữu | Nhân Giới → Thiên Nguyên đại lục → đại vực → quốc gia → thành → trấn → thôn. Giữ 8 quốc gia khởi đầu, không đóng cứng biên giới; thay đổi quyền lực là simulation riêng; tông phái, chùa, cảng, đảo, bí cảnh có parent/location/authority hợp lý. Đại lục/realm bổ sung về sau không chèn vào canonical hoặc tự sinh marker. |
| Local | catalog local zone/space/origin, route/seam global x/y, elevation grid, water polygon + level/bed, đường full-width clearance, footprint+collider+door/exit, tài nguyên/habitat, NPC/nhà, floor. Save giữ ID+local. Dữ liệu thật đọc từ chunk; không tạo region active chỉ vì art tồn tại. |
| Derivatives | atlas macro lấy canonical + catalog, minimap chỉ terrain/road/buildings/actor active tại player scope; chunk manifest + raster LOD lấy đúng source hash. Dùng generated pixel assets chuẩn Thủy Mặc, không kéo giãn macro art làm chính xác geometry. |

Lead giữ source canonical, coordinate/schema, kiểm diff. Environment thiết kế địa hình/công trình/đường đi/NPC và ecology. Art dựng kiến trúc, tile, animation nước/cây/cloud theo style và pivot; không tự đặt collider. Runtime phụ trách stream/flight/weather state/auth. Atlas/minimap phụ trách scale conversion, zoom, culling, overlay. QA độc lập có quyền reject. Tất cả cập nhật docs cùng mã, ghi "candidate"/"active partial"/"planned" chính xác.

## 2. Kinh tuyến xây dựng có giới hạn

Mốc đã có 0.25.2: Thanh Khê Thôn, Ngoại Vực, Tây Lộ và Tây Bắc Lộ thực; Thanh Hà macro chưa mở. Milestone 0.26 đang làm, candidate district đầu tiên nối đúng seam, chưa coi toàn trấn xong. Theo thứ tự, chỉ mở vùng bounded được QA:

| Phase R | Hướng và scope giao được | Điều kiện dừng / không mở lấn |
|---|---|---|
| R0 | Bảo trì 4 exteriors và interiors; hoàn chỉnh đường/cảnh quan/xóm/chunk, performance định kỳ. | Không làm gián đoạn save/camera/đường cũ. |
| R1 (0.26) | Thanh Hà Trấn quận chợ đầu tiên, đường từ Tây Bắc Lộ, 0.26 geometry đã khóa. | Trade/nhà/vườn dịch vụ phải có thật, z64, seam hai chiều. Không claim cả trấn; macro pin chỉ khi district đủ tiêu chuẩn. |
| R2 | Thanh Hà phần dân cư/công xưởng/nguồn nước và đường rời trấn NW; hợp đồng mở rộng địa giới mới, nội thất. | Cần survey nước/drainage local xác nhận trước xuyên sông. Không dịch marker hay town footprint. |
| R3 | Tuyến `van_lac__thanh_ha`: đường đồi/đèo/sông khảo sát theo master, waystation, ngoại ô Vân Lạc; sau đó khu thành lũy/market/civic/residence. | Thiết kế gate/wall collider & vận chuyển; kết nối thực, không teleport. Thiên Đô chỉ khi tuyến `thien_do__van_lac` đủ authority. |
| R4 | Trung Châu còn lại, tông phái/đền/chùa/Thiên Kiếm Sơn; cao độ/chùa/residence/động phủ/thung lũng/pháp bảo. | Thang/terrain/flight safe landing; ngoài gate canonical planned. |
| R5 | Bắc Hàn (Hàn Nguyệt, Bắc Ly, Phong Tuyết) và Tây Hoang (Tây Lương, Hỏa Mạc, Cổ Sa): cold alpine, dry steppe/desert; routes `han_nguyet__thien_do`, `tay_luong__thien_do`, `hoa_mac__tay_luong`. | Terrain climate/hydrology survey; không đặt snow/desert assets vào sai biome; nước/nguồn sinh hoạt hợp lý. |
| R6 | Đông Vực (Đông Lăng, Hải Môn), Nam Mộc (Vạn Yêu Lâm, Nam Chiếu, Linh Dược Cốc) qua `van_lac__dong_lang`, `dong_lang__hai_mon`, `van_lac__nam_chieu`. | Rừng/sông/cảng cần ecology, cầu/lối qua nước thực và NPC economy. |
| R7 | Đông Hải (Hải Lam, Tinh Lạc, Vô Tận Hải Nhãn), tuyến `hai_mon__hai_lam` và đảo; bãi triều, thuyền/ngự kiếm biển, cảng. | Không activate tuyến biển nếu chưa có actual deep water, sea-level datum/shore collision, navigation và transport/flight support. |
| R8+ | Các phần địa giới/đảo/bí cảnh mới theo thời gian, realm/đại lục bổ sung nếu được duyệt. | Không vẽ thêm anchor canonical tùy tiện; không xây tất cả realm một lần. |

## 3. Khí hậu, thời tiết và mùa (quy hoạch chưa triển khai mới)
- Key climate theo biome canonical thực tế tại cell và altitude/catchment: Bắc Hàn snow/alpine/cold_steppe, Tây Hoang desert/dry_steppe, Trung Châu meadow/forest/riparian, Đông Vực coastal/forest/riparian, Nam Mộc wet_forest/forest/riparian và Đông Hải water/coastal. Không đóng cứng biome nguyên vùng: đọc ô master và kiểm local trước quyết định. Không suy lượng mưa/độ sâu từ height index. Quy hoạch 4 mùa cơ sở + chế độ miền: cold vùng cao tuyết dài, vùng khô ít mưa, vùng ẩm mưa mùa mạnh, ven biển gió/sương/bão; số ngày/mức độ chưa duyệt. 
- Server tick/day-night authoritative, weather seed theo region/chunk stable season+world day, đồng bộ qua seam; lưu state/transition, không client tự đổi weather khiến xung đột. Time-of-day, season, precip, wind, temperature band, visibility, ground moisture/snow là lớp tách khỏi map geometry. Local river flow chỉ khi hydrology có authority; flood/snow/plant growth làm sau, không thay terrain/save khi mới có FX. Render weather particle/audio/culling theo camera; accessibility giảm hiệu ứng. Không tự đưa cơ chế thời tiết vào live 0.26.
- Kế hoạch kiểm: 24h cycle thật, continuity hai zone, cold-load save/reload cùng tick/seed, bounded asset and particle budgets, region-dependent visuals và ảnh hưởng gameplay chỉ khi engine thực hiện; so sánh performance desktop/mobile.

## 4. Kiến trúc + cao độ + đường và giao thông
- Theo bảng building-scale-contract hiện hành, pixel scale từ nhân vật feet height, cửa rộng thực và nội thất vừa footprint, một tầng/tầng gác có namespace riêng. Dùng nhà dân/xưởng/chợ/lữ quán/đạo quán/tông môn/chùa/fortress gate/city walls/quay/bến và cầu kit generated art, cùng palette, elevation shadows/pivot, collision independent. Kiểm lối vào từng cửa, hành lang, không đặt cây/đá/dụng cụ trấn chồng đường/hộ gia đình. Gate corridor phải mở thật; không trang trí cổng mà không passage.
- Terrain spacing32, same datum sea_level_v1, full shared edge samples exact; grade đường ≤.35 full width+body, ground≤.6, horse≤.5, stairs có terrain/step author, flight uses world Z và clearance/support, landing khô/không collider. Mặt nước polygon/level/bed; chỉ làm bridge/ford khi surveyed route intersects water, không portal. Cung đường trục, branch tới chức năng, duy trì tiếp tế/nhà cửa/đi bộ; ngựa/kiếm nhanh không phá collision/owner.
- Từ Nhân Giới → region → quốc gia → settlement → local, zoom macro có chính xác vector/source coordinates, giới hạn pan, icon/labels declutter theo LOD; local zoom dựa geometry, nearest-neighbor pixel raster/tile và chunk bounds, không stretch ảnh thumbnail. Minimap full khung, map overlay trong game (không new page), marker player hướng từ state, layer active và planned phân biệt. Không lộ quái/POI chưa discover nếu rule gameplay; không hiện vị trí giả. Kiểm tọa độ 3+ scale levels và 6 viewports. Thiết kế UI cùng nhóm HUD nhưng data authority team map.

## 5. Streaming, release và QA
Chunk key ổn định (zone_id, revision, cx,cy), view + halo/prefetch chỉ region needed, actual adjacent owner snapshots, global camera stable. Tách macro overview nhẹ/LOD raster vector khỏi local; chưa sẵn thì local cue hoãn bước, không trắng map/teleport; dùng browser request logs, memory cap từ hiện trạng đo được, không claim performance toàn thế giới khi mới load 5 vùng. Giới hạn ngân sách render để mobile landscape/portrait, desktop pointer/WASD đều đạt. 
Release checklist: canonical SHA, source IDs, old save preserving normalized source diff; exact edge/water/full road clearance; all doors/route no dead ends trừ planned limits; native Rust và WASM thật, browser đi hai chiều no F và camera continuous, NPC/loot/trade persistence, save/reload qua seam; real request/cache/memory/profile; screenshots art/proportions/minimap; strict independent QA không P0/P1, no mocks. QA fail: sửa đúng lớp, retest, không mở rộng vùng tiếp theo. Chỉ docs/source được chuẩn bị sớm; push/publish candidate chỉ sau root release approval và test pass. Ghi commit + playable URL đã kiểm thực.
