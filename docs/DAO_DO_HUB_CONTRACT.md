# Đạo đồ B — hợp đồng thiết kế HUB và hành trang

**Trạng thái:** Chủ dự án đã chọn B · Đạo đồ ngày 30/12/2026. Đây là chuẩn triển khai tiếp, không phải tính năng đã phát hành. Baseline gameplay Alpha 0.26.1 (`036ec0aa5527f308e972562bdac3790a622b43fa`). Hình gốc tạo bằng ImageGen: [B-Dao-Do.png](../art/source/dao-do/B-Dao-Do.png), 1672×941 px, lưu làm design reference. Không nhúng ảnh concept thành UI runtime, không dùng số/nội dung minh họa như state.

Tham chiếu domain: [CULTIVATION_SIMULATION_MASTER.md](CULTIVATION_SIMULATION_MASTER.md) (16 module), [UI_STYLE_GUIDE.md](UI_STYLE_GUIDE.md), [EQUIPMENT_LAYOUT_0251.md](EQUIPMENT_LAYOUT_0251.md), [CURRENCY_PHYSICAL_0252.md](CURRENCY_PHYSICAL_0252.md). World/Map vẫn là đội riêng tiếp tục địa hình; B không sửa map/camera hoặc world authority.

## 1. Bố cục B: nhân vật sống, không phải bảng chỉ số RPG

- **HUD ngoài thế giới**: avatar, sinh lực/linh lực/thể lực, vị trí, minimap, đánh thường và tác vụ chiến đấu thật. Không biến playfield thành dashboard. PC giữ WASD/Shift/Space và chuột, mobile giữ joystick/cụm kỹ năng.
- **Overlay Đạo đồ** mở qua avatar: phần trung tâm trái có hình nhân vật và cụm trang bị tóm tắt, sáu nút tròn mực nối quanh; panel chi tiết bên phải đổi nội dung theo nút đang chọn. Màu giấy mực ấm/trắng ngà của overlay B, HUD ngoài thế giới vẫn graphite Thủy Mặc tiết chế. Hai khối nối thành một tổng thể, không nhiều card rời, không ánh sáng màu mè.
- Sáu nút/vị trí tương đối theo ảnh B (không thêm một nhánh thứ bảy):

```text
                    [Mệnh cách]
                         │
      [Tu vi] ── ( Nhân vật ) ── [Công pháp]
                ( nhóm trang bị )
      [Bách nghệ]                 [Pháp bảo]
                         │                 ┌─────────────────────┐
                    [Hành trang]           │ detail nhánh đã chọn │
                                           └─────────────────────┘
```

Hình B có sáu ô trang bị minh họa quanh hình người, không phải sáu slot thay thế nghiệp vụ 22 slot. Summary dùng instance thật và mở đầy đủ paper-doll bằng một mũi tên; giữ thao tác trang bị trên mọi nhánh. Các tên/số minh họa (Lục Minh, 23 linh thạch, 4/10 ô, tháng/năm, item và thuộc tính mẫu) không có giá trị runtime. Cài đặt tiếp tục qua avatar/control nhỏ hiện có; nhật ký/quan hệ là chức năng bổ trợ phù hợp từng module, không thêm nút lên vòng B.

Các liên kết giữa nhánh chỉ giải thích facts có thật: linh căn tới công pháp tương thích, công pháp tới điều kiện tu hành, pháp bảo tới trạng thái/công dụng, thương thế tới điều trị. Một trang điều hướng về đối tượng liên quan dùng **cùng ID thật**, không tạo bản ghi thứ hai hay khẳng định nhân quả chưa có trong engine.

## 2. Thông tin theo tầng, không hiển thị khống

