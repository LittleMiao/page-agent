#!/usr/bin/python3
"""Trusted local configuration, never accept CLI paths from web pages."""
import argparse,json,pathlib
from providers import discover,NAMES
BASE=pathlib.Path(__file__).resolve().parent
p=argparse.ArgumentParser(description='为网页助手配置本机 Agent；配置禁止上传或分享。')
p.add_argument('--agent',choices=list(NAMES),required=True)
p.add_argument('--cli',help='已安装 CLI 的绝对路径')
p.add_argument('--cwd',help='允许该 Agent 工作的已有目录绝对路径')
a=p.parse_args();path=BASE/'config.json'
if not path.exists():raise SystemExit('请先运行安装本机桥接.command')
config=json.loads(path.read_text());spec=config.setdefault('agents',{}).setdefault(a.agent,{})
if a.cli:spec['cli']=a.cli
if a.cwd:spec['cwd']=a.cwd
try:discover(a.agent,config)
except ValueError as e:raise SystemExit(str(e))
path.write_text(json.dumps(config,ensure_ascii=False,indent=2),encoding='utf-8');path.chmod(0o600)
print(NAMES[a.agent]+' 本机配置已保存；登录仍需在官方 CLI 中完成。完成或停止当前任务并新建会话后生效。配置文件不要提交或分享。')
