# Lộ trình phát triển

Định hướng xây từng vertical slice có thể chơi, không xây toàn bộ MMO ngay. Mốc dưới đây là tiêu chí nghiệm thu, chưa phải ước lượng ngày công.

**Chuyển hướng đã thống nhất sau Alpha 0.26.1 (30/12/2026):** Cultivation Simulation Sandbox, 16 module với nhân vật/NPC chung facts và mô phỏng thế giới không phụ thuộc người chơi. Lộ trình mới và dependency gates tại [CULTIVATION_SIMULATION_MASTER.md](CULTIVATION_SIMULATION_MASTER.md); UI Đạo đồ B đã chọn tại [DAO_DO_HUB_CONTRACT.md](DAO_DO_HUB_CONTRACT.md). Nhóm World/Map tiếp tục độc lập theo [MAP_DEVELOPMENT_ROADMAP.md](MAP_DEVELOPMENT_ROADMAP.md), QA/QC thật mỗi hệ thống. Các mốc P0–P6 bên dưới là lịch sử kế hoạch Alpha; không xóa hay đánh dấu hoàn tất khi chưa kiểm chứng. Áp dụng phân kỳ mới cho công việc tiếp theo.

## P0 — Khóa thiết kế nền

- [ ] Chốt hướng hình ảnh RPG pixel cổ, duyệt mẫu thị trấn và kiếm tu.
- [ ] Chốt grid, kích thước sprite, camera, palette và format asset.
- [ ] Chốt Rust backend + TypeScript frontend, phiên bản công cụ, repository layout.
- [ ] Viết data schema và quy tắc cốt lõi cho nhân vật, tài nguyên, cảnh giới, kỹ năng, công pháp.

## P1 — Prototype web có thể chơi

- [ ] Tạo Rust workspace, web client, CI; khởi chạy local bằng một lệnh được ghi rõ.
- [ ] Một thị trấn nhỏ, kiếm tu, camera, điều khiển phím/chạm cơ bản, collision, depth sort.
- [ ] Trạng thái nhân vật và túi đồ; lưu/khôi phục qua refresh.
- [ ] Debug overlay cho tọa độ, frame/tick, collision.
- [ ] Nghiệm thu: không lỗi render, sprite đúng tỷ lệ, không đi xuyên chướng ngại, map tải lại nhất quán.

## P2 — Vòng chơi tu tiên

- [ ] Tạo linh căn/thiên phú cơ bản; chọn công pháp.
- [ ] Linh khí khu vực, tu luyện và bế quan có giới hạn, tu vi độc lập với skill mastery.
- [ ] Phàm nhân, Luyện Khí, Trúc Cơ; bình cảnh và đột phá.
- [ ] Sân luyện kiếm, một yêu thú tại map ngoại ô; kiếm pháp tăng qua thực hành.
- [ ] Thu thập dược liệu/quặng, một công thức luyện đan/luyện khí đơn giản.
- [ ] Nghiệm thu: người chơi có thể tu luyện đến cảnh giới mới mà không giết quái; người chiến đấu tăng kỹ năng chứ không được cộng tu vi trực tiếp; craft tiêu nguyên liệu đúng và không dupe.

## P3 — Multiplayer nền và kinh tế

- [ ] Auth, WebSocket, server-authoritative, hai người chơi trên cùng map, reconnect.
- [ ] PostgreSQL, migrations, giao dịch atomically, chợ và cửa hàng đơn giản.
- [ ] Tài nguyên tái sinh và NPC thương nhân tối thiểu; quy tắc vùng an toàn.
- [ ] Nghiệm thu: hai client thấy nhau/đồng bộ hành động; không thể gian lận bằng sửa dữ liệu client hoặc gửi lặp command; restart không mất sở hữu.

## P4 — Sáng tạo và truyền thừa

- [ ] Từ hệ công pháp cố định chuyển sang công pháp versioned, modular, validator và UI nghiên cứu.
- [ ] Sáng tạo, luyện thử, xuất bí tịch, học/truyền lại; provenance và permission.
- [ ] Nghề chế phù/trận pháp, mở rộng chế tạo và phẩm chất.
- [ ] Nghiệm thu: tạo hợp lệ và học được công pháp mới; công pháp sai quy tắc bị từ chối; không tạo tài nguyên vô hạn; người không chiến đấu có tiến trình riêng.

## P5 — Xã hội, tử vong và lịch sử

- [ ] Tông môn/gia tộc, quản trị quyền, kho cộng đồng, truyền thừa và cửa hàng.
- [ ] Cái chết và trùng sinh; nguyên thần, đoạt xá và tái tạo thân xác với điều kiện rõ ràng; bảo vệ người mới.
- [ ] Biên niên sử, danh vọng, nhân quả và lãnh thổ; luật PvP có chủ đích.
- [ ] Nghiệm thu: lịch sử kiếp trước truy được; không nhân bản tài sản, giữ nguyên quyền tài khoản; tông môn lưu công pháp và quản lý thành viên.

## P6 — Mở rộng thế giới và vận hành

- [ ] Map/chunk versioning, bí cảnh, khí hậu, sinh thái và sự kiện, địa lý mới; thêm nghề/cảnh giới bằng content data.
- [ ] Load test, profiling, backup/restore, quản trị, quan sát server, cân bằng kinh tế.
- [ ] Rollout có migration và rollback, test map mới không phá nhân vật cũ.

## Nguyên tắc thực hiện

Không triển khai full PvP, MMO nhiều máy, 50 nghề, đồ họa hàng nghìn asset hay thế giới sinh vô hạn trước vòng chơi cơ bản. Mỗi phase có demo, test và cập nhật tài liệu. Không coi prototype hoặc số liệu mô phỏng là bản production. Khi làm với AI coding agent, yêu cầu đọc README + docs, tạo từng phase, viết test, chạy test thực, lưu kết quả và không tự bỏ qua tiêu chí nghiệm thu.
