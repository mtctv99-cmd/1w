# Thanh Khê Thôn — bộ art tỷ lệ thật 0.19 (ứng viên chưa phát hành)
Sáu native sprite ImageGen thật, tương ứng 10 building IDs giữ nguyên; art_key riêng để không làm mất semantic kind (home, tea, herb, forge, shrine) hoặc ảnh các khu đã phát hành. Width runtime vốn footprint+4: dựa đúng native widths, không kéo một căn nhà dùng cho mọi loại. Mỗi nguồn nguyên bản giữ trong art/source/village-proportional (bao gồm cleanup ImageGen cho nhà để remove halo; shrine riêng thay thiết kế quá cao/altar che cửa). Manifest web/assets/village-proportional-architecture-manifest.json chứa nguồn/hash/crop/pivot/footprint/floor/door và mapping IDs. Native pixels chỉ nearest crop; art không tạo bằng code.

| Art key | Building IDs | Footprint / floor | Native | Cửa opaque dark (width×height), offset center |
|---|---|---|---|---|
| village-home-modest-proportional | home_a,c,d,f | 144×112 /128×96 |148×124|22×40,+2 |
| village-home-family-proportional | home_b,e |176×128 /160×112|180×108|26×35,0 |
| village-tea-proportional | tea |208×176 /192×160 (gác160×112)|212×184|34×44,+1 |
| village-herb-proportional | apothecary |176×144 /160×128|180×130|25×37,−3.5 |
| village-forge-proportional | forge |176×144 /160×128|180×132|27×41,−1.5 |
| village-shrine-proportional | sect_shrine |144×112 /128×96|148×112|24×32,0 |

Trà quán thấy hai tầng đầy đủ + dormer dưới mái cho tầng gác nhỏ thật, không dựng 3 tầng đầy đủ. Family art silhouette rộng hơn modest; projection roof height khác physical floor depth, family draw top xấp xỉ y+22 (ground collider starts y+20), không có mặt cao giả. Herb/forge source crop chứa chút transparent margin để center door mà không vẽ thêm/trụ; aperture checked conservative alpha≥170, RGB<120, không làm hole xuyên nhà.

Runtime cần b.art_key ưu tiên trước legacy mapping, whitelist lazy Art, dùng art_key cả shadow và chunk bounds, stable POIs; không dùng art để thay hitbox. Kết quả tests/verify-village-proportional-art.py trên actual village019 source với art-root isolated kiểm source pixel exact, 6 native/10 buildings/12 floors, home/room budgets, ground POI center, reciprocal return≤34, art bounds trong scene. Actual Rust NPC/household/path/door/stair/save migration and browser visual independent release gate. Không tuyên bố đã publish.
