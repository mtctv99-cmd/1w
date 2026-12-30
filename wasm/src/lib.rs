// Browser-only bridge for the same Rust gameplay rules used by the Axum server.
// This build has no network or server authority; it is a private single-player demo.
#[path = "../../src/domain.rs"]
mod domain;
use domain::{Command, Game, SaveData, World};
use serde::Serialize;
use std::cell::RefCell;
thread_local! {
    static GAME: RefCell<Option<Game>> = const { RefCell::new(None) };
    static OUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}
#[derive(Serialize)]
struct Reply { ok: bool, error: Option<String>, state: domain::State }
fn output<T:Serialize>(v:&T)->usize {
    OUT.with(|o| { let mut o=o.borrow_mut(); *o=serde_json::to_vec(v).unwrap_or_else(|_| b"null".to_vec()); o.len() })
}
fn with_game<T>(f: impl FnOnce(&mut Game)->T)->T {
    GAME.with(|g| { let mut g=g.borrow_mut(); f(g.as_mut().expect("web game initialized")) })
}
#[unsafe(no_mangle)]
pub extern "C" fn web_alloc(n:usize)->*mut u8 { let b=vec![0u8;n].into_boxed_slice(); Box::into_raw(b) as *mut u8 }
#[unsafe(no_mangle)]
pub extern "C" fn web_release(ptr:*mut u8,n:usize) { if n!=0 && !ptr.is_null(){unsafe{drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr,n)));}} }
#[unsafe(no_mangle)]
pub extern "C" fn web_result_ptr()->*const u8 { OUT.with(|o|o.borrow().as_ptr()) }
fn bytes<'a>(ptr:*const u8,n:usize)->&'a [u8] {if n==0{&[]}else{unsafe{std::slice::from_raw_parts(ptr,n)}}}
#[unsafe(no_mangle)]
pub extern "C" fn web_init(ptr:*const u8,n:usize)->usize {
    let save=if n==0{None}else{match serde_json::from_slice::<SaveData>(bytes(ptr,n)){Ok(s)=>Some(s),Err(e)=>return output(&serde_json::json!({"ok":false,"error":format!("Bản lưu không hợp lệ; dữ liệu được giữ nguyên: {e}")}))}};
    match Game::try_new(World::load(),save){Ok(game)=>{GAME.with(|g|*g.borrow_mut()=Some(game));web_state()},Err(e)=>output(&serde_json::json!({"ok":false,"error":format!("Không thể nâng cấp bản lưu; dữ liệu được giữ nguyên: {e}")}))}
}
#[unsafe(no_mangle)]
pub extern "C" fn web_world()->usize { with_game(|g|output(&g.world)) }
#[unsafe(no_mangle)]
pub extern "C" fn web_state()->usize { with_game(|g|output(&g.snapshot())) }
#[unsafe(no_mangle)]
pub extern "C" fn web_tick(dt:f32) { with_game(|g|g.tick(dt)); }
#[unsafe(no_mangle)]
pub extern "C" fn web_save()->usize { with_game(|g|output(&g.save_data())) }
#[unsafe(no_mangle)]
pub extern "C" fn web_command(ptr:*const u8,n:usize)->usize {
    let cmd=serde_json::from_slice::<Command>(bytes(ptr,n));
    with_game(|g|{let result=match cmd{Ok(c)=>g.command(c),Err(e)=>Err(e.to_string())};output(&Reply{ok:result.is_ok(),error:result.err(),state:g.snapshot()})})
}
