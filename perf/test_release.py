"""Static release invariants. Run with the normal performance policy suite."""
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import tomllib
import unittest
from unittest.mock import Mock, patch


sys.path.insert(0, str(Path("scripts").resolve()))


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location('verify', 'scripts/verify-package.py')
        verify = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(verify)
        self.verify = verify

    def test_download_manifest_requires_all_formats(self):
        self.verify.windows = True
        with tempfile.TemporaryDirectory() as tmp, patch('builtins.print'):
            root = Path(tmp)
            for name in ['app.exe', 'app.msi']:
                (root / name).write_bytes(b'synthetic')
            sums = root / 'SHA256SUMS'
            checksum = self.verify.digest(root / 'app.exe')
            lines = [checksum + '  ' + name for name in ['app.exe', 'app.msi']]
            for invalid in ['', lines[0], lines[0] + '\n' + lines[0]]:
                sums.write_text(invalid)
                with self.assertRaises(ValueError):
                    self.verify.verify_manifest(root)
            sums.write_text('\n'.join(lines))
            self.verify.verify_manifest(root)
            (root / 'app.exe').write_bytes(b'changed')
            with self.assertRaises(ValueError):
                self.verify.verify_manifest(root)

    def test_upgrade_requires_pinned_archive(self):
        verify = self.verify
        verify.windows = False
        with tempfile.TemporaryDirectory() as tmp, patch.dict('os.environ', RUNNER_TEMP=tmp):
            root = Path(tmp)
            (root / 'phase8.zip').write_bytes(b'untrusted')
            with self.assertRaisesRegex(ValueError, 'Prior archive changed'):
                verify.previous(root)

    def test_missing_fixture_blocks_success_after_clean_checks(self):
        verify = self.verify
        verify.windows = False
        verify.previous = Mock(return_value=None)
        verify.mac_install = Mock()
        verify.check_installed = Mock()
        verify.launch = Mock()
        verify.uninstall = Mock()
        with tempfile.TemporaryDirectory() as tmp, patch.object(Path, 'rglob', return_value=['app.dmg']):
            verify.prefs = Path(tmp) / 'preferences.json'
            def trial(*args):
                verify.prefs.with_name('license-development.json').write_text(json.dumps({
                    'version': 1, 'device': '0' * 32, 'grant': None, 'started': 1,
                }))
            verify.check_installed.side_effect = trial
            with patch('builtins.print'), self.assertRaisesRegex(RuntimeError, 'Upgrade verification required'):
                verify.lifecycle(Path(tmp))
            verify.uninstall.assert_called_once()

    def test_mac_upgrade_then_clean_removal(self):
        verify = self.verify
        verify.windows = False
        with tempfile.TemporaryDirectory() as root:
            app = Path(root) / 'Toolbox.app'
            for _ in range(2):
                (app / 'Contents').mkdir(parents=True)
                verify.uninstall(app)
                self.assertEqual(list(Path(root).iterdir()), [])

    def test_msi_reuses_uninstalled_nsis_location(self):
        verify = self.verify
        verify.windows = True
        verify.run = Mock()
        verify.check_installed = Mock()
        with tempfile.TemporaryDirectory() as root:
            folder = Path(root) / 'install'
            folder.mkdir()
            msi = Path(root) / 'package.msi'
            verify.verify_msi(msi, folder)
            self.assertIn('INSTALLDIR='+str(folder), verify.run.call_args_list[0].args)
            verify.check_installed.assert_called_once_with(folder)
            self.assertIn('/x', verify.run.call_args_list[1].args)
            (folder / 'offline-developer-toolbox.exe').touch()
            with self.assertRaisesRegex(AssertionError, 'NSIS binary'):
                verify.verify_msi(msi, folder)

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
