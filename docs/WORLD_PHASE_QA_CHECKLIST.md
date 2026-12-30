# 1W — cổng kiểm định độc lập từng giai đoạn thế giới

Bộ kiểm này cụ thể hoá `docs/WORLD_QA_QC_GATE.md`; không thay các ngưỡng cũ. Áp dụng từ mốc Alpha 0.26 (Thanh Hà Trấn) và cho mọi đợt mở bản đồ. QA độc lập không sửa feature/asset mình nghiệm thu. Ghi kết quả theo **đúng phạm vi**: quy hoạch, dữ liệu đã author, runtime đã hoạt động, đã QA, đã phát hành; không đánh đồng.

## 1. Chốt world master và phạm vi

- [ ] Mỗi vùng mới có ID cố định, parent trong Nhân Giới → quốc gia → thành/trấn/thôn; tên, vị trí macro, gốc tọa độ local/global, kích thước và datum cao độ; không suy đoán tỉ lệ vật lý từ ảnh atlas.
- [ ] So hash dữ liệu bản đồ tổng, bờ biển, núi, hồ, sông, anchor và vùng cũ; không tự đổi geography đã duyệt. Mọi thay đổi có migration rõ; đường nối cũ chỉ mở đúng seam mới đã duyệt.
- [ ] Trên atlas, vị trí quy hoạch chỉ để quy hoạch; khu đã playable phải có content và engine registry thực. Không thêm marker giả hoặc teleport, không mở biên trống.
- [ ] Mốc 0.26: chỉ mở Thanh Hà Trấn theo hợp đồng dữ liệu và route tương ứng. Những khu xa, biển, đảo, tông môn, chiến tuyến chưa xây vẫn ghi planned; không gọi cả Nhân Giới hoàn thành.

## 2. Cao độ, nước, đường đi, môi trường

- [ ] Grid 32 px, node biên đóng finite, datum local đúng; đo toàn bộ biên nối hai vùng, sai số Z ≤0.001 px. Đường đi nối cả bề rộng lane, không chỉ 1 đường tim; gradient dọc ≤0.35, norm ≤0.5 trên đường ngựa, bán kính actor 5 px.
- [ ] Chỉ rõ sông/hồ/biển có dữ liệu nước thật, độ cao/shoreline/receiver/outflow đúng. Không tạo nước giả bằng texture hay để đi xuyên nước. Nếu vùng khô, ghi **khô; chưa author nước**, không ám chỉ sông đang chơi được.
- [ ] Bố cục thành/trấn/thôn hợp lý: đường chính, ngõ, chợ, nhà ở, quán, tiệm, tông phái, thành lũy, ruộng/rừng và tài nguyên theo địa hình. Lot/footprint có cao độ phẳng hoặc nền đỡ/cầu thang thật; không lấn đường hoặc sông.
- [ ] Đo sprite người/cổng/nhà/cây: pivot, true-facing, collider, cửa nhìn thấy ↔ POI/cửa ra, actor radius. Không để nhân vật cao bằng nhà; không đặt ngược cổng/chữ biển. Đo viewport thực, không chỉ art sheet.
- [ ] Kiểm đêm/ngày: các mốc hiện có (dawn/day/night), ánh sáng/đèn và chuyển giờ dựa world clock thực, không ảnh tĩnh. **Thời tiết**: theo danh mục planned/implemented. Chỉ kiểm/phát biểu mưa, sương, giông, gió, nóng/lạnh… khi có cơ chế thật gắn vùng/clock; khi chưa làm, ghi Not implemented, không mock hiệu ứng. Khi triển khai: deterministic weather seed/state, transition, save/load, biome effects và không nói quá tầm.

## 3. Liên tục ngoài cảnh / vận động

- [ ] Đi bộ hai hướng mỗi seam thực, so vị trí global từng tick; không nhảy tọa độ/portal/loading toàn cảnh, không F teleport. Đi sai lane/bên ngoài bản đồ phải bị collider ngăn.
- [ ] Kiểm đường ngang, xéo, Shift chạy/nhả/hết thể lực, lướt/đúp lướt (không đổi cooldown/giá), ngựa và phi kiếm/độ cao/hạ cánh, bay không xuyên mái/biển/biên chưa author. Không cho người chơi đi qua cliff do map giả.
- [ ] Nếu có nội thất/tầng, mọi reciprocal door/stair, scene ID, spawn trước đúng cửa, ra vào hai chiều giữ trạng thái game.
- [ ] Cho phép đi đến tài nguyên, thương NPC, nhà ở bằng actual player command; đo thời gian đường không tắc. Tài nguyên thu một lần/cooldown, trao đổi thật, NPC đi đúng việc/lịch/scene, tránh clone. Giết quái có loot nhưng không tăng tu vi; không xuất hiện quái trong trấn nếu không author. Nếu thiếu mob/combat mới, test regression ở vùng cũ.

