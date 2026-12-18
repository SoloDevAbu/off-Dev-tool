#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#[cfg(feature = "native-smoke")]
mod bench;
mod checksum;
mod crypto;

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
    request: tauri::ipc::Request<'_>,
) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    let filename = request
        .headers()
        .get("x-export-name")
        .and_then(|name| name.to_str().ok())
        .ok_or("Missing export name")?;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected a binary payload".into());
    };
    if !matches!(
        filename,
        "output.txt"
            | "secret-key.txt"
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
    #[cfg(feature = "native-smoke")]
    if filename == "decoded.bin" {
        // Confirm byte-exact IPC without opening an unattended save dialog.
        return Ok(bytes.as_slice() == [0, 127, 128, 255]);
    }
    let filename = filename.to_owned();
    let secret = filename == "secret-key.txt";
    let bytes = zeroize::Zeroizing::new(bytes.to_owned());
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file) = app
            .dialog()
            .file()
            .set_file_name(filename)
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let path = file.into_path().map_err(|err| err.to_string())?;
        if secret {
            use std::io::Write;
            let error = "Choose a new, writable key file.";
            let mut stage =
                tempfile::NamedTempFile::new_in(path.parent().ok_or(error)?).map_err(|_| error)?;
            stage.write_all(&bytes).map_err(|_| error)?;
            stage.persist_noclobber(path).map_err(|_| error)?;
        } else {
            std::fs::write(path, &*bytes).map_err(|err| err.to_string())?;
        }
        Ok(true)
    })
    .await
    .map_err(|_| "Export task failed".to_owned())?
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
    let builder = builder.invoke_handler(tauri::generate_handler![
        export_text,
        crypto::crypto_action,
        crypto::cancel_crypto,
        checksum::blake3_text,
        checksum::cancel_hash,
        checksum::hash_file
    ]);

    #[cfg(feature = "native-smoke")]
    let builder = builder
        .invoke_handler(tauri::generate_handler![
            bench::measure,
            interface_verified,
            smoke_timeout,
            export_text,
            crypto::crypto_action,
            crypto::cancel_crypto,
            checksum::blake3_text,
            checksum::cancel_hash,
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
