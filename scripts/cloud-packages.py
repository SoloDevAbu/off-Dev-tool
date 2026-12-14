"""Extract the apt simulation's packages under the user-owned Cloud prefix."""
import hashlib
import os
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


def download(package):
    archive = Path(package["Package"] + ".deb")
    checksum = package["SHA256"]
    if not archive.exists() or hashlib.sha256(archive.read_bytes()).hexdigest() != checksum:
        url = "https://deb.debian.org/debian/" + package["Filename"]
        subprocess.run(["curl", "--retry", "2", "-fsSL", url, "-o", archive], check=True)
    if hashlib.sha256(archive.read_bytes()).hexdigest() != checksum:
        raise ValueError(f"Checksum mismatch for {archive}")
    return archive


needed = {line.split()[1] for line in Path("plan").read_text().splitlines()
          if line.startswith("Inst ")}
index = Path("deb.debian.org_debian_dists_trixie_main_binary-amd64_Packages")
packages = {}
for entry in index.read_text().split("\n\n"):
    name = entry.split("\n", 1)[0].removeprefix("Package: ")
    if name in needed:
        packages[name] = dict(re.findall(r"^(Package|Filename|SHA256): (.+)$", entry, re.M))
if needed != packages.keys():
    raise ValueError(f"Missing packages: {needed - packages.keys()}")

with ThreadPoolExecutor(6) as pool:
    for archive in pool.map(download, packages.values()):
        subprocess.run(["dpkg-deb", "-x", archive, "../sys"], check=True)

# Resolve development symlinks whose runtime library is already installed.
for link in Path(os.environ["LD_LIBRARY_PATH"]).glob("*.so"):
    if link.is_symlink() and not link.exists():
        target = Path("/usr/lib/x86_64-linux-gnu") / link.readlink()
        if target.exists():
            link.unlink()
            link.symlink_to(target)
