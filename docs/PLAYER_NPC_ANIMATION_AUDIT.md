# Audit hoạt ảnh người chơi & NPC (Alpha 0.16, trước tích hợp vùng Tây Lộ)

Audit thực tế nguồn PNG, manifest và client/game.ts, npc-animation.ts, player-strike-animation.ts, mount-animation.ts; bộ 7 atlas player/mount và 9 atlas NPC đã cắt có alpha, đúng kích thước, không thiếu frame index. File `docs/animation-audit-metrics.json` xuất từ pixel scan thật của tests/audit-existing-animation-assets.py. Chưa kết luận browser visual mới hay chạy trên điện thoại vật lý.

## Việc ưu tiên
| Mức | Tình trạng nhìn thấy/nguồn code | Thay đổi & điều kiện nghiệm thu |
|---|---|---|
| P0 | Vận công đứng nguyên sprite; chỉ phủ FX Linh Chấn. Nghỉ tại giường cũng đứng. State.player.meditating/resting có thật, lệnh bắt đầu/kết thúc có thật. | Đã tạo bộ 8 pose thật tĩnh: 4 hướng ngồi kiết già + 4 hướng ngồi nghỉ, cùng 32×40/pivot [16,38], 20–27px cao (đứng30–33px), giữ nhân dạng. Không giả hoạt ảnh thở, không giả nằm giường. Đã test WASM thực: vận công, di chuyển hủy, vào cửa/phòng thật và nghỉ giường bật/tắt. Cần tích hợp branch sau action trước idle, browser screenshot thực. |
| P0 | SwordStrikeClock chỉ nhận strike/punch/kick/dodge. Rust Q kiếm là slash; đao blade_slash, quạt fan_wave, ấn seal_strike cả thường+Q; body hiện rơi về đứng/đi dù effect thật. | Mở rộng body clip theo từng loại và slot bằng event Rust thật. Không suy đoán kiếm đang vung từ phím, không cho quạt/ấn dùng lại body vung kiếm sai. Gen từng bộ khi code event được thống nhất; nếu cần phân biệt q/strike, DTO rõ action slot/attack ID. |
| P1 | E hộ thể, R Linh Chấn, X Phong Nhận có VFX thật nhưng không có pose body chuyên biệt; breakthrough dùng lại Linh Chấn 2 giây, không có tư thế đột phá; player chết còn body đứng phía dưới overlay hồi sinh. | Ưu tiên pose ngã/gục từ !alive, hộ thể/cast theo Fx/event, successful breakthrough đặc trưng sau khi domain cấp event. Không animation tăng cảnh giới khi giết quái. |
| P1 | NPC sleeping/cultivating: manifest không có clip ngủ/cultivate; selector sleep→rest→idle (ngồi), cultivate→idle. NPC preparing_remedy, delivering_herbs cố ý idle nếu không di chuyển; herbalist đang bế con ưu tiên carry_idle/carry_walk nên công việc đang diễn ra có thể đứng bế, không tự cho thảo dược/đun thuốc bằng tay giả. | Chỉ tạo các clip đúng task Rust có thực, ưu tiên ngủ/ngồi tu luyện và chế thuốc của Mộc Nhi hoặc carrier hợp lý. Nằm/sleep cần anchor giường thật của scene, không đặt clip ngang tùy tiện ở world feet. Nếu người chăm trẻ làm việc, domain phải bảo đảm bế/đặt trẻ thực; không vẽ trẻ nhân đôi. |
| P2 | Clip NPC work/talk/rest/learn/eat/feeding hầu hết chỉ có down; selector cho gesture đứng tại chỗ hướng down dù facing khác. Idle hầu hết 1 cel, không phải breathing. Running có 2 cel, jump có art nhưng AI hiện không có action jump. | Bổ sung hướng theo nhu cầu nhìn thật. Giữ neutral idle khi không có đúng occupation; không dùng down clip cho locomotion. Run chỉ khi measuredNpcSpeed >=48, không cho elder run hoặc infant tự đi. Không kích hoạt jump/fight trước domain. |
| P2 | Player normal walk 3 sprite cel pingpong, không có body chạy riêng. Dash dùng body 4 cel khi event dodge thật; giữ Dash charge meter hiện actual domain, không phải dash pose trước release. | Tối ưu gait/body theo tốc độ thật; charged preparation có posture riêng chỉ khi State.dodge_charge.charging, không phát teleport/dash FX trước release. |
| P2 | FX wind/slash/blade_slash/fan_wave/seal_strike/dodge/gather tái dùng phong-nhan strip có thật; guard/breakthrough dùng chung linh-chan, chưa phân biệt đủ hình dáng. | Từng asset VFX có hướng/pivot/range phù hợp kỹ năng thật, contrast vừa đủ trên ngày/đêm, không che actor/corpse/đường; hitbox, chi phí, cooldown vẫn Rust sở hữu. |

