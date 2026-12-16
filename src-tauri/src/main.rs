#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#[cfg(feature = "native-smoke")]
mod bench;
mod checksum;

#[cfg(feature = "native-smoke")]
#[tauri::command]
fn interface_verified(app: tauri::AppHandle) {
    println!("Native interface check passed");
    app.exit(0);
}

#[cfg(feature = "native-smoke")]
#[tauri::command]
fn smoke_timeout(app: tauri::AppHandle, step: String, tool: String) {
    eprintln!("Native smoke timed out during {step} for {tool}");
    app.exit(1);
}

#[tauri::command]
async fn export_text(
    app: tauri::AppHandle,
    text: String,
    filename: String,
    bytes: Option<Vec<u8>>,
) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    if !matches!(
        filename.as_str(),
        "output.txt"
            | "output.md"
            | "output.json"
            | "comparison.json"
            | "decoded.bin"
            | "output.csv"
            | "output.js"
            | "output.jsx"
            | "output.ts"
            | "output.tsx"
            | "output.html"
            | "output.css"
            | "output.scss"
            | "output.sql"
            | "output.xml"
            | "output.yaml"
            | "qr.png"
            | "qr.svg"
    ) {
        return Err("Unsupported export name".into());
    }
    let Some(file) = app
        .dialog()
        .file()
        .set_file_name(filename)
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = file.into_path().map_err(|err| err.to_string())?;
    std::fs::write(path, bytes.unwrap_or_else(|| text.into_bytes()))
        .map_err(|err| err.to_string())?;
    Ok(true)
}

fn app_context() -> tauri::Context<tauri::Wry> {
    tauri::generate_context!()
}

fn main() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init());

    #[cfg(not(feature = "native-smoke"))]
    let builder =
        builder.invoke_handler(tauri::generate_handler![export_text, checksum::hash_file]);

    #[cfg(feature = "native-smoke")]
    let builder = builder
        .invoke_handler(tauri::generate_handler![
            bench::measure,
            interface_verified,
            smoke_timeout,
            export_text,
            checksum::hash_file
        ])
        .on_page_load(|window, payload| {
            if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                window
                    .eval(if std::env::var_os("TOOLBOX_BENCH").is_some() {
                        include_str!("../../perf/probe.js")
                    } else {
                        include_str!("smoke.js")
                    })
                    .expect("inject native check");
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
