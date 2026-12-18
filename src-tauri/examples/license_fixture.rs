// Test-only transport. The app never accepts a path or time from its renderer.
#[allow(dead_code)]
#[path = "../src/license.rs"]
mod license;
#[allow(dead_code)]
#[path = "../src/storage.rs"]
mod storage;
#[derive(serde::Deserialize)]
struct Request {
    now: u64,
    code: Option<String>,
    repair: Option<bool>,
}
fn main() {
    let input: Request = serde_json::from_reader(std::io::stdin().lock()).expect("test request");
    let path = std::env::args_os().nth(1).expect("isolated test folder");
    let action = if input.repair == Some(true) {
        license::Action::Repair
    } else if let Some(code) = &input.code {
        license::Action::Import(code)
    } else {
        license::Action::Check
    };
    let answer = license::evaluate(std::path::Path::new(&path), input.now, action);
    serde_json::to_writer(std::io::stdout().lock(), &answer).expect("test response");
}
