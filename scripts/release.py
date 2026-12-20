"""Release gates. All network evidence comes from the fixed repository via gh."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import shutil
import sys
import tomllib

from fixtures import PINS, REPO, TARGETS, api, check_metadata, check_pin, require

STEPS = {
    'Verify native host and install dependencies', 'Verify mock licensing and payment lifecycle',
    'Frontend unit tests', 'Type check and build production frontend', 'Production browser tests',
    'Offline browser benchmark', 'Rust tests', 'Rust Clippy', 'Native webview interaction',
    'Measure release WebView and process tree', 'Package desktop app', 'Record installer sizes and checksums',
    'Validate release inputs', 'Check performance budgets', 'Download published installer for verification',
    'Verify downloaded installer against build', 'Obtain pinned upgrade fixture while retained',
    'Verify installed production application',
}
DOCS = ['RELEASE_CHECKLIST.md', 'SECURITY.md', 'PRODUCTION_READINESS.md',
        'PRODUCTION_CONFIGURATION.md', 'LICENSING.md', 'PERFORMANCE.md', 'docs/WORKFLOW.md',
        'THIRD_PARTY_NOTICES.txt', 'THIRD_PARTY_NOTICES.md', 'SBOM.cdx.json']


def read(path):
    return json.loads(Path(path).read_text(encoding='utf8'))


def command(args, reason):
    # Child exceptions (especially invalid configuration) may contain private values.
    result = subprocess.run(args, capture_output=True)
    require(result.returncode == 0, reason)
    return result.stdout.decode().strip()


def source(version):
    package = read('package.json')
    config = read('src-tauri/tauri.conf.json')
    cargo = tomllib.loads(Path('src-tauri/Cargo.toml').read_text())
    lock = tomllib.loads(Path('src-tauri/Cargo.lock').read_text())['package']
    require(re.fullmatch(r'\d+\.\d+\.\d+', version) and
            {version, package['version'], config['version'], cargo['package']['version'],
             read('SBOM.cdx.json')['metadata']['component']['version'],
             next(x['version'] for x in lock if x['name'] == cargo['package']['name'])} == {version},
            'Align requested version, package.json, Cargo.toml, Cargo.lock, tauri.conf.json and SBOM.')
    require(not cargo['features'].get('default') and not config['build'].get('features')
            and config['identifier'] == 'com.solodevabu.offlinetoolbox'
            and config['build']['beforeBuildCommand'] == 'pnpm build'
            and not config['build'].get('beforeBundleCommand'),
            'Require normal production hooks, identifier and no optional build features.')
    require(config['bundle']['windows']['webviewInstallMode']['type'] == 'offlineInstaller'
            and set(config['bundle']['targets']) == {'msi', 'nsis', 'dmg'}, 'Restore offline package formats.')
    for path in DOCS:
        require(Path(path).is_file() and Path(path).stat().st_size, 'Restore ' + path)
    for platform in TARGETS:
        check_pin(platform)


def local(mode, version):
    source(version)
    command(['node', 'scripts/check-license.mjs', mode], f'Configure a valid {mode} licensing profile.')
    command(['node', 'scripts/check-npm.mjs'], 'Check pnpm lock integrity against the SBOM.')
    command(['cargo', 'metadata', '--locked', '--offline', '--no-deps', '--format-version', '1',
             '--manifest-path', 'src-tauri/Cargo.toml'], 'Check the locked Cargo manifest.')
    # Reuse the existing notice, inventory, permissions and performance policy tests.
    subprocess.run([sys.executable, '-B', '-m', 'unittest', 'discover', '-s', 'perf'], check=True)
    print(f'{mode} {version} local inputs passed. This does not authorize distribution.')


def verify_job(platform, job, artifacts, notes, version, extended):
    target = TARGETS[platform]
    require(job['conclusion'] == 'success' and job['status'] == 'completed'
            and set(job['labels']) in ([{'windows-2022'}] if platform == 'windows'
                                       else [{'macos-15'}, {'macos-26'}]),
            f'Require successful native {platform} job on the expected runner.')
    steps = job['steps']
    require(STEPS <= {s['name'] for s in steps} and all(s['conclusion'] == 'success' for s in steps),
            f'{platform} has skipped, missing or failed mandatory steps.')
    for prefix in ('installer', 'checks', 'performance'):
        matches = [a for a in artifacts if a['name'] == f'{prefix}-{target}']
        require(len(matches) == 1, f'Require exactly one {prefix} archive for {target}. Rerun all jobs.')
        artifact = matches[0]
        require(artifact['expired'] is False and artifact['size_in_bytes'] > 0
                and datetime.fromisoformat(artifact['expires_at']) > datetime.now(timezone.utc)
                and re.fullmatch('sha256:[a-f0-9]{64}', artifact['digest']),
                f'Missing, invalid or expired {prefix} archive for {target}.')
        if prefix == 'installer':
            expected = f"{artifact['id']} {artifact['digest'].removeprefix('sha256:')}"
            require(any(n['title'] == 'Verified archive' and n['message'] == expected for n in notes),
                    'Verified installer ID/digest does not match retained artifact.')
    messages = {n['message'] for n in notes if n['annotation_level'] == 'notice'}
    required = {'Clean install, architecture, resources, installed launch, forced termination, relaunch and removal passed',
                'Installed trial identity and start survived relaunch',
                'Signed review license survived installer replacement and verified offline',
                f"Upgrade {PINS['version']} verified with retained preferences"}
    names = ['aarch64.dmg']
    if platform == 'windows':
        required.add('MSI install, launch and uninstall passed')
        names = ['x64-setup.exe', 'x64_en-US.msi']
    require(required <= messages, 'Incomplete install, removal, upgrade or licensing evidence.')
    for suffix in names:
        name = f'Offline Developer Toolbox_{version}_{suffix}'
        require(any(n['title'] == 'SHA-256' and re.fullmatch(re.escape(name) + ' [0-9a-f]{64}', n['message'])
                    for n in notes), f'Missing verified checksum for {name}.')
    metrics = {n['title']: json.loads(n['message']) for n in notes
               if n['title'] in ('Native performance', 'Browser performance')}
    native, browser = metrics['Native performance'], metrics['Browser performance']
    require(native['arch'] == ('AMD64' if platform == 'windows' else 'arm64')
            and not browser['external'] and browser['end']['workers'] == 0, 'Invalid platform or offline probe.')
    if extended:
        require(browser['end']['ms'] >= 1800000 and native.get('cycles', 0) > 0,
                'Require sustained browser and native evidence.')
        for step in steps:
            if step['name'] == 'Measure release WebView and process tree':
                require((datetime.fromisoformat(step['completed_at']) -
                         datetime.fromisoformat(step['started_at'])).total_seconds() >= 1800,
                        'Incomplete native sustained workload.')


def evidence(run_id, sha, version, event=None):
    require(str(run_id).isdigit(), 'Provide a numeric Desktop run ID.')
    path = f'actions/runs/{run_id}'
    run = api(path)
    require(run['head_sha'] == sha and run['head_repository']['full_name'] == REPO
            and run['status'] == 'completed' and run['conclusion'] == 'success'
            and run['path'] == '.github/workflows/desktop.yml'
            and run['workflow_id'] == api('actions/workflows/desktop.yml')['id'],
            'Require successful Desktop verification of the requested source SHA.')
    if event:
        require(run['event'] == event and run['head_branch'] == 'main',
                f'Require main Desktop {event} evidence on this SHA.')
    jobs = api(path + '/jobs?per_page=100')
    artifacts = api(path + '/artifacts?per_page=100')
    require(jobs['total_count'] == len(jobs['jobs']) == 2 and artifacts['total_count'] == 6,
            'Require both hosts and six unambiguous archives. Use a fresh full run.')
    for platform, target in TARGETS.items():
        matches = [j for j in jobs['jobs'] if target in j['name']]
        require(len(matches) == 1 and matches[0]['head_sha'] == sha,
                f'Missing {target} job on requested SHA.')
        job = matches[0]
        check_id = int(job['check_run_url'].split('/')[-1])
        notes = api(f'check-runs/{check_id}/annotations?per_page=100')
        verify_job(platform, job, artifacts['artifacts'], notes, version,
                   run['event'] in ('workflow_dispatch', 'schedule'))
        print(f"Verified {platform} checks, performance and downloaded installers in run {run_id}.")
        for note in notes:
            if note['annotation_level'] == 'warning':
                print('Review CI warning in job', job['id'])


def branch_policy(policy):
    checks = policy['required_status_checks']
    review = policy['required_pull_request_reviews']
    require(policy['enforce_admins']['enabled'] and review['required_approving_review_count'] >= 1
            and review['dismiss_stale_reviews'] and not any(review.get('bypass_pull_request_allowances', {}).values())
            and not policy.get('allow_force_pushes', {}).get('enabled')
            and not policy.get('allow_deletions', {}).get('enabled')
            and checks['strict'] and all(any(target in c['context'] and c['app_id'] == 15368
                                             for c in checks['checks']) for target in TARGETS.values()),
            'Enforce main protection for admins, fresh review and both strict GitHub Actions checks.')


def environment_policy(env, branches):
    reviewers = [r for r in env['protection_rules'] if r['type'] == 'required_reviewers']
    require(env['can_admins_bypass'] is False and len(reviewers) == 1
            and reviewers[0]['prevent_self_review'] and reviewers[0]['reviewers']
            and env['deployment_branch_policy']['custom_branch_policies']
            and branches['total_count'] == 1 and len(branches['branch_policies']) == 1
            and branches['branch_policies'][0]['name'] == 'main'
            and branches['branch_policies'][0]['type'] == 'branch',
            'Restrict release-signing to main with independent reviewers and no bypass.')


def protections():
    branch = api('branches/main')
    require(branch['protected'], 'Protect main before signing.')
    branch_policy(api('branches/main/protection'))
    path = 'environments/release-signing'
    environment_policy(api(path), api(path + '/deployment-branch-policies'))
    return branch['commit']['sha']


def identity(env, version, head):
    require(env.get('GITHUB_EVENT_NAME') == 'workflow_dispatch'
            and env.get('GITHUB_REPOSITORY') == REPO and env.get('GITHUB_REF') == 'refs/heads/main'
            and re.fullmatch('[a-f0-9]{40}', head) and env.get('GITHUB_SHA') == env.get('RELEASE_SHA') == head
            and env.get('RELEASE_VERSION') == version and env.get('RELEASE_TARGET') in TARGETS,
            'Manually dispatch the exact current main SHA, version and target.')


def authorize(env, version):
    head = command(['git', 'rev-parse', 'HEAD'], 'Check out the reviewed main SHA.')
    identity(env, version, head)
    command(['git', 'diff', '--quiet', 'HEAD', '--'], 'Tracked files changed after checkout. Restart from clean main.')
    require(api('')['private'] is True, 'Signing is blocked during public development.')
    require(protections() == head, 'Main advanced. Revalidate the new commit.')
    for platform in TARGETS:
        check_metadata(platform, api(f"actions/artifacts/{PINS[platform]['id']}"))
    for key, event in [('REGULAR_RUN', 'push'), ('EXTENDED_RUN', 'workflow_dispatch')]:
        latest = api(f'actions/workflows/desktop.yml/runs?branch=main&event={event}&head_sha={head}&per_page=1')
        require(latest['workflow_runs'] and str(latest['workflow_runs'][0]['id']) == env.get(key),
                f'Provide the latest main {event} Desktop run ID for this commit.')
        evidence(env[key], head, version, event)


def signing_config(env, approved):
    profile = env.get('TOOLBOX_LICENSE_PUBLIC', '')
    require(profile and hashlib.sha256(profile.encode()).hexdigest() == approved,
            'Review and pin the exact public production profile SHA-256 before signing.')
    require(env.get('SIGNING_CONFIGURED') == 'true', 'Missing protected platform signing credentials.')


def binary_gate(data, profile):
    require(profile and profile.encode() in data, 'Production licensing profile absent from release binary.')
    require(all(marker not in data for marker in (b'Native interface check passed', b'TOOLBOX_BENCH',
                                                b'crypto_fixture', b'license_fixture')),
            'Smoke or fixture code in release binary.')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=['development', 'evidence', 'protections', 'authorize', 'production', 'binary'])
    parser.add_argument('--run', type=int)
    args = parser.parse_args()
    require(__debug__, 'Use Python without optimization so all policy assertions execute.')
    version = read('package.json')['version']
    env = os.environ
    if args.mode == 'development':
        local('development', version)
    elif args.mode == 'protections':
        protections()
        print('Branch and deployment controls verified.')
    elif args.mode == 'evidence':
        head = command(['git', 'rev-parse', 'HEAD'], 'Cannot determine checkout.')
        evidence(args.run, head, version)
    else:
        source(version)
        authorize(env, version)
        if args.mode == 'authorize':
            return
        signing_config(env, read('scripts/production-policy.json')['profileSha256'])
        if args.mode == 'production':
            local('production', version)
            subprocess.run([shutil.which('pnpm') or 'pnpm', 'audit'], check=True)
            subprocess.run(['cargo', 'audit', '--file', 'src-tauri/Cargo.lock'], check=True)
        else:
            suffix = '.exe' if env['RELEASE_TARGET'] == 'windows' else ''
            binary_gate(Path('src-tauri/target/release/offline-developer-toolbox' + suffix).read_bytes(),
                        env['TOOLBOX_LICENSE_PUBLIC'])
        print(f'{args.mode} gate passed. Distribution still requires explicit approval.')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, TypeError, StopIteration, OSError, subprocess.SubprocessError) as exc:
        sys.exit(f'Readiness blocked ({type(exc).__name__}): {exc}')
