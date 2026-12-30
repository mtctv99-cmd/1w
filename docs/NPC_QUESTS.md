# Việc nhờ của NPC · Thanh Khê Thôn

Việc nhờ là lựa chọn phụ, không phải tuyến truyện chính. Chúng không khóa bản đồ, nghề, cảnh giới hay lối chơi. Hiện có hai việc làm một lần:

| Người giao | Việc nhờ | Vật phẩm cần giao | Thưởng |
|---|---|---|---|
| Mộc Nhi | Dược thảo cho Mộc Nhi | 2 Thanh Linh Thảo | 8 linh thạch |
| Châu Sơn | Linh thiết cho Châu Sơn | 2 Linh Thiết | 10 linh thạch |

Để nhận hoặc giao việc, hãy đến gần chính NPC đó. Họ di chuyển theo lịch sinh hoạt. Vật phẩm có sẵn trong túi cũng được tính; chúng chỉ bị trừ khi giao thành công. Thưởng một lần, không cộng tu vi. Có thể đi sang vùng khác lấy nguyên liệu rồi quay lại. Lưu game giữ cả việc đã nhận và đã hoàn thành. Bản lưu cũ không có tiến độ việc nhờ bắt đầu với hai việc khả dụng.

## Dữ liệu và giao diện

- `content/npc_quests.json` mô tả việc nhờ; `npc_id` phải khớp NPC trong `content/npcs.json`. Dùng ID nhiệm vụ ổn định để giữ tương thích lưu game. Tên và vùng của NPC lấy từ cùng mô phỏng cư dân đang chạy.
- Giao diện đọc `state.npc_quests`. `status` là `available`, `accepted` hoặc `completed`. `inventory_count` là tồn tại thời điểm đọc; `can_accept` / `can_turn_in` là khả năng thực tế theo vị trí NPC đang di chuyển, trạng thái nhân vật, vật phẩm và túi linh thạch.
- Gửi `{"type":"accept_quest","quest_id":"moc_nhi_thanh_linh_thao"}` hoặc `{"type":"turn_in_quest","quest_id":"moc_nhi_thanh_linh_thao"}`. Rust kiểm tra lại mọi điều kiện khi chạy lệnh. Chỉ lệnh thành công mới ghi mục loại `quest` vào nhật ký.
- `quest_progress` trong bản lưu là ánh xạ ID → trạng thái; việc chưa nhận không cần bản ghi. Giữ nguyên khóa lưu trên trình duyệt.

## Kiểm thử

```sh
cargo test
cargo build --manifest-path wasm/Cargo.toml --target wasm32-unknown-unknown --release
node tests/npc_quests_wasm_e2e.mjs wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm
```

Có thể truyền thêm đường dẫn WASM của bản trước hệ thống việc nhờ để kiểm thử tương thích từ bản lưu thực tế. Bài E2E điều khiển di chuyển, thu thập, đổi vùng, nhận/giao việc và tải lại qua lệnh thật của Rust WASM. Không chèn vật phẩm hoặc sửa bản lưu.

Có thể kiểm tra bản native bằng `cargo build && python3 tests/npc_quests_http_smoke.py`: khởi động Axum với bản lưu tạm, nhận việc, hái thuốc, giao một lần và xác minh sau khi khởi động lại.
