# Đại bản đồ Nhân Giới — địa hình quy hoạch V2

**Trạng thái:** candidate hư cấu thực sự được dựng từ data (Alpha 0.8.0 baseline), chưa phê duyệt, chưa phát hành, chưa mở vùng chơi mới. Không phải khảo sát thực địa, không có tỷ lệ macro/gameplay hoặc đơn vị cao độ mét. Tài liệu tiếp nối [MACRO_GEOGRAPHY_LAYERS](MACRO_GEOGRAPHY_LAYERS.md); layer v1 vẫn là nguồn topology/reference kiên định. V2 thêm quyết định thiết kế, tuyệt đối không đổi bờ biển/19 anchor/10 đảo/4 dãy núi/4 sông của `world/world-layout.json`.

## Dữ liệu và nguồn

- `master_design.json`: authored control profile, đơn vị relief index 0..1000, biển tại 0, chiều rộng ảnh hưởng từng dãy núi (macro units), chỉ số cao độ từng vertex sông. Vùng bờ giảm dần về 0; cao địa kết hợp khoảng cách đến tim dãy núi; đường tim sông có envelope thung lũng. Bảy landform phụ có stable ID/extent/delta (cao nguyên bắc, bồn Tây Hoang, hai đai đồi phía đông, đồi thấp nam, đồng bằng sông trung tâm, bồn đồng cỏ Thanh Khê) thiết kế hư cấu, không thêm mốc dãy núi canonical. Đây là quy ước mỹ thuật/địa lý hư cấu được đề nghị duyệt, không phải số đo hay quy tắc bay.
- `build_master.py` sinh `master.json` (schema version 2; hợp đồng JSON Schema `master-schema.json`). Raster 150×100, ô vuông 80 macro, sample ở tâm ô; giá trị -1 ngoài đất, grid không có chi tiết sub-cell. Height từ coastline-distance, Gaussian ridge controls, river valley profiles; file lưu integer, deterministic, source SHA256 đủ để phát hiện drift. Bờ gốc exact thắng raster; khuất raster ở rìa bờ không tự suy diện tích đất.
- 10 loại thảm phủ đất quy hoạch: ven biển, tuyết, núi cao, thảo nguyên khô, sa mạc, ven sông, rừng ẩm, rừng, thảo nguyên lạnh, đồng cỏ. Quy tắc theo relief, region, khoảng cách sông/bờ; không đồng nhất đại vực với một biome, không phát sinh cây trên biển. Đây không phải cây/resource node hoặc habitat gameplay.
- Mạng thủy hệ exact: 4 profile giảm nghiêm ngặt theo hướng canonical; Thanh Khê nhập Thiên Hà tại [5320,4140], relief=190 cả hai. Thiên Hà điểm cuối canonical nằm ngoài bờ, profile đất chốt 0 tại giao bờ exact [1966820/227,1127160/227], không đổi đường tim vector ra biển. Tất cả cửa khác 0; không suy độ sâu, chiều rộng, lưu lượng.
- Chẩn đoán watershed riêng: 4-neighbor priority flood với terminal cell ven bờ/near-river; mỗi ô đất có receiver, catchment tag, filled relief proxy. Hạ lưu không vòng, filled profile không tăng, original relief không bị sửa; điểm trũng cần fill được lưu thông số. Các ô theo dòng về Thanh Khê cuối cùng tới Thiên Hà theo network exact. Đây là catchment proxy quy hoạch, **không** là watershed polygon khảo sát, không xác nhận gradient raw raster liên tục hoặc địa hình local. Không tự lấp hồ/đầm thực.
- Đường đi quy hoạch: A* trên lưới land (8-neighbor, không cắt chéo góc biển), cost distance+relief+grade, ngưỡng gradient 1.8 relief index/macro giữa các tâm lưới. Anchor endpoint giữ nguyên, chỉ đường macro tham chiếu, không xác minh grade của đầu nối chính xác hay bridge/pass. 9 land alignments + 1 maritime corridor nối 11 địa danh canonical, 8 chưa có route. Giao sông/dãy núi ghi exact rational crossing, trạng thái chưa khảo sát cầu/đèo. Không được dùng đường này làm collision/travel authority. Maritime chưa phải tuyến thuyền có bến.
- Phân cấp giữ hierarchy nguồn: Nhân Giới → đại lục → vực → quốc gia khởi đầu (provisional) → thành/trấn/làng; 12 interior private spaces không thành macro marker. Chính trị là dữ liệu quyền lực động riêng, không vẽ quốc giới cố định từ biên vực.

