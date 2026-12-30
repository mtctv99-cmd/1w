# Game Design — Tu Tiên Sandbox

## 1. Trụ cột

1. Tự do: không class, không tuyến truyện bắt buộc, không buộc người chơi chiến đấu để tiến bộ.
2. Hệ thống tương tác: tài nguyên, linh căn, công pháp, nghề, kinh tế, địa lý và xã hội tác động qua lại.
3. Tích lũy có ý nghĩa: người chơi đầu tư thời gian, tri thức và tài nguyên, không chỉ tăng chỉ số.
4. Thế giới sống: sự kiện và lịch sử tự phát sinh; nội dung bổ sung được mở rộng mà không phá dữ liệu cũ.
5. Người chơi là tác giả: vật phẩm, công pháp, truyền thừa, cửa hàng, tông môn, gia tộc có lịch sử và chủ sở hữu rõ ràng.

## 2. Nhân vật và tiến bộ độc lập

| Hệ | Nội dung | Tiến bộ |
|---|---|---|
| Tu vi | Lượng linh lực tích lũy | Hấp thu linh khí, vận công, bế quan, linh thạch, đan dược |
| Cảnh giới | Năng lực chứa/vận hành linh lực, thọ nguyên | Đủ điều kiện và vượt bình cảnh/đột phá |
| Kỹ năng | Độ thuần thục từng thao tác | Luyện tập và sử dụng có ý nghĩa |
| Đạo hạnh/ngộ tính | Hiểu công pháp, quy luật, sáng tạo | Nghiên cứu, lĩnh ngộ, thử nghiệm, truyền dạy |
| Nghề nghiệp | Năng lực chế tạo, thu thập, kinh doanh | Thực hành nghề, nâng chất lượng thành phẩm |
| Danh vọng | Quan hệ với NPC, người chơi, phe phái | Giao dịch, cam kết, hành động và sự kiện |

Linh căn gồm Ngũ hành: Kim, Mộc, Thủy, Hỏa, Thổ; đơn căn, đa căn và biến dị căn là mô hình bổ sung. Mỗi hành có độ tương thích, chất lượng và thiên hướng; không mặc định đa linh căn luôn tốt hơn hoặc kém hơn. Ngũ hành tương sinh (Kim→Thủy→Mộc→Hỏa→Thổ→Kim), tương khắc (Kim→Mộc→Thổ→Thủy→Hỏa→Kim). Hiệu quả phụ thuộc cường độ, kiểm soát, công pháp và môi trường; không dùng một vòng khắc chế tuyệt đối.

Thiên phú: ngộ tính, thần thức, khả năng điều khiển linh lực, thể chất, vận khí, thiên hướng chế tạo. Mỗi thiên phú có ưu và nhược điểm, có thể cải thiện qua nỗ lực hoặc cơ duyên. Không khóa nghề theo kết quả tạo nhân vật.

Cảnh giới dự kiến: Phàm nhân → Luyện Khí → Trúc Cơ → Kim Đan → Nguyên Anh → Hóa Thần; cảnh giới sau được thêm bằng dữ liệu. MVP chỉ cần Phàm nhân, Luyện Khí và Trúc Cơ. Mỗi cảnh giới có các tầng và điều kiện mở khóa riêng.

## 3. Tu luyện — không farm quái để lên cấp

- Chọn công pháp, vị trí, phương thức và thời lượng tu luyện. Linh khí có mật độ theo khu vực và thời điểm; động phủ hoặc trận tụ linh cải thiện điều kiện.
- Hiệu quả tu luyện phụ thuộc tương thích linh căn, công pháp, ngộ tính, thân thể, linh khí, vật phẩm hỗ trợ và trạng thái mệt mỏi.
- Thay đổi công pháp có thể cần chuyển hóa linh lực, tránh việc đổi liên tục chỉ để tối đa chỉ số.
- Đột phá không chỉ đủ tu vi: yêu cầu nền tảng, lĩnh ngộ, trạng thái, cơ duyên hoặc đan dược tùy cảnh giới. Thất bại có hậu quả có thể phục hồi: tổn thương căn cơ, giảm tiến độ, tâm ma, thời gian dưỡng thương. Thiên kiếp là hệ cao cấp.
- Bế quan ngoại tuyến có giới hạn tài nguyên/thời gian; máy chủ tính tiến độ từ mốc thời gian, không chạy simulation cho từng người chơi mỗi giây khi offline.
- Kỹ năng kiếm pháp, né tránh, phòng thủ tăng khi luyện với mục tiêu hoặc giao chiến hợp lệ; luyện đan tăng khi luyện đan, chế phù tăng khi chế phù. Giết yêu thú cho vật liệu, cơ duyên, kinh nghiệm thao tác chiến đấu, không tự cộng tu vi.

## 4. Đạo đồ tự do và chiến đấu

Người chơi có thể học đồng thời kiếm tu, pháp tu, thể tu, ma tu, đan tu, khí tu, phù tu, trận tu, linh thú, thương nhân. Đây là hướng phát triển, không phải class cứng. Giới hạn là thời gian, linh lực, tài nguyên, khả năng tiếp thu và tương thích.

