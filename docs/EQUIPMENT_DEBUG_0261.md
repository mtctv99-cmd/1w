# Audit trang bị cơ bản và hợp đồng loot 0.26.1 (candidate)

## Đã kiểm chứng trên bản 0.25.2
- 22 vị trí đeo chính thức; khế ước linh thú là một trong 22, ngự hành và vật trữ quản lý riêng. Mỗi vật phẩm thật chỉ có một instance ID và chỉ ở một ô; bốn nhẫn phải là bốn instance khác nhau.
- Chỉ đánh thường/kỹ năng vũ khí dùng tay phải và đúng phẩm instance. Thay hoặc chuyển món không nhân đôi quyền sở hữu. Đai lưng cho thêm ba ô đeo, không thêm ba ô túi; tháo đai đầy túi từ chối nguyên tử.
- Hành trang cơ bản 10 ô, 5kg; linh thạch chiếm ô theo chồng 100 viên, 5g/viên. Món đang mặc tính khối lượng nhưng không chiếm ô túi. Mua dùng giá thật, bảo toàn số tiền/đồ và kiểm tra dung lượng trạng thái cuối.
- Tử vong giữ thiết bị đang gắn và kiếm khởi đầu; vật phẩm rời/tiền nằm trong túi/nhẫn rơi đúng ID. Vật trữ nhận chủ không rơi. Pet hiện là bạn đồng hành không chiến đấu. Save cũ v0/v1/v2 chỉ migrate theo schema, không phát món mới.
- Áo/quần, giày, khiên, vòng, nhẫn, phụ kiện chưa có hiệu ứng chỉ số chiến đấu và chưa thay sprite bộ ngoại hình. Đây là phạm vi hiện hữu, không phải các tính năng đã hoàn thiện.

## Sửa contract hiển thị
- Rust `GroundDropView.can_pickup` và `CorpseView.can_harvest` dùng cùng điều kiện đứng đất với command: sống và không đang cưỡi ngựa/ngự phi kiếm. Quyền nhìn nội dung hợp lệ không thay đổi; chỉ cờ thực thi thay đổi. Không sửa luật chiến đấu, dung lượng, rơi đồ, UI hoặc tự nhặt.
- Bản cũ tái hiện: nhặt vật phẩm được báo true ngay khi ngự, nhưng lệnh bị từ chối. Test mới đi qua mua ngựa thật, học Q, đánh Sơn Trư, rơi đồ, nhặt/thu hoạch, đột phá và chế phi kiếm thật, kiểm tra qua lưu/tải và tử vong mà không sửa save. Xem `tests/mounted_loot_projection0261_wasm_e2e.mjs`.

## Đề xuất thiết kế vòng tiếp theo (chưa kích hoạt, cần duyệt balance)
1. Tách dữ liệu item tĩnh (ID, slot, khối lượng, giá, nguồn), instance (ID, phẩm chất, provenance) và derived equipment stats. Rust là nguồn duy nhất; không ghi chỉ số tổng hợp vào save, không tính bằng client. Không sửa công thức tu vi hay cấp điểm tiềm năng khi đeo đồ.
2. Bước nhỏ đầu tiên: nhóm phòng thủ cơ bản cho Mộc Thuẫn tay trái + áo/quần ngoài. Đồ mặc trong, giày, cổ tay, nhẫn, đai, phụ kiện và pet không cộng mặc định khi chưa có mục đích cân bằng. Không tự quy đổi mọi món vào sát thương. Đồ cùng loại mỗi instance có đóng góp đúng một lần, slot không tương thích không có hiệu lực. Đánh tay trái/dual wield giữ ngoài vòng đầu.
3. Đề xuất thang balance thử nghiệm (không phải số đã chốt): tỷ lệ giảm sát thương gộp có trần, đo đối chứng trận đấu không đồ/có từng món/cả bộ, giữ sát thương dương và không cộng chồng vô hạn với Hộ thể. Không giảm toàn bộ cooldown/chạy nhanh, không cho linh thạch/tu vi/XP thụ động. Mức giảm cụ thể chỉ chọn khi có log đối chứng TTK, giá kinh tế và người dùng duyệt.
4. Nếu thêm chỉ số sinh lực/linh lực/thể lực, trang bị tăng mức tối đa không tự hồi hiện tại; khi tháo giảm trần chỉ clamp giá trị hiện tại, không tạo hồi máu qua đổi đồ. Renormalize khi load, không cấp đồ hoặc heal miễn phí. Mọi hiệu ứng khi đeo được hiển thị chính xác trên item detail và sheet chỉ số: base + gear + tổng + lý do khóa; “chưa có hiệu ứng” nếu thực sự chưa có.
5. QA trước commit: full slots/mass, chuyển đồ và thay đai, stat đối chứng từng món, max caps, kháng/Hộ thể, trật tự equip không đổi kết quả, save/reload và migration, chết/rơi/nhặt, đổi qua lại không sinh máu/vật phẩm, native/WASM parity, browser thật ở desktop + mobile.