| Nhánh B | Cấp tổng quan | Khi mở chi tiết | Phân biệt thực tế và định hướng |
|---|---|---|---|
| Mệnh cách | Tên, diện mạo, dữ liệu bẩm sinh đã biết | Linh căn, tư chất, tiềm năng; sau này mệnh cách, huyết mạch, ngộ tính | Roots/aptitude/tiềm năng hiện có. Chưa có mệnh cách, tuổi/thọ nguyên, tính cách thì ẩn hoặc ghi chưa mở, không đặt số giả. |
| Tu vi | Cảnh giới, tu vi, vận công | Sinh lực, linh lực, thể lực, điều kiện đột phá; trạng thái thực | Chỉ điều kiện engine kiểm tra; căn cơ/bình cảnh/thiên kiếp/rủi ro khi module 03/15 có thật. |
| Công pháp | Kỹ năng đã học và tiến độ | Phân loại công pháp/thuật pháp/võ kỹ/thân pháp; truyền thừa, tương thích | Mới có học kỹ năng thực. Đánh thường/lướt là hành động cơ bản, không trộn sách công pháp đã học. Chưa học thì trống. |
| Bách nghệ | Nghề đã học | Công thức, chất lượng, độ thuần thục, nguồn truyền thừa | Chưa học thì trống; tiến độ nghề thật. Nghề dự kiến không hiện như đã học. |
| Pháp bảo | Đồ sở hữu/đang đeo, ngự hành, linh thú, vật trữ | Từng instance thật, công dụng/quyền sở hữu/ô tương thích; 22 vị trí body đầy đủ | Vật trữ/ngự riêng; không giả phòng thủ/sát thương phụ kiện. Không có item thì ô trống. |
| Hành trang | Đã dùng ô / tổng ô; kg / giới hạn; item đang chọn | Lưới thật, chọn món, chi tiết và action có authority | Grid 10 ô/5 kg mặc định; không thay bằng graph. Linh thạch trong ô theo số lượng/khối lượng thật. |

Thiên phú, cảnh giới hoặc hướng tu luyện không phải class cố định. Đạo đồ cho thấy nhiều hướng phát triển đồng thời; sau này giải thích xung đột công pháp, thời gian, công dụng thật.

## 3. Hành trang: hai không gian, một nguồn sở hữu

**Mặc định:** 10 ô / 5 kg. Rộng thêm theo pháp bảo trữ vật, cân nặng có bonus theo tu vi. Không làm hai ví linh thạch: linh thạch là vật phẩm ngay trong lưới (100 viên/ô, 5 g/viên). Chỉ đồ chưa đeo chiếm ô; khối lượng vẫn tính cả đồ đang đeo. Không tự tăng dung lượng vì thêm trang sức hoặc đai.

- **Tầng nhanh:** lưới ô chứa thật, ô trống đúng số lượng engine, tên ngắn, biểu tượng pixel gốc, số chồng nhỏ ở góc. Dòng đầu dùng hai biểu tượng ngắn kèm số ô và kg, không thêm tiêu đề lặp. Phân loại vật phẩm gọn, tìm kiếm khi túi lớn, không phân loại dày ở túi 10 ô. Nếu đã dùng trữ vật lớn, cuộn/phân trang theo ô thực; không thay đổi sức chứa chỉ vì UI.
- **Tầng chi tiết (bấm ô):** tên, phẩm, số lượng trong ô/tổng, khối lượng, công dụng thực, nguồn nếu engine có; thao tác trực tiếp dùng/tháo/trang bị/đặt xuống. Lý do nút bị khóa hiển thị bằng một câu. Không tạo tiền hoặc hiệu ứng khi bấm chọn.
- **Tầng trang bị:** một nút mũi tên mở rộng panel sang trái, không thu hẹp hoặc đẩy lưới hiện có. Đóng thu gọn, ghi nhớ trạng thái khi chuyển tab; cùng panel nhân vật trên mọi mục. Mặc định không ép hiện toàn bộ paper doll.

### Bố cục 22 ô đang thực sự có

Gom 22 slot thành các cụm nhỏ tương ứng cơ thể thay vì 22 card rời. Sơ đồ minh họa góc nhìn nhân vật:

