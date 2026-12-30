# Asset nguồn của 1W

- Hình mẫu thị trấn và kiếm tu nguyên bản được tạo cho dự án bằng công cụ tạo ảnh.
- Sprite kiếm tu: 12 frame từ ảnh nguồn 3x4, cắt theo alpha, đưa về atlas 96×160 px; frame 32×40, anchor ở giữa đáy. Mỗi hàng tương ứng down, left, right, up; 3 cột gồm bước trái, idle, bước phải.
- Asset nền và địa hình được dựng từ dữ liệu game/code; biểu đồ tọa độ Nhân Giới riêng. Họa đồ minh họa không phải tile gameplay chính xác.
- Không dùng sprite trích từ game thương mại. Không coi prompt/ảnh concept là atlas đã duyệt; chỉ asset chạy trong `web/assets` mới dùng trong game.

- Nhà cửa: 6 sprite từ atlas gốc 3×2, cắt alpha và chuẩn hóa kích thước theo footprint trong `content/town.json`.
- Props: 8 sprite từ atlas 4×2 (cây, thông, hoa anh đào, trúc, đá, giếng, đèn, mộc nhân). Chân sprite dùng điểm neo thống nhất.
- Atlas metadata nằm trong `web/assets/manifest.json`.
- UI skin: hai atlas gốc `ui-frames.png` và `ui-icons.png` được generate riêng. Khung, nút, meter, slot và icon đã cắt thành file PNG trong `web/assets/ui/`. CSS chỉ đặt / co giãn sprite và cập nhật giá trị động; không tự vẽ icon.
