use super::*;
use crypt_io::{
    stream::{StreamDecryptor, StreamEncryptor, StreamFormat, HEADER_LEN},
    Algorithm,
};
use sha2::Digest;
use std::{
    fs::File,
    io::{Read, Seek, Write},
    path::Path,
};
use tauri_plugin_dialog::DialogExt;

const IO: &str = "Unable to read or save file. Select a new, writable destination.";
const MAX: usize = 8 * 1024 * 1024;

fn chunks(
    mut reader: impl Read,
    mut process: impl FnMut(&[u8]) -> Result<()>,
    progress: &mut impl FnMut(u64) -> Result<()>,
) -> Result<()> {
    let mut block = Zeroizing::new(vec![0; 256 * 1024]);
    let mut done = 0;
    loop {
        progress(done)?;
        let size = reader.read(&mut block).map_err(|_| IO)?;
        if size == 0 {
            return Ok(());
        }
        process(&block[..size])?;
        done += size as u64;
    }
}

fn stream(
    j: &Job,
    mut reader: impl Read,
    mut writer: impl Write,
    progress: &mut impl FnMut(u64) -> Result<()>,
) -> Result<()> {
    let key = j.key()?;
    let algorithm = match j.algorithm.as_str() {
        "A256GCM" => Algorithm::Aes256Gcm,
        "C20P" => Algorithm::ChaCha20Poly1305,
        "XC20P" => Algorithm::XChaCha20Poly1305,
        _ => return Err(INVALID),
    };
    if j.action == "encrypt" {
        let (mut stream, header) =
            StreamEncryptor::new(&key[..], algorithm).map_err(|_| INVALID)?;
        writer.write_all(&header).map_err(|_| IO)?;
        chunks(
            reader,
            |block| {
                writer
                    .write_all(&stream.update(block).map_err(|_| INVALID)?)
                    .map_err(|_| IO)
            },
            progress,
        )?;
        writer
            .write_all(&stream.finalize().map_err(|_| INVALID)?)
            .map_err(|_| IO)
    } else {
        let mut header = [0u8; HEADER_LEN];
        reader.read_exact(&mut header).map_err(|_| AUTH)?;
        let mut stream = StreamDecryptor::new(&key[..], &header).map_err(|_| AUTH)?;
        if stream.algorithm() != algorithm
            || stream.format() != StreamFormat::V2
            || stream.chunk_size() > 1024 * 1024
        {
            return Err(AUTH);
        }
        chunks(
            reader,
            |block| {
                writer
                    .write_all(&stream.update_zeroizing(block).map_err(|_| AUTH)?)
                    .map_err(|_| IO)
            },
            progress,
        )?;
        writer
            .write_all(&stream.finalize_zeroizing().map_err(|_| AUTH)?)
            .map_err(|_| IO)
    }
}

pub(super) fn process(
    j: &Job,
    mut reader: File,
    destination: Option<&Path>,
    mut progress: impl FnMut(u8) -> Result<()>,
) -> Result<Reply> {
    j.validate()?;
    let meta = reader.metadata().map_err(|_| IO)?;
    if !j.file || !meta.is_file() {
        return Err(IO);
    }
    let size = meta.len().max(1);
    let mut last = 0;
    let mut update = |read: u64| {
        let percent = (read.saturating_mul(99) / size).min(99) as u8;
        last = last.max(percent);
        progress(last)
    };
    let sign = matches!(j.action.as_str(), "sign" | "check");
    if sign && j.algorithm == "Ed25519ph" {
        let mut hasher = Box::new(Sha512::new());
        chunks(
            &mut reader,
            |block| {
                hasher.update(block);
                Ok(())
            },
            &mut update,
        )?;
        return signature(j, Message::Prehashed(hasher));
    }
    let save = |dest: &Path| {
        if dest.try_exists().map_err(|_| IO)? {
            return Err("Choose a new filename. Existing files are never replaced.");
        }
        tempfile::NamedTempFile::new_in(dest.parent().ok_or(IO)?).map_err(|_| IO)
    };
    let dest = destination.unwrap_or(Path::new(""));
    let staged = if j.stream {
        let decrypt = j.action == "decrypt";
        if decrypt {
            // Check the authenticated final frame and all earlier frames before
            // even staging plaintext. Authenticate again while writing.
            stream(j, &mut reader, std::io::sink(), &mut |n| update(n / 2))?;
            reader.rewind().map_err(|_| IO)?;
        }
        let mut temp = save(dest)?;
        stream(j, reader, &mut temp, &mut |n| {
            update(if decrypt { size / 2 + n / 2 } else { n })
        })?;
        temp
    } else {
        let limit = if j.action == "decrypt" { MAX * 3 } else { MAX };
        if size > limit as u64 {
            return Err(
                "Use streaming for larger files. Compact input and pure signatures allow 8 MiB.",
            );
        }
        let mut data = Zeroizing::new(Vec::with_capacity(size as usize + 16));
        chunks(
            reader,
            |block| {
                if data.len() + block.len() > size as usize {
                    return Err(IO);
                }
                data.extend_from_slice(block);
                Ok(())
            },
            &mut update,
        )?;
        if sign {
            return signature(j, Message::Bytes(&data));
        }
        let mut temp = save(dest)?;
        if j.action == "encrypt" {
            let sealed = jwe::seal(j, data)?;
            temp.write_all(sealed.as_bytes()).map_err(|_| IO)?;
        } else {
            let plain = jwe::open(j, std::str::from_utf8(&data).map_err(|_| INVALID)?)?;
            if plain.len() > MAX {
                return Err(INVALID);
            }
            temp.write_all(&plain).map_err(|_| IO)?;
        }
        temp
    };
    staged.as_file().sync_all().map_err(|_| IO)?;
    progress(100)?;
    staged.persist_noclobber(dest).map_err(|_| IO)?;
    Ok(Reply::new("File saved", String::new()))
}

pub(super) fn choose(
    app: tauri::AppHandle,
    j: &Job,
    permit: &Permit,
    progress: tauri::ipc::Channel<u8>,
) -> Result<Reply> {
    let source = app
        .dialog()
        .file()
        .blocking_pick_file()
        .ok_or(CANCELLED)?
        .into_path()
        .map_err(|_| IO)?;
    permit.check()?;
    let dest = if matches!(j.action.as_str(), "encrypt" | "decrypt") {
        let name = if j.action == "decrypt" {
            "decrypted.bin"
        } else if j.stream {
            "encrypted.cio"
        } else {
            "encrypted.jwe"
        };
        Some(
            app.dialog()
                .file()
                .set_file_name(name)
                .blocking_save_file()
                .ok_or(CANCELLED)?
                .into_path()
                .map_err(|_| IO)?,
        )
    } else {
        None
    };
    permit.check()?;
    let mut last = None;
    let result = process(
        j,
        File::open(source).map_err(|_| IO)?,
        dest.as_deref(),
        |value| {
            permit.check()?;
            if last != Some(value) {
                progress.send(value).map_err(|_| CANCELLED)?;
                last = Some(value)
            }
            Ok(())
        },
    )?;
    permit.check()?;
    Ok(result)
}
