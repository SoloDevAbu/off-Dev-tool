"""Measure the release smoke binary and WebView processes on an isolated host."""
import json
import os
import platform
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from statistics import median

import psutil

binary = Path('src-tauri/target/release/offline-developer-toolbox')
if os.name == 'nt':
    binary = binary.with_suffix('.exe')
output = Path('test-results/performance')
output.mkdir(parents=True, exist_ok=True)


def snapshot(pid, existing):
    processes = {pid: psutil.Process(pid)}
    processes.update({p.pid: p for p in processes[pid].children(recursive=True)})
    # On Apple platforms WebKit runs as separate XPC services under launchd.
    if sys.platform == 'darwin':
        for p in psutil.process_iter(['name', 'exe']):
            if p.pid not in existing and 'WebKit' in str(p.info):
                processes[p.pid] = p
    cpu, rss, names = {}, 0, []
    for p in processes.values():
        try:
            with p.oneshot():
                t = p.cpu_times()
                cpu[p.pid] = t.user + t.system
                rss += p.memory_info().rss
                names.append(p.name())
        except psutil.NoSuchProcess:
            pass
    return time.monotonic(), cpu, rss / 2**20, names


def resources(pid, existing):
    start, before, _, _ = snapshot(pid, existing)
    readings = []
    for _ in range(4):
        time.sleep(1)
        end, after, rss, names = snapshot(pid, existing)
        readings.append(rss)
    cpu = sum(t - before.get(p, 0) for p, t in after.items())
    return dict(cpu=round(100 * cpu / (end - start), 2), rss=round(median(readings), 1), processes=names)


def launch(log, duration):
    existing = set(psutil.pids())
    start = time.time_ns() // 1000000
    with subprocess.Popen([binary], env=dict(os.environ, TOOLBOX_BENCH=str(log), NATIVE_SOAK_SECONDS=str(duration))) as app:
        def events():
            return log.read_text().splitlines() if log.exists() else []

        def until(choices):
            deadline = time.monotonic() + 40
            while time.monotonic() < deadline and app.poll() is None:
                for line in events():
                    if line.endswith(choices):
                        return line
                time.sleep(0.05)
            raise RuntimeError(f'Expected {choices}, got {events()}')

        try:
            elapsed = int(until(' home').split()[0]) - start
            time.sleep(1.5)
            initial = resources(app.pid, existing)
            # WebKit can still be warming up in the first observation window.
            time.sleep(4.5)
            idle = resources(app.pid, existing)
            minimized = None
            if until((' minimized', ' unsupported')).endswith(' minimized'):
                minimized = resources(app.pid, existing)
            history = []
            if duration:
                until(' stress')
                start = time.monotonic()
                while app.poll() is None and time.monotonic() - start < duration:
                    try:
                        reading = resources(app.pid, existing)
                    except psutil.NoSuchProcess:
                        break
                    history.append(dict(seconds=round(time.monotonic()-start), **reading))
                    try:
                        app.wait(timeout=6)
                    except subprocess.TimeoutExpired:
                        pass
            if app.wait(timeout=60):
                raise RuntimeError(f'WebView probe failed: {events()}')
            samples = json.loads(events()[-1].split(' ', 1)[1])
            assert len(samples['switch']) >= 41
            return dict(startup=elapsed, initial=initial, idle=idle, minimized=minimized, history=history, **samples)
        finally:
            if app.poll() is None:
                app.kill()


def benchmark():
    runs = []
    with tempfile.TemporaryDirectory() as tmp:
        count = max(2, int(os.getenv('BENCH_RUNS', '4')))
        for i in range(count):
            duration = int(os.getenv('SOAK_SECONDS', '0')) if i == count - 1 else 0
            runs.append(launch(Path(tmp) / f'{i}.txt', duration))
            print('Launch', i + 1, runs[-1]['startup'], 'ms', flush=True)
    summary = dict(host=platform.system(), arch=platform.machine(), os_release=platform.release(),
                   image=os.getenv('ImageOS', 'local'), first=runs[0]['startup'],
                   warm=median(r['startup'] for r in runs[1:]), binary=binary.stat().st_size)
    for key in ('initial', 'idle', 'minimized'):
        for metric in ('cpu', 'rss'):
            values = [r[key][metric] for r in runs if r[key]]
            summary[key + '_' + metric] = median(values) if values else None
    for key in ('search', 'type', 'switch', 'load'):
        values = sorted(v for r in runs for v in r[key])
        summary[key] = median(values)
        summary[key + '_p95'] = values[int(0.95 * len(values))]
    summary['tree'] = runs[-1]['idle']['processes']
    if runs[-1]['history']:
        summary['cycles'] = runs[-1]['cycles']
        summary['stress_peak_rss'] = max(s['rss'] for s in runs[-1]['history'])
    (output / 'native.json').write_text(json.dumps(dict(summary=summary, runs=runs), indent=2))
    print('::notice title=Native performance::' + json.dumps(summary))


if __name__ == '__main__':
    benchmark()
