"""Exercise downloaded production packages on disposable, native Actions hosts."""
import hashlib
import json
import os
from pathlib import Path
import platform
import plistlib
import shutil
import struct
import subprocess
import tempfile
import time
import traceback
import zipfile


def run(*cmd):
    subprocess.run(list(map(str,cmd)), check=True, timeout=300)


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def verify_manifest(folder):
    for line in (folder/'SHA256SUMS').read_text().splitlines():
        expected, name = line.split('  ', 1)
        if Path(name).name != name or digest(folder/name) != expected:
            raise ValueError('Package digest mismatch')
        print('::notice title=SHA-256::'+name+' '+expected)


def previous(folder):
    archive = Path(os.environ['RUNNER_TEMP'])/'phase8.zip'
    if not archive.exists():
        print('::warning::Upgrade blocked. Prior build archive unavailable.')
        return None
    # Pin the complete Actions zip, not an untrusted executable filename.
    expected = ('1bf3d0734f02a61cd538aba50f551665bd62f0921cd85fb2338b09e855d3a62b' if windows
                else '6e853306aa722a0eae9ced2687c42d236e7b0d5dd0872ed878df576894a8ae09')
    assert digest(archive)==expected, 'Prior archive changed'
    with zipfile.ZipFile(archive) as z:
        member, = [n for n in z.namelist() if n.endswith('.exe' if windows else '.dmg')]
        dest = folder/('previous.exe' if windows else 'previous.dmg')
        with dest.open('wb') as out, z.open(member) as source:
            shutil.copyfileobj(source,out)
    return dest


