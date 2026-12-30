# Hành trang — thiết kế nội dung Alpha 0.22.2

Phạm vi: chỉ nội dung panel Hành trang; không đổi kích thước/vị trí cửa sổ dùng chung,
tab bar 0.22.1, live Canvas, engine, asset hoặc save. Dùng icon pixel thật có sẵn
trong catalog, không thêm vật phẩm/ô trang bị giả.

- Tổng quan trên cùng: Linh thạch luôn dễ thấy; vật trữ thật (tên, cấp quyền,
  dung lượng đã dùng/tổng dung lượng và thanh mức sử dụng). Nút bỏ vật trữ vẫn
  theo cơ chế xác nhận hai lần, có nút giữ lại; các đề nghị mua chỉ hiện đúng
  điều kiện do engine cung cấp.
- Trang bị đang dùng: vũ khí và phương tiện hiện tại, nhãn vai trò riêng, icon
  gốc, phẩm và tên thật; chọn trang bị để xem chi tiết, không tự dùng.
- Vật phẩm: lọc nhóm + tìm kiếm trực tiếp, số mục hiện trong lưới tách biệt với
  dung lượng vật trữ. Ô đồ có icon pixel, tên đọc được, số lượng/phẩm, đánh dấu
  loại vũ khí đang dùng. CSS auto-fill theo chiều rộng thật của panel, không
  sinh ô trống giả và không phóng to một món ra nguyên hàng.
- Chi tiết chỉ xuất hiện khi người chơi chọn mục. Nút trang bị/tháo, dùng và
  bỏ đồ vẫn gọi các lệnh cũ, không thay đổi điều kiện hoặc save. Các thông báo
  rỗng không chiếm chiều cao; thao tác và hủy bỏ giữ focus.

Các section tông xám mực, khoảng cách 5–10px, viền mỏng phân nhóm, icon thật
và chữ khoảng 11–14px. Trên touch, nút tìm/lọc/đặt lại, bỏ vật trữ, thao tác
và đóng chi tiết tối thiểu 44px, input tìm kiếm 16px tránh zoom bàn phím.
Kiểm thử hồi quy cũ verify-hud-responsive vẫn dùng chính các ID/luồng cũ;
bổ sung verify-inventory0222-browser kiểm tra DOM/layout và thao tác engine
từ UI trong profile tạm, không tiêm fixture giả. Kiểm tra trình duyệt thực
do đội tích hợp/QA thực hiện trước khi phát hành.
