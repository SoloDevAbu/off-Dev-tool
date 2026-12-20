#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/cloud-env.sh
root=$PWD
prefix=/workspace/.toolbox
mkdir -p "$prefix/debs"
[[ $(uname -sm) == "Linux x86_64" && $(node -p 'process.versions.node.split(".")[0]') == 24 ]] ||
  { echo "Expected Debian x64 Cloud image with Node 24" >&2; exit 1; }
[[ "pnpm@$(pnpm -v)" == "$(node -p 'require("./package.json").packageManager')" ]] ||
  { echo "Use the packageManager version in package.json" >&2; exit 1; }
if ! command -v rustup >/dev/null; then
  curl -fsSL https://sh.rustup.rs -o /workspace/.toolbox/rustup.sh
  sh /workspace/.toolbox/rustup.sh -y --profile minimal --no-modify-path --default-toolchain stable
fi
rustup which cargo >/dev/null 2>&1 || rustup default stable
rustup which cargo-clippy >/dev/null 2>&1 || rustup component add clippy

# The Cloud image has no system installer. Resolve against the installed
# Debian package database and extract signed repository packages locally.
have_display() {
  command -v xvfb-run >/dev/null && command -v Xvfb >/dev/null && command -v xauth >/dev/null
}
if [[ ! -f /workspace/.toolbox/debs/.installed ]] || ! pkg-config --exists webkit2gtk-4.1 ||
   [[ ! -x "$WEBKIT_EXEC_PATH/WebKitWebProcess" ]] ||
   ! have_display; then
  pushd /workspace/.toolbox/debs
  mirror=https://deb.debian.org/debian/dists/trixie
  curl -fsSL "$mirror/InRelease" -o InRelease
  sqv --keyring /usr/share/keyrings/debian-archive-keyring.gpg --cleartext InRelease --output Release.new
  mv Release.new Release
  curl -fsSL "$mirror/main/binary-amd64/Packages.xz" -o Packages.xz
  awk 'length($1)==64 && $3=="main/binary-amd64/Packages.xz" {print $1," Packages.xz"}' Release | sha256sum -c
  echo 'deb https://deb.debian.org/debian trixie main' > sources.list
  ln -sf InRelease deb.debian.org_debian_dists_trixie_InRelease
  xz -dc Packages.xz > deb.debian.org_debian_dists_trixie_main_binary-amd64_Packages
  /usr/bin/apt-get -o Dir::State::lists="$PWD" -o Dir::Etc::sourcelist="$PWD/sources.list" \
    -o Dir::Etc::sourceparts=- -s --no-install-recommends install libwebkit2gtk-4.1-dev xvfb xauth > plan
  python3 "$root/scripts/cloud-packages.py"
  touch .installed
  popd
fi
have_display
command -v dbus-run-session >/dev/null
# Never reuse a shim compiled for a different source, compiler or libc.
key=$( { sha256sum scripts/cloud-webkit.c; gcc -dumpmachine; gcc -dumpfullversion; getconf GNU_LIBC_VERSION; } | sha256sum)
if [[ ! -s "$prefix/relocate.so" || ! -f "$prefix/relocate.key" || $(<"$prefix/relocate.key") != "$key" ]]; then
  gcc -shared -fPIC scripts/cloud-webkit.c -ldl -o "$prefix/relocate.new"
  mv "$prefix/relocate.new" "$prefix/relocate.so"
  echo "$key" > "$prefix/relocate.key"
fi
pkg-config --modversion webkit2gtk-4.1
if ! python3 -c 'import psutil, sys; sys.exit(psutil.__version__ != "7.2.2")' 2>/dev/null; then
  python3 -m pip install psutil==7.2.2
fi

# Cheap locked reconciliation also repairs missing packages after a partial restore.
pnpm install --frozen-lockfile --prefer-offline
cargo fetch --locked --manifest-path src-tauri/Cargo.toml --target x86_64-unknown-linux-gnu
if [[ -z ${PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH:-} ]]; then
  pnpm exec playwright install chromium
fi
