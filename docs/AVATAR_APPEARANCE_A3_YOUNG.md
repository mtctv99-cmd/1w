# Gói ngoại hình A3: Nữ Du Hiệp

Ứng viên asset sản xuất **chưa bật runtime tại thư mục này**. Tuổi trẻ biểu kiến trưởng thành (đầu tuổi 20), không phải trẻ em, không thay tuổi thật/chỉ số/vòng đời. Một tạo hình curated, toàn bộ hoạt ảnh giữ cùng tóc và áo; không hỗ trợ ghép tùy ý.

Catalog: id/body_id `female_young_traveler`, sex female, age_style young, hair_id `black_bob_braid` (Tóc ngắn tết lệch), outfit_id `cinnabar_travel_coat` (Áo du hành nâu son), animation_variant `young`, tên Nữ Du Hiệp. Khác nữ A1 tóc dài áo kem và nam A2 tóc/râu bạc đạo bào chàm.

Native files `web/assets/player-customization/young-{walk,posture,punch,kick,strike,dodge,horse,flying-sword,portrait}.png`, same directional/phase topology:
- walk 32×40×4 hàng down/left/right/up, 4 cột idle0/đi1–3; posture 32×40, 2 cột thiền/nghỉ; pivot(16,38)
- melee/strike/dodge 64×64, 4 hướng ×4 phase, pivot(32,46)
- horse/flying sword 96×96, 4 hướng ×4 phase idle0/move1–3, ground(48,76); ngự kiếm platform(48,60), không cộng lại altitude16
- portrait 96×112, đúng chân dung.
Visible walk31–33px, seated24–25, punch/kick34–36, strike31–34, dodge22–34, horse45–51. Flying sword32–45px gồm blade; source ngự kiếm trước/sau dọc theo hướng, hàng back có blade nhô trên đầu đúng phép chiếu, contact chân vẫn anchor(48,60) và blade không chạm đất.

Nguồn: 7 PNG ImageGen nguyên gốc `art/source/player-customization/young-*-source.png` (walk, melee, strike/dash, posture, horse, flying, portrait). Prompt nhất quán: nữ du hiệp trưởng thành trẻ, tóc bob đen tết lệch buộc xanh, áo ngắn nâu son, tay kem, quần xám mực, đai xanh; retro 16-bit top-down 3/4, transparent, không chữ/hiệu ứng. Tạo riêng toàn bộ pose; no mirror/fake recolor. Cắt và resize nearest cố định theo sheet, transparent padding, ghi crops/hashes/anchors/offset trong manifest `young-appearance-manifest.json`. Tái dựng `python art/source/player-customization/extract-young.py` (Pillow,numpy,scipy).

QC `python tests/verify-young-appearance-art.py`: PASS 120 khung gốc độc nhất tái dựng bytes chính xác, 7 hash nguồn, 1 portrait, native size/pivot/all directions, không pixel đỏ alpha≥64. Chứng minh asset, chưa chứng minh runtime. Phải kiểm QA thực tế engine/browser theo A1: appearance tuple chính xác, chân dung và mọi hành động/horse/flying, save/reload, scene, không stats đổi, không render body khác. Không mở tạo hình chưa đủ asset và không claim chọn tóc/áo độc lập đã triển khai.
