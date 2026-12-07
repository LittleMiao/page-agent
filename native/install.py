#!/usr/bin/python3
import base64, hashlib, json, os, pathlib, shutil, sys
BASE=pathlib.Path(__file__).resolve().parent.parent
NAME='local.doubao.page_assistant'
manifest=json.loads((BASE/'extension/manifest.json').read_text())
digest=hashlib.sha256(base64.b64decode(manifest['key'])).hexdigest()[:32]
ext_id=''.join(chr(ord('a')+int(c,16)) for c in digest)
folder=pathlib.Path.home()/'Library/Application Support/Google/Chrome/NativeMessagingHosts'
target=folder/(NAME+'.json')
if '--uninstall' in sys.argv:
    if target.exists():
        old=json.loads(target.read_text())
        if old.get('path')!=str(BASE/'native/launcher.command'):raise SystemExit('发现另一个工程的宿主，未修改。')
        target.unlink()
    print('已移除本扩展原生消息注册。扩展可在 Chrome 扩展管理页移除。')
    raise SystemExit()
cli=shutil.which('doubao',path='/opt/homebrew/bin:/usr/local/bin:'+os.environ.get('PATH',''))
if not cli:raise SystemExit('未找到 doubao CLI，请安装并登录后重试。')
folder.mkdir(parents=True,exist_ok=True)
launcher=BASE/'native/launcher.command'
if target.exists():
    old=json.loads(target.read_text())
    if old.get('path')!=str(launcher):raise SystemExit('已有不同路径的原生消息宿主，未覆盖。')
work=BASE/'网页任务';work.mkdir(exist_ok=True)
config={'cli':cli,'cwd':str(work)}
(BASE/'native/config.json').write_text(json.dumps(config,ensure_ascii=False,indent=2),encoding='utf-8')
# Escape POSIX single quotes, preserving a path containing spaces or non-ASCII.
quoted="'"+str(BASE/'native/host.py').replace("'","'\"'\"'")+"'"
launcher.write_text('#!/bin/sh\nexec /usr/bin/python3 '+quoted+'\n',encoding='utf-8');launcher.chmod(0o700)
host={'name':NAME,'description':'豆包网页助手原生桥接，仅本扩展可连接','path':str(launcher),'type':'stdio','allowed_origins':['chrome-extension://'+ext_id+'/']}
target.write_text(json.dumps(host,ensure_ascii=False,indent=2),encoding='utf-8');target.chmod(0o600)
print('本机桥接已注册（不启动网络服务）。')
print('扩展目录：'+str(BASE/'extension'))
print('Chrome 扩展 ID：'+ext_id)
