"""Configurable monthly standard-runner planning model. No account or network access."""
import argparse
import json
import math

# Successful PR 50624334673, sustained 50335880990. Seconds per job.
DEFAULTS = {
    'prs': 10, 'docs': 2, 'pushes': 4, 'scheduled': 4, 'candidates': 1,
    'regular_seconds': [1025, 810], 'extended_seconds': [4922, 4449], 'docs_seconds': [60, 60],
    'usd_per_minute': [0.010, 0.062], 'extra_minutes': [0, 0],
    'installer_bytes': [604950521, 5540453], 'checks_bytes': [4827758, 7100902],
    'performance_bytes': [2312, 2647], 'review_days': 14, 'baseline_days': 90,
    'checks_days': 14, 'performance_days': 90, 'month_days': 30, 'extra_gib_days': 0,
    'storage_usd_per_gib': 0.25, 'remaining_compute_usd': 0, 'remaining_storage_gib': 0,
}


def estimate(options, private=False):
    if not isinstance(options, dict) or options.keys() - DEFAULTS.keys():
        raise ValueError('Use only keys shown by --defaults.')
    cfg = DEFAULTS | options
    for key, default in DEFAULTS.items():
        value = cfg[key]
        if isinstance(default, list):
            if not isinstance(value, list) or len(value) != 2:
                raise ValueError(f'{key} requires [Windows, macOS].')
            values = value
        else:
            values = [value]
        if any(type(v) not in (int, float) or v < 0 or not math.isfinite(v) for v in values):
            raise ValueError(f'{key} requires finite nonnegative numbers.')
    if not cfg['month_days']:
        raise ValueError('month_days must be positive.')
    counts = {'regular': cfg['prs'] + cfg['pushes'], 'extended': cfg['scheduled'] + cfg['candidates'],
              'docs': cfg['docs']}
    minutes = list(cfg['extra_minutes'])
    pairs = {}
    for kind, count in counts.items():
        costs = [math.ceil(seconds / 60) for seconds in cfg[kind + '_seconds']]
        minutes = [a + b * count for a, b in zip(minutes, costs)]
        pairs[kind] = {'runs': count, 'minutes_per_pair': costs}
    gross = sum(a * b for a, b in zip(minutes, cfg['usd_per_minute']))
    all_runs = counts['regular'] + counts['extended']
    days = {
        'installer': ((cfg['prs'] + cfg['scheduled']) * cfg['review_days']
                      + (cfg['pushes'] + cfg['candidates']) * cfg['baseline_days']),
        'checks': all_runs * cfg['checks_days'], 'performance': all_runs * cfg['performance_days'],
    }
    storage = {k: v * sum(cfg[k + '_bytes']) / 2**30 for k, v in days.items()}
    average = (sum(storage.values()) + cfg['extra_gib_days']) / cfg['month_days']
    compute = gross if private else 0
    return {
        'scenario': 'estimated private' if private else 'estimated public',
        'units': 'Pairs are [Windows x64, macOS ARM64]. Steady state, not a billing report.',
        'assumptions': cfg, 'workflow_pairs': pairs, 'monthly_minutes': minutes,
        'artifact_gib_days': storage, 'average_storage_gib': round(average, 4),
        'compute_usd_before_allowance': round(compute, 4),
        'remaining_compute_usd_after': round(max(0, cfg['remaining_compute_usd'] - compute), 4),
        'compute_overage_usd': round(max(0, compute - cfg['remaining_compute_usd']), 4),
        'storage_above_remaining_gib': round(max(0, average - cfg['remaining_storage_gib']), 4),
        'storage_overage_usd_if_metered': round(max(0, average - cfg['remaining_storage_gib'])
                                                * cfg['storage_usd_per_gib'], 4),
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--private', action='store_true', help='Simulate private hosted compute.')
    parser.add_argument('--defaults', action='store_true', help='Print editable JSON defaults.')
    parser.add_argument('--config', type=argparse.FileType('r', encoding='utf8'), help='Partial JSON overrides.')
    args = parser.parse_args()
    try:
        print(json.dumps(DEFAULTS if args.defaults else
                         estimate(json.load(args.config) if args.config else {}, args.private), indent=2))
    except ValueError as exc:
        parser.error(str(exc))