## Ma trận trạng thái / nguồn authority và visual gate
| Actor | State authority | Hiện có | Mục tiêu |
|---|---|---|---|
| Player | actual x/y delta, facing | 4 hướng idle/walk (12 cels, h30–33px, alpha bottom=38 mọi cel) | chân cùng pivot, thay facing không trượt |
| Player | successful effect strike/punch/kick/dodge | 4×4 cho mỗi, pivot [32,46]; strike alpha bottom 46..48 (khác chân đo bởi áo/vũ khí), punch/kick/dodge bottom46 | cùng điểm chân, contact rõ, tươi không rewind, từ chối lệnh không phát body |
| Player | p.meditating/p.resting | đứng + FX hoặc đứng | candidate ngồi tĩnh thực, không hiển thị khi moving/action/mount/dead |
| Player | equipped_weapon & actual event | sword strike có pose; đao/quạt/ấn/Q thiếu | từng actual effect đúng weapon/slot; không class lock |
| Player | traversal.mode/altitude_px + actual movement | horse/sw flying 4 hướng ×4; horse height41..50/bottom76, sword height36..45/bottom66..68 phù hợp art hover | composite body đúng mode duy nhất, shadow mặt đất, hạ cánh/tháo cưỡi thật; z=16 cũ không phải bay qua vách/nước |
| Player | !alive / revive | overlay chết, body thường | gục/khôi phục đúng state, không tái hiện effect cũ |
| NPC adult | actual x/y/facing/moving, job/task | idle/walk 4 hướng, walk4/dir; run2/dir, idle1/dir, h35–38; work/gather/farm/harvest/cook/guard/smith/trade/eat/deliver có chọn đúng state | 4 hướng locomotion không quay sai, feet49 ổn định; task pose chỉ khi thực đứng làm việc |
| NPC youth male | age_group youth, job apprentice, learning | native h29–31px, learn/work_smith/eat/rest, 4 hướng walk/run | nhỏ hơn adult, không đổi tuổi bằng scale động; học đúng task |
| NPC child female | age_group child, play/learn | h24–26px, walk/run4 hướng, play/learn/eat/rest | không nghề người lớn, no duplicate actor |
| NPC elder male | age_group elder, rest/eat/talk | h32–34px, cane walk 4 hướng, không run/jump/work | đúng chân, không giả chạy hoặc nghề nguy hiểm |
| NPC infant male | age_group infant, carried_by, same scene | 4 hướng carried, native h13px; offsets manifest. Herbalist carry_idle/4 hướng carry_walk | bế duy nhất theo quan hệ đời sống thật; không standalone/walk; quan sát carrier không đổi áo đột ngột |
| NPC all | sleep/cultivate/preparing_remedy | fallback rest/idle truthful; no actual clip | sinh thể thật khi đủ state/anchor; no invented player motion |

Pixel audit: adult idle h35–37; child idle25, youth29–31, elder32–34, infant13. Tất cả idle/walk/carry_walk/carried/rest/work_cook đã kiểm alpha bottom49 trên cell48×56; giữ anchor [24,49]. Mộc Nhi carry_walk width14–17 so với walk19–21, cần QA chuyển đồ/scale tại scene thật; không vẽ nhân vật khác khi bế. Base player 32×40 smaller h30–33, kiểm identity không lệch khi ngồi. Nguồn art PNG và SHA là bắt buộc.

## Gate tích hợp
1. Build TS và chạy native/WASM thực: player_strike_wasm, dash_charge_wasm_e2e, mount_visual_wasm, npc_family_animation_wasm, npc_scene_client_wasm_e2e, village routes/interior; thêm player-posture-wasm.mjs và verify-player-postures.py. Không inject fake snapshot để gọi test integration.
2. Actual browser: 4 hướng, player đứng→vận công/nghỉ thật→đi; đo canvas dataset chỉ sau body thực vẽ, không claim nếu chưa tải. Đòn thường + q từng weapon, bị từ chối, charge hủy, giữ WASD/joystick khi thi triển; actual effect/cooldown và VFX tương ứng. NPC quan sát 1 ngày game với route/work/carry/family qua door, trùng ID scene=0; no missing child/elder sau tải.
3. Visual checks 390×780 / 780×390 / PC, ngày-sáng/đêm, mount/dismount, chân lệch ≤1px với idle/walk, không nhảy vị trí theo frame; generated art provenance and runtime load success. Empty missing state must degrade truthful neutral; release blocker for supported core state hiding actors. Không claim multitouch trên thiết bị thật từ emulation.

## Integrated in Alpha 0.17 candidate
- Copy web/assets/swordsman-seated.png + player-postures-manifest.json; art/source/player-postures and client/player-posture.ts; tests/verify-player-postures.py and tests/player-posture-wasm.mjs. TS build.
- Instantiate PlayerPostureArt once before drawChar. After real strike branch, before standing sprite branch: draw(c,xx,yy,p,moving,!!strike,traversal?.mode); if success record playerPostureAction/Row dataset, else existing idle/walk. Clear posture dataset each frame alongside other actor diagnostics; existing real meditating aura kept independent. Static sprite only, no invented breathing loop. Domain remains unchanged.
