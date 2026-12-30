# Hoạt ảnh NPC · bản ghép candidate làng + chunk

Runtime NPC đã chuyển từ một pose theo hướng sang asset pixel thật có manifest: `web/assets/npc-animations/manifest.json`, 4 vai trò villager, herbalist, guard, wanderer. PNG lazy-load khi vai trò xuất hiện trong vùng thấy được; không tải toàn bộ các bộ NPC ngay khi vào game. Tọa độ chân (24,49) trên cell 48×56, thứ tự depth theo tọa độ thực. Thủy Mặc, source generated atlas lưu tại `art/source/npc-animations/source/`; script extract và verify cùng thư mục. Global asset manifest đăng ký nguồn, hash, kích thước. Runtime không vẽ thêm pose giả.

Hoạt ảnh dựa state Rust: đo quãng đường thay đổi và thời gian snapshot; khi di chuyển dùng walk, tốc độ cao >=48px/s mới có thể run (NPC hiện tại chỉ đi bộ). Đứng làm việc theo activity, đúng vai; không có clip đúng hướng thì dùng pose down được tạo thật khi đứng làm việc/nghỉ/nói, không tự bịa hướng đi. Sự kiện talk thực thành công mới cho gesture ngắn; AI lịch trình giữ nguyên. Jump có asset nhưng chưa có AI nhảy; không tuyên bố tính năng NPC nhảy/đánh nhau. Fallback ảnh cũ tĩnh khi pack tải lỗi hoặc chưa sẵn sàng.

## Nghiệm thu candidate

- TypeScript build đã đạt; cả game.js, chunk-stream.js và npc-animation.js cần có trong bản chạy.
- Manifest và từng frame đối chiếu source/hash/pivot: Python verify thực với 4 PNG production. 
- Actual combined village+chunk Rust WASM, 240s: 4 vai trò, 2.466 sample đi, 7.134 sample đứng/hoạt động, không có ảo run/jump/attack. `node tests/npc_animation_wasm.mjs <engine.wasm>`.
- Không thay thế visual validation bằng unit/manifest test. Browser thực phải kiểm tra art khi đi/đứng/làm việc, trò chuyện, phù hợp hướng, không lệch chân/che tên; desktop/mobile, seam và zone. Canvas diagnostic `data-npc-animation-variants` số PNG đã tải. Chưa có kiểm thử browser trong nhánh này.
- Dân cư đa lứa tuổi/giới tính, nghề/household thật, infant carried, child học/chơi đang phát triển ở candidate độc lập; chưa bao gồm và chưa công bố ở bản adult này.
