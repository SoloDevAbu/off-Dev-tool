# Source from the project root on the Debian x64 Codex image.
export CARGO_HOME=/workspace/.toolbox/cargo RUSTUP_HOME=/workspace/.toolbox/rustup
export PATH="$CARGO_HOME/bin:$PATH"
export PNPM_HOME=/workspace/.toolbox/pnpm XDG_CACHE_HOME=/workspace/.toolbox/cache XDG_DATA_HOME=/workspace/.toolbox/data XDG_STATE_HOME=/workspace/.toolbox/state
export TOOLBOX_SYS=/workspace/.toolbox/sys/usr
export PATH="$TOOLBOX_SYS/bin:$PATH"
export LD_LIBRARY_PATH="$TOOLBOX_SYS/lib/x86_64-linux-gnu"
export LIBRARY_PATH="$LD_LIBRARY_PATH"
export PKG_CONFIG_PATH="$LD_LIBRARY_PATH/pkgconfig:$TOOLBOX_SYS/share/pkgconfig"
export WEBKIT_EXEC_PATH="$LD_LIBRARY_PATH/webkit2gtk-4.1"
if [[ -x /usr/bin/chromium ]]; then
  export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
fi
export CARGO_BUILD_JOBS=4
