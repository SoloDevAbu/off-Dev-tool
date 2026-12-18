mod files;
mod jwe;
mod password;
#[cfg(test)]
mod tests;

use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey};
use serde::{Deserialize, Serialize};
use sha2::Sha512;
use std::sync::atomic::{AtomicU32, Ordering};
use zeroize::{ZeroizeOnDrop, Zeroizing};

type Result<T> = std::result::Result<T, &'static str>;
const INVALID: &str = "Invalid input, algorithm, encoding or resource limits.";
const AUTH: &str = "Authentication failed. Check the key, password and encrypted data.";
const CANCELLED: &str = "Operation cancelled.";
const TEXT_LIMIT: usize = 1024 * 1024;

#[derive(Default, Deserialize, ZeroizeOnDrop)]
#[serde(deny_unknown_fields)]
pub struct Job {
    action: String,
    algorithm: String,
    input: String,
    secret: String,
    encoded: String,
    salt: String,
    public: String,
    format: String,
    key_format: String,
    memory: u32,
    passes: u32,
    cost: u32,
    rounds: u32,
    length: usize,
    raw: bool,
    file: bool,
    stream: bool,
}

#[derive(Default, Serialize, ZeroizeOnDrop)]
pub struct Reply {
    output: String,
    status: String,
    public: String,
    salt: String,
    private: String,
}
impl Reply {
    fn new(status: &str, output: String) -> Self {
        Self {
            status: status.into(),
            output,
            public: String::new(),
            salt: String::new(),
            private: String::new(),
        }
    }
}
fn verified(ok: bool) -> Result<Reply> {
    if !ok {
        return Err("Verification failed. Check the input and credentials.");
    }
    Ok(Reply::new("Verified", "Verified".into()))
}
fn random<const N: usize>() -> Result<Zeroizing<[u8; N]>> {
    let mut v = Zeroizing::new([0u8; N]);
    getrandom::fill(&mut v[..]).map_err(|_| "Operating system randomness unavailable.")?;
    Ok(v)
}
fn decode(s: &str, format: &str) -> Result<Zeroizing<Vec<u8>>> {
    let data = match format {
        "Base64" => STANDARD.decode(s.trim()).map_err(|_| INVALID)?,
        "Hex" => base16ct::mixed::decode_vec(s.trim()).map_err(|_| INVALID)?,
        "JWE" => s.as_bytes().to_vec(),
        _ => return Err(INVALID),
    };
    Ok(Zeroizing::new(data))
}
fn encode(data: &[u8], format: &str) -> Result<String> {
    match format {
        "Base64" => Ok(STANDARD.encode(data)),
        "Hex" => Ok(base16ct::lower::encode_string(data)),
        "JWE" => String::from_utf8(data.to_vec()).map_err(|_| INVALID),
        _ => Err(INVALID),
    }
}
impl Job {
    fn password(&self) -> Result<&[u8]> {
        if self.secret.is_empty() || self.secret.len() > 1024 {
            return Err("Enter a password of 1 to 1,024 UTF-8 bytes.");
        }
        Ok(self.secret.as_bytes())
    }
    fn key(&self) -> Result<Zeroizing<[u8; 32]>> {
        if !matches!(self.key_format.as_str(), "Hex" | "Base64") {
            return Err(INVALID);
        }
        let bytes = decode(&self.secret, &self.key_format)?;
        Ok(Zeroizing::new(
            bytes
                .as_slice()
                .try_into()
                .map_err(|_| "A 32-byte key is required.")?,
        ))
    }
    fn validate(&self) -> Result<()> {
        if self.input.len() > TEXT_LIMIT
            || self.secret.len() > 1024
            || self.encoded.len() > 512
            || self.salt.len() > 128
            || self.public.len() > 128
            || self.algorithm.len() > 32
            || !matches!(self.format.as_str(), "Hex" | "Base64" | "JWE")
            || !matches!(self.key_format.as_str(), "Hex" | "Base64")
        {
            return Err(INVALID);
        }
        let cipher = matches!(self.action.as_str(), "encrypt" | "decrypt");
        let sign = matches!(self.action.as_str(), "sign" | "check");
        if self.stream && !(cipher && self.raw && self.file)
            || self.file && !(cipher || sign)
            || self.format == "JWE" && !cipher
            || sign && !matches!(self.algorithm.as_str(), "Ed25519" | "Ed25519ph")
            || cipher && !matches!(self.algorithm.as_str(), "A256GCM" | "C20P" | "XC20P")
        {
            return Err(INVALID);
        }
        Ok(())
    }
}
enum Message<'a> {
    Bytes(&'a [u8]),
    Prehashed(Box<Sha512>),
}
fn signature(j: &Job, message: Message<'_>) -> Result<Reply> {
    if j.action == "sign" {
        let key = SigningKey::from_bytes(&*j.key()?);
        let sig = match message {
            Message::Bytes(input) => key.sign(input),
            Message::Prehashed(hash) => key.sign_prehashed(*hash, None).map_err(|_| INVALID)?,
        };
        let mut reply = Reply::new("Detached signature", encode(&sig.to_bytes(), &j.format)?);
        reply.public = encode(key.verifying_key().as_bytes(), &j.key_format)?;
        Ok(reply)
    } else {
        let bytes = decode(&j.public, &j.key_format)?;
        let public = VerifyingKey::from_bytes(bytes.as_slice().try_into().map_err(|_| INVALID)?)
            .map_err(|_| INVALID)?;
        let sig = Signature::from_slice(&decode(&j.encoded, &j.format)?).map_err(|_| INVALID)?;
        verified(
            match message {
                Message::Bytes(input) => public.verify_strict(input, &sig),
                Message::Prehashed(hash) => public.verify_prehashed_strict(*hash, None, &sig),
            }
            .is_ok(),
        )
    }
}

