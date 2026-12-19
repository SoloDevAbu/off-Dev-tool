// Only this module chooses application storage paths. No filenames, exception
// text or arbitrary log messages cross the preference/diagnostic IPC boundary.
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    fs::{self, File},
    io::{self, Read, Write},
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::Manager;

const KEY: &str = "toolbox.preferences";
const LIMIT: u64 = 65536;
const LOG_LIMIT: usize = 32768;
pub(crate) const TOOLS: &[&str] = include!(concat!(env!("OUT_DIR"), "/tool_ids.rs"));
static LOCK: Mutex<()> = Mutex::new(());
static DIAGNOSTICS: Mutex<()> = Mutex::new(());

pub(crate) fn directory(app: &tauri::AppHandle) -> io::Result<PathBuf> {
    let path = app.path().app_data_dir().map_err(io::Error::other)?;
    fs::create_dir_all(&path)?;
    Ok(path)
}

// Commit only after a complete write and sync in the destination directory.
// Replacing symlinks, devices or directories is never an export operation.
fn stage(
    path: &Path,
    exclusive: bool,
    write: impl FnOnce(&mut File) -> io::Result<()>,
) -> io::Result<()> {
    if let Ok(meta) = path.symlink_metadata() {
        if exclusive || !meta.is_file() {
            return Err(io::ErrorKind::AlreadyExists.into());
        }
    }
    let mut file =
        tempfile::NamedTempFile::new_in(path.parent().ok_or(io::ErrorKind::InvalidInput)?)?;
    write(file.as_file_mut())?;
    file.as_file().sync_all()?;
    if exclusive {
        file.persist_noclobber(path)?;
    } else {
        file.persist(path)?;
    }
    Ok(())
}

pub fn save(path: &Path, bytes: &[u8], exclusive: bool) -> io::Result<()> {
    stage(path, exclusive, |file| file.write_all(bytes))
}

pub(crate) fn bounded(path: &Path, max: u64) -> io::Result<Vec<u8>> {
    let meta = path.symlink_metadata()?;
    if !meta.is_file() || meta.len() > max {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let mut data = Vec::new();
    File::open(path)?.take(max + 1).read_to_end(&mut data)?;
    if data.len() as u64 > max {
        return Err(io::ErrorKind::InvalidData.into());
    }
    Ok(data)
}

#[derive(Clone, Copy, Deserialize, Debug)]
pub enum Event {
    PreferencesRead,
    PreferencesWrite,
    Clipboard,
    Export,
    Import,
    Worker,
    Render,
    Panic,
}

fn record(dir: &Path, event: Event) -> io::Result<()> {
    let _guard = DIAGNOSTICS
        .try_lock()
        .map_err(|_| io::ErrorKind::WouldBlock)?;
    let path = dir.join("diagnostics.log");
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let line = format!("{now} {event:?}\n");
    let mut log = bounded(&path, LOG_LIMIT as u64).unwrap_or_default();
    if log.len() + line.len() > LOG_LIMIT {
        let end = log
            .iter()
            .enumerate()
            .skip(LOG_LIMIT / 2)
            .find(|(_, b)| **b == b'\n')
            .map_or(log.len(), |(i, _)| i + 1);
        log.drain(..end);
    }
    log.extend_from_slice(line.as_bytes());
    save(&path, &log, false)
}

#[tauri::command]
pub async fn diagnostic(app: tauri::AppHandle, event: Event) {
    let _ = tauri::async_runtime::spawn_blocking(move || {
        directory(&app).and_then(|dir| record(&dir, event))
    })
    .await;
}

#[cfg(not(debug_assertions))]
pub fn redact_panics(app: &tauri::AppHandle) {
    let dir = app.path().app_data_dir().ok();
    std::panic::set_hook(Box::new(move |_| {
        if let Some(dir) = &dir {
            let _ = record(dir, Event::Panic);
        }
    }));
}

// Preserve the original store envelope. Accept only known UI values and IDs.
// Invalid optional fields fall back independently in the webview.
fn clean(input: &Value) -> Value {
    let mut out = json!({});
    for name in [
        "collapsed",
        "stacked",
        "wrap",
        "numbers",
        "global",
        "sampleDismissed",
    ] {
        if let Some(flag) = input[name].as_bool() {
            out[name] = json!(flag);
        }
    }
    if matches!(input["theme"].as_str(), Some("light" | "dark" | "system")) {
        out["theme"] = input["theme"].clone();
    }
    if matches!(input["fontSize"].as_u64(), Some(12..=16 | 18)) {
        out["fontSize"] = input["fontSize"].clone();
    }
    if let Some(ratio) = input["ratio"].as_f64() {
        out["ratio"] = json!(ratio.round().clamp(25., 75.) as u32);
    }
    for name in ["favorites", "plain", "recent"] {
        let mut list = Vec::new();
        if let Some(ids) = input[name].as_array() {
            for id in ids.iter().filter_map(Value::as_str) {
                if TOOLS.contains(&id) && !list.contains(&id) {
                    list.push(id);
                }
                if name == "recent" && list.len() == 8 {
                    break;
                }
            }
        }
        out[name] = json!(list);
    }
    out
}

fn load(dir: &Path) -> io::Result<Value> {
    let path = dir.join("preferences.json");
    let bytes = match bounded(&path, LIMIT) {
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(json!({})),
        other => other?,
    };
    let root: Value = serde_json::from_slice(&bytes)?;
    if !root.is_object() || root.get(KEY).is_some_and(|v| !v.is_object()) {
        return Err(io::ErrorKind::InvalidData.into());
    }
    Ok(clean(&root[KEY]))
}

#[tauri::command]
pub async fn load_preferences(app: tauri::AppHandle) -> Result<Value, ()> {
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = LOCK.lock().map_err(|_| ())?;
        load(&directory(&app).map_err(|_| ())?).map_err(|_| ())
    })
    .await
    .map_err(|_| ())?
}

