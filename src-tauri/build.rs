fn main() {
    let tools = std::path::Path::new("../src/tools");
    println!("cargo:rerun-if-changed={}", tools.display());
    let mut ids: Vec<_> = std::fs::read_dir(tools)
        .unwrap()
        .filter_map(|entry| {
            entry
                .unwrap()
                .file_name()
                .to_str()?
                .strip_suffix(".tool.ts")
                .map(str::to_owned)
        })
        .collect();
    ids.sort();
    let output = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
    std::fs::write(output.join("tool_ids.rs"), format!("&{ids:?}")).unwrap();
    tauri_build::build()
}