## 4. Streaming và visual map

- [ ] Chunk JSON/Raster authoritative và exact SHA, owner/halo không duplicate, half-open tile, cùng source revision. Chỉ load viewport+halo, cold spawn không tải vùng xa. Global ≤24 resident chunks, ≤4 pending JSON, raster ≤24/12 MiB decoded/≤3 pending, max chunk ≤1 MiB và raster ≤4 MiB. Đo cả outstanding thật (kể abort). Đường 5+ zone phải kiểm global scheduler chứ không chỉ mỗi-zone.
- [ ] Actual HTTP slow/stale/abort/retry and sustained walking/horse/flight/dash, oscillation seam, interior transition; recover cache/memory. Ghi cold bytes, first play, peak and p95 frame, target 16.7ms desktop/33.3ms mobile trên thiết bị/network ghi rõ. Physical phone soak 10 phút chưa có thì không gọi production.
- [ ] Minimap theo nhân vật và đường đúng hệ local/global, không kéo lệch/blank, no overlay reflow; map mở trong game. Atlas tổng → local region → trấn/thôn: đúng vị trí marker và route, pan/zoom-in/out sắc nét, không co kéo ảnh/rơi marker, không map mới tab. So old anchors, macro raster, map labels. Khu planned không appear active/travel. Quick shortcut địa phương phải được derive từ mọi zone exterior active đúng thứ tự và tên; loại interior/planned, NW chỉ parent-only trên macro. So danh sách và đi thực vào mọi zone mới để kiểm selected marker tự cập nhật.
- [ ] Mỗi asset có source generated/license/hash, runtime hash, crop/scale/pivot/walk hitbox, provenance; độc lập crop visual và live screenshots bình minh/ngày/đêm, cả 2 hướng seam. Không placeholder hoặc procedural substitute nếu art chưa đủ.

## 5. Save/engine, HUD và gate release

- [ ] Prior thật + current save: exact raw backup khi migration; giữ stable IDs, gear 22 ô, physical 100-size coins, grams/cells, tu vi, kỹ năng, nghề, NPC quest, loot, state vùng cũ. Kiểm save/reload các vùng mới/cũ và tại seam. Sprint là transient; không ghi sai vào save.
- [ ] Actual Rust native + actual HTTP + actual WASM commands; không mocks, không chỉnh trạng thái save để tạo “pass”. Dữ liệu invalid-negative có thể author riêng như test rejection, tuyệt đối không coi nó là gameplay thật.
- [ ] Actual browser 1358×860, 1366×768, 1920×1080, 800×600; touch mode 320/390 portrait, 780×390 landscape. PC WASD+Shift, joystick ẩn; mobile joystick/arc + fullscreen, không sprint mới. Gear shared five tabs, no overlapping touch targets (<44px), quantity/coin rounding valid. Camera/minimap không nhảy khi mở panel/map. Test actual key release and blur, actual joystick release. Chưa kiểm physical Android/iOS hai ngón thì ghi giới hạn.
- [ ] Chốt candidate source/manifest/WASM/bridge/content/JS/CSS/assets và exact clean deployed artifact, không đưa fixture/save/log/cache. QA ký evidence hash; P0/P1 chặn, P2/P3 có owner/mốc. Sau pass root mới commit/push/publish, xác minh URL/commit/rollback. Nếu runtime thay đổi sau QA, rerun affected checks trên đúng hash mới.

## Kết quả chuẩn cho mỗi mốc

G0 Identifiers | G1 terrain/water/roads | G2 buildings/collision | G3 seam/travel | G4 art visual provenance | G5 streaming performance | G6 authority/save/NPC | G7 desktop/mobile UI | G8 exact release manifest. Mỗi gate ghi PASS/FAIL/BLOCKED/NOT-IMPLEMENTED và evidence đường dẫn/hash + actual measurement. Không dùng chữ “PASS” khi gate chưa chạy.
