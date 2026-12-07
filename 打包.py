#!/usr/bin/python3
"""Rebuild a portable bundle from an explicit source allowlist; never collect local runtime data."""
import pathlib, zipfile
base=pathlib.Path(__file__).resolve().parent
out=base.parent/'Page Agent.zip'
roots=['README.md','使用说明.md','SECURITY.md','LICENSE','.gitignore','打包.py',
       '安装本机桥接.command','卸载本机桥接.command',
       'native/host.py','native/install.py','native/providers.py','native/configure.py','tests/providers_unit.py','tests/live_tools.py','tests/live_cancel.py','tests/package.json','tests/package-lock.json',
       'tests/content.test.cjs','tests/background.test.cjs','tests/keybindings.test.cjs','tests/widget.test.cjs','tests/native_smoke.py','tests/native_unit.py']
files=[base/name for name in roots]
files += [p for p in (base/'extension').rglob('*') if p.is_file() and not p.name.startswith('.')]
for p in files:
    if not p.is_file() or p.is_symlink():raise ValueError('Missing or symlinked source: '+str(p.relative_to(base)))
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
    for p in sorted(files):
        name=(pathlib.Path('Page Agent')/p.relative_to(base)).as_posix()
        info=zipfile.ZipInfo(name,date_time=(2020,1,1,0,0,0))
        info.compress_type=zipfile.ZIP_DEFLATED
        info.external_attr=(0o100755 if p.suffix=='.command' else 0o100644)<<16
        z.writestr(info,p.read_bytes())
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None
    assert len(z.namelist())==len(files)
    assert not any('node_modules' in n or 'config.json' in n or 'launcher.command' in n or '/.git/' in n for n in z.namelist())
print(str(out));print('Archive verified:',len(files),'files;',out.stat().st_size,'bytes')
