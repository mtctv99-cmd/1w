# 1W — UI Style Guide · Jade Lacquer

**Version:** 1.1 · 30/12/2026  
**Áp dụng:** toàn bộ UI của Tu Tiên Sandbox, từ HUD trong game đến màn tạo nhân vật, hành trang, bản đồ, tu luyện, kỹ năng, chế tạo, tông môn, giao thương, cài đặt và các màn hình sẽ bổ sung.  
**Trạng thái:** chuẩn art bắt buộc cho các phiên bản tiếp theo; không thay đổi phong cách nếu chủ dự án chưa duyệt.

> **Quy tắc cứng:** AI tạo phần hình ảnh (art). Code chỉ bố trí, co giãn đúng chuẩn, hiển thị trạng thái, điều khiển và xử lý dữ liệu. Không dùng HTML/SVG/Canvas/CSS để tự vẽ khung, nút, icon, vật phẩm hoặc hiệu ứng trang trí thay cho art asset. Không lấy UI một game khác làm nguyên mẫu sao chép.

## 1. DNA hình ảnh đã khóa

**Tên:** Jade Lacquer / Ngọc Mộc Sơn Kim.  
Tinh thần: game RPG cổ trang tu tiên 2D pixel cổ, thủ công, phương Đông; cảm giác một bộ pháp khí nhỏ được chạm khắc và ghép gỗ thủ công.

- Chất liệu chủ đạo: gỗ sẫm sơn đen/xanh ngọc, đồng và vàng cổ xỉn, đá ngọc lục trầm. Chi tiết chạm khắc mây cuộn, góc vuông hồi văn, lá/hoa sen tiết chế.
- Khung có viền gỗ tối, cạnh vàng cũ và điểm ngọc nhỏ. Giữ phần giữa phẳng, tối, đủ tương phản để hiển thị trạng thái và chữ Việt.
- Icon: nét pixel sắc, bóng từng dải màu, silhouette dễ nhận biết ở kích thước 24–40 px. Vật phẩm linh khí dùng ánh cyan/ngọc nhẹ; đan dược dùng cam vàng; kim loại dùng xanh xám bạc.
- Nhìn chính diện UI, không perspective/isometric, không đổ bóng kiểu 3D glossy. Ánh sáng thống nhất từ trên trái; độ dày nét và mức chi tiết đồng đều giữa asset.
- Tông cổ trang không đồng nghĩa rườm rà: ưu tiên khoảng trống cho thông tin, trang trí tập trung ở viền/góc, không lấn vào vùng tương tác.

### Tuyệt đối tránh

- Dashboard SaaS hiện đại: góc bo lớn, card trắng, màu neon tím, glassmorphism, gradient bóng, hình vector phẳng.
- Mỗi màn hình tự chọn bảng màu, bộ icon hoặc chất liệu khác nhau.
- Text, nhãn, số HP/Qi, cooldown, thông báo đóng cứng vào ảnh. Các thành phần này phải là text động và có thể đọc bởi công nghệ hỗ trợ.
- Vẽ hình khối chữ nhật/ellipse/SVG để thay cho icon hoặc khung chính. Dùng placeholder rõ ràng nếu asset chưa duyệt thay vì lấy placeholder trở thành art chính thức.

## 2. Bảng màu cố định (design tokens)

| Vai trò | Màu tham chiếu | Sử dụng |
|---|---|---|
| Lacquer sâu | `#132A27` | nền tối, vùng khoảng trống |
| Jade tối | `#173431` | nội thất khung, panel |
| Jade trung | `#34533F` | trạng thái chọn, chữ trên nút sáng |
| Gỗ xưa | `#5C4430` | mép khung và props |
| Đồng cổ | `#A28B62` | chi tiết viền cấp phụ |
| Vàng cổ | `#E7C98A` | viền chủ đạo, heading |
| Vàng ngà sáng | `#F2D38F` | điểm nhấn, biểu tượng được chọn |
| Chữ chính | `#F3E5BB` | chữ trên nền tối |
| Chữ phụ | `#D1DFC5` | mô tả, hướng dẫn |
| Sinh lực | `#C95E4C` | fill HP động |
| Linh lực | `#65B9C7` | fill Qi động |
| Thể lực | `#D5AA5A` | fill stamina động |
| Tu vi | `#96CA86` | fill cultivation động |