#[tauri::command]
pub async fn save_preferences(app: tauri::AppHandle, prefs: Value) -> Result<(), ()> {
    tauri::async_runtime::spawn_blocking(move || {
        if !prefs.is_object() || serde_json::to_vec(&prefs).map_err(|_| ())?.len() > LIMIT as usize
        {
            return Err(());
        }
        let dir = directory(&app).map_err(|_| ())?;
        let _guard = LOCK.lock().map_err(|_| ())?;
        // Leave a malformed original untouched, even if the renderer retries.
        load(&dir).map_err(|_| ())?;
        let bytes = serde_json::to_vec(&json!({(KEY):clean(&prefs)})).map_err(|_| ())?;
        save(&dir.join("preferences.json"), &bytes, false).map_err(|_| ())
    })
    .await
    .map_err(|_| ())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn legacy_preferences_filter_fields_and_preserve_corruption() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("preferences.json");
        let raw = json!({(KEY):{"favorites":["aes","aes","deleted",false],"theme":"light","ratio":120,"secret":"canary","fontSize":14,"global":"yes"}});
        save(&path, raw.to_string().as_bytes(), true).unwrap();
        let prefs = load(dir.path()).unwrap();
        assert_eq!(
            prefs,
            json!({"favorites":["aes"],"plain":[],"recent":[],"theme":"light","ratio":75,"fontSize":14})
        );
        for bytes in [b"{".to_vec(), vec![1; LIMIT as usize + 1], b"null".to_vec()] {
            save(&path, &bytes, false).unwrap();
            assert!(load(dir.path()).is_err());
            assert_eq!(fs::read(&path).unwrap(), bytes);
        }
    }
    #[test]
    fn failed_or_exclusive_writes_do_not_destroy_destination() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("result");
        save(&path, b"original", true).unwrap();
        assert!(save(&path, b"secret", true).is_err());
        for kind in [
            io::ErrorKind::StorageFull,
            io::ErrorKind::PermissionDenied,
            io::ErrorKind::Interrupted,
        ] {
            assert!(stage(&path, false, |file| {
                file.write_all(b"partial")?;
                Err(kind.into())
            })
            .is_err());
            assert_eq!(fs::read(&path).unwrap(), b"original");
            assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
        }
        save(&path, b"complete", false).unwrap();
        assert_eq!(fs::read(&path).unwrap(), b"complete");
    }
    #[test]
    fn diagnostics_are_bounded_and_reject_free_text() {
        assert!(serde_json::from_str::<Event>(r#""private value""#).is_err());
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("diagnostics.log");
        fs::write(&path, "0 Worker\n".repeat(LOG_LIMIT / 9)).unwrap();
        record(dir.path(), Event::Render).unwrap();
        let log = fs::read_to_string(path).unwrap();
        assert!(log.len() <= LOG_LIMIT && log.ends_with(" Render\n"));
    }
}
