use md5::Md5;
use sha1::Sha1;
use sha2::{Digest, Sha256, Sha384, Sha512};
use std::io::Read;
use tauri_plugin_dialog::DialogExt;

fn checksums(mut reader: impl Read) -> std::io::Result<Vec<String>> {
    let mut md5 = Md5::new();
    let mut sha1 = Sha1::new();
    let mut sha256 = Sha256::new();
    let mut sha384 = Sha384::new();
    let mut sha512 = Sha512::new();
    let mut block = vec![0; 256 * 1024];
    loop {
        let n = reader.read(&mut block)?;
        if n == 0 {
            break;
        }
        let chunk = &block[..n];
        md5.update(chunk);
        sha1.update(chunk);
        sha256.update(chunk);
        sha384.update(chunk);
        sha512.update(chunk);
    }
    Ok(vec![
        md5.finalize().iter().map(|b| format!("{b:02x}")).collect(),
        sha1.finalize().iter().map(|b| format!("{b:02x}")).collect(),
        sha256
            .finalize()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect(),
        sha384
            .finalize()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect(),
        sha512
            .finalize()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect(),
    ])
}

// The webview cannot supply a path. Read only the file the user chooses.
#[tauri::command]
pub async fn hash_file(app: tauri::AppHandle) -> Result<Option<(String, Vec<String>)>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(selection) = app.dialog().file().blocking_pick_file() else {
            return Ok(None);
        };
        let path = selection.into_path().map_err(|_| "Invalid file")?;
        let name = path
            .file_name()
            .ok_or("Missing file name")?
            .to_string_lossy()
            .into_owned();
        let file = std::fs::File::open(path).map_err(|_| "Could not open file")?;
        let hashes = checksums(file).map_err(|_| "Could not read file")?;
        Ok(Some((name, hashes)))
    })
    .await
    .map_err(|_| "File task failed")?
}

#[test]
fn stream_vectors() {
    let small = checksums(&b"abc"[..]).unwrap();
    assert_eq!(small[0], "900150983cd24fb0d6963f7d28e17f72");
    assert_eq!(small[1], "a9993e364706816aba3e25717850c26c9cd0d89d");
    let large = checksums(&vec![b'a'; 1_000_000][..]).unwrap();
    assert_eq!(
        large[2],
        "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0"
    );
    assert_eq!(large[3], "9d0e1809716474cb086e834e310a4a1ced149e9c00f248527972cec5704c2a5b07b8b3dc38ecc4ebae97ddd87f3d8985");
    assert_eq!(large[4], "e718483d0ce769644e2e42c7bc15b4638e1f98b13b2044285632a803afa973ebde0ff244877ea60a4cb0432ce577c31beb009c5c2c49aa2e4eadb217ad8cc09b");
}
