# Tiềm năng, cảnh giới và kỹ năng — candidate sau Alpha 0.7.0

**Trạng thái:** triển khai Rust/WASM candidate riêng, kiểm thử thật đã đạt ở nhánh này; chưa publish. Không thay địa lý/nội thất/NPC, không thêm class/skill mạnh tùy ý. Giao diện và quyền pháp/đá chân là nhánh phối hợp khác, cần compile và browser QA bản ghép.

## 1. Năm đường tiến bộ tách biệt

| Hệ thống | Nguồn tăng thật hiện tại | Không làm |
|---|---|---|
| Tu vi | Vận công, đài linh khí hiện hữu | Không nhận từ chém quái, loot, kỹ năng, điểm tiềm năng |
| Cảnh giới | Đủ tu vi rồi đột phá thật: Phàm nhân→Luyện Khí→Trúc Cơ | Không XP quái hoặc UI click tăng realm; tu vi ngưỡng 40/120 giữ nguyên |
| Tiềm năng | 5 điểm cho mỗi cảnh giới đột phá thành công (tối đa 10 trong 2 cảnh giới mở) | Không từ kill, loot, học skill, lấy vật phẩm hoặc reset save |
| Thuần thục chiến kỹ | Đòn trúng thật, hoặc Hộ thể hấp thụ đòn thật một lần/cast. Mastery từng technique ID | Không XP vì bấm nút, hụt, cooldown, thiếu tài nguyên. Weapon mastery/slot aggregate legacy tách riêng |
| Nghề | Hái dược, khai khoáng, craft, trade như engine hiện có | Không tăng tu vi/điểm tiềm năng chỉ vì hành nghề |

Ngộ tính thuộc tính phân bổ ở candidate là tốc độ thuần thục, không phải toàn bộ hệ lĩnh ngộ công pháp/thiên phú. Linh căn và aptitude của save cũ giữ nguyên, không khóa nghề, kỹ năng hoặc loại vũ khí.

## 2. Thuộc tính tiềm năng và cân bằng

| ID ổn định | Hiển thị | Hiệu quả mỗi điểm (đã vào luật Rust) |
|---|---|---|
| constitution | Thể chất | +5 sinh lực tối đa |
| strength | Sức lực | +1 sát thương kênh vật lý/vũ kỹ: weapon_bound và quyền/cước nếu tích hợp unarmed |
| agility | Thân pháp | +5 thể lực tối đa; không tăng tốc di chuyển/nhảy qua collider, không đổi cost né |
| spirit | Linh lực | +5 linh lực tối đa; không giảm cost skill |
| insight | Ngộ tính | +1 XP kỹ năng cho mỗi **2** điểm trên sự kiện trúng thật/guard thật; tối đa +2, không tác động tốc độ tu luyện, weapon XP gốc giữ nguyên |

Mỗi thuộc tính cap5, ngân sách tổng = `5 * min(realm, 2)`, spent là tổng điểm phân bổ, unspent=earned−spent. Khi cảnh giới tăng thật, ngân sách tự mở thêm một lần theo realm. Không có point balance ghi lặp hoặc grant event có thể replay. 0 điểm = base HP/Qi/Stamina100, combat cũ không đổi. Phân bổ chỉ nới max, **không tự hồi** tài nguyên; vận công/rest/hồi đan/regen/respawn/breakthrough dùng dynamic cap đúng luật cũ (breakthrough hồi HP/Qi tới max mới). Không reset điểm khi qua vùng, đổi vũ khí, học skill hoặc hồi sinh thử nghiệm.

Sát thương thực = công thức AttackSpec 0.7.0 (base +4*realm + weapon rank/proficiency hoặc universal slot mastery) + strength nếu kênh vật lý/vũ kỹ + independent weapon technique bonus (1 mỗi 20 XP đến +5). Không đổi resource cost/range/cooldowns/cone hoặc lượng XP weapon. R/X giữ công thức +2 mỗi 20 XP slot đến 30 bậc; guard không cộng sát thương; punch/kick bản ghép dùng stamina/own slot mastery như combat agent. Hiệu ứng số dmg vẫn server event; UI không tính damage authority. Cấp thuần thục hiển thị `1 + min(30, floor(XP/20))`, công suất modifier có cap riêng; không tuyên bố mọi rank làm tăng sát thương sau cap. Không thêm PvP, respec, stat gear bonus, realm cao, breakthrough failure mới.

