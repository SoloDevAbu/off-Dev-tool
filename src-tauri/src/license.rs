// This is an offline verifier, never an issuer. Only public, device-specific
// statements and random installation IDs belong here, never purchase keys.
use crate::storage;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD as B64, Engine};
use ed25519_dalek::{Signature, VerifyingKey};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::Path;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

type Result<T> = std::result::Result<T, &'static str>;
const INVALID: &str = "Use the signed activation from the license portal, not your purchase key.";
const CONFIG: &str = "The license configuration is unavailable.";
const DISK: &str = "Unable to save activation. Check disk space and permissions.";
const CORRUPT: &str = "Activation data is damaged. Recover it in Settings.";
const DENIED: &str = "This operation requires an active license or trial.";
const DAY: u64 = 86400;
const SKEW: u64 = 300;
const MAX_TIME: u64 = 253402300799;
static SERIAL: Mutex<()> = Mutex::new(());

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Policy {
    product: String,
    trial_days: u64,
    device_limit: u16,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Profile {
    mode: String,
    origin: String,
    keys: BTreeMap<String, String>,
}
impl Profile {
    fn load() -> Result<Self> {
        let dev = include_str!("../license.dev.json");
        let config: Self =
            serde_json::from_str(option_env!("TOOLBOX_LICENSE_PUBLIC").unwrap_or(dev))
                .map_err(|_| CONFIG)?;
        let reference: Self = serde_json::from_str(dev).map_err(|_| CONFIG)?;
        let hostname = config.origin.strip_prefix("https://").unwrap_or("");
        let ok = match config.mode.as_str() {
            "development" => config.origin == reference.origin && config.keys == reference.keys,
            "sandbox" | "production" => {
                hostname.contains('.')
                    && hostname.len() <= 253
                    && hostname.split('.').all(|label| {
                        !label.is_empty()
                            && label.len() <= 63
                            && label
                                .bytes()
                                .all(|b| b.is_ascii_alphanumeric() || b == b'-')
                    })
                    && !config
                        .keys
                        .values()
                        .any(|k| reference.keys.values().any(|d| d == k))
            }
            _ => false,
        };
        if !ok
            || config.keys.is_empty()
            || config.keys.len() > 16
            || config
                .keys
                .iter()
                .any(|(id, k)| !token(id, 32) || decode_key(k).is_err())
        {
            return Err(CONFIG);
        }
        Ok(config)
    }
}
fn token(s: &str, max: usize) -> bool {
    !s.is_empty()
        && s.len() <= max
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}
fn hex(s: &str, n: usize) -> bool {
    s.len() == n
        && s.bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}
fn decode_key(s: &str) -> Result<VerifyingKey> {
    let bytes: [u8; 32] = B64
        .decode(s)
        .map_err(|_| CONFIG)?
        .try_into()
        .map_err(|_| CONFIG)?;
    let k = VerifyingKey::from_bytes(&bytes).map_err(|_| CONFIG)?;
    if k.is_weak() {
        return Err(CONFIG);
    }
    Ok(k)
}
fn device_id() -> Result<String> {
    let mut bytes = [0; 16];
    getrandom::fill(&mut bytes).map_err(|_| DISK)?;
    Ok(base16ct::lower::encode_string(&bytes))
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Claims {
    product: String,
    mode: String,
    id: String,
    device: String,
    tail: String,
    plan: String,
    issued: u64,
    until: Option<u64>,
    limit: u16,
    tools: Vec<String>,
    status: String,
}

fn verify(raw: &str, profile: &Profile, product: &str, device: &str) -> Result<Claims> {
    if raw.len() > 8192 {
        return Err(INVALID);
    }
    let (body, encoded) = raw.rsplit_once('.').ok_or(INVALID)?;
    let mut parts = body.split('.');
    if parts.next() != Some("v1") {
        return Err(INVALID);
    }
    let kid = parts.next().ok_or(INVALID)?;
    let payload = parts.next().ok_or(INVALID)?;
    if parts.next().is_some() {
        return Err(INVALID);
    }
    let key = decode_key(
        profile
            .keys
            .get(kid)
            .ok_or("Unknown signing key. Check the license source or update the app.")?,
    )?;
    let sig =
        Signature::from_slice(&B64.decode(encoded).map_err(|_| INVALID)?).map_err(|_| INVALID)?;
    key.verify_strict(body.as_bytes(), &sig)
        .map_err(|_| "Signature check failed. Download a fresh license file.")?;
    let c: Claims =
        serde_json::from_slice(&B64.decode(payload).map_err(|_| INVALID)?).map_err(|_| INVALID)?;
    if c.product != product || c.mode != profile.mode {
        return Err("License is for another product or environment.");
    }
    if c.device != device {
        return Err(
            "License belongs to a different installation. Restore using this installation ID.",
        );
    }
    let period = match c.plan.as_str() {
        "lifetime" => c.until.is_none(),
        "subscription" => c
            .until
            .is_some_and(|end| end <= MAX_TIME && (end > c.issued || c.status != "active")),
        _ => false,
    };
    if !period
        || !token(&c.id, 64)
        || !hex(&c.tail, 6)
        || !(1..=100).contains(&c.limit)
        || !(1..=MAX_TIME).contains(&c.issued)
        || !matches!(c.status.as_str(), "active" | "revoked" | "released")
        || c.tools.is_empty()
        || c.tools.len() > 128
        || (c.tools != ["*"]
            && c.tools
                .iter()
                .any(|t| !storage::TOOLS.contains(&t.as_str())))
    {
        return Err(INVALID);
    }
    Ok(c)
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Record {
    version: u8,
    device: String,
    started: u64,
    last: u64,
    grant: Option<String>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    state: &'static str,
    device: String,
    mode: String,
    trial_end: u64,
    days: u64,
    plan: Option<String>,
    until: Option<u64>,
    tail: Option<String>,
    limit: u16,
    tools: Vec<String>,
}
impl Status {
    pub fn allows(&self, id: &str) -> bool {
        self.tools.iter().any(|t| t == "*" || t == id)
    }
}

fn policy() -> Result<Policy> {
    let p: Policy =
        serde_json::from_str(include_str!("../../licensing.json")).map_err(|_| CONFIG)?;
    if !(1..=3650).contains(&p.trial_days) || !(1..=100).contains(&p.device_limit) {
        return Err(CONFIG);
    }
    Ok(p)
}
fn new_record(now: u64) -> Result<Record> {
    Ok(Record {
        version: 1,
        device: device_id()?,
        started: now,
        last: now,
        grant: None,
    })
}

fn read(path: &Path) -> Result<Record> {
    let bytes = storage::bounded(path, 16384).map_err(|_| CORRUPT)?;
    let record: Record = serde_json::from_slice(&bytes).map_err(|_| CORRUPT)?;
    if record.version != 1
        || !hex(&record.device, 32)
        || record.started > record.last
        || record.last > MAX_TIME
    {
        return Err(CORRUPT);
    }
    Ok(record)
}

pub enum Action<'a> {
    Check,
    Import(&'a str),
    Repair,
}
pub fn evaluate(dir: &Path, now: u64, action: Action<'_>) -> Result<Status> {
    let _guard = SERIAL.lock().map_err(|_| DISK)?;
    let rules = policy()?;
    let profile = Profile::load()?;
    let path = dir.join(format!("license-{}.json", profile.mode));
    let fresh = !path.try_exists().map_err(|_| DISK)?;
    let mut changed = fresh;
    let mut record = if fresh {
        new_record(now)?
    } else {
        match read(&path) {
            Ok(r) => r,
            Err(_) if matches!(action, Action::Repair) => {
                // Back up damaged data before replacing it. Repair never restarts a trial.
                let backup = dir.join(format!("damaged-{}.json", device_id()?));
                let bytes = storage::bounded(&path, 65536).map_err(|_| DISK)?;
                storage::save(&backup, &bytes, true).map_err(|_| DISK)?;
                changed = true;
                Record {
                    started: 0,
                    ..new_record(now)?
                }
            }
            Err(e) => return Err(e),
        }
    };
    let mut receipt = None;
    if let Action::Import(raw) = action {
        let prior = record
            .grant
            .as_deref()
            .map(|s| verify(s, &profile, &rules.product, &record.device));
        let value = raw.trim();
        let c = verify(value, &profile, &rules.product, &record.device)?;
        if c.issued > now + SKEW {
            return Err("This response is dated in the future. Check your system clock.");
        }
        if let Some(Ok(old)) = &prior {
            if old.id == c.id && old.issued > c.issued {
                return Err("This response is older than your installed license.");
            }
            if old.id != c.id {
                return Err("Release the installed license before switching purchases.");
            }
        }
        if c.status == "active" {
            if c.until.is_some_and(|end| end <= now) {
                return Err("This subscription has expired. Restore a current license.");
            }
            record.grant = Some(value.to_owned());
        } else {
            if record.grant.is_none() {
                return Err("No installed license to release.");
            }
            record.device = device_id()?;
            record.grant = None;
            receipt = Some(if c.status == "revoked" {
                "revoked"
            } else {
                "released"
            });
        }
        changed = true;
    }
    let end = if record.started == 0 {
        0
    } else {
        record.started + rules.trial_days * DAY
    };
    let clock = now + SKEW < record.last;
    let effective = now.max(record.last);
    let mut status = Status {
        state: "expired",
        device: record.device.clone(),
        mode: profile.mode.clone(),
        trial_end: end,
        days: end.saturating_sub(effective).div_ceil(DAY),
        plan: None,
        until: None,
        tail: None,
        limit: rules.device_limit,
        tools: vec![],
    };
    if let Some(raw) = &record.grant {
        match verify(raw, &profile, &rules.product, &record.device) {
            Ok(c) if c.status == "active" => {
                status.state = if clock && c.until.is_some() {
                    "clock"
                } else if c.until.is_some_and(|until| effective >= until) {
                    "expired"
                } else {
                    "active"
                };
                status.plan = Some(c.plan);
                status.until = c.until;
                status.limit = c.limit;
                status.tail = Some(c.tail);
                if status.state == "active" {
                    status.tools = c.tools;
                }
            }
            _ => status.state = "invalid",
        }
    } else if clock {
        status.state = "clock"
    } else if effective < end {
        status.state = "trial";
        status.tools.push("*".into())
    }
    if let Some(value) = receipt {
        status.state = value
    }
    // Only advance on a coarse boundary, never from a timer. Avoid writing
    // unbounded future timestamps for time-limited grants.
    let horizon = status.until.unwrap_or(end).max(end);
    let mark = now.min(horizon);
    if mark > record.last && (mark - record.last >= 3600 || mark == horizon) {
        record.last = mark;
        changed = true;
    }
    if changed {
        storage::save(
            &path,
            &serde_json::to_vec(&record).map_err(|_| DISK)?,
            fresh,
        )
        .map_err(|_| DISK)?;
    }
    Ok(status)
}

fn now() -> Result<u64> {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Check your system clock.")?
        .as_secs();
    if !(1..=MAX_TIME).contains(&seconds) {
        return Err("Check your system clock.");
    }
    Ok(seconds)
}
fn local(app: &tauri::AppHandle, action: Action<'_>) -> Result<Status> {
    #[cfg(feature = "native-smoke")]
    {
        static PROFILE: std::sync::OnceLock<std::io::Result<tempfile::TempDir>> =
            std::sync::OnceLock::new();
        let _ = app;
        let tmp = PROFILE
            .get_or_init(tempfile::tempdir)
            .as_ref()
            .map_err(|_| DISK)?;
        evaluate(tmp.path(), now()?, action)
    }
    #[cfg(not(feature = "native-smoke"))]
    evaluate(&storage::directory(app).map_err(|_| DISK)?, now()?, action)
}
pub fn require(app: &tauri::AppHandle, id: &str) -> Result<()> {
    if local(app, Action::Check)?.allows(id) {
        Ok(())
    } else {
        Err(DENIED)
    }
}
#[tauri::command]
pub async fn license_status(app: tauri::AppHandle) -> Result<Status> {
    tauri::async_runtime::spawn_blocking(move || local(&app, Action::Check))
        .await
        .map_err(|_| DISK)?
}
#[tauri::command]
pub async fn license_import(app: tauri::AppHandle, code: String) -> Result<Status> {
    if code.len() > 8192 {
        return Err(INVALID);
    }
    let code = zeroize::Zeroizing::new(code);
    tauri::async_runtime::spawn_blocking(move || local(&app, Action::Import(&code)))
        .await
        .map_err(|_| DISK)?
}
#[tauri::command]
pub async fn license_repair(app: tauri::AppHandle) -> Result<Status> {
    tauri::async_runtime::spawn_blocking(move || local(&app, Action::Repair))
        .await
        .map_err(|_| DISK)?
}
#[tauri::command]
pub async fn license_portal(purchase: bool) -> Result<()> {
    tauri::async_runtime::spawn_blocking(move || open_portal(purchase))
        .await
        .map_err(|_| CONFIG)?
}
fn open_portal(purchase: bool) -> Result<()> {
    // Only a fixed profile origin and two paths. No URL, key or file from IPC.
    let profile = Profile::load()?;
    if profile.mode == "development" {
        let address = std::net::SocketAddr::from(([127, 0, 0, 1], 47831));
        std::net::TcpStream::connect_timeout(&address, std::time::Duration::from_millis(400))
            .map_err(|_| {
                "Local mock unavailable. Start pnpm license:mock or import a signed file."
            })?;
    }
    let url = profile.origin + if purchase { "/purchase" } else { "/" };
    #[cfg(target_os = "windows")]
    let command = std::env::var_os("SystemRoot")
        .map(|root| Path::new(&root).join("explorer.exe"))
        .ok_or(CONFIG)?;
    #[cfg(target_os = "macos")]
    let command = "/usr/bin/open";
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let command = "xdg-open";
    let mut child = std::process::Command::new(command)
        .arg(url)
        .spawn()
        .map_err(|_| "Could not open your browser.")?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};
    use serde_json::{json, Value};
    const NOW: u64 = 1_800_000_000;
    fn statement(device: &str) -> Value {
        json!({"product":policy().unwrap().product,"device":device,"mode":"development","issued":NOW,"plan":"lifetime","until":null,"status":"active","id":"test","limit":2,"tail":"a03dad","tools":["*"]})
    }
    fn sign(data: &Value, id: &str, seed: u8) -> String {
        let body = format!("v1.{}.{}", id, B64.encode(data.to_string()));
        let sig = SigningKey::from_bytes(&[seed; 32]).sign(body.as_bytes());
        format!("{}.{}", body, B64.encode(sig.to_bytes()))
    }
    #[test]
    fn trial_is_durable_and_clock_rollback_does_not_extend_it() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path();
        let start = evaluate(path, NOW, Action::Check).unwrap();
        assert_eq!(start.days, 14);
        for id in storage::TOOLS {
            assert!(start.allows(id))
        }
        let later = evaluate(path, NOW + DAY, Action::Check).unwrap();
        assert_eq!(later.days, 13);
        assert_eq!(start.device, later.device);
        assert_eq!(evaluate(path, NOW, Action::Check).unwrap().state, "clock");
        assert_eq!(
            evaluate(path, start.trial_end - 1, Action::Check)
                .unwrap()
                .days,
            1
        );
        let end = evaluate(path, start.trial_end, Action::Check).unwrap();
        assert_eq!(end.state, "expired");
        assert!(!end.allows("aes"));
        assert!(!evaluate(path, start.trial_end - 90, Action::Check)
            .unwrap()
            .allows("json"));
    }
    #[test]
    fn offline_lifetime_restores_and_rejects_forgery() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path();
        let id = evaluate(path, NOW, Action::Check).unwrap().device;
        let mut c = statement(&id);
        c["tools"] = json!(["aes", "json"]);
        let good = sign(&c, "demo", 9);
        for bad in [
            String::new(),
            "X".repeat(8193),
            sign(&c, "demo", 1),
            sign(&c, "other", 9),
            good.clone() + "A",
        ] {
            assert!(evaluate(path, NOW, Action::Import(&bad)).is_err());
        }
        for (key, value) in [
            ("product", json!("other")),
            ("device", json!("wrong")),
            ("mode", json!("production")),
            ("tools", json!(["unknown"])),
            ("tools", json!(["*", "aes"])),
            ("limit", json!(0)),
            ("plan", json!("rental")),
            ("issued", json!(NOW + DAY)),
            ("until", json!(NOW + DAY)),
        ] {
            let mut bad = c.clone();
            bad[key] = value;
            assert!(
                evaluate(path, NOW, Action::Import(&sign(&bad, "demo", 9))).is_err(),
                "{key}"
            );
        }
        evaluate(path, NOW, Action::Import(&good)).unwrap();
        assert!(evaluate(path, NOW, Action::Import("bad")).is_err());
        let reload = evaluate(path, NOW + DAY * 3650, Action::Check).unwrap();
        assert!(reload.allows("aes"));
        assert!(!reload.allows("hash"));
        assert_eq!(reload.state, "active");
        assert_eq!(reload.tail.as_deref(), Some("a03dad"));
        assert!(evaluate(path, NOW, Action::Check).unwrap().allows("json"));
    }
    #[test]
    fn subscription_and_release_do_not_replay() {
        for status in ["released", "revoked"] {
            let dir = tempfile::tempdir().unwrap();
            let path = dir.path();
            let id = evaluate(path, NOW, Action::Check).unwrap().device;
            let mut c = statement(&id);
            c["plan"] = json!("subscription");
            c["until"] = json!(NOW + 30 * DAY);
            let signed = sign(&c, "demo", 9);
            evaluate(path, NOW, Action::Import(&signed)).unwrap();
            assert_eq!(
                evaluate(path, NOW + 30 * DAY, Action::Check).unwrap().state,
                "expired"
            );
            c["status"] = json!(status);
            let removed =
                evaluate(path, NOW + 30 * DAY, Action::Import(&sign(&c, "demo", 9))).unwrap();
            assert_ne!(removed.device, id);
            assert_eq!(removed.state, status);
            assert!(evaluate(path, NOW + 30 * DAY, Action::Import(&signed)).is_err());
        }
    }
    #[test]
    fn corruption_fails_closed_and_repair_preserves_original() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path();
        let file = path.join("license-development.json");
        std::fs::write(&file, b"{invalid").unwrap();
        assert!(evaluate(path, NOW, Action::Check).is_err());
        assert_eq!(std::fs::read(&file).unwrap(), b"{invalid");
        let repair = evaluate(path, NOW, Action::Repair).unwrap();
        assert!(!repair.allows("hash"));
        assert_eq!(std::fs::read_dir(path).unwrap().count(), 2);
        let mut record = read(&file).unwrap();
        record.grant = Some("corrupt".into());
        storage::save(&file, &serde_json::to_vec(&record).unwrap(), false).unwrap();
        assert_eq!(evaluate(path, NOW, Action::Check).unwrap().state, "invalid");
        assert!(evaluate(
            path,
            NOW,
            Action::Import(&sign(&statement(&repair.device), "demo", 9))
        )
        .unwrap()
        .allows("hash"));
    }
    #[test]
    fn key_rotation_and_offline_verification_budget() {
        let mut p: Profile = serde_json::from_str(include_str!("../license.dev.json")).unwrap();
        let issued = statement("test");
        let old = sign(&issued, "demo", 9);
        let new = sign(&issued, "second", 13);
        let check = |raw: &str, profile: &Profile| {
            verify(raw, profile, "com.solodevabu.offlinetoolbox", "test")
        };
        assert!(check(&new, &p).is_err());
        p.keys.insert(
            "second".into(),
            B64.encode(SigningKey::from_bytes(&[13; 32]).verifying_key().to_bytes()),
        );
        assert!(check(&new, &p).is_ok() && check(&old, &p).is_ok());
        p.keys.remove("demo");
        assert!(check(&old, &p).is_err());
        let start = std::time::Instant::now();
        for _ in 0..100 {
            std::hint::black_box(check(&new, &p).unwrap());
        }
        let elapsed = start.elapsed();
        println!("100 offline license verifications in {elapsed:?}");
        assert!(
            elapsed < std::time::Duration::from_secs(if cfg!(debug_assertions) { 15 } else { 1 })
        );
    }
}
