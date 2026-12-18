// Playwright-only stdin/stdout transport. No file picker, Tauri webview or HTTP
// server. Test code sends only disposable synthetic inputs through this pipe.
#[allow(dead_code)]
#[path = "../src/crypto/mod.rs"]
mod crypto;
#[allow(dead_code)]
#[path = "../src/license.rs"]
mod license;
#[allow(dead_code)]
#[path = "../src/storage.rs"]
mod storage;

fn main() {
    let job: crypto::Job = serde_json::from_reader(std::io::stdin().lock()).expect("synthetic job");
    serde_json::to_writer(std::io::stdout().lock(), &crypto::run(&job)).expect("response pipe");
}
