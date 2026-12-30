# Thanh Khê Tây Bắc Lộ — thiết kế cảnh tiếp cận Thanh Hà Trấn

**Phạm vi ứng viên Alpha 0.21, không phải toàn Thanh Hà Trấn.** Phần này chỉ xây thêm hành lang địa hình khô, đi bộ thực liền Tây Lộ, một nhà nghỉ công cộng, một quầy trao đổi và một người canh đường có lịch thật. Không thêm macro marker, không mở trấn/biển/tông môn giả, không cho dịch chuyển ngoài biên. Không sửa nội thất làng cũ hoặc bản ghi tài nguyên/NPC đã phát hành 0.20.

## Hợp đồng với địa lý

- Zone `thanh_khe_tay_bac_lo` 1024×832, tile16, global origin [-2304,-135], cùng exterior `thanh_khe_exterior`. Macro parent Thanh Khê Thôn [6300,4100]; Thanh Hà Trấn [6100,3940] vẫn là anchor planned, không có tỷ lệ macro/local giả.
- Seam đi bộ global x=-1280, y74..104. Local road at x1024 y209..239. Toàn bộ 27 điểm grid ở cạnh đông khớp đúng cạnh tây của Tây Lộ. Hai gate metadata legacy vẫn tương thích registry nhưng không dùng F/switch map. Biên Tây/Bắc/Nam đóng.
- Road main: 30px, hướng đông→tây bắc [1024,224], [960,224], [768,192], [608,154], [416,122], [192,96], [64,96]. Điểm cuối là đường đang xây dở, không có gate/portal/trấn.
- Spur nghỉ chân: 20px, [608,154], [608,208], [608,240], [624,264], [624,424], [504,424], [504,417]. Đường đất và hai sân đá nhỏ x480..544 y409..453, x634..664 y337..359. Chừa đúng body radius5 sau chiều rộng đường, kiểm cả capsule endpoints.
- Terrace flat [384,224,288,256] z50; không đặt nhà trên địa hình nghiêng. Scene sử dụng **chính** height JSON do geography lead tạo. Không vẽ hồ/giếng thành mặt nước authoritative: giếng chỉ là prop/collider ở sân nghỉ, không có action nguồn nước khi engine chưa hỗ trợ. Bản thiết kế không xác nhận catchment/river crossing ở Thanh Hà Trấn.

## Bố cục công trình

| Khu vực | Dữ liệu thực |
|---|---|
| Nhà nghỉ Tây Bắc Lộ | stable `tay_bac_guest_house`, footprint [416,272,176,128], key `guest-nw-proportional`, art native180×128 do team art tạo. Cửa nam tâm x504, y415 (15px sau base), return [504,417]. |
| Phòng nghỉ | zone `thanh_khe_tay_bac_lo_guest_ground`, 192×160, usable [16,32,160,112], wall margins16 tổng mỗi chiều, spawn[96,85], exit[96,137]→[504,417]. Hai giường [43,91] và [149,91], hai điểm nghỉ [43,116]/[149,116]; bếp/giá/kệ/bàn/thảm/cửa có collider riêng và lối đi. Rest hồi HP/Qi, không tăng tu vi. Không bán phòng/đánh dấu sở hữu chưa có. |
| Quầy đường núi | `tay_bac_market_stall`, center [656,320], art_width36, AABB28×16. Mặt quầy phía nam; left expanded collider637 > road right edge634. `tay_bac_road_trader` [644,344], dùng trade authority hiện có (bán herb, mua pill và các command trade hiện engine hỗ trợ), không có fake shopkeeper economy hoặc inventory riêng. |
| Sân nghỉ | giếng [562,462] chỉ là prop vật lý, đèn/giỏ/củi tại khu sử dụng, có khoảng cửa và đường vận chuyển. Không tạo «trấn» chỉ từ một nhà. |

Six exact habitat polygons dùng chung landscape renderer: vùng sườn đá bắc nối cảm quan rocky edge, dải cỏ đường lên đồi, sân nghỉ phẳng, rừng tây, rừng đông và đồng cỏ thấp ven biên. Rải cụm cây/đá/cỏ bằng danh sách tọa độ cố định, ground art không tạo tài nguyên. Quặng [290,39] nằm đúng polygon sườn đá, có cụm đá thật; herb [335,335] ở rìa rừng tây và [804,538] ở rìa rừng đông, có cây thật. Boar [196,590], 60HP, profile anatomy/loot như loài Sơn Trư hiện có, không tạo XP tu vi khi hạ.

## Một cư dân có lịch thực

Thêm đúng 1 NPC `tay_bac_watchman` (Tần Vệ, guard, 41 tuổi, tốc độ30, asset adult-male-guard có thật) và `tay_bac_watch_household` (0 initial meals). Existing arrays là nguyên vẹn ordered prefix; không sửa bất kỳ hộ/anchor/service/quest cũ nào. Nhà nghỉ là home building, ngoài cửa anchor[504,417]; work[584,256], market/food[620,344], rest[504,432]. Indoor resident anchor[43,116], NPC dùng lịch non-town có sẵn, tự đi cửa đăng ký và vào phòng/lại ra đường, không đi random/duplicate sprite. Quầy trader là service POI tĩnh tách biệt, không yêu cầu giả NPC trading professions hoặc thay đổi góp lương thực làng. Không claim guard kinh tế hoàn chỉnh hoặc tuần tra liên zone khi engine chưa làm. Bản lưu cũ thiếu guard/new zone phải mở nguyên vẹn, không nhân vật phẩm/tu vi/counters. Cư dân additive cần test ngày/đêm và save/reload trước phát hành.

## Tái tạo/kiểm tra

Canonical content của nhóm layout: `content/tay_bac_lo.json`, `content/thanh_khe_tay_bac_lo_guest_ground.json`, thêm cuối `content/npcs.json`/`content/households.json`. Geo team sở hữu thay đổi *additive* duy nhất cho Tây Lộ (đường nối từ x64→0 và metadata). Đội tích hợp/registry sở hữu content catalog, Rust generated registry và derivatives chunk/atlas/raster.
Generator không tự sửa repository cũ: chạy `python world/author_tay_bac_lo.py --geo path/to/geo/world/geography --baseline path/to/official-020` tại staged tree; --check chỉ validate bytes. Trong integrated repository, `--geo world/geography --baseline <official-020-tree>`.
`python tests/tay_bac_layout_validation.py --geo ... --baseline ...` kiểm exact full seam edge heights, toàn body support và collision (cả road endpoint capsule), đủ kích thước phòng, threshold, habitat polygon + prop (không suy AABB), static connectivity bằng grid4 ở exterior và room, existing NPC/household prefix. Đây là data preflight, không thay cho Rust/WASM/native HTTP/managed browser thực.
