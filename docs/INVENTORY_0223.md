# Hành trang: giao diện mẫu đã duyệt 0.22.3

Bám cột Hành trang của mẫu: dòng đầu vật trữ với icon và dung lượng thực,
Linh thạch, trang bị hiện tại, tìm/lọc, lưới icon bốn cột và hàng kiểm tra
vật phẩm. Tông mực, chữ ngà, đường kẻ mảnh, điểm nhấn viền vàng nhạt/đá xanh.
Các hình ảnh đều là icon pixel đã tạo và có trong catalog.

- Dung lượng hiển thị rõ **đơn vị**. Tên Túi/Nhẫn/Không gian trữ vật thật và
  số đang sử dụng/tổng dung lượng do engine cung cấp, không suy từ số ô.
  Chạm dòng vật trữ để mở quản lý; nếu mất vật trữ, mở sẵn khôi phục/mua.
  Bỏ vật trữ vẫn cần xác nhận hai lần và có hủy bỏ.
- Lưới mặc định 4 cột, tối thiểu 20 ô trang trí để giữ đúng tỷ lệ mẫu;
  chỉ mục sở hữu là nút thực có icon, số lượng/phẩm, aria-label và tooltip
  tên. Ô trang trí trống không tương tác, không phải dung lượng, có chú thích
  rõ. Không cắt bất kỳ mục thật nào; mở thêm hàng khi cần. Lọc/tìm không
  sinh ô trang trí, no-match thấy thông báo thực. Phẩm P1/P2/P3 và màu
  viền tương ứng chỉ áp dụng cho vũ khí có rank thật; không thêm độ hiếm giả.
- Inspector một hàng ổn định phía dưới, chọn món thực đầu tiên chỉ để xem
  tên và nhóm, không mở chi tiết hoặc gửi command. Chọn ô khác cập nhật
  inspector, outline và aria-pressed; chỉ **Xem chi tiết** mới mở thao tác.
  Chọn dòng vũ khí/ngự hành hiện tại vẫn mở đúng chi tiết trực tiếp.
  Đóng chi tiết trả về inspector, focus mục selected; khi item biến mất
  hoặc rút khỏi lọc, đóng inspector action, không có command ngầm.
- Giữ điều kiện/action IDs trang bị/tháo, dùng, bỏ một món, mua/vứt vật trữ,
  reset/tìm/lọc và điều hướng bàn phím. Không đổi camera, panel chung,
  game input, engine, save, asset. Touch controls tối thiểu 44px.
- Các script verify-hud-responsive và verify-inventory0222-browser đã
  cập nhật luồng inspect rõ ràng và thêm kiểm tra ô trang trí không
  tương tác/con số mục thật/tìm lọc và xác nhận vật trữ.

TypeScript noEmit và node --check test source đạt trên stage; kiểm thử
trình duyệt runtime thực do đội tích hợp/QC thực hiện trước khi phát hành.
