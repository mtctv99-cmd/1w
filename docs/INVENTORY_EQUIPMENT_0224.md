# Hành trang 0.22.4 — Ẩn/hiện nhân vật trang bị

> Ghi chú thiết kế ban đầu (arrow-only). Bản phát hành cuối cùng theo [chú thích sửa lại](INVENTORY_ANNOTATED_0224.md): hàng gọn Nhân vật · Trang bị và nút dung lượng, vũ khí đang dùng chuyển vào vùng mở rộng, chi tiết vật phẩm là cửa sổ riêng. Các số đo/luồng cũ bên dưới chỉ là lịch sử ứng viên, không phải bố cục cuối.

Bổ sung mũi tên nhỏ ở cạnh phải hàng trang bị đang dùng. Hàng thu gọn mặc
định cao khoảng 52px; nút riêng 44px, có aria-expanded/controls, tên hành
động và mũi tên lên/xuống. Chạm/Enter/Space đổi duy nhất trạng thái hiển thị.
Trạng thái mở/đóng giữ trong phiên trình duyệt khi chuyển tab/đóng mở panel,
không phải dữ liệu gameplay/save và mặc định thu gọn khi tải lại.

Khi mở, dùng khung idle hướng xuống của **diện mạo đã áp dụng** trong bộ
ảnh nhân vật đang tải (nearest-neighbor), tên nhân vật thật, diện mạo,
vũ khí và phẩm thật. Vũ khí đang dùng ở hàng trên vẫn mở chi tiết trực
tiếp để thực hiện trang bị/tháo. Ngự hành đã chọn chuyển vào phần mở rộng,
vẫn dùng đúng nút chi tiết và dữ liệu vật phẩm sở hữu. Khi chưa chọn, chỉ
thông báo thật; không sinh ô giáp, nón, trang sức hoặc item giả.

Tông xám mực, viền mảnh, chữ ngà theo mẫu đã chọn của 0.22.3. Toggle không
gửi lệnh engine và không dựng lại lưới, không thay lọc/tìm, lựa chọn vật
phẩm, chi tiết, xác nhận vật trữ, vị trí/kích thước panel, Canvas game,
save hoặc asset. Bộ ảnh nếu chưa tải chỉ hiện thông báo, không thay
ngoại hình khác.

Kiểm tra source: TypeScript noEmit và node --check script actual-browser
đạt. Script verify-inventory-equipment0224-browser.mjs kiểm tra 5 viewport
thật, sprite đang dùng và pixel, khoảng cao hàng thu gọn, nút 44px,
giữ lọc/selection/storage/focus, thao tác tháo/trang bị thật, trạng thái
khi chuyển tab và panel/Canvas không đổi. QA thực do đội kiểm định chạy
trên đúng bản preview tích hợp trước khi phát hành.

## Candidate validation

Exact 0.22.3 published source base `5404391c54114e4c13a2b9f951f390c0c5923d3d`. Integrated TypeScript build and fifteen actual WASM/bridge/UI-library regression commands passed. Six bundled Vietnamese font files and four actual appearance catalog identities independently verified unchanged. Engine, world, authored art, fonts, map, all other panels and save schema retained. Hosted cache token advances to 0.22.4. This arrow-only candidate passed independent managed GUI but was superseded before release; final evidence belongs to the annotation revision.
