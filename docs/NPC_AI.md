# NPC tự vận hành — nền tảng Alpha 0.3 (staging)

## Cách hoạt động thật

- Mô phỏng Rust chung cho Axum và WASM, không gọi LLM và không giao quyền vị trí cho client. Sáu NPC thực thể độc lập: bốn ở Thanh Khê Thôn (dân làng, người chăm dược thảo, canh gác, tu sĩ lữ hành), hai ở Thanh Khê Ngoại Vực.
- Đồng hồ bắt đầu 06:00; 10 giây mô phỏng = 1 giờ trong game, 240 giây = một ngày. Chạy cả khi người chơi không di chuyển; khu không có người chơi vẫn cập nhật trong thời gian engine chạy. Không cộng tiến độ ngoại tuyến.
- Bộ chọn mục tiêu từ lịch cá nhân và thể lực. Mỗi NPC có ca, nhà, nơi làm, điểm ghé chợ, nghỉ. NPC nghỉ khi thể lực thấp và quay lại lịch sau khi đủ thể lực, về nhà ban đêm.
- Đi bộ theo A* lưới 8 px. Kiểm tra đoạn từng 2 px bằng `World::blocked` của nhân vật, cả đường chéo; không đi xuyên thành, nhà, đá, sông; gom waypoint theo tầm nhìn trực tiếp. Lập đường khi đổi mục tiêu hoặc thử lại nếu bị chặn; không định tuyến mỗi frame.
- `content/npcs.json` là định nghĩa dữ liệu. Điểm mục tiêu tham chiếu ID POI/công trình + offset, hoặc tọa độ cụ thể. ID ổn định giúp thay đổi bản đồ không phải sửa toàn bộ mã; điểm bị che được chọn lại gần đó. Nếu không thể đến đích, hiển thị trạng thái bị chặn thay vì giả vờ đang làm việc ở nơi khác.
- Không va chạm cứng với người chơi/NPC khác trong bản nền; tránh cản lối tương tác hoặc kẹt đường hẹp. Không có NPC đánh nhau, sinh vật chết, sản xuất tài nguyên, bán hàng hay trao đổi kinh tế giả lập; các quầy dịch vụ hiện tại vẫn giữ chức năng thật và độc lập với cư dân di động.
- Lưu vị trí, thể lực, mục tiêu và đồng hồ trong `npc_save` tương thích save cũ. Sau reload, định tuyến lại theo tọa độ đã lưu chứ không reset NPC. Nếu nội dung mới khiến vị trí lưu bị chặn, khởi tạo tại nhà hợp lệ.

## Hợp đồng API thực

`State` (cả GET /api/state, POST /api/command và WASM):
```ts
type Npc = {
  id: string; name: string;
  role: "villager" | "guard" | "herbalist" | "wanderer";
  x: number; y: number;
  facing: "up" | "down" | "left" | "right";
  activity: "returning_home" | "sleeping" | "going_to_work" |
    "guarding" | "tending_herbs" | "cultivating" | "working" |
    "going_to_market" | "visiting_market" | "going_to_rest" | "resting" | "blocked";
  moving: boolean; energy: number;
}
type NpcState = { npcs: Npc[]; world_hour: number; world_day: number };
```

`{type:"talk_npc",npc_id:"town_lam_tam"}`: Rust kiểm tra ID, map, nhân vật còn sống và bán kính <=34 px. Thành công: `state.last_message` ghi tình trạng thực của NPC bằng tiếng Việt và thêm log. Không bịa thoại hoặc nhiệm vụ. Không phát vật phẩm.

## Kiểm thử

Từ thư mục dự án đã tích hợp:
```sh
cargo test
cargo build
node tests/npc_e2e.mjs native
cd wasm && cargo build --release --target wasm32-unknown-unknown && cd ..
node tests/npc_e2e.mjs wasm
# Với engine Alpha 0.2 lưu lại để kiểm tra migration thực:
node tests/npc_e2e.mjs wasm wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm /path/to/old-engine.wasm
```
Staging đã chạy 13 Rust tests (bao gồm 1250 ticks cả hai map, không teleport/xuyên collision, tương tác bằng di chuyển thật), Axum thật save/restart, WASM thật lịch đủ một ngày và save/restore từ WASM cũ, zone E2E WASM thật. Browser kiểm thử sprite, hiển thị trạng thái, F/touch cần thực hiện sau khi tích hợp frontend. Cơ chế tiếp theo nên là mục tiêu nghề nghiệp thật: vật phẩm thuộc sở hữu NPC, công việc tạo và tiêu hao tài nguyên có ledger, nhà/cửa hàng và quan hệ; chỉ đưa vào game khi luật kinh tế chạy thật.

## Đời sống làng sau Alpha 0.5.0
Xem [Village Life](VILLAGE_LIFE_SPEC.md) về candidate household/tuổi/nghề và grain→market→meal→consumption. Job label không có output nếu Rust chưa chạy input/output/ledger. Nội thất floor/anchor IDs, giữ actor identity, không giả state khi chưa đến. Ngoại cảnh liên tục không F gate/teleport: [Seamless Exterior](SEAMLESS_EXTERIOR_SPEC.md). Phần đầu là baseline lịch sử; cập nhật schema, migration, comment invariants và test evidence cùng change set domain.
