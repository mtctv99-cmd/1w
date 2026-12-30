# Gói ngoại hình A2: Lão Tu Sĩ

Ứng viên asset sản xuất, **chưa bật runtime**. Tuổi chỉ ngoại hình không giới hạn kỹ năng, không thay tuổi sinh học/chỉ số.

Catalog: id/body_id `male_elder_taoist`, sex male, age_style elder, hair_id `silver_topknot_beard` (tóc bạc búi cao, râu bạc), outfit_id `indigo_ochre_robe` (đạo bào chàm, đai nâu vàng), animation_variant `elder`. Tên hiển thị: Lão Tu Sĩ. Một tổ hợp curated, không cho trộn arbitrary. Giữ nguyên tóc và áo xuyên mọi hành động, kể cả ngự kiếm/ngựa.

Asset native: `web/assets/player-customization/elder-{walk,posture,punch,kick,strike,dodge,horse,flying-sword,portrait}.png`. Cùng topology A1: walk 32×40 ô 4×4 idle cột0 + đi1..3, posture 32×40 ô 4 hàng ×2 cột, actions 64×64 ô4×4, mounts96×96 ô4×4 và portrait96×112. Hàng down/left/right/up. Pivot walk/posture(16,38), action(32,46), mount(48,76), sword platform(48,60). Không đổi collider; chiều cao visible walk31–33px, posture24–25px, normal attack32–37px, dodge22–35px, horse42–51px, flying sword33–36px.

Nguồn ImageGen: 7 PNG gốc `art/source/player-customization/elder-*-source.png` (walk, melee punch/kick, strike/dash, posture, horse, flying sword, portrait). Prompt nhất quán: lão tu sĩ trưởng thành cao bình thường, tóc/râu bạc búi cao, đạo bào chàm với đai nâu vàng, retro top-down 3/4, 4 hướng đúng, sprite tách biệt, alpha, không chữ, không hiệu ứng. Kiếm ngự trước/sau foreshortened dọc theo hướng đi, không kiếm ngang. Bộ 120 cels độc lập, không lấy pose A1 hoặc lật giả. Pixel red fringe trong preview transparent chỉ alpha rất thấp; không có pixel đỏ alpha≥64 trên các atlas runtime.

Manifest `elder-appearance-manifest.json` nằm cùng assets, giữ riêng khỏi A1. Script rebuild `python art/source/player-customization/extract-elder.py` (Pillow, numpy, scipy), QC `python tests/verify-elder-appearance-art.py` (Pillow). Kết quả PASS: 120 cels độc nhất, tái dựng bytes từ crops original/nearest/offset chính xác, hash 7 nguồn, 1 chân dung, kích thước/pivot đủ. Không claim gameplay; cần QA engine/browser cùng A1 trước khi kích hoạt.