Chiến đấu 2D thời gian thực: **WASD mặc định**, chuột ngắm/chọn mục tiêu, phím gán né tránh, di chuyển, đòn thường, kỹ năng, né tránh, trạng thái, tầm/diện tích tác động, tiêu hao linh lực, hồi chiêu. Kỹ năng dùng hệ thuộc tính chung gồm loại tác động, ngũ hành, phạm vi, thời gian thi triển, chi phí, điều kiện, độ thuần thục. Server xác thực kết quả.

PvP mở rộng theo vùng an toàn, vùng hoang dã, đồng thuận/luật chiến tranh; không cho phép người chơi cấp cao bắt nạt vô hạn người mới. Ma tu có lợi thế hoặc lối chơi riêng nhưng hệ quả danh vọng, nhân quả và nguy cơ tương xứng. Không thiết kế ma tu mặc định là kẻ xấu.

## 5. Hệ sáng tạo công pháp, kỹ năng và truyền thừa

Công pháp không chỉ là item tăng chỉ số. Một bản công pháp có ID, tác giả, phiên bản, ngũ hành, loại tu luyện, yêu cầu, các mô-đun, hiệu quả, rủi ro, trạng thái nghiên cứu, quyền truyền thụ.

Quy trình sáng tạo:
1. Thu thập tri thức, trải nghiệm, bí tịch hoặc quan sát hiện tượng.
2. Chọn nguyên lý: hấp thu, chuyển hóa, tích trữ, vận chuyển, giải phóng và hiệu ứng.
3. Chọn mô-đun ngũ hành, kinh mạch hư cấu, tiêu hao, giới hạn.
4. Thử nghiệm với mô hình cân bằng; server kiểm tra tính hợp lệ, xung đột, chi phí và tổng sức mạnh.
5. Luyện đến mức ổn định; thất bại có thể tạo công pháp không hoàn thiện hoặc dẫn tới phản phệ trong game.
6. Đặt tên, mô tả, xuất bản bí tịch và quyết định chia sẻ hay giữ kín.

Kỹ năng tự tạo dùng cấu trúc dữ liệu giới hạn, không cho người chơi nạp code thực thi. Ví dụ kiếm pháp hệ Kim ưu tiên xuyên giáp, pháp thuật hệ Thủy ưu tiên kiểm soát; tăng phạm vi phải đánh đổi linh lực, thời gian thi triển hoặc sát thương. Công thức phải có giới hạn được kiểm thử, không có vòng lặp tạo linh lực vô hạn.

Truyền thừa: ghi bí tịch, truyền dạy trực tiếp, tặng/bán bản sao theo quyền, xây kho công pháp của tông môn, để lại di tích hoặc truyền thừa khi qua đời. Mỗi phiên bản có nguồn gốc và mối liên hệ với công pháp gốc. Hậu nhân có thể cải tiến thành phiên bản mới, không sửa đè phiên bản người khác đã học.

## 6. Nghề nghiệp và vật phẩm

| Nghề | Tài nguyên và sản phẩm |
|---|---|
| Luyện đan | Dược liệu, lò, hỏa lực → đan dược phục hồi, hỗ trợ tu luyện, đột phá |
| Luyện khí | Quặng, linh kim, lò → kiếm, áo giáp, pháp bảo, dụng cụ |
| Chế phù | Giấy/phôi, linh mực, thuộc tính → phù tấn công, thủ hộ, dịch chuyển, tiện ích |
| Trận pháp | Trận kỳ, linh thạch, địa hình → tụ linh, bảo vệ, bẫy, hỗ trợ |
| Linh thực | Hạt giống, đất, linh mạch, thời gian → dược liệu, thực phẩm |
| Linh thú | Chăm sóc, thuần hóa, tiến hóa → bạn đồng hành, tài nguyên |
| Thu thập và xây dựng | Khai khoáng, hái thuốc, gỗ, đánh cá → nguyên liệu, động phủ, công trình |
| Thương nghiệp | Mua bán, vận chuyển, giám định → lợi nhuận, nguồn cung |

Chế tạo có công thức nền, nguyên liệu thay thế hợp lệ, bậc công cụ, tay nghề, độ ổn định. Thành phẩm có phẩm chất, thuộc tính, độ bền, tên tùy chỉnh và tác giả. Không cần mỗi vật phẩm là một loại code mới; mẫu vật phẩm và instance riêng biệt. Người chơi nghiên cứu công thức trong khuôn khổ quy tắc để tạo sản phẩm độc nhất nhưng không phá cân bằng.

## 7. Thế giới và bản đồ

Xem [đại bản đồ Nhân Giới v0.1](../world/README.md). Tọa độ macro cố định sau duyệt, nội dung mở rộng theo zone/chunk; lãnh thổ phe phái thay đổi độc lập với địa lý.