Các token trên giữ vai trò định hướng; sprite đã duyệt có thể có các sắc độ pixel gần màu này. Không đổi palette gốc khi generate UI mới. Màu trạng thái dùng nhất quán; luôn có chữ/ký hiệu đi kèm, không chỉ dựa vào màu.

## 3. Bộ asset chuẩn — nguồn sự thật về art

Atlas nguồn (giữ nguyên):
- `art/source/ui-frames.png`: 9 component, lưới 3 cột × 3 hàng.
- `art/source/ui-icons.png`: 12 icon, lưới 4 cột × 3 hàng.
- `art/source/village-concept.png`: ngữ cảnh art thế giới hiện có.

File dùng trực tiếp trong game: `web/assets/ui/`.

| ID | Kích thước thực (px) | Dùng cho |
|---|---:|---|
| frame-main | 177×180 | panel chính, màn lớn, ưu tiên khi cần trang trí |
| frame-panel | 150×140 | HUD, panel thông tin, section, thông báo |
| frame-portrait | 115×103 | ảnh đại diện nhân vật/NPC |
| frame-slot | 88×100 | ô kỹ năng, ô hành trang, ô trang bị |
| button | 145×52 | nút bình thường |
| button-active | 146×52 | nút chọn/hover/focus |
| meter | 200×50 | vỏ thanh HP/Qi/thể lực/tu vi |
| title | 200×49 | thanh tiêu đề, header |
| frame-map | 180×166 | khung mini-map |

**Icon chuẩn:** `icon-sword`, `icon-slash`, `icon-shield`, `icon-dodge`, `icon-pill`, `icon-herb`, `icon-ore`, `icon-stone`, `icon-bag`, `icon-scroll`, `icon-book`, `icon-cauldron`. Mỗi icon có PNG alpha riêng, giữ tỷ lệ nguyên gốc, tối đa 48×48 pixel; khi đặt trong slot, căn giữa và không kéo méo.

Không thay thế hoặc vẽ lại asset hiện có nếu component đó đã đáp ứng nhu cầu. Màn mới lấy bộ này trước, chỉ generate phần còn thiếu. Các ảnh atlas tham chiếu phải được đính kèm khi generate thêm. Lưu ảnh nguồn, ảnh đã cắt và manifest có ID, kích thước, mục đích, phiên bản. Không dùng đường dẫn trực tiếp từ ảnh xem trước để thay cho asset đã xử lý.

## 4. Quy cách layout và chức năng

### Desktop

- HUD góc trái trên: ảnh đại diện, tên, cảnh giới, HP/Qi/thể lực; tu vi đặt dưới HUD. Minimap góc phải trên. Không che nhân vật hoặc cản vùng đánh chính.
- Thanh kỹ năng ở đáy giữa: icon lớn, cooldown dạng lớp phủ có số, phím tắt đọc được. Menu hành trang/tu luyện/kỹ năng/nghề đặt đáy phải. Nhật ký góc trái dưới, chỉ hiện vài dòng gần nhất.
- Panel dạng cửa sổ: tiêu đề dùng texture `title`, khung dùng `frame-panel`, chia section rõ mục đích. Các nút thao tác ở trong vùng content, không đè lên họa tiết.
- Map lớn có zoom, pan, search, vị trí hiện tại; texture cùng hệ nhưng bản đồ cảnh quan không bị biến thành nền SaaS. Họa đồ minh họa tách lớp tọa độ chuẩn.

### Mobile

