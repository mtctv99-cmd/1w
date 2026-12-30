mod domain;
use axum::{
    Json, Router,
    extract::State as AxState,
    http::StatusCode,
    routing::{get, post},
};
use domain::{Command, Game, SaveData, State, World};
use serde::Serialize;
use std::{
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use tower_http::services::ServeDir;
#[derive(Clone)]
struct App {
    game: Arc<Mutex<Game>>,
    save: PathBuf,
}
#[derive(Serialize)]
struct Reply {
    ok: bool,
    error: Option<String>,
    state: State,
}
fn save_game(data: &SaveData, path: &Path) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?
    }
    let tmp = path.with_extension("tmp");
    std::fs::write(
        &tmp,
        serde_json::to_vec_pretty(data).map_err(std::io::Error::other)?,
    )?;
    std::fs::rename(tmp, path)
}
fn backup_prior_layout(path:&Path,bytes:&[u8],revision:u32)->std::io::Result<PathBuf>{backup_prior_revision(path,bytes,"village",revision)}
fn backup_prior_inventory(path:&Path,bytes:&[u8],revision:u32)->std::io::Result<PathBuf>{backup_prior_revision(path,bytes,"inventory",revision)}
fn backup_prior_revision(path:&Path,bytes:&[u8],label:&str,revision:u32)->std::io::Result<PathBuf>{
    use std::io::Write;
    // Never overwrite an earlier user's rollback copy. Same bytes may reuse an
    // existing backup after a canceled startup; a different old save gets a new suffix.
    for i in 0..100u32{
        let suffix=if i==0{format!("pre-{label}-v{revision}.bak")}else{format!("pre-{label}-v{revision}-{i}.bak")};
        let dst=path.with_extension(suffix);
        match std::fs::OpenOptions::new().create_new(true).write(true).open(&dst){
            Ok(mut f)=>{if let Err(e)=f.write_all(bytes).and_then(|_|f.sync_all()){let _=std::fs::remove_file(&dst);return Err(e)}return Ok(dst)},
            Err(e) if e.kind()==std::io::ErrorKind::AlreadyExists=>{if std::fs::read(&dst).ok().as_deref()==Some(bytes){return Ok(dst)}},
            Err(e)=>return Err(e)
        }
    }
    Err(std::io::Error::other("không còn tên bản sao lưu an toàn"))
}
async fn state(AxState(a): AxState<App>) -> Json<State> {
    Json(a.game.lock().unwrap().snapshot())
}
async fn world(AxState(a): AxState<App>) -> Json<World> {
    Json(a.game.lock().unwrap().world.clone())
}
async fn command(AxState(a): AxState<App>, Json(cmd): Json<Command>) -> (StatusCode, Json<Reply>) {
    let mut g = a.game.lock().unwrap();
    let appearance_change=matches!(&cmd,Command::SetAppearance(_));
    let previous_appearance=g.player.appearance.clone();
    let explicit_save = matches!(&cmd, Command::Save)||appearance_change;
    let result = g.command(cmd).and_then(|_| {
        if explicit_save {
            save_game(&g.save_data(), &a.save).map_err(|e| {if appearance_change{g.player.appearance=previous_appearance;}e.to_string()})
        } else {
            Ok(())
        }
    });
    let ok = result.is_ok();
    (
        if ok {
            StatusCode::OK
        } else {
            StatusCode::UNPROCESSABLE_ENTITY
        },
        Json(Reply {
            ok,
            error: result.err(),
            state: g.snapshot(),
        }),
    )
}
#[tokio::main]
async fn main() {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let save = std::env::var("GAME_SAVE_PATH")
        .map(PathBuf::from)
        .unwrap_or(root.join("data/save.json"));
    // Do not convert a corrupt/unsupported save into a fresh character and
    // let the autosave timer overwrite it. Migration is completed in memory
    // before opening the server, then preserve the exact old bytes for rollback.
    let raw = match std::fs::read(&save){Ok(b)=>Some(b),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>None,Err(e)=>{eprintln!("Không thể đọc bản lưu; không thay đổi tệp: {e}");std::process::exit(1)}};
    let prior=match raw.as_ref(){Some(b)=>match serde_json::from_slice::<SaveData>(b){Ok(s)=>Some(s),Err(e)=>{eprintln!("Bản lưu không hợp lệ; tệp được giữ nguyên: {e}");std::process::exit(1)}},None=>None};
    let old_revision=prior.as_ref().map(|s|s.village_layout_revision);
    let old_inventory=prior.as_ref().map(|s|s.inventory_revision);
    let old_profession=prior.as_ref().map(|s|s.player.profession_learning_version);
    let old_skill=prior.as_ref().map(|s|s.player.skill_learning_version);
    let old_equipment=prior.as_ref().map(|s|s.player.equipment_layout_version);
    let game=match Game::try_new(World::load(),prior){Ok(g)=>g,Err(e)=>{eprintln!("Không thể nâng cấp bản lưu; tệp được giữ nguyên: {e}");std::process::exit(1)}};
    if let (Some(bytes),Some(old))=(raw.as_ref(),old_revision){
        let current=game.save_data().village_layout_revision;
        if current>old{if let Err(e)=backup_prior_layout(&save,bytes,current){eprintln!("Không thể tạo bản sao lưu trước khi nâng cấp; tệp được giữ nguyên: {e}");std::process::exit(1)}}
    }
    if let (Some(bytes),Some(old))=(raw.as_ref(),old_inventory){
        let current=game.save_data().inventory_revision;
        if current>old{if let Err(e)=(||{if old==0&&current>=2{backup_prior_inventory(&save,bytes,1)?;}backup_prior_inventory(&save,bytes,current)})(){eprintln!("Không thể sao lưu hành trang trước khi nâng cấp; tệp được giữ nguyên: {e}");std::process::exit(1)}}
    }
    if let (Some(bytes),Some(old))=(raw.as_ref(),old_profession){
        let current=game.save_data().player.profession_learning_version;
        if current>old{if let Err(e)=backup_prior_revision(&save,bytes,"profession",u32::from(current)){eprintln!("Không thể sao lưu nghề nghiệp trước khi nâng cấp; tệp được giữ nguyên: {e}");std::process::exit(1)}}
    }
    if let (Some(bytes),Some(old))=(raw.as_ref(),old_skill){
        let current=game.save_data().player.skill_learning_version;
        if current>old{if let Err(e)=backup_prior_revision(&save,bytes,"skill",u32::from(current)){eprintln!("Không thể sao lưu kỹ năng trước khi nâng cấp; tệp được giữ nguyên: {e}");std::process::exit(1)}}
    }
    if let (Some(bytes),Some(old))=(raw.as_ref(),old_equipment){
        let current=game.save_data().player.equipment_layout_version;
        for revision in old+1..=current{if let Err(e)=backup_prior_revision(&save,bytes,"equipment",u32::from(revision)){eprintln!("Không thể sao lưu trang bị trước khi nâng cấp; tệp được giữ nguyên: {e}");std::process::exit(1)}}
    }
    let app = App {game: Arc::new(Mutex::new(game)),save,};
    let tick = app.clone();
    tokio::spawn(async move {
        let mut timer = tokio::time::interval(Duration::from_millis(50));
        let mut prev = Instant::now();
        let mut last_save = Instant::now();
        loop {
            timer.tick().await;
            let now = Instant::now();
            let dt = (now - prev).as_secs_f32();
            prev = now;
            {
                let mut g = tick.game.lock().unwrap();
                g.tick(dt);
                if last_save.elapsed() > Duration::from_secs(10) {
                    last_save = now;
                    if let Err(e) = save_game(&g.save_data(), &tick.save) {
                        eprintln!("save error: {e}")
                    }
                }
            }
        }
    });
    let web = root.join("web");
    let router = Router::new()
        .route("/api/state", get(state))
        .route("/api/world", get(world))
        .route("/api/command", post(command))
        .route("/api/health", get(|| async { "ok" }))
        .fallback_service(ServeDir::new(web).append_index_html_on_directories(true))
        .with_state(app);
    let args: Vec<String> = std::env::args().collect();
    let port = args
        .windows(2)
        .find(|a| a[0] == "--port")
        .map(|a| a[1].clone())
        .or_else(|| std::env::var("PORT").ok())
        .unwrap_or_else(|| "4173".into());
    let listener = tokio::net::TcpListener::bind(format!("127.0.0.1:{port}"))
        .await
        .unwrap();
    println!("1W server ready at http://127.0.0.1:{port}");
    axum::serve(listener, router).await.unwrap()
}

#[cfg(test)]
mod backup_layout_tests {
    use super::*;
    #[test]
    fn rollback_copy_is_exact_reused_and_never_overwritten(){
        let dir=std::env::temp_dir().join(format!("1w-layout-backup-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        std::fs::create_dir_all(&dir).unwrap();let save=dir.join("save.json");
        std::fs::write(&save,b"original one").unwrap();let first=backup_prior_layout(&save,b"original one",1).unwrap();assert_eq!(std::fs::read(&first).unwrap(),b"original one");assert_eq!(backup_prior_layout(&save,b"original one",1).unwrap(),first);
        let second=backup_prior_layout(&save,b"original two",1).unwrap();assert_ne!(second,first);assert_eq!(std::fs::read(&first).unwrap(),b"original one");assert_eq!(std::fs::read(&second).unwrap(),b"original two");assert_eq!(std::fs::read(&save).unwrap(),b"original one");std::fs::remove_dir_all(dir).unwrap();
    }
}
