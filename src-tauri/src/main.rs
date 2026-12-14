#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(feature = "native-smoke")]
#[tauri::command]
fn interface_verified(app: tauri::AppHandle) {
    println!("Native interface check passed");
    app.exit(0);
}

fn app_context() -> tauri::Context<tauri::Wry> {
    tauri::generate_context!()
}

fn main() {
    let builder = tauri::Builder::default();

    #[cfg(feature = "native-smoke")]
    let builder = builder
        .invoke_handler(tauri::generate_handler![interface_verified])
        .on_page_load(|window, payload| {
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                window.eval(include_str!("smoke.js")).expect("inject native check");
            }
        });

    builder
        .run(app_context())
        .expect("failed to run Offline Developer Toolbox");
}

#[test]
fn main_window_uses_bundled_content() {
    let context = app_context();
    let windows = &context.config().app.windows;
    assert_eq!(windows.len(), 1);
    assert!(matches!(windows[0].url, tauri::WebviewUrl::App(_)));
    assert_eq!(windows[0].title, "Offline Developer Toolbox");
}