- Game vẫn ưu tiên không gian chơi, HUD nhỏ hơn nhưng không giảm chữ chính tới mức khó đọc.
- Điện thoại: joystick tròn dùng asset pixel Jade Lacquer và nút tương tác bên trái, kỹ năng bên phải; máy tính ẩn joystick hoàn toàn và giữ WASD. Không thay joystick bằng D-pad; giữ khoảng trống để các vùng chạm không chồng lên nhau. Kiểm tra ở 360/390/430 px ngang và landscape. Khi chật, ẩn hotkey bàn phím, giảm số chữ phụ hoặc gom menu thay vì thu nhỏ mọi thứ.
- Nút tương tác quan trọng hướng tới vùng chạm ≥ 44 CSS px; ở màn rất hẹp có thể bố trí lại hoặc chuyển landscape, không chồng lên thanh kỹ năng.
- Panel trượt/overlay có nút đóng dễ bấm, cuộn riêng. Hạn chế scroll toàn màn khi đang chơi. Touch aim, dodge, F và kỹ năng phải dùng được không cần bàn phím.

## 5. Kỹ thuật tích hợp asset

1. PNG RGBA, trong suốt ngoài sprite. Không mang nền checkerboard, lưới chia atlas hoặc viền alpha rác vào game.
2. Crop theo alpha, tách từng component theo ID; dùng nearest-neighbor để giảm kích thước/pixel-scale. Không nội suy mờ, không nén JPEG.
3. Dùng **nine-slice** / `border-image` cho panel và title dài, giữ nguyên độ dày viền và góc. Không stretch cả khung nếu ornament bị biến dạng hoặc lấn chữ. Nút và slot dùng texture có tỷ lệ phù hợp.
4. CSS quản lý layout, hit area, responsive, opacity, trạng thái disabled/hover/focus, độ đầy thanh và cooldown. Canvas chỉ render PNG và chuyển động có dữ liệu; không tự dựng art trang trí bằng primitive.
5. Chữ là HTML font có hỗ trợ tiếng Việt (body ưu tiên sans-serif dễ đọc; heading serif cổ điển). Text contrast rõ, không đặt text ngay trên viền vàng. **Không generate chữ vào art asset.**
6. HP/Qi/tu vi dùng texture meter casing; fill động theo dữ liệu. Đừng biến UI hình ảnh thành ảnh chụp toàn màn vì không thể tương tác/đọc/thu phóng tốt.
7. Vị trí: giữ anchor và padding an toàn, dùng token chuẩn; tạo component dùng lại thay vì CSS tùy tiện cho từng màn. Art renderer không đổi luật game hoặc quyền quyết định phía Rust.
8. Thêm phần tử mới theo quy trình: `reuse → generate → crop → manifest → implement → QA → approve`. Không thay atlas cả bộ chỉ để thêm một icon.

## 6. Prompt khóa phong cách cho AI Image Generation

Luôn kèm ít nhất một atlas nguồn đã duyệt. Dùng phần cố định dưới đây; chỉ thay `ASSET_REQUEST`, layout atlas, và yêu cầu kỹ thuật của component.

```text
[1W UI STYLE LOCK: JADE LACQUER v1]
Match the provided APPROVED UI reference atlas from 1W exactly in
art direction. Original classic 16-bit East Asian xianxia RPG UI assets,
front-facing orthographic handcrafted CRISP pixel art, restrained
black-jade lacquer, dark carved wood, muted antique-gold metal trim,
small jade inlays, subtle cloud-scroll and geometric fret ornaments.
Light from upper-left, compact pixel clusters, flat dark interior space
for live text, clean straight borders, consistent visual weight.

ASSET_REQUEST: {what new component and interaction state are needed}
ATLAS: {exact columns × rows, item order, padding, native target size}
Transparent RGBA outside all components. Isolated complete sprites,
consistent scale, no touching cells, no perspective. No background,
no lettering, no numbers, no grid lines, no brand/logo, no watermarks.
Each element is a reusable game asset, not a screenshot/mockup.

NEGATIVE: modern SaaS cards, smooth vector graphics, glossy 3D,
neon, glassmorphism, blurry gradients, inconsistent gold/wood hues,
oversized ornament, mixed perspective, text baked into art.
Preserve established palette, silhouette language, border thickness,
material and corner motifs. Do not redesign the existing UI kit.
```

