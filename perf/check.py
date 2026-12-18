"""Check immutable reviewed budgets, never train thresholds in CI."""
import json
import sys
from pathlib import Path
from statistics import median

budgets = json.loads(Path(__file__).with_name('budgets.json').read_text())


def steady_memory(history):
    # An exiting parent alone can hide retained WebView memory.
    return [row['rss'] for row in history if row['seconds'] >= 300
            and ('processes' not in row or len(row['processes']) >= 2)]


def evaluate(browser, native, installer):
    host = budgets['hosts'][native['summary']['host']]
    failures, warnings = [], []
    for name in ('entryBytes', 'totalBytes'):
        if browser[name] > budgets[name]:
            failures.append(f"{name} {browser[name]} exceeds {budgets[name]}")
    if installer is not None and installer > host['installerBytes']:
        failures.append(f"Installer {installer} exceeds {host['installerBytes']} bytes")
    if browser['external'] or any(row['workers'] for row in browser['history']):
        failures.append('External requests or workers left on Home')
    if len(native['summary']['tree']) < 2:
        warnings.append('WebView children not observed. Do not compare process totals.')
    runs = native['runs']
    if len(runs) < 4:
        failures.append('Need a first launch and at least three warm launches')
    if runs[0]['startup'] > host['first']:
        warnings.append(f"First launch {runs[0]['startup']} ms exceeds {host['first']} ms")
    samples = {'warm': [r['startup'] for r in runs[1:]]}
    for name in ('search', 'type', 'switch'):
        samples[name] = [median(r[name]) for r in runs]
    for key, field in [('idle', 'cpu'), ('idle', 'rss'), ('minimized', 'cpu')]:
        samples[key + '_' + field] = [r[key][field] for r in runs if r[key]]
    for name, values in samples.items():
        if not values or name not in host:
            continue
        limit = host[name]
        # Ignore isolated scheduling delays. Require a material overrun on
        # three separate launches as well as the overall median.
        noisy = limit * 1.35
        confirmed = median(values) > noisy and sum(v > noisy for v in values) >= 3
        if median(values) > limit:
            messages = failures if confirmed and host['stable'] else warnings
            messages.append(f"{name} median {median(values):.2f} exceeds {limit}")
    history = runs[-1].get('history', [])
    if len(history) > 40:
        steady = steady_memory(history)
        if len(steady) > 10 and min(steady[-5:]) > max(steady[:5]) + 64:
            warnings.append('Sustained process-tree RSS growth above 64 MiB after warmup')
    return failures, warnings


if __name__ == '__main__':
    folder = Path('test-results/performance')
    installer = folder / 'installer-bytes.txt'
    browser = json.loads((folder / 'browser.json').read_text())
    native = json.loads((folder / 'native.json').read_text())
    failures, warnings = evaluate(browser, native, int(installer.read_text()) if installer.exists() else None)
    steady = steady_memory(native['runs'][-1].get('history', []))
    heaps = [row['heap'] for row in browser['history'] if row['ms'] > 300000]
    if steady and heaps:
        print('::notice title=After five minutes through end::' + json.dumps({
            'rssMiB': [steady[0], steady[-1]], 'heapBytes': [heaps[0], heaps[-1]],
            'completeTreeSamples': len(steady),
        }))
    (folder / 'assessment.json').write_text(json.dumps(dict(failures=failures, warnings=warnings), indent=2))
    for message in warnings:
        print('::warning title=Performance observation::' + message)
    for message in failures:
        print('::error title=Performance regression::' + message)
    sys.exit(bool(failures))
