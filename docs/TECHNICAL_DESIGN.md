# Kiến trúc kỹ thuật — Web + Rust

## Quyết định ngôn ngữ

Khuyến nghị Rust cho core mô phỏng và máy chủ: kiểu dữ liệu mạnh giúp biểu diễn trạng thái nhân vật, công pháp và giao dịch rõ ràng; mô hình ownership phù hợp khi xây simulation nhất quán và sử dụng lâu dài. Go là lựa chọn tốt nếu team quen Go và muốn prototyping server nhanh, concurrency dễ đọc. Rust có đường học và chi phí hoàn thiện ban đầu cao hơn. Không kết luận Rust tự động nhanh hơn Go; đo bằng workload thật.

Chọn **một backend** trong MVP: Rust. Frontend TypeScript vì game chạy trên web, tích hợp render/UI/đầu vào và asset thuận tiện. Rust→WASM chỉ thêm nếu profiling hoặc chia sẻ logic thuần cho client cần nó; server vẫn quyết định gameplay.

## Stack đề xuất

- Rust workspace: `game-domain`, `game-sim`, `game-server`, `game-content`, `game-protocol`.
- Server: Axum, Tokio, HTTP cho login/content, WebSocket cho phiên chơi; PostgreSQL khi cần trạng thái multiplayer bền vững; chưa cần microservice, Redis, Kubernetes.
- Client: TypeScript, Vite, PixiJS 2D/WebGL hoặc Canvas tối giản cho prototype; UI HTML/CSS cho panel túi đồ, hành trang, công pháp, nghề, nhân vật.
- Map: Tiled hoặc format JSON tương đương; asset PNG atlas theo manifest. Dữ liệu content dạng JSON/TOML, validate lược đồ và ID.
- Dev: Cargo, npm, Docker Compose tùy nhu cầu cơ sở dữ liệu, CI chạy format/lint/test/build.

## Ranh giới trách nhiệm

```
Browser: input → gửi command → render snapshot/delta → UI
                     │ HTTPS + WebSocket
Rust server: session/auth → command validation → zone simulation
                                              → domain rules
                                              → events/persistence
                                              → snapshot/delta
Content: maps, items, recipes, skills, realms, art manifests (versioned)
```

Client không được quyết định sát thương, tu vi, vật phẩm, kết quả chế tạo, vị trí hợp lệ hay tiền. Server thực thi và trả kết quả. Có thể dự đoán chuyển động cục bộ rồi reconcile. Mỗi command có idempotency key/sequence, kiểm tra session, nhân vật, quyền sở hữu, điều kiện và giới hạn tốc độ.

## Mô hình dữ liệu

- `Account`, `CharacterLife`, `SoulLineage`, `Location`, `CultivationState`, `Talent`, `SpiritRoot`, `SkillProgress`.
- `TechniqueDefinition/Version`, `TechniqueMastery`, `Inheritance`, `RecipeDefinition`, `ItemTemplate`, `ItemInstance`, `Inventory`, `CraftJob`.
- `MapDefinition`, `ZoneState`, `ResourceNode`, `WorldEvent`, `NPC`, `Mob`.
- `Shop`, `Listing`, `Trade`, `LedgerEntry`, `Sect`, `Membership`, `Territory`.
- Mỗi entity dùng ID ổn định. Nội dung có `schema_version`, `content_version`; tránh dùng tên hiển thị làm khóa. Giá trị tiền và tài nguyên quan trọng dùng đơn vị số nguyên/fixed-point, tránh lỗi làm tròn.

## Simulation

MVP chạy một server có các zone nhỏ. Dùng game loop fixed tick ở mức có thể cấu hình (ví dụ khởi điểm 10–20 Hz), client render độc lập. Các tiến trình lâu như tu luyện, chế tạo offline dùng deadline/timestamp; time source server, giới hạn catch-up. RNG có seed/ghi kết quả cho kiểm thử và truy nguyên. Interest management theo phạm vi/zone khi có multiplayer; chưa cần partition phức tạp.

Tách hàm tính tu luyện, đột phá, kỹ năng, craft thành domain thuần, kiểm thử không cần web. Rule engine cho công pháp tạo bởi người chơi là dữ liệu khai báo, giới hạn độ phức tạp và kiểm tra ngân sách sức mạnh, không chạy script của người chơi. Tất cả giao dịch inventory/tiền phải atomic và idempotent. Persist trạng thái quan trọng bằng transaction, event audit có schema version; snapshot để khôi phục.

## Dự kiến cây thư mục khi bắt đầu code

```
1w/
  README.md
  docs/
  Cargo.toml
  crates/
    game-domain/
    game-sim/
    game-server/
    game-content/
    game-protocol/
  web/
    src/{render,world,net,ui,input}/
  content/{maps,realms,items,techniques,recipes}/
  assets/{tiles,sprites,icons,fx,ui,atlas}/
  migrations/
  tests/
```

## Kiểm thử và bảo mật

- Unit: ngũ hành, tương thích, tu luyện không liên quan số kill, skill mastery, công thức craft, đột phá, trùng sinh.
- Property test: không âm tài nguyên, không tạo đồ/tiền khi lặp command, không sinh vòng lặp công pháp vô hạn, không chuyển trạng thái chết trái phép.
- Integration: đăng nhập, reconnect, giao dịch đồng thời, lưu/đọc nhân vật, migration thử với dữ liệu cũ.
- Browser E2E: tải map, di chuyển, mở panel tu luyện/kiếm pháp, thao tác thu thập, refresh khôi phục trạng thái. Test desktop lẫn màn hình nhỏ.
- Load test: đo tick latency, số command/s, memory và latency mạng theo số người trong zone; chọn ngưỡng dựa trên kết quả, không hứa trước quy mô MMO.
- Không để secret, token, dữ liệu người chơi vào GitHub. Giới hạn input và upload, sanitize tên/mô tả, rate limit, log quản trị, backup và kiểm thử restore.

## Tài liệu nền

- [Axum WebSocket](https://docs.rs/axum/latest/axum/extract/ws/)
- [PixiJS 2D](https://pixijs.com/2d)
- [Effective Go](https://go.dev/doc/effective_go)
