@echo off
cd /d "%~dp0"
where cargo >nul 2>nul
if errorlevel 1 (
  echo Rust/Cargo chua duoc cai. Cai tai https://www.rust-lang.org/tools/install
  pause
  exit /b 1
)
echo Khi server bao san sang, mo http://127.0.0.1:4173/
cargo run
pause
