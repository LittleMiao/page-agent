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
from providers import discover, NAMES
folder.mkdir(parents=True,exist_ok=True)
launcher=BASE/'native/launcher.command'
if target.exists():
    old=json.loads(target.read_text())
    if old.get('path')!=str(launcher):raise SystemExit('已有不同路径的原生消息宿主，未覆盖。')
work=BASE/'网页任务';work.mkdir(exist_ok=True)
config_path=BASE/'native/config.json'
config=json.loads(config_path.read_text()) if config_path.exists() else {'cwd':str(work)}
config.setdefault('cwd',str(work))
config_path.write_text(json.dumps(config,ensure_ascii=False,indent=2),encoding='utf-8');config_path.chmod(0o600)
found=[]
for name in NAMES:
    try:discover(name,config);found.append(NAMES[name])
    except ValueError:pass
print('检测到 CLI（登录状态需发起任务验证）：'+('、'.join(found) or '暂无，请安装任一受支持 CLI'))
# Escape POSIX single quotes, preserving a path containing spaces or non-ASCII.
quoted="'"+str(BASE/'native/host.py').replace("'","'\"'\"'")+"'"
launcher.write_text('#!/bin/sh\nexec /usr/bin/python3 '+quoted+'\n',encoding='utf-8');launcher.chmod(0o700)
host={'name':NAME,'description':'Page Agent 原生桥接，仅本扩展可连接','path':str(launcher),'type':'stdio','allowed_origins':['chrome-extension://'+ext_id+'/']}
target.write_text(json.dumps(host,ensure_ascii=False,indent=2),encoding='utf-8');target.chmod(0o600)
print('本机桥接已注册（不启动网络服务）。')
print('扩展目录：'+str(BASE/'extension'))
print('Chrome 扩展 ID：'+ext_id)