Ví dụ cần icon mới: `ASSET_REQUEST: four isolated talent icons—sword heart, fire root, water root, wood root—with transparent padding; match existing 12-icon atlas; each readable at 32×32.`

Ví dụ cần panel mới: `ASSET_REQUEST: large sect-management panel frame, empty dark interior, same fret corners and lacquer, modular straight edge for nine-slice; no content.`

## 7. Checklist nghiệm thu trước merge/release

- [ ] So sánh asset mới cạnh `ui-frames.png` và `ui-icons.png`: cùng chất liệu, palette, độ chi tiết, nét và góc nhìn.
- [ ] PNG alpha sạch; sprite không cắt mép, không kéo méo; kích thước và ID ghi vào manifest.
- [ ] UI dùng art từ file đã duyệt; không còn icon/khung vẽ bằng code.
- [ ] Text có khoảng đệm, tiếng Việt không lỗi dấu; chữ và số cập nhật đúng theo trạng thái game.
- [ ] Hover/press/disabled/selected/cooldown hiển thị rõ, keyboard focus thấy được.
- [ ] Desktop 1366×768, 1920×1080; Android 360×800, 390×844, landscape; không overlap HUD/skill/menu, thao tác cảm ứng được.
- [ ] Điện thoại: kiểm thử joystick mọi hướng, nhả hoặc hủy chạm thì dừng; HUD/minimap không che nhân vật, vùng joystick và kỹ năng không chồng nhau. Desktop: joystick ẩn hoàn toàn, WASD vẫn chạy. Kiểm thử kiếm pháp, tu luyện, save và map sau khi đổi skin. Skin không làm thay đổi rules, hitbox hay save data.
- [ ] Chụp screenshot **game đang chạy** ở màn thật (không chỉ ảnh concept). So sánh trước/sau và gửi chủ dự án duyệt nếu có thay đổi style lock.

## 8. Quy tắc cho AI coding agent

Mỗi lần sửa UI, đọc tài liệu này và xem bộ atlas chuẩn trước khi code. Reuse art ID, không tự vẽ đồ họa thay thế. Nếu chưa có asset phù hợp, generate theo prompt khóa, lưu ảnh nguồn và cắt/kiểm tra. Giữ nội dung game và dữ liệu Rust độc lập với skin. Nếu chủ dự án muốn đổi phong cách, tạo phiên bản style guide mới để ghi quyết định thay vì âm thầm mix hai kiểu giao diện.

### Bổ sung HUD compact / joystick (30/12/2026)
- Dùng `ui-joystick.png` làm atlas tham chiếu cùng bộ Jade Lacquer. Hai file alpha `joystick-base.png`, `joystick-knob.png` đặt trong `web/assets/ui/`, không dùng CSS vẽ vòng joystick.
- Joystick chỉ hiển thị khi thiết bị cảm ứng (Android/iOS hoặc primary pointer coarse/no hover). Kéo hướng tự do, nhả là dừng, vùng chết trung tâm, capture riêng từng ngón tay. Kỹ năng dùng hướng joystick gần nhất; có thể chạm trực tiếp để ngắm. Máy tính dùng WASD, không hiện joystick.
- HUD giảm kích cỡ thay vì thay style: desktop nhân vật 236px/minimap 160px; portrait điện thoại HUD khoảng 181–193px/minimap 110–118px. Kiểm thử không đè lên nhân vật hoặc chồng vùng joystick/skill.
