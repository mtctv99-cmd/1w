# Alpha 0.25 — Trang bị theo bộ phận, một nguồn sở hữu

## Cơ chế thực

- 18 ô: tay phải/trái; chân trái/phải; áo/quần ngoài và áo/quần lót; đai lưng + ba ô đeo trên đai; cổ; hai nhẫn mỗi tay; linh thú. Ngự hành và Vật trữ vẫn là hai hệ thống riêng đã có. Nhẫn trữ vật là **pháp khí trữ vật độc lập**, không chiếm/nhân bản đồ trang sức thông thường. Chưa có combat hai vũ khí hoặc hệ số phòng ngự/trang sức mới; hiện tại trang bị thực quản lý quyền sở hữu, vị trí và cân nặng.
- Nhân vật có thể mang từng lớp áo/quần, nhưng trang bị không thay diện mạo dựng hình của bộ ngoại hình đã chọn. Không có hiển thị khỏa thân hoặc thay đổi mô hình cơ thể khi tháo đồ.
- Mỗi vật phẩm có một ID instance riêng trong `Player.equipment_instances`. `Player.gear_slots` chỉ tham chiếu ID; không có copy sang túi trang bị. Một instance chỉ ở một vị trí. Cân nặng luôn tính cả đồ trên người. Chỉ đồ chưa đeo mới tiêu tốn ô hành trang. Đổi/move trang bị là giao dịch nguyên tử từng trạng thái cuối cùng, kiểm tra cả kg và số ô; nếu kho đang quá tải cũ thì không được làm tăng mức quá tải.
- Đai lưng hợp lệ mở thêm đúng ba ô đeo; tháo đai trả cả ba vật treo vào túi cùng đai. Nếu không đủ chỗ, toàn bộ thao tác bị từ chối, không vật phẩm biến mất. Thay đai bằng đai khác giữ nguyên ba phụ kiện hợp lệ.
- Nhẫn có thể sở hữu trùng loại nhưng phải là bốn instance độc lập. Chuyển nhẫn sang ngón đã có nhẫn sẽ trả chiếc cũ về túi. Tay phải tiếp tục quyết định đánh thường/Q/rank của đúng vũ khí đang cầm; tay trái lưu trữ quyền sở hữu vũ khí phụ hoặc Mộc Thuẫn (chưa bổ sung sát thương tay trái). API cũ `equip_weapon` vẫn chọn vũ khí tay phải theo phẩm cao nhất khả dụng như trước. API mới chọn ID thật.
- Tử vong/tháo Vật trữ theo luật cũ: giữ đồ đang đeo và kiếm khởi đầu; đồ rời đúng ID đi vào gói rơi, lấy lại từ rơi/monster theo luật trước. Không tạo thêm thuộc tính hay reset tiền, tu vi, kỹ năng hoặc nghề.
- Mọi món mới mua ở thương nhân thật trong 42px khi sống/đứng đất. Mỗi món phổ thông 1 linh thạch, đai 2, khế ước Linh Thỏ 4. Mua từ tiền đã có, chỉ thành công nếu còn ô và khối lượng. Không tặng miễn phí hoặc nhồi túi 10 ô / 5 kg khởi đầu.
- Khế ước Linh Thỏ là instance trang bị 60g, kích hoạt một bạn đồng hành không chiến đấu khi gắn ô Linh thú. Tọa độ/facing theo engine thật, theo chân nhân vật qua địa hình, collision-checked; giấu khi tử vong/ngự hành, tái đặt tại vị trí hợp lệ ở cùng cảnh khi qua vùng/nhà, load/respawn. Tọa độ chỉ là live motion, không lưu; khế ước và lựa chọn ô lưu bền. Không XP, thu thập hoặc phần thưởng tự tạo.

## API/client

`State.equipment.slots`: ID, label, group, unlocked, instance_id/item_id/rank (nullable), can_unequip, reason, compatible_instances (ID thật, item_id, rank, can_equip/reason).
`State.equipment.offers`: item_id/price/can_buy/reason; near_trader. `State.equipment.pet`: null hoặc instance_id/item_id/active/x/y/facing; tọa độ local cảnh hiện tại, chỉ render khi active.
`State.storage.equipped_instance_ids` liệt kê mọi ID đang đeo; `active_equipment_id` là riêng tay phải cho client cũ. Hành trang loại trừ toàn bộ equipped_instance_ids, kiểm tra tổng cân nặng theo engine.
Các command: `equip_gear {slot,instance_id}`, `unequip_gear {slot}`, `buy_gear {item_id}`; tất cả kiểm tra quyền sở hữu, tương thích, điều kiện belt, sống/đứng đất, sức chứa và giá ở Rust. Không dùng tên item để gắn instance (trừ API cũ equip_weapon).

Hiệu năng: phép chiếu can_equip/can_unequip tính đúng chênh lệch số ô sau giao dịch (khối lượng và sức chứa không đổi nếu chỉ đeo/tháo). Tính một lần tổng sức chứa/khối lượng, dùng cùng hàm kiểm tra carry với command. Với shop, kiểm tra ID trùng một lần mỗi snapshot và tính đúng +1 ô/+khối lượng theo catalog. Command thực tế vẫn tạo bản sao ứng viên đầy đủ và xác thực trạng thái cuối cùng; phép chiếu không thay thế xác thực. Rust regression đối chiếu cờ và lý do từ chối với từng ứng viên thực tế.

## Save

Player.equipment_layout_version=1. Chuyển bản cũ giữ toàn bộ ownership, đặt đúng active weapon trước đó vào tay phải; không phát miễn phí vật phẩm mới. Schema 1 từ chối slot/instance không hợp lệ hoặc trùng ID và các schema tương lai. Native và browser sao lưu **bản cũ nguyên văn, không ghi đè** trước khi lưu schema mới qua `.pre-equipment-v1`. Nếu sao lưu thất bại hoặc bản lưu không hợp lệ, giữ nguyên dữ liệu gốc, không tạo nhân vật giả.
