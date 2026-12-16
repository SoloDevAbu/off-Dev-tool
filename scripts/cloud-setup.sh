#!/usr/bin/env bash
set -euo pipefail
cd /workspace/off-Dev-tool
source scripts/cloud-env.sh
mkdir -p /workspace/.toolbox/debs
if ! command -v cargo >/dev/null; then
  curl -fsSL https://sh.rustup.rs -o /workspace/.toolbox/rustup.sh
  sh /workspace/.toolbox/rustup.sh -y --profile minimal --no-modify-path --default-toolchain stable
fi
rustup component add clippy

# The Cloud image has no system installer. Resolve against the installed
# Debian package database and extract signed repository packages locally.
if [[ ! -f /workspace/.toolbox/debs/.installed ]] || ! pkg-config --exists webkit2gtk-4.1 || ! command -v xvfb-run >/dev/null; then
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
  python3 /workspace/off-Dev-tool/scripts/cloud-packages.py
  touch .installed
  popd
fi
gcc -shared -fPIC scripts/cloud-webkit.c -ldl -o /workspace/.toolbox/relocate.so
pkg-config --modversion webkit2gtk-4.1
pnpm install --frozen-lockfile
cargo fetch --locked --manifest-path src-tauri/Cargo.toml --target x86_64-unknown-linux-gnu
