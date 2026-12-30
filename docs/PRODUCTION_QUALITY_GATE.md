# Tiêu chuẩn hoàn thiện 1W (production-oriented)

Alpha là lát cắt game chơi thật để kiểm thử, không phải tuyên bố MMO đã sẵn sàng sản xuất. Không xem một màn hình, asset hoặc stub là một tính năng hoàn thành. Các mốc triển khai phải có tiêu chí nghiệm thu và ghi rõ phạm vi chưa thực hiện.

## Gate bắt buộc cho từng milestone

1. **Luật và dữ liệu thật:** Rust là nguồn sự thật cho trạng thái, tiến triển, NPC, kinh tế, kỹ năng và đối tượng. Client chỉ gửi ý định/render. Không mock để chứng minh gameplay đã hoàn thiện. UI không tạo số, vật phẩm, NPC hay thành công giả.
2. **Tính bất biến và nguyên tử:** kiểm tra thao tác sai, ngoài tầm, cooldown, trạng thái chết, chuyển scene, replay/nhặt trùng, giới hạn trữ vật, tài nguyên hữu hạn. ID ổn định; không trùng đồ hay điểm. Mọi tác động thất bại giữ nguyên trạng thái ngoài những hiệu ứng nghiệp vụ có chủ ý.
3. **Lưu và phục hồi:** test lần chơi mới, save của phiên bản thật đã phát hành, reload ngay sau giao dịch/đột phá/tử vong, save cũ giữ số lượng và không nhân vật phẩm. Không ghi đè save người dùng trong QA; chỉ dùng key/file test riêng.
4. **Bản đồ và mỹ thuật:** dữ liệu tọa độ/chunk/địa lý duy nhất, terrain/đường đi/POI phù hợp collider và cao độ đã tác giả hóa. Không tự ý dời tọa độ master, không gọi vùng chưa xây là đã mở. Asset raster gốc ImageGen hoặc tài nguyên được cho phép, manifest và nguồn đầy đủ. Nghiệm thu trực quan tại biên chunk, biên vùng, nhiều mức zoom, ban ngày/đêm; không để vết nối hoặc nền ô vuông lộ rõ.
5. **Hiệu năng:** tải theo chu vi thấy được + halo/prefetch, bộ nhớ cache có giới hạn, không tải cả Nhân Giới. Đo frame time, payload, phân bổ và độ trễ tại desktop/mobile; ghi điều kiện đo và thiết bị. Mục tiêu về sau: 60fps desktop ổn định, 30fps mobile tối thiểu trên cấu hình mục tiêu, không giật đáng kể khi đi qua biên vùng; phải có benchmark trước khi gọi là đạt production.
6. **Kiểm thử:** unit test Rust + actual native HTTP + actual WASM command E2E, hành vi save cũ, kiểm thử hồi quy các phần liên quan; thao tác browser desktop và layout/touch mobile. Vẫn cần thiết bị vật lý trước khi xác nhận mobile production. Có lỗi thì sửa nguyên nhân, không xóa assertion nghiệp vụ để cho qua.
7. **Phát hành:** cập nhật docs/test/manifest cùng commit; chỉ push sau gate pass. Ghi commit/phiên bản/checksum, giữ build đã xác minh và phương án quay lại. Bản live dùng cùng lõi đã kiểm thử; không đóng gói fixture, log, secrets, save người dùng hay build caches.
8. **Trung thực phạm vi:** ghi rõ giới hạn của từng bản. Không gọi hệ thống PvE cục bộ là PvP, NPC theo lịch là AI LLM, bản đồ quy hoạch là địa hình đã xây, hoặc lưu trình duyệt là server account/cloud save.

## Gate bổ sung trước production multiplayer

- Server authoritative theo phiên người chơi, xác thực, quyền truy cập/trade/PvP, chống replay/cheat; không tin dữ liệu nhân vật từ browser.
- Đồng bộ thời gian/tick và replication theo vùng quan tâm, chuyển vùng liên tục, reconnect/rejoin, race giữa nhiều người, vòng đời entity, phân vùng simulation; tải và kiểm tra thực với nhiều client, soak test dài.
- Persistent storage có schema migration, durable transaction, backup/restore và rollback, giám sát lỗi, log theo dõi vận hành, rate limit và quản trị sự cố.
- Kiểm tra hiệu năng/mạng chậm trên thiết bị mục tiêu, khả năng truy cập, UI responsive và quy trình cập nhật asset/cân bằng qua version.

Chủ trương hiện tại: hoàn thiện Thanh Khê Thôn + Ngoại Vực và vòng chơi chơi được, chất lượng cảnh quan/địa lý trước khi mở map mới; không đánh đổi chất lượng lấy số lượng tính năng.