```text
   Tay trái (4)        Cổ (1)       Tay phải (4)
   tay                 [Cổ]         tay
   băng cổ tay      [nhân vật]      băng cổ tay
   vòng tay                          vòng tay
   chân trái                         chân phải
                 Y phục (4)
       áo ngoài / quần ngoài / áo lót / quần lót

      Tay trái: Nhẫn 1,2   Tay phải: Nhẫn 1,2
          Đai lưng + 3 ô phụ kiện đai
               Linh thú (1)
      [Ngự hành]      [Vật trữ]   <- hai hệ riêng
```
Số đếm: 8 tay/chân/cổ tay/vòng tay + 1 cổ + 4 y phục + 4 nhẫn + 4 đai + 1 linh thú = 22; không tính ngự hành/vật trữ vào 22. Cặp tay chân đều độc lập; một instance chỉ được gắn vào một ô. Đai mở đúng ba ô phụ kiện đeo, tháo đai và ba phụ kiện về túi nguyên tử nếu đủ chỗ. Bộ hình nhân vật hiện tại **chưa** thay sprite theo áo/quần; không giả thay đồ để minh họa. Pet không chiến đấu, túi trữ vật độc lập với nhẫn trang sức.

Khi chọn ô đã đeo, mở detail món, có nút tháo hoặc đổi món tương thích. Khi chọn ô trống, chỉ hiện món thật đủ điều kiện. Chọn vật phẩm túi thì gợi ý ô tương thích, không tự trang bị; di chuyển nhẫn giữa ngón/khiên/vũ khí có thông báo món bị thay thế và trạng thái cuối, bảo toàn ID. Luật tay phải đánh thường/đúng phẩm giữ nguyên; không thêm đánh tay trái.

## 4. Bố cục responsive

### PC — B mở khi cần, không ngăn cả màn game
- Avatar mở overlay chung B với vòng bên trái, detail sheet bên phải. Khi mở đủ vòng B, overlay rộng hơn khung detail 1/4 ngang cũ; tăng bề rộng ra trái để giữ detail khoảng 1/4 ngang và mốc cao ~2/3 nếu viewport cho phép. Kích thước responsive bounded/safe-area, không nhảy khung khi đổi sáu nhánh. Không đổi camera/viewport gameplay hoặc minimap.
- Hình nhân vật tóm tắt nằm giữa sáu nút; một mũi tên mở paper-doll 22 slot đầy đủ (cùng state trên mọi nhánh). Mở rộng ra trái, không thu hẹp hoặc chiếm lưới đang dùng; kiểm tra overlap/safe viewport. Detail item bám về trái panel túi hoặc detail riêng, không chen HUD; đóng X nhỏ ở góc.
- Keyboard: Enter/Space trên nút focus, arrow trong lưới; Esc đóng detail → drawer → overlay đúng lớp, focus về nút gọi. Không nhận WASD/phím skill khi nhập text, giữ control PC, ẩn joystick/touch-only wheel. Khi mở/chuyển nhánh không sinh action combat ngoài ý muốn.

### Mobile ngang/dọc — cùng dữ liệu, responsive theo B
- Ngang: graph + detail hai cột khi đủ ngang, giữ vùng chạm; nếu hẹp chuyển overview vòng và detail dưới/sheet theo nhánh, không scale cả ảnh đến chữ li ti. Dọc: overview sáu nút thu gọn, chọn nhánh mở sheet; quay lại overview qua mũi tên, không duplicate menu. Paper-doll mở lớp riêng khi viewport không đủ ngang.
- Không lấp joystick góc trái/cụm đánh skill góc phải trên HUD ngoài overlay. Reset/cancel touch đúng khi mở panel, rotate/fullscreen/back; đóng về đúng scene. Safe-area, target đủ lớn, không kéo nhầm item/aim khi cuộn.
- Grid 5×2 ở 10 ô nếu đủ ngang (concept B), nếu không đổi số cột mà vẫn đúng 10 ô, cuộn inside; vật trữ lớn cuộn/paging theo slot runs thật. Chọn một món mở chi tiết action thực, không nhiều hàng minh họa giả item. Giữ filter/selection khi resize nếu item vẫn tồn tại.

## 5. Art direction và trạng thái đồ