- MVP: thị trấn nhỏ (chợ, lò rèn, hiệu thuốc, sân luyện), ngoại ô rừng/núi (tài nguyên, yêu thú), một địa điểm tu luyện hoặc bí cảnh đơn giản.
- Vùng độc lập được kết nối qua cổng/bản đồ; metadata gồm khí hậu, mật độ linh khí, luật PvP, tài nguyên, faction, phiên bản, đường nối.
- Linh mạch, động phủ, tài nguyên hồi phục, ngày đêm, thời tiết, lịch thế giới, sự kiện ngẫu nhiên có seed và nhật ký.
- NPC có nghề, nhu cầu, tồn kho và lịch hoạt động đơn giản; không cần LLM thời gian thực cho mỗi NPC. Sau MVP có thể thêm hệ sinh thái yêu thú, biến cố thiên nhiên và bí cảnh theo lịch.
- Mở rộng bằng map manifest, ID ổn định, chunk và dữ liệu bổ sung; không tạo sẵn hàng triệu ô hoặc map trống vô hạn.

## 8. Kinh tế và xã hội

Tự mở gian hàng, cửa hàng, tông môn, gia tộc, thương hội, động phủ và thành trì. Có quyền sở hữu, chức vụ, nội quy, kho, thuế, tuyển đệ tử, truyền dạy, quản lý đất và lãnh thổ. MVP chỉ nên có chợ đơn giản và giao dịch an toàn; tông môn toàn diện triển khai sau khi kinh tế ổn định.

Kinh tế có nguồn vào và tiêu hao: khai thác, chế tạo, bán hàng; phí giao dịch, sửa đồ, tiêu hao đan dược, nhiên liệu, tu luyện. Hàng hóa có provenance, chuyển quyền sở hữu qua một transaction; chống dupe, làm giá và spam. Hệ thống NPC có thể tạo cầu tối thiểu khi ít người chơi, không phát tiền vô hạn. Không bán sức mạnh bắt buộc.

Danh vọng, nhân quả, thù hận, truy nã, liên minh, quan hệ sư đồ/đạo hữu/đạo lữ; tên tuổi người chơi có thể lưu trong biên niên sử, vật phẩm và công pháp họ để lại.

## 9. Cái chết, đoạt xá và trùng sinh

Máy trạng thái đề xuất: `Alive → Fallen → SoulSurvives/Dead → Possession/Rebirth/BodyRestoration → Alive`. Chỉ hệ thống có thẩm quyền mới chuyển trạng thái; ghi lại tất cả chuyển giao vật phẩm và danh tính.

- Khi tử vong, mất/giữ tài sản theo luật vùng và loại tử vong; tránh mọi cái chết mặc định mất hết. Có cửa sổ cứu chữa nếu hợp lý.
- Cảnh giới thấp: trùng sinh với nhân vật mới, hoặc hồi phục theo luật của chế độ ban đầu tùy thiết kế cân bằng.
- Cảnh giới đủ cao: nguyên thần/Nguyên Anh tồn tại sau thân xác, chịu thời hạn và tiêu hao. Có thể tái tạo thân xác với bí pháp/nguyên liệu.
- Đoạt xá cần cảnh giới, bí pháp, vật phẩm, thân xác hợp lệ, tương thích, giới hạn thời gian; MVP chưa cho đoạt thân nhân vật người chơi khác. Nếu mở PvP đoạt xá về sau phải có quy tắc công bằng, quyền đồng thuận hoặc chế độ rõ ràng, không tước tài khoản.
- Trùng sinh giữ một phần tri thức, dấu ấn truyền thừa hoặc ký ức có giới hạn. Tu vi, linh căn, thân thể và quyền sở hữu tài sản được tính lại theo luật; không tạo vòng lặp sao chép vật phẩm, không đem toàn bộ sức mạnh sang đời mới.
- Nhân vật và đời sống có ID riêng. Truyền thừa lưu lịch sử từng kiếp, cho phép người chơi tạo đạo thống xuyên thế hệ.

## 10. Vòng chơi mục tiêu

Khám phá → thu thập/trao đổi tài nguyên → lựa chọn tu luyện hoặc nghề → nghiên cứu/thực hành → đột phá/cải tiến → tạo vật phẩm hoặc truyền thừa → tương tác xã hội → khám phá vùng mới. Người chơi có thể dành cả một đời làm đan sư, thương nhân hay ẩn sĩ mà không bị bắt buộc chơi theo tuyến chiến đấu.

## 11. Cân bằng và câu hỏi chưa chốt

Các con số phải cấu hình từ dữ liệu. Test các chiến lược hiệu quả nhất, đường tiến bộ của người không chiến đấu, giới hạn bế quan offline, khả năng phục hồi sau thất bại, trao đổi giữa nghề và mức chênh lệch cảnh giới. Cần playtest trước khi chốt tốc độ tu luyện, độ khắc nghiệt cái chết, quy mô máy chủ, kiểu PvP, cơ chế monetization. Không lấy số từ game khác làm chuẩn.
