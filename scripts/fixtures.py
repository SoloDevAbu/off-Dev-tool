"""Read-only Actions access. Only the reviewed manifest authorizes an upgrade."""
import argparse
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

REPO = 'SoloDevAbu/off-Dev-tool'
TARGETS = {'windows': 'x86_64-pc-windows-msvc', 'macos': 'aarch64-apple-darwin'}
SUFFIX = {'windows': '.exe', 'macos': '.dmg'}
PINS = json.loads(Path(__file__).with_name('upgrade-fixtures.json').read_text())


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def api(path, output=None):
    # Never echo redirected artifact URLs or authorization headers.
    result = subprocess.run(['gh', 'api', f'repos/{REPO}/{path}'.rstrip('/')], timeout=300,
                            stdout=output or subprocess.PIPE, stderr=subprocess.DEVNULL)
    require(result.returncode == 0, f'Cannot read {path}. Check access, ID and retention.')
    if not output:
        return json.loads(result.stdout)


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def check_pin(platform, pins=PINS, now=None):
    pin = pins[platform]
    require(re.fullmatch('[a-f0-9]{40}', pins['source']) and pins['run'] > 0 and pin['id'] > 0
            and re.fullmatch(r'\d+\.\d+\.\d+', pins['version'])
            and all(re.fullmatch('[a-f0-9]{64}', pin[k]) for k in ('archive', 'payload')),
            'Invalid upgrade pin. Review scripts/upgrade-fixtures.json.')
    left = datetime.fromisoformat(pin['expires']) - (now or datetime.now(timezone.utc))
    require(left.total_seconds() > 0, f'{platform} fixture expired. Restore a reviewed fixture pair.')
    if left < timedelta(days=30):
        print(f"::warning::Renew {platform} upgrade fixture before {pin['expires']}", file=sys.stderr)


def check_metadata(platform, record, pins=PINS):
    check_pin(platform, pins)
    pin = pins[platform]
    run = record['workflow_run']
    require(record['id'] == pin['id'] and record['name'] == 'installer-' + TARGETS[platform]
            and record['expired'] is False and record['expires_at'] == pin['expires']
            and record['digest'] == 'sha256:' + pin['archive']
            and run['id'] == pins['run'] and run['head_sha'] == pins['source']
            and run['repository_id'] == run['head_repository_id'] == 1496547016,
            f'{platform} fixture metadata differs from reviewed source, expiry or digest.')


def extract(platform, archive, folder, pins=PINS):
    pin = pins[platform]
    require(digest(archive) == pin['archive'], 'Prior archive changed')
    dest = folder / ('previous' + SUFFIX[platform])
    with zipfile.ZipFile(archive) as z:
        members = [n for n in z.infolist() if n.filename.endswith(SUFFIX[platform])]
        require(len(members) == 1 and members[0].file_size <= 400_000_000,
                'Expected a single bounded upgrade installer')
        with z.open(members[0]) as src, dest.open('xb') as out:
            shutil.copyfileobj(src, out)
    require(digest(dest) == pin['payload'], 'Prior installer digest mismatch')
    return dest


def fetch(platform, archive, pins=PINS):
    path = f"actions/artifacts/{pins[platform]['id']}"
    check_metadata(platform, api(path), pins)
    with archive.open('xb') as out:
        api(path + '/zip', out)
    require(digest(archive) == pins[platform]['archive'], 'Prior archive changed')


def propose(run_id):
    run = api(f'actions/runs/{run_id}')
    require(run['event'] == 'workflow_dispatch' and run['head_branch'] == 'main'
            and run['path'] == '.github/workflows/renew.yml' and run['conclusion'] == 'success'
            and run['head_repository']['full_name'] == REPO, 'Require a successful main renewal run')
    pins = dict(PINS, source=run['head_sha'], run=run_id)
    artifacts = api(f'actions/runs/{run_id}/artifacts')['artifacts']
    for platform, target in TARGETS.items():
        record, = [a for a in artifacts if a['name'] == 'installer-' + target]
        pins[platform] = dict(PINS[platform], id=record['id'], expires=record['expires_at'],
                              archive=record['digest'].removeprefix('sha256:'))
        require(record['expires_at'] > PINS[platform]['expires'], 'Renewal did not extend retention')
        with tempfile.TemporaryDirectory() as temp:
            archive = Path(temp) / 'candidate.zip'
            fetch(platform, archive, pins)
            extract(platform, archive, Path(temp), pins)
    print(json.dumps(pins, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['fetch', 'renew', 'propose', 'check'])
    parser.add_argument('--platform', choices=TARGETS)
    parser.add_argument('--run', type=int)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    try:
        if args.action == 'check':
            for key in TARGETS:
                check_metadata(key, api(f"actions/artifacts/{PINS[key]['id']}"))
                print(key, 'fixture metadata verified, expires', PINS[key]['expires'])
        elif args.action == 'propose' and args.run:
            propose(args.run)
        elif args.action in ('renew', 'fetch') and args.platform and args.output:
            fetch(args.platform, args.output)
            if args.action == 'renew':
                Path('renewed').mkdir()
                extract(args.platform, args.output, Path('renewed'))
        else:
            parser.error('Supply --run for propose or --platform and --output for fetch/renew.')
    except (ValueError, KeyError, OSError, subprocess.TimeoutExpired, zipfile.BadZipFile) as exc:
        sys.exit(f'Fixture verification failed: {exc}')