## 3. Technique identity và kỹ năng

`weapon:<weapon>:strike` / `weapon:<weapon>:q` là ID kỹ năng theo loại vũ khí (sword/blade/fan/seal), không dùng chung slot Q để ghi XP mới. `skill:e/r/x` là universal; `skill:punch/kick` reserved và có row thật sau khi unarmed engine thực hiện. Mỗi hit hợp lệ + base mastery gain + insight bonus; guard một lần khi hấp thu sát thương thật, không chỉ mở E. `player.weapon_xp` vẫn tăng base proficiency; `player.skill_mastery` giữ aggregate compatibility. Kỹ năng có thể học bất kể linh căn/nghề/class: Q/E mặc định, R/X 2 linh thạch thật, không trừ tiềm năng hay tăng XP giả; từ chối học lần hai. Một người có thể dùng tất cả vũ khí đã làm ra.

Legacy saves chứa Q/strike tổng hợp, không đủ bằng chứng weapon cụ thể. Giữ nguyên XP legacy, **không bịa phân bổ cho một vũ khí**. Migrate E/R/X (và punch/kick nếu hỗ trợ) chính xác vì ID duy nhất; kỹ năng weapon-specific mới ghi từ hit thật kể từ phiên bản này. `technique_mastery_version` đánh dấu chuyển đổi; re-save/reload không cấp lại XP. Unknown technique IDs loại khỏi runtime map, legacy fields không được xóa. Không biến việc học skill thành điểm XP hoặc học lại bằng reset.

Linh căn/thiên phú: snapshot roots (ví dụ Kim, Thủy), aptitude từ save thực; technique `element` là optional authored tag. Affinity classifier `neutral` nếu chưa có tag, `compatible` nếu root khớp, `unmatched` nếu không khớp; không làm điều kiện học/cast. Hiện tag ngũ hành chưa được author trên 4 weapon/3 universal, **neutral và không bonus ngũ hành** để giữ balance, tránh giả metadata. Mô hình tiếp theo cần tác giả định nghĩa elemental cost/efficiency/compatibility, kiểm thử Khắc/Sinh, thiên phú và công pháp; chỉ sau phê duyệt mới ảnh hưởng tu luyện/combat, không khóa class theo root/talent.

## 4. Schema và authority