## Atlas

Nút **Cao độ / biome** đổi 3 trạng thái: họa tiết/chế độ cũ → cao độ → thảm phủ → cũ. Legend và đọc mẫu theo con trỏ ghi rõ relief index và ô 80 macro. Canvas cache tối đa 2 ảnh 150×100, hillshade lấy trực tiếp gradient mẫu lân cận, không sinh cao độ mới; nearest-neighbor và canonical land clip, vùng zoom sâu không tạo fake detail. Nút **Tuyến đường** dùng polyline curated-computed thay chord cũ; nét đứt vàng/lam là land/maritime quy hoạch, các ô vuông cam ở zoom>=3 là giao điểm chưa xử lý. Đường sông, núi, mốc canonical vẽ phía trên không đổi. Mặc định tiles từ sáu panel ImageGen hiện hữu, hòa trộn trọng số thảm phủ theo grid master (chỉ nội suy hiển thị), hai pha texture global, hillshade gradient relief; clip bờ exact, biển fade đến nền viền. Không tô màu theo polygon vùng địa lý. Lớp thematic vẫn dùng mẫu gốc nearest-neighbor; chỉ tọa độ tắt texture. Tim dãy núi chấm mảnh, sông nét dịu, đường nét đứt là quy hoạch. Canvas không suy ra thêm data hoặc terrain gameplay. Màu raster chỉ là thông tin bản đồ, không phải asset đồ họa game. Tile loader cũ suspend khi chọn thematic layer và tiếp tục khi tắt. Camera/zoom/pan/minimap vẫn giữ chính xác tọa độ gốc.

## Local không được suy rộng

Một hành lang thực phía đông Thanh Khê nối 2 exterior trong shared local space: x1024, y266..296, field local y401..431. Hai macro anchor [6300,4100] và [6360,4100] không suy ra tỷ lệ; grade seam chưa khảo sát. Route quy hoạch về trấn [6100,3940] và Vân Lạc [5720,3740] nằm tây bắc, không phải hành lang field phía đông. Nội thất/floor giữ namespace local. Vùng chơi hiện tại có địa hình/đường/sông/cây/habitat resource authoritative từ content/chunks/Rust, không tự đổi theo raster macro. Khi mở rộng: duyệt corridor và extent local, author profile/grade/biome tại đúng shared edge, đối chiếu dòng chảy/cầu/collision/habitat; dùng ground sprites ImageGen provenance hiện có. Cần profile local/cầu/đèo survey riêng, không cấp quyền đi trên đường mới vì atlas đã vẽ.

## Tái lập/kiểm tra

```
python world/geography/build_geography.py --check
python world/geography/build_master.py
python world/geography/build_master.py --check
python tests/master_geography_validation.py
python world/atlas/build_atlas.py
node world/atlas/verify-atlas.mjs
node world/atlas/verify-camera.mjs
node world/atlas/verify-render-lod.mjs
node world/atlas/verify-master.mjs
```

Python standard library. Test source exact frozen SHA, all sample cells against independent exact polygon classification, profiles/receiver and acyclic priority-flood catchments, all route edges/grade/river/ridge intersections, graph, unknown boundaries, local east seam, hierarchy. Node chạy runtime geometry/camera/LOD thực không giả DOM; browser thật cần kiểm tra tương tác và hình ảnh 3 mode/cold reload trên desktop/mobile trước release. Không tuyên bố đã browser test ở candidate này.

## World expansion branch (candidate)

See WORLD_DEVELOPMENT_MASTER.md for approved planning scope and authored local Tây Lộ candidate. Macro visual height/biome/route/river/drainage arrays exactly unchanged; all 126 macro tile SHA identical after derivative rebuild. Master source hashes/local alignment/hierarchy now include the candidate west zone and two interiors in QA branch only, while macro scale remains null. Actual shared-edge local Z evidence recorded from authored grid plus legacy flat physics; old macro survey data remains unknown. No new macro marker or country borders. Ground raster source changes separately require regeneration before release.
