"""Static release invariants. Run with the normal performance policy suite."""
import json
from pathlib import Path
import tomllib
import unittest


class ReleaseTests(unittest.TestCase):
    def test_manifest_and_inventory(self):
        package = json.loads(Path('package.json').read_text(encoding='utf8'))
        config = json.loads(Path('src-tauri/tauri.conf.json').read_text(encoding='utf8'))
        manifest = tomllib.loads(Path('src-tauri/Cargo.toml').read_text(encoding='utf8'))
        sbom = json.loads(Path('SBOM.cdx.json').read_text(encoding='utf8'))
        locked = tomllib.loads(Path('src-tauri/Cargo.lock').read_text(encoding='utf8'))['package']
        versions = {package['version'], config['version'], manifest['package']['version'],
                    sbom['metadata']['component']['version'],
                    next(p['version'] for p in locked if p['name'] == package['name'])}
        self.assertEqual(len(versions), 1)
        self.assertEqual(config['app']['windows'][0]['title'], config['productName'])
        for icon in config['bundle']['icon']:
            self.assertGreater((Path('src-tauri') / icon).stat().st_size, 1000)
        for name in ('SBOM.cdx.json','THIRD_PARTY_NOTICES.md','THIRD_PARTY_NOTICES.txt'):
            self.assertEqual(config['bundle']['resources']['../'+name], name)
        entries = sbom['components']
        self.assertEqual(len(set(e['purl'] for e in entries)), len(entries))
        self.assertEqual({(e['name'],e['version'],e['hashes'][0]['content']) for e in entries if e['purl'].startswith('pkg:cargo/')},
                         {(p['name'],p['version'],p['checksum']) for p in locked if 'source' in p})
        notices = Path('THIRD_PARTY_NOTICES.txt').read_text(encoding='utf8')
        for e in entries:
            if e['scope'] == 'required':
                self.assertIn(e['name']+'@'+e['version'], notices)
        self.assertTrue(set(package['dependencies']).issubset({e['name'] for e in entries if e['scope']=='required'}))

    def test_local_webview_and_privileges(self):
        config = json.loads(Path('src-tauri/tauri.conf.json').read_text(encoding='utf8'))
        policy = config['app']['security']['csp']
        self.assertIn("connect-src 'self' ipc: http://ipc.localhost;", policy)
        for key in ['frame-src','object-src','base-uri','form-action']:
            self.assertIn(key+" 'none'", policy)
        for forbidden in ['https:', 'unsafe-eval', '*']:
            self.assertNotIn(forbidden, policy)
        self.assertNotIn('native-smoke', config['build'].get('features', []))
        files = list(Path('src-tauri/capabilities').glob('*.json'))
        self.assertEqual(len(files),1)
        cap = json.loads(files[0].read_text(encoding='utf8'))
        self.assertNotIn('remote',cap)
        self.assertEqual(cap['windows'],['main'])
        self.assertEqual(set(cap['permissions']), {
            'global-shortcut:allow-register','global-shortcut:allow-unregister',
            'clipboard-manager:allow-read-text','clipboard-manager:allow-write-text',
            'clipboard-manager:allow-write-image','core:window:allow-show',
            'core:window:allow-unminimize','core:window:allow-set-focus'})