Giữ **Thủy Mặc xám mực, ít màu, pixel cổ** và dùng giấy mực ngà/xám nhạt đã chọn trong overlay B. Không lặp viền hoa văn dày, không thêm màu hiếm rực cho mọi món. Màu chỉ dành cho ý nghĩa thực: cảnh báo quá tải/không đủ điều kiện, món đang chọn và trạng thái cần xử lý. Hình nền/motif được tạo ảnh riêng theo moodboard B đã duyệt; icon đồ nguyên bộ pixel có cùng tỷ lệ, ánh sáng và đường nét. Code chỉ bố trí, biểu diễn số và phản hồi giao dịch. Không ép font giả cổ gây lỗi dấu tiếng Việt. Các mockup sau này phải làm rõ trạng thái “chưa có”/ô trống và những gì chưa triển khai.

## 6. QA định hướng (áp dụng khi thật sự triển khai)

1. Desktop ≥3 viewport, mobile dọc/ngang ≥3 viewport cộng fullscreen; kiểm tra thực bằng browser có screenshot, không đánh giá chỉ qua CSS. Desktop không joystick, mobile không controls bị che, font Việt rõ dấu, focus không lạc, tab chuyển không làm shell/camera nhảy. Đóng panel trả focus về avatar.
2. Mở mọi nhánh, chuyển Skills ↔ Inventory ↔ Bách nghệ; mũi tên paper doll áp dụng mọi tab, không chiếm chỗ lưới. Item detail mở vào đúng cửa sổ bên trái hoặc lớp mobile; back/close không quay nhầm item. Scroll/rotate bảo toàn selection/state.
3. Engine thực native/WASM: fresh 10 ô/5kg, 12 linh thạch thật trong một ô; 100/101 linh thạch qua hai ô, đúng khối lượng. Mua khi full chỉ thành công nếu việc trả linh thạch và nhận món tạo trạng thái cuối đủ ô và khối lượng; sai sức chứa không đổi tài sản. Gắn đủ 22 ID thật, chuyển nhẫn, đai đầy túi từ chối, chọn vũ khí tay phải đúng phẩm; bị cấm tháo/nhặt khi ngự hoặc chết theo authority. Pet, ngự, vật trữ không bị lặp.
4. Kiểm thử actual gameplay: thu tài nguyên, mua đồ/nhặt đúng ID, gắn/tháo, lưu/tải thật, tử vong/rơi túi thường, trữ vật nhận chủ, cảnh báo vượt sức chứa. Không cho HUD hiển thị phòng thủ/chỉ số mà engine chưa tính, không tự giả trang bị thay sprite.
5. Code review nhánh/DTO và tài liệu cùng thay đổi; không mock, không chỉ screenshot đẹp; chỉ commit/push bản chung khi pass. Tất cả màn mới phải dùng quy tắc hiện hành hoặc thay đổi luật được chốt riêng.

## 7. Phân kỳ triển khai sau khi chốt B

1. B-layout skin: tách asset generated gốc khỏi hình concept; sáu node + connected detail shell thật, dùng 0.26.1 authority. Mệnh cách chỉ roots/aptitude/potential thật, Pháp bảo chỉ possessions. Không coi đây là đã làm toàn bộ simulation.
2. Ghép item grid + shared paper-doll 22 slot theo module 06, không đổi command/slot schema; QA rỗng, full, unlock đai, từng nhánh/viewport. Art gốc tạo theo moodboard, tránh CSS tự vẽ họa tiết; palette/icon/font Việt chuẩn. Không dùng ảnh concept chứa chữ, số, NPC hoặc cảnh nền làm runtime.
3. Sau P1/P2 simulation trong [CULTIVATION_SIMULATION_MASTER.md](CULTIVATION_SIMULATION_MASTER.md), mở dần facts Mệnh cách/Tu vi/Công pháp, sau P3+ mở Bách nghệ/Nhân quả ở detail hợp lý. Không báo “xong” nếu mới UI demo/mock. World/Map song song.
4. Release gate: UX, regression native/WASM, real browser desktop/mobile, save migration parity, asset provenance; QA/QC độc lập sign-off mới commit/push/deploy runtime. Tài liệu + concept là commit thiết kế, không phải một bản game mới.
