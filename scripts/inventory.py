"""Regenerate the commercial inventory from a frozen install on the audit host.

Requires Python >=3.11, Node/pnpm and Cargo. Registry requests are confined to
this development command for optional npm packages absent on the audit host.
"""
import base64
import concurrent.futures
import json
from pathlib import Path
import subprocess
import tomllib
import urllib.request
from urllib.parse import quote


def output(*args):
    return subprocess.check_output(args, text=True, encoding='utf8')


def package_list(*flags):
    packages = {}

    def visit(value):
        for key in ('dependencies', 'optionalDependencies', 'devDependencies'):
            for name, pkg in value.get(key, {}).items():
                ref = name, pkg['version']
                if not Path(pkg['path'], 'package.json').exists():
                    continue
                packages[ref] = json.loads(Path(pkg['path'], 'package.json').read_text(encoding='utf8'))
                visit(pkg)
    visit(json.loads(output('pnpm', 'list', '--json', '--depth', 'Infinity', *flags))[0])
    return packages


def npm_component(item):
    key, pkg = item
    name, version = key.rsplit('@', 1)
    entry = installed.get((name, version))
    if not entry:
        url = f'https://registry.npmjs.org/{quote(name, safe="")}/{quote(version, safe="")}'
        with urllib.request.urlopen(url, timeout=40) as response:
            entry = json.load(response)
        assert entry['name'] == name and entry['version'] == version
    integrity = pkg['resolution']['integrity'].split('-', 1)
    assert integrity[0] == 'sha512'
    return component('npm', name, version, entry['license'], (name, version) in prod,
                     'SHA-512', base64.b64decode(integrity[1]).hex())


def component(system, name, version, license, runtime, algorithm, digest):
    purl = f'pkg:{system}/{quote(name)}@{quote(version)}'
    assert isinstance(license, str) and license
    return {'type': 'library', 'bom-ref': purl, 'name': name, 'version': version, 'purl': purl,
            'scope': 'required' if runtime else 'excluded',
            'hashes': [{'alg': algorithm, 'content': digest}],
            'licenses': [{'license': {'name': license}}]}


def rust_components():
    manifest = ('--manifest-path', 'src-tauri/Cargo.toml', '--locked')
    metadata = json.loads(output('cargo', 'metadata', '--format-version', '1', *manifest))
    licenses = {(p['name'], p['version']): p['license'] for p in metadata['packages']}
    normal = set()
    for target in ('aarch64-apple-darwin', 'x86_64-pc-windows-msvc'):
        tree = output('cargo', 'tree', *manifest, '--target', target, '-e', 'normal',
                      '--prefix', 'none', '--format', '{p}')
        for row in tree.splitlines()[1:]:
            name, version = row.split()[:2]
            normal.add((name, version[1:]))
    for pkg in tomllib.loads(Path('src-tauri/Cargo.lock').read_text())['package']:
        if 'source' not in pkg:
            assert pkg['name'] == app['name'] and pkg['version'] == app['version']
            continue
        key = pkg['name'], pkg['version']
        yield component('cargo', *key, licenses[key], key in normal, 'SHA-256', pkg['checksum'])


app = json.loads(Path('package.json').read_text())
prod, installed = package_list('--prod'), package_list()
locked = json.loads(output('node', '--input-type=module', '-e', """
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
console.log(JSON.stringify(parse(readFileSync('pnpm-lock.yaml','utf8'),{maxAliasCount:0}).packages))
"""))
with concurrent.futures.ThreadPoolExecutor(6) as pool:
    entries = list(pool.map(npm_component, locked.items())) + list(rust_components())
entries.sort(key=lambda e:e['purl'])
assert len(set(c['purl'] for c in entries)) == len(entries)
sbom = {'bomFormat': 'CycloneDX', 'specVersion': '1.5', 'version': 1, 'metadata': {
    'component': {'type': 'application', 'name': app['name'], 'version': app['version']}},
    'components': entries}
notices = Path('THIRD_PARTY_NOTICES.txt').read_text(encoding='utf8')
md = f"""# Offline Developer Toolbox {app['version']} third-party software

This inventory accompanies THIRD_PARTY_NOTICES.txt, which contains the copyright
notices, full license terms and source links for unmodified MPL components.
Keep both files with redistributed copies. The desktop app uses system fonts,
local Lucide icons and the project icon. No fonts are redistributed.
Licensing reuses ed25519-dalek and the existing Rust libraries. The separate
mock service uses Node built-ins and is not shipped in either installer.

SBOM.cdx.json lists locked packages, versions, declared licenses and checksums.
Required scope is the conservative union of the frontend production tree and
normal Rust dependencies on Windows x64 and macOS ARM64. Excluded scope covers
build, test and other targets. Host operating system libraries and the separate
Microsoft WebView2 redistributable are outside these lockfiles. Review their
terms separately. A declared license is not a legal opinion.

| Registry | Runtime component | Version | Declared terms |
| --- | --- | --- | --- |
"""
for item in entries:
    if item['scope'] == 'required':
        name, version = item['name'], item['version']
        assert name+'@'+version in notices, (name, version)
        source = item['purl'].split('/')[0][4:]
        md += f"| {source} | {name} | {version} | {item['licenses'][0]['license']['name']} |\n"
Path('SBOM.cdx.json').write_text(json.dumps(sbom, indent=2)+'\n', encoding='utf8')
Path('THIRD_PARTY_NOTICES.md').write_text(md, encoding='utf8')
print('All packages',len(entries),'Runtime',sum(c['scope']=='required' for c in entries))
