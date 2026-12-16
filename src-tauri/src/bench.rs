// Only compiled into the isolated native-smoke build. Never accept a path via IPC.
use std::io::Write;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

pub fn record(message: &str) {
    let time = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis();
    let mut log = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(std::env::var_os("TOOLBOX_BENCH").unwrap())
        .unwrap();
    writeln!(log, "{time} {message}").unwrap();
}

#[tauri::command]
pub async fn measure(window: tauri::WebviewWindow, event: String) -> u64 {
    if std::env::var_os("TOOLBOX_BENCH").is_none() {
        return 0;
    }
    if event == "duration" {
        return std::env::var("NATIVE_SOAK_SECONDS")
            .ok()
            .and_then(|value| value.parse().ok())
            .unwrap_or(0);
    }
    if event != "minimize" {
        record(&event);
        return 0;
    }
    // Restore from Rust, since hidden webviews can suspend JS timers.
    let _ = window.minimize();
    tauri::async_runtime::spawn_blocking(|| std::thread::sleep(Duration::from_secs(1)))
        .await
        .unwrap();
    record(if window.is_minimized().unwrap_or(false) {
        "minimized"
    } else {
        "unsupported"
    });
    tauri::async_runtime::spawn_blocking(|| std::thread::sleep(Duration::from_secs(6)))
        .await
        .unwrap();
    let _ = window.unminimize();
    let _ = window.set_focus();
    record("restored");
    0
}
