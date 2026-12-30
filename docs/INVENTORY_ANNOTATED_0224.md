# Hành trang 0.22.4 — sửa theo 8 chú thích trên bản chơi

- Không còn card vũ khí, dòng tiêu đề túi lớn, ví ngoài lưới hoặc thanh
  inspector cố định. Một hàng gọn Nhân vật · Trang bị và icon vật trữ +
  số đơn vị thật. Mũi tên mở phần nhân vật; nút dung lượng mở phần quản
  lý túi thật. Vũ khí/ngự hành/vật trữ detail và thao tác hiện có vẫn ở
  phần mở. Quản lý vật trữ vẫn giữ xác nhận bỏ/hủy và mua đủ điều kiện.
- Hiện sprite idle của diện mạo đã áp dụng, tên nhân vật, vũ khí/ngự hành
  thật và y phục **ngoại hình** từ preset hiện tại. Không tạo slot giày,
  áo giáp hoặc món độc lập giả. Trang bị độc lập/y phục/giày chưa có
  trong domain thì không thêm action giả.
- Tìm/lọc desktop 28px, cảm ứng >=44px, search input cảm ứng 16px;
  lưới 6 cột desktop, 5 hoặc 4 trên touch/narrow, ô vuông nhỏ. Không sinh
  ô trống giả: tất cả hàng là vật phẩm thật hoặc ví thật.
- Linh thạch ở ô icon đầu từ đúng player.spirit_stones (kể cả 0);
  thông tin cửa sổ ghi rõ từ ví, không tính vào dung lượng trữ vật.
  Không thêm hành động equip/use/drop cho ví. Số mục và nhóm lọc thật,
  không tuyên bố 10 ô/5kg khi engine 0.23 chưa triển khai.
- Chọn một ô lập tức mở cửa sổ thông tin nhỏ bên trái panel trên desktop
  đủ chỗ; cửa sổ là sibling trong #view, không làm panelBody reflow
  hoặc resize Canvas. Bố cục overlay bên trong viewport khi thiếu chỗ
  (touch/nhỏ), body bị inert khi phủ, tab rail vẫn dùng được. X/Escape
  chỉ đóng chi tiết và trả focus; chuyển tab/đóng panel/map dọn chi tiết,
  cập nhật trên resize/rotation/minimap. Không gửi command chỉ vì chọn
  item. Giữ lệnh/guard cũ cho vũ khí, mount, dùng và bỏ vật phẩm.
- Test source dùng giao diện/engine thật: kiểm tra exact wallet state,
  số cột, không có ô giả, detail dock/bounds, X/Escape/tab, focus/inert,
  thao tác trang bị/tháo thật, storage confirm/cancel, và không đổi
  geometry panel/game. TypeScript noEmit và cú pháp JS đạt; QA thực
  chạy đúng bản tích hợp trước khi phát hành.

This annotated revision supersedes the earlier arrow-only candidate (its old QA report is retained outside the release, not a signoff of this build). [The minimap overlay](MINIMAP_OVERLAY_0224.md) is part of the same revision. The complete current inventory still runs the legacy authoritative unit-capacity engine; actual 10 slots/5kg and cultivation/storage bonuses are planned for next 0.23, not simulated in this release. Existing carried contents and save behavior unchanged.

Final responsive refinement: landscape touch inventory uses auto-fill columns capped at 64px and at least 44px, avoiding oversized item tiles. Desktop six columns and portrait/narrow five/four remain.

## Final QA

Exact revised 0.22.4 engine `293b60b0326d5ba2913c78fb64c86fec7415cc39d2823a24637485c120ab5c56`, game module `01d1e7a3c7534efc680158dfaf1c31158c5cace9f18f1f0ce901df66a5f1165a`, stylesheet `fe2bc4c89c718ee08fc98a798145ede713ea39006b55ec63e52daaec80bb3b8a`. Actual TSC build, 15/15 WASM/bridge/UI-helper regressions, real appearance catalog and six Vietnamese font checks, static world gate, 64,432 actual minimap projection and 8 action-wheel size checks passed. Independent final managed browser passes five viewport sizes, no P0/P1, including actual owned gear/wallet, item-select detail, filter/grid state preservation and zero game commands/storage writes for disclosure; actual equip, mount, storage ring drop confirmation/cancel, pill use and herb drop. Landscape item tiles fit seven 64px columns, touch targets at least 44px, shared panel/canvas geometry stable. The legacy capacity engine is unchanged and the 0.23 real slot/weight mechanic is not faked. Physical handset hardware remains unverified.

Evidence: [qa/inventory-minimap0224-release-evidence.json](../qa/inventory-minimap0224-release-evidence.json), SHA256 `759cc98a1a1f398648228790a44109eb84b4ca3bd40c43ac44d08c894d399945`; verified exact immutable runtime. Prior arrow-only report explicitly superseded, not release approval. Temporary QA wrapper and generated real save fixtures excluded from deployment.
