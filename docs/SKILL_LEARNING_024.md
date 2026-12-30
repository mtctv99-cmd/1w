# Alpha 0.24 – Kỹ năng thực học, tiến độ thực

## Hợp đồng
Nhân vật mới chỉ có **đánh thường theo vũ khí đang cầm (tay không: Quyền pháp)** và **lướt**. Cước pháp (RMB), Q/E/R/X chưa học không thể thi triển, không hiện như kỹ năng sở hữu, không có XP; hướng ngắm/auto không cấp quyền thi triển. Lướt là điều khiển di chuyển cơ sở, không tự chế XP hay thanh cấp bậc. Chiêu thường và kỹ năng chiến đấu có tiến độ thật. Không thay đổi tu vi, điểm tiềm năng, sát thương, tiêu hao, hồi chiêu, kỹ năng ngự, địa hình hoặc cơ chế hành trang.

| ID | Kỹ năng | Nguồn học thật | Học phí |
|---|---|---|---|
| q | Vũ kỹ (tên/hiệu ứng theo vũ khí đang dùng) | Châu Sơn, Lý Vệ, Tần Vệ | 0 |
| e | Hộ thể | Châu Sơn, Lý Vệ, Tần Vệ | 0 |
| kick | Cước pháp | Châu Sơn, Lý Vệ, Tần Vệ | 0 |
| r | Linh Chấn | Hàn Du | 2 linh thạch |
| x | Phong Nhận | Hàn Du | 2 linh thạch |

Nguồn cố định trong `content/skill_lessons.json` đối chiếu ID/tên/nghề thực trong NPC catalog khi nạp game. NPC đang theo lịch thật, phải cùng scene, khoảng cách ≤34px, không ngủ; nhân vật sống, đã hạ ngự. Không dịch chuyển hoặc giả nguồn dạy. Command `learn_skill {skill,source_id}` yêu cầu đúng NPC, không học qua nút từ xa; xác nhận trùng hoặc thiếu tiền không tiêu phí hoặc cấp XP. Kỹ năng Q vẫn là quyền dùng chung mọi vũ khí theo hợp đồng trước đây, nhưng XP theo vũ khí và kỹ năng riêng. Cước pháp không phụ thuộc vũ khí, vẫn giữ stamina/cooldown thực.

## Kinh nghiệm & DTO
`techniques` là catalog compatibility/owned availability, gồm biến thể đánh thường và chiêu khác theo vũ khí; UI chỉ hiện đánh thường **hiện dùng** (không cộng các biến thể chưa sở hữu hoặc không cầm thành kỹ năng mặc định), lướt và chiêu đã học phù hợp. `learned_skills` chỉ là Q/E/R/X/kick đã học; hai khả năng mặc định không nằm trong mảng. `skill_lessons` chứa những lesson chưa học với `skill,label,source_id,source_name,can_learn,reason,cost_stones`; source remote có can_learn=false, không được xem là kỹ năng sở hữu. `TechniqueView.mastery_progress_xp`, `mastery_progress_need`, `mastery_maxed` từ Rust; 20 XP/bậc, mức tối đa 31 như cũ. Cấp MAX ở 600 cumulative XP, tiến độ đầy; không thêm damage mới. Đánh trúng/hộ thể thực mới nhận XP, hụt/chiêu bị từ chối không tăng; XP không phải tu vi. Bố trí chỉ gán chiêu đã học (client preference riêng), máy chủ tiếp tục xác thực cast từng lần.

## Save compatibility
`Player.skill_learning_version=1` là mốc độc lập. Fresh new `learned_skills=[]` và load lại vẫn trống, không cấp Q/E/kick. Old save thiếu field danh sách qua sentinel nội bộ được nhận Q/E lịch sử; old explicit known list giữ nguyên, bằng chứng positive XP hợp lệ của chiêu cũ được giữ/mở hợp lệ, old kick giữ nguyên quyền vốn có (kể cả 0 XP). Không bịa history của Q theo vũ khí; không sửa XP cũ, vật phẩm, năng lực nghề hoặc tu vi. New save bị thiếu field danh sách hoặc tương lai version lỗi đóng, không tái cấp mặc định. Native file `save.pre-skill-v1[-N].bak`; browser key gốc + `.pre-skill-v1[-N]`; giữ đúng raw bytes/string, không ghi đè backup khác, thất bại dừng migration trước khi lưu, đồng thời duy trì backup village/inventory/profession cũ.

## Kiểm thử
`node tests/skill_learning024_wasm_e2e.mjs new.wasm real-0.23.2.wasm [generated-prior-save.json]`: actual fresh + prior WASM, thực đi đến đúng guard đang canh gác và elder đang tu luyện, dạy đủ năm chiêu, phí, từ chối từ xa, cả direct và aimed cast, rank2 qua đánh trúng, basic weapon/tay không riêng biệt, save/reload và không thay tu vi/trữ vật. Native `tests/skill_learning024_http_e2e.py native-bin generated-prior-save.json`: exact backup, collision suffix, future/exhaustion stop. Unit tests cũ chỉ đổi tiền điều kiện có kỹ năng: gọi chính command học từ NPC thật tại setup, không sửa logic chiến đấu; hành trình kiểm thử bằng WASM riêng không chèn position/save. Managed browser UI và full integration gate do đội phối hợp xác minh.