pub(crate) fn run(j: &Job) -> Result<Reply> {
    j.validate()?;
    if j.file {
        return Err(INVALID);
    }
    match j.action.as_str() {
        "hash" | "verify" => password::password(j),
        "derive" => password::derive(j),
        "salt" => Ok(Reply::new(
            "Salt generated",
            encode(&random::<16>()?[..], "Hex")?,
        )),
        "key" | "pair" => {
            let seed = random::<32>()?;
            let mut result = Reply::new("Key generated", String::new());
            result.private = encode(&seed[..], &j.key_format)?;
            if j.action == "pair" {
                let key = SigningKey::from_bytes(&seed);
                result.public = encode(key.verifying_key().as_bytes(), &j.key_format)?;
            }
            Ok(result)
        }
        "encrypt" => {
            let mut bytes = Zeroizing::new(Vec::with_capacity(j.input.len() + 16));
            bytes.extend_from_slice(j.input.as_bytes());
            let sealed = jwe::seal(j, bytes)?;
            if sealed.len() > TEXT_LIMIT {
                return Err("Encoded output exceeds 1 MiB. Use file mode.");
            }
            Ok(Reply::new("Encrypted · Authenticated JWE", sealed))
        }
        "decrypt" => {
            let bytes = jwe::open(j, &j.input)?;
            let text = std::str::from_utf8(&bytes)
                .map_err(|_| "Authenticated binary data. Use file mode.")?;
            Ok(Reply::new("Authenticated · Decrypted", text.into()))
        }
        "sign" | "check" if j.algorithm == "Ed25519" => {
            signature(j, Message::Bytes(j.input.as_bytes()))
        }
        _ => Err(INVALID),
    }
}

// Only one operation can allocate KDF or file buffers. Cancellation retains
// ownership of the slot until the current library call returns.
static ACTIVE: AtomicU32 = AtomicU32::new(0);
struct Permit(u32);
impl Permit {
    fn acquire(id: u32) -> Result<Self> {
        if id < 2 {
            return Err(INVALID);
        }
        ACTIVE
            .compare_exchange(0, id, Ordering::SeqCst, Ordering::SeqCst)
            .map_err(|_| "Another security operation is finishing. Try again shortly.")?;
        Ok(Self(id))
    }
    fn check(&self) -> Result<()> {
        if ACTIVE.load(Ordering::SeqCst) == self.0 {
            Ok(())
        } else {
            Err(CANCELLED)
        }
    }
}
impl Drop for Permit {
    fn drop(&mut self) {
        ACTIVE.store(0, Ordering::SeqCst)
    }
}

#[tauri::command]
pub fn cancel_crypto(id: u32) {
    if id >= 2 {
        let _ = ACTIVE.compare_exchange(id, 1, Ordering::SeqCst, Ordering::SeqCst);
    }
}

#[tauri::command]
pub async fn crypto_action(
    app: tauri::AppHandle,
    id: u32,
    job: Job,
    progress: tauri::ipc::Channel<u8>,
) -> Result<Reply> {
    job.validate()?;
    let permit = Permit::acquire(id)?;
    tauri::async_runtime::spawn_blocking(move || {
        let tool = match job.action.as_str() {
            "derive" | "salt" => "derive",
            "pair" | "sign" | "check" => "signature",
            "key" | "encrypt" | "decrypt" => match job.algorithm.as_str() {
                "A256GCM" => "aes",
                "C20P" | "XC20P" => "chacha",
                _ => return Err(INVALID),
            },
            "hash" | "verify" => "passwordHash",
            _ => return Err(INVALID),
        };
        crate::license::require(&app, tool)?;
        permit.check()?;
        if job.file {
            return files::choose(app, &job, &permit, progress);
        }
        let result = run(&job)?;
        permit.check()?;
        Ok(result)
    })
    .await
    .map_err(|_| "Security operation failed.")?
}
