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
async fn state(AxState(a): AxState<App>) -> Json<State> {
    Json(a.game.lock().unwrap().snapshot())
}
async fn world(AxState(a): AxState<App>) -> Json<World> {
    Json(a.game.lock().unwrap().world.clone())
}
async fn command(AxState(a): AxState<App>, Json(cmd): Json<Command>) -> (StatusCode, Json<Reply>) {
    let mut g = a.game.lock().unwrap();
    let explicit_save = matches!(&cmd, Command::Save);
    let result = g.command(cmd).and_then(|_| {
        if explicit_save {
            save_game(&g.save_data(), &a.save).map_err(|e| e.to_string())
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
    let prior = std::fs::read(&save)
        .ok()
        .and_then(|d| serde_json::from_slice::<SaveData>(&d).ok());
    let app = App {
        game: Arc::new(Mutex::new(Game::new(World::load(), prior))),
        save,
    };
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
