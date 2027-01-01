"""Make the desktop app. Works on a Mac, Linux or Windows; nothing here needs Xcode.

    python3 app/pack.py mac ZIPS OUT        ZIPS holds electron-v45.8.3-darwin-arm64.zip (checked against the published sum)

Needs @electron/packager (npm) and, for the Mac, rcodesign (cargo install apple-codesign --locked).
The Mac app is signed ad hoc, which Apple silicon insists on. That is not Apple's approval: see docs/desktop.md.
"""
from pathlib import Path
import hashlib, shutil, subprocess, sys, tempfile
VERSION = '45.8.3'
SUMS = {'darwin-arm64': '84f1ec67f762bcdefc201c230cbbf289259e9e095ff7327094f6a3c9776a9cb2'}
root = Path(__file__).resolve().parents[1]
assert sys.argv[1] == 'mac', 'only the Mac so far'
zips, out = Path(sys.argv[2]).resolve(), Path(sys.argv[3]).resolve()
z = zips / f'electron-v{VERSION}-darwin-arm64.zip'
assert hashlib.sha256(z.read_bytes()).hexdigest() == SUMS['darwin-arm64'], 'that is not the published Electron'
with tempfile.TemporaryDirectory() as tmp:
    for f in ('main.js', 'preload.js', 'saves.js', 'package.json'): shutil.copy(root / 'app' / f, tmp)
    shutil.copy(root / 'web/Restaurant3D.html', tmp)
    subprocess.run(['npx', '--no-install', 'electron-packager', tmp, 'The Pass', '--platform=darwin', '--arch=arm64', f'--electron-version={VERSION}', f'--electron-zip-dir={zips}',
                    '--app-bundle-id=com.spectorbrothers.thepass', '--app-category-type=public.app-category.simulation-games', f'--icon={root}/app/icon.icns', '--asar', '--overwrite', f'--out={out}'], check=True)
made = out / 'The Pass-darwin-arm64'
for f in ('LICENSE', 'LICENSES.chromium.html'): shutil.copy(made / f, made / 'The Pass.app/Contents/Resources')      # they must travel with the app
subprocess.run(['rcodesign', 'sign', str(made / 'The Pass.app')], check=True, stderr=subprocess.DEVNULL)
done = out / 'The Pass for Mac.zip'; done.unlink(missing_ok=True)
subprocess.run(['zip', '-qry9', str(done), 'The Pass.app'], cwd=made, check=True)      # -y keeps the links inside the app, or its signature breaks
print(done, f'{done.stat().st_size / 1e6:.0f} MB')