- `Player.potential` persisted `{schema_version:1,attributes:{constitution,strength,agility,spirit,insight}}`. Missing → default zero. Realm không thay đổi khi migrate. Malformed budget vượt cap được deterministic clamp theo fixed attribute order, không tạo điểm/tu vi; current HP/Qi/stamina clamp về cap, không hồi khi restore. `technique_mastery` map ID→u32 XP và version (missing legacy default0, new1). Schema version trong `src/progression.rs`. Machine-readable documentation contract `PLAYER_PROGRESSION_SCHEMA.json`; Rust types là thực quyền.
- `State.progression` luôn present ở engine mới, gồm `total_earned`, `unspent_points`, `attributes`, `stat_cap:5`, `points_per_breakthrough:5`, `derived:{max_hp,max_qi,max_stamina,physical_bonus,mastery_bonus}`. Không gửi computed point total từ UI. `State.techniques[]` rows: stable id/label/slot/weapon_id (null universal, unarmed cho quyền, null cho cước phổ dụng), available/learned, mastery_xp/rank/damage_bonus, cost/resource/cooldown_seconds/range/base_damage/learn_cost_stones, element/affinity. Weapon available = sở hữu + learned, vẫn phải trang bị đúng khi cast; no fake unowned technique XP. Mỗi row lấy AttackSpec thật, E dùng real guard cost/5s; không nhầm unarmed stamina với Qi.
- Command `{"type":"allocate_potential","attribute":"constitution","amount":1,"expected_unspent":5,"expected_allocated":0}`. Rust u32 parse từ chối âm/fraction; validates known attr, positive, available total, cap, expected counters. Compare-and-set cả tổng điểm chưa dùng lẫn điểm thuộc tính; replay/stale request không cấp trùng. Dead player reject bởi command guard. Failure atomic, no side effects. Save nội bộ dựa realm invariants; local bridge nên persist successful allocate ngay bên cạnh các command quan trọng, không chờ refresh. Native default save explicit/periodic như các action khác. Private WASM không phải multiplayer authoritative backend.
- UI Tu luyện/nhân vật: Tiềm năng dùng derived/state thật, HP/Qi/Stamina HUD denominator mới, bấm + gửi CAS; thiếu field ở build legacy thì disable/ghi chưa hỗ trợ thay vì giả 0. Kỹ năng hiện hữu đọc row đúng current weapon/slot, hiển thị rank/XP/chi phí thật; punch unarmed và cước phổ dụng dùng actual combat implementation. Thủy Mặc pixel approved, không thêm tab global/HUD dư thừa. Giao diện từ avatar agent cần browser QA.

## 5. Kiểm thử và lộ trình tích hợp

Actual isolated Rust `cargo test --offline` 29/29: original 26 tests + 3 mới point budget/dynamic caps, real hit/damage/Qi/independent IDs, migration idempotence. `cargo build`, WASM build release, actual pre-progression deployed binary save qua meditation/breakthrough/skill Q/R hit migrate sang engine mới: realm, inventory, weapon XP, legacy skill XP, learned set giữ nguyên, R exact migration, Q ambiguous không bịa, allocate rồi reload không grant lại. Actual `tests/player_progression_wasm_e2e.mjs` dùng real Rust commands: invalid/negative/stale/overcap/no-point rejection, +HP/Qi/Stamina caps and no free heal, actual allocated strength damage/Qi cost, miss no mastery, craft and equip blade from two real ore harvests, sword Q vs blade Q XP independent, learn cost duplicate rejection, real boar kill increases technique XP but no tu vi/points, save/load exact. Actual death from mob attack rejects allocate/breakthrough while dead; respawn once, repeated respawn rejected, same realm/earned/unspent/attributes/technique XP. No mock API or injected gameplay state. Rust unit fixture for corrupted/legacy JSON is schema regression only; real old-save binary test is separate.

```
cargo test --offline
cargo build --offline
cd wasm && cargo build --release --target wasm32-unknown-unknown --offline && cd ..
node tests/player_progression_wasm_e2e.mjs wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm /path/to/actual-prior-engine.wasm
```
Integration: apply progression-domain patch from base 0.7.0, combat unarmed + loot domain hunks under root review, then `progression-unarmed-view.patch` uses actual `AttackSpec::unarmed_attack(bool)` (only apply after constructor present). Keep punch/kick cooldown resource authority and loot unchanged by potential patch. Compile native/WASM after merge, repeat all actual action tests, UI/mobile desktop browser allocation + save reload with real engine, confirm release local bridge persists allocate. Same-change docs/schema/comments/test evidence; no push/publish before merged QA passes. No FPS, physical mobile or multiplayer claim.

**Final integrated Alpha 0.8.0 candidate:** real universal kick is available whether armed or bare-handed, `skill:kick` row `weapon_id:null`, 9 stamina, independent mastery and cooldown, no gear XP. Punch requires unarmed, `skill:punch` row `weapon_id:"unarmed"`, 4 stamina. Actual combined tests with old 0.7 engine prove capture/migration of prior skills, dynamic stat caps and CAS, separate sword/blade Q technique XP, strength/insight on kick in both equipment states, miss behavior, save/reload, death/respawn and no combat tu vi or potential grant. UI actual derived state/helper test passed.
