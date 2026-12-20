"""Synthetic release policy cases. No real profile, credentials or network."""
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0, str(Path('scripts').resolve()))
import fixtures
import release
import usage


class ReleaseGateTests(unittest.TestCase):
    def test_version_and_dispatch(self):
        version = release.read('package.json')['version']
        release.source(version)
        with self.assertRaisesRegex(ValueError, 'version'):
            release.source('0.0.0')
        env = dict(GITHUB_EVENT_NAME='workflow_dispatch', GITHUB_REPOSITORY=release.REPO,
                   GITHUB_REF='refs/heads/main', RELEASE_VERSION=version, RELEASE_TARGET='windows',
                   GITHUB_SHA='a'*40, RELEASE_SHA='a'*40)
        release.identity(env, version, env['RELEASE_SHA'])
        for key in env:
            with self.subTest(key=key), self.assertRaises(ValueError):
                release.identity(dict(env, **{key: 'wrong'}), version, env['RELEASE_SHA'])

    def test_authorization_requires_private_current_main_and_both_latest_runs(self):
        head = 'a'*40
        version = release.read('package.json')['version']
        env = dict(GITHUB_EVENT_NAME='workflow_dispatch', GITHUB_REPOSITORY=release.REPO,
                   GITHUB_REF='refs/heads/main', RELEASE_VERSION=version, RELEASE_TARGET='windows',
                   GITHUB_SHA=head, RELEASE_SHA=head, REGULAR_RUN='10', EXTENDED_RUN='11')
        def metadata(path):
            if not path:
                return {'private': True}
            return {'workflow_runs': [{'id': 10 if 'event=push' in path else 11}]}
        with patch('release.command', return_value=head), patch('release.api', side_effect=metadata), \
                patch('release.protections', return_value=head), patch('release.check_metadata'), \
                patch('release.evidence') as evidence:
            release.authorize(env, version)
            self.assertEqual([c.args[-1] for c in evidence.call_args_list], ['push', 'workflow_dispatch'])
            with self.assertRaisesRegex(ValueError, 'latest'):
                release.authorize(dict(env, REGULAR_RUN='9'), version)
            with patch('release.api', return_value={'private': False}), self.assertRaisesRegex(ValueError, 'public'):
                release.authorize(env, version)
            with patch('release.protections', return_value='b'*40), self.assertRaisesRegex(ValueError, 'advanced'):
                release.authorize(env, version)

    def test_production_profile(self):
        # RFC 8032 public test vector, only for exercising structural validation.
        import base64
        value = base64.urlsafe_b64encode(bytes.fromhex(
            'd75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a')).decode().rstrip('=')
        profile = dict(mode='production', origin='https://portal.synthetic.org', keys={'key1': value})
        demo = release.read('src-tauri/license.dev.json')
        for i, candidate in enumerate([profile, demo, dict(profile, mode='sandbox'),
                                       dict(profile, keys={'key1': demo['keys']['demo']}),
                                       dict(profile, keys={'demo': value}), dict(profile, origin='https://mock.invalid'),
                                       dict(profile, origin='https://127.0.0.1'), dict(profile, private='forbidden')]):
            result = subprocess.run(['node', 'scripts/check-license.mjs', 'production'],
                                    env=dict(os.environ, TOOLBOX_LICENSE_PUBLIC=json.dumps(candidate)),
                                    capture_output=True)
            self.assertEqual(result.returncode == 0, i == 0, i)

    def test_missing_credentials_and_unapproved_profile(self):
        env = {'TOOLBOX_LICENSE_PUBLIC': 'synthetic', 'SIGNING_CONFIGURED': 'true'}
        approved = hashlib.sha256(b'synthetic').hexdigest()
        release.signing_config(env, approved)
        with self.assertRaisesRegex(ValueError, 'credentials'):
            release.signing_config(dict(env, SIGNING_CONFIGURED='false'), approved)
        with self.assertRaisesRegex(ValueError, 'pin'):
            release.signing_config(env, None)
        release.binary_gate(b'synthetic', 'synthetic')
        for binary in (b'wrong', b'synthetic TOOLBOX_BENCH', b'crypto_fixture synthetic'):
            with self.assertRaises(ValueError):
                release.binary_gate(binary, 'synthetic')

    def test_branch_and_deployment_controls(self):
        policy = dict(required_status_checks=dict(strict=True, checks=[
            dict(context=f'desktop ({t})', app_id=15368) for t in fixtures.TARGETS.values()]),
            enforce_admins={'enabled': True}, required_pull_request_reviews=dict(
                required_approving_review_count=1, dismiss_stale_reviews=True))
        release.branch_policy(policy)
        policy['required_status_checks']['checks'].pop()
        with self.assertRaises(ValueError):
            release.branch_policy(policy)
        env = dict(can_admins_bypass=False, protection_rules=[
            dict(type='required_reviewers', prevent_self_review=True, reviewers=[1])],
            deployment_branch_policy={'custom_branch_policies': True})
        branches = dict(total_count=1, branch_policies=[dict(type='branch', name='main')])
        release.environment_policy(env, branches)
        for invalid in [dict(env, can_admins_bypass=True), dict(env, protection_rules=[])]:
            with self.assertRaises(ValueError):
                release.environment_policy(invalid, branches)
        branches['branch_policies'][0]['type'] = 'tag'
        with self.assertRaises(ValueError):
            release.environment_policy(env, branches)

    def test_fixture_integrity(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            archive = root / 'test.zip'
            with self.assertRaises(FileNotFoundError):
                fixtures.extract('macos', archive, root)
            with zipfile.ZipFile(archive, 'w') as z:
                z.writestr('prior.dmg', b'synthetic')
            pin = dict(archive=fixtures.digest(archive), payload=hashlib.sha256(b'synthetic').hexdigest())
            self.assertEqual(fixtures.extract('macos', archive, root, {'macos': pin}).read_bytes(), b'synthetic')
            pin['payload'] = '0'*64
            (root / 'previous.dmg').unlink()
            with self.assertRaisesRegex(ValueError, 'installer digest'):
                fixtures.extract('macos', archive, root, {'macos': pin})
            archive.write_bytes(b'corrupt')
            with self.assertRaisesRegex(ValueError, 'archive changed'):
                fixtures.extract('macos', archive, root, {'macos': pin})

    def test_wrong_fixture_source_or_expiry(self):
        pin = fixtures.PINS['windows']
        record = dict(id=pin['id'], name='installer-'+fixtures.TARGETS['windows'], expired=False,
                      expires_at=pin['expires'], digest='sha256:'+pin['archive'],
                      workflow_run=dict(id=fixtures.PINS['run'], head_sha=fixtures.PINS['source'],
                                        repository_id=1496547016, head_repository_id=1496547016))
        fixtures.check_metadata('windows', record)
        record['workflow_run']['head_repository_id'] = 1
        with self.assertRaisesRegex(ValueError, 'metadata'):
            fixtures.check_metadata('windows', record)
        with self.assertRaisesRegex(ValueError, 'expired'):
            fixtures.check_pin('windows', now=datetime.fromisoformat(pin['expires']))

    @patch('release.api')
    def test_wrong_or_failed_desktop_run(self, api):
        run = dict(head_sha='a'*40, head_repository=dict(full_name=release.REPO), status='completed',
                   conclusion='failure', path='.github/workflows/desktop.yml', workflow_id=1)
        api.return_value = run
        for sha in ['a'*40, 'b'*40]:
            with self.assertRaisesRegex(ValueError, 'successful Desktop'):
                release.evidence(101, sha, '1.6.0', 'push')
            run['conclusion'] = 'success'

    def test_job_evidence(self):
        steps = [dict(name=s, conclusion='success', started_at='2026-01-01T00:00:00Z',
                      completed_at='2026-01-01T00:31:00Z') for s in release.STEPS]
        job = dict(steps=steps, labels=['macos-15'], conclusion='success', status='completed')
        artifacts = [dict(name=k+'-'+fixtures.TARGETS['macos'], id=4, size_in_bytes=100, expired=False,
                          expires_at=(datetime.now(timezone.utc)+timedelta(days=1)).isoformat(),
                          digest='sha256:'+'a'*64) for k in ['installer', 'performance', 'checks']]
        notes = [dict(title=k, message=v, annotation_level='notice') for k,v in [
            ('Verified archive', '4 '+'a'*64),
            ('Native performance', '{"arch":"arm64","cycles":1}'),
            ('Browser performance', '{"external":[],"end":{"workers":0,"ms":1800000}}'),
            ('SHA-256', 'Offline Developer Toolbox_1.6.0_aarch64.dmg '+'b'*64),
            ('', 'Clean install, architecture, resources, installed launch, forced termination, relaunch and removal passed'),
            ('', 'Installed trial identity and start survived relaunch'),
            ('', f"Upgrade {fixtures.PINS['version']} verified with retained preferences"),
            ('', 'Signed review license survived installer replacement and verified offline')]]
        def verify():
            release.verify_job('macos', job, artifacts, notes, '1.6.0', True)
        verify()
        for item, key, value in [(job, 'conclusion', 'failure'), (steps[0], 'conclusion', 'skipped'),
                                 (artifacts[0], 'expired', True), (artifacts[0], 'id', 9),
                                 (notes[1], 'message', '{"arch":"arm64"}'), (notes[-1], 'message', ''),
                                 (notes[3], 'message', 'wrong digest')]:
            with patch.dict(item, {key: value}), self.assertRaises(ValueError):
                verify()


class UsageTests(unittest.TestCase):
    def test_public_and_private(self):
        self.assertEqual(usage.estimate({})['compute_usd_before_allowance'], 0)
        private = usage.estimate({'remaining_compute_usd': 7, 'remaining_storage_gib': 0.25}, True)
        self.assertEqual(private['monthly_minutes'], [669, 573])
        self.assertEqual(private['compute_overage_usd'], 35.216)
        self.assertAlmostEqual(private['storage_above_remaining_gib'], 12.0918)
        self.assertEqual(usage.estimate({'remaining_compute_usd': 60}, True)['compute_overage_usd'], 0)

    def test_rounding_storage_and_invalid_assumptions(self):
        sample = usage.estimate(dict(prs=1, docs=0, pushes=0, scheduled=0, candidates=0,
                                     regular_seconds=[61, 60], installer_bytes=[2**30, 0], review_days=7))
        self.assertEqual(sample['monthly_minutes'], [2, 1])
        self.assertEqual(sample['artifact_gib_days']['installer'], 7)
        for cfg in [{'prs': -1}, {'extra': 0}, {'month_days': 0}, {'extra_minutes': [1]}]:
            with self.assertRaises(ValueError):
                usage.estimate(cfg)