def launch(exe):
    proc = subprocess.Popen([exe], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(6)
        assert proc.poll() is None, 'Installed application exited unexpectedly'
        if windows:
            run('powershell','-NoProfile','-Command',
                f'if ((Get-Process -Id {proc.pid}).MainWindowHandle -eq 0) {{exit 1}}')
    finally:
        if proc.poll() is None:
            proc.kill()  # Deliberate interruption. Next launch must still work.
        proc.wait(timeout=20)
        time.sleep(2)


def mac_install(image, folder):
    volume = folder/'image'
    run('hdiutil','attach','-readonly','-nobrowse','-mountpoint',volume,image)
    try:
        source = volume/(name+'.app')
        dest = folder/source.name
        if dest.exists():
            dest.rename(folder/'previous.app')
        run('ditto',source,dest)
    finally:
        run('hdiutil','detach',volume)
    return dest


def check_installed(root, current=True):
    if windows:
        exe = root/'offline-developer-toolbox.exe'
        data = exe.read_bytes()
        offset = struct.unpack_from('<I',data,60)[0]
        assert data[offset:offset+6]==b'PE\0\0\x64\x86', 'Expected AMD64'
        if current:
            run('powershell','-NoProfile','-Command',
                f"""if (-not (Get-Item -LiteralPath '{exe}').VersionInfo.ProductVersion.StartsWith('{version}')) {{exit 1}}""")
    else:
        info = plistlib.loads((root/'Contents/Info.plist').read_bytes())
        assert info['CFBundleIdentifier']==identifier
        if current:
            assert info['CFBundleShortVersionString']==version
        exe = root/'Contents/MacOS'/info['CFBundleExecutable']
        run('lipo',exe,'-verify_arch','arm64')
        data=exe.read_bytes()
    if current:
        for notice in ['THIRD_PARTY_NOTICES.txt','THIRD_PARTY_NOTICES.md','SBOM.cdx.json']:
            assert any(digest(f)==digest(Path(notice)) for f in root.rglob(notice)),notice
        for marker in [b'Native interface check passed',b'TOOLBOX_BENCH',b'crypto_fixture', b'license_fixture']:
            assert marker not in data, 'Smoke instrumentation in production'
    launch(exe)
    return exe


def uninstall(folder):
    if windows:
        run(folder/'uninstall.exe','/S')
        for _ in range(40):
            if not (folder/'offline-developer-toolbox.exe').exists():
                break
            time.sleep(.5)
        assert not (folder/'offline-developer-toolbox.exe').exists()
    else:
        # Both upgrade and clean-install checks remove an app with the
        # same name. Give each removal a fresh, disposable trash directory.
        with tempfile.TemporaryDirectory(dir=folder.parent) as trash:
            folder.rename(Path(trash) / folder.name)
            assert not folder.exists()


def verify_msi(msi, folder):
    # WiX looks up the previous NSIS location via AppSearch. Uninstalling
    # without deleting user data can intentionally retain that path.
    exe = folder/'offline-developer-toolbox.exe'
    assert not exe.exists(), 'NSIS binary still installed before MSI test'
    run('msiexec.exe','/i',msi.resolve(),'/qn','/norestart','INSTALLDIR='+str(folder))
    try:
        check_installed(folder)
    finally:
        run('msiexec.exe','/x',msi.resolve(),'/qn','/norestart')
    assert not exe.exists(), 'MSI binary left behind'


def profile_license(directory, code=None):
    fixture=Path('src-tauri/target/debug/examples/license_fixture')
    if windows:
        fixture=fixture.with_suffix('.exe')
    response=subprocess.check_output([fixture.resolve(), directory],
        input=json.dumps({'now':int(time.time()), 'code':code}).encode(),timeout=10)
    return json.loads(response)['Ok']


def lifecycle(root):
    old = previous(root)
    current, = Path('downloaded').rglob('*.exe' if windows else '*.dmg')
    folder = root/'install'
    assert not prefs.exists() and not prefs.with_name('license-development.json').exists(), 'Refusing to modify an existing profile'
    def install(package):
        if windows:
            run(package,'/S','/D='+str(folder))
            return folder
        return mac_install(package,root)
    if old:
        check_installed(install(old), False)
        prefs.parent.mkdir(parents=True,exist_ok=True)
        prefs.write_text(json.dumps({'toolbox.preferences':{'theme':'light','favorites':['json'],'ratio':55}}))
        # 1.5.1 predates licensing. Seed a synthetic signed profile to
        # check that installer replacement preserves an existing grant.
        device=profile_license(prefs.parent)['device']
        code=subprocess.check_output(['node','scripts/issue-review.mjs',device],timeout=15,text=True)
        assert profile_license(prefs.parent,code)['state']=='active'
        app=install(current)
        check_installed(app)
        after=profile_license(prefs.parent)
        assert after['device']==device and after['state']=='active' and after['plan']=='lifetime'
        print('::notice::Signed review license survived installer replacement and verified offline')
        saved=json.loads(prefs.read_text())['toolbox.preferences']
        assert (saved['theme'],saved['favorites'],saved['ratio'])==('light',['json'],55)
        print('::notice::Upgrade 1.5.1 verified with retained preferences')
        uninstall(app)
        activation=prefs.with_name('license-development.json')
        if activation.exists():
            activation.rename(activation.with_name('upgrade-license-test.json'))
        if prefs.exists():
            prefs.rename(prefs.with_name('upgrade-test.json'))
    app=install(current)
    exe=check_installed(app)
    # Exercise the release build with no test IPC. The disposable runner owns
    # this empty profile, including the trial created on its first launch.
    license_path=prefs.with_name('license-development.json')
    trial=json.loads(license_path.read_text())
    assert trial['version']==1 and len(trial['device'])==32 and trial['grant'] is None
    launch(exe)
    reopened=json.loads(license_path.read_text())
    assert (trial['device'],trial['started'])==(reopened['device'],reopened['started'])
    print('::notice::Installed trial identity and start survived relaunch')
    uninstall(app)
    print('::notice::Clean install, architecture, resources, installed launch, forced termination, relaunch and removal passed')
    if windows:
        msi,=Path('downloaded').rglob('*.msi')
        verify_msi(msi, folder)
        print('::notice::MSI install, launch and uninstall passed')
    if not old:
        raise RuntimeError('Missing pinned installer. Upgrade verification required.')


if __name__=='__main__':
    if os.getenv('GITHUB_ACTIONS')!='true' or not __debug__:
        raise RuntimeError('Use a disposable GitHub runner with assertions enabled')
    windows = platform.system()=='Windows'
    assert windows or platform.system()=='Darwin'
    config=json.loads(Path('src-tauri/tauri.conf.json').read_text())
    name,version,identifier=config['productName'],config['version'],config['identifier']
    home=Path(os.environ['APPDATA']) if windows else Path.home()/'Library/Application Support'
    prefs=home/identifier/'preferences.json'
    try:
        verify_manifest(Path('downloaded'))
        with tempfile.TemporaryDirectory() as tmp:
            lifecycle(Path(tmp))
    except Exception as error:
        # Keep the failing step visible in Checks without logging arguments,
        # paths or free-form exception text to the annotation.
        frames = traceback.extract_tb(error.__traceback__)
        site = next(f for f in reversed(frames) if Path(f.filename).name == Path(__file__).name)
        print(f'::error file=scripts/verify-package.py,line={site.lineno}::'
              f'{site.name} failed with {type(error).__name__} at line {site.lineno}')
        raise
