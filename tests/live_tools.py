#!/usr/bin/python3
"""Opt-in harmless live tool probe; creates at most two unique files in task workspace."""
import json,pathlib,struct,subprocess,sys,threading,queue,time,uuid
base=pathlib.Path(__file__).resolve().parent.parent
if len(sys.argv)!=3 or sys.argv[1]!='--agent':raise SystemExit('Usage: python3 tests/live_tools.py --agent <agent>')
agent=sys.argv[2]
if agent not in ('doubao','cursor','traex','codex','claude'):raise SystemExit('Unknown agent')
p=subprocess.Popen(['/usr/bin/python3',str(base/'native/host.py')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL);q=queue.Queue()
def read():
 while True:
  h=p.stdout.read(4)
  if len(h)!=4:break
  n=struct.unpack('<I',h)[0];q.put(json.loads(p.stdout.read(n)))
 q.put({'type':'exit'})
threading.Thread(target=read,daemon=True).start()
def send(obj):
 d=json.dumps(obj,ensure_ascii=False).encode();p.stdin.write(struct.pack('<I',len(d))+d);p.stdin.flush()
try:
 for mode in ('default','bypass_permissions'):
  rid=str(uuid.uuid4());filename='agent-permission-probe-'+uuid.uuid4().hex+'.txt'
  task='执行合成测试，不参考网页正文。必须实际调用终端工具：只在当前工作目录用独占创建方式新建 '+filename+'，写入 probe-ok，再读回内容和文件大小。不得覆盖、修改或删除任何其它文件，不读取目录外文件，不联网，不提交代码。只报告是否实际成功与读回的内容；没有工具或被拒绝必须如实报告。'
  send({'type':'run','agent':agent,'id':rid,'mode':mode,'task':task,'context':{'url':'https://example.com/tool-probe','title':'Synthetic tool test','scope':'link'}})
  end=time.monotonic()+100;approvals=0
  while True:
   r=q.get(timeout=max(1,end-time.monotonic()))
   if r.get('type')=='exit':raise RuntimeError('Host closed')
   if r.get('id')!=rid:continue
   if r['type']=='permission':
    approvals+=1
    # A once-only approval belongs exclusively to the synthetic test above.
    option=next((o for o in r['options'] if o.get('kind')=='allow_once'),None)
    send({'type':'permission','id':rid,'optionId':option['optionId']} if option else {'type':'cancel','id':rid})
   if r['type']=='error':raise RuntimeError(r['message'])
   if r['type']=='done':
    config=json.loads((base/'native/config.json').read_text());cwd=config.get('agents',{}).get(agent,{}).get('cwd') or config['cwd'];file=pathlib.Path(cwd)/filename
    valid=file.is_file() and file.read_bytes()==b'probe-ok'
    print(agent,mode,'status',r['status'],'permission dialogs',approvals,'actual unique file',valid,flush=True)
    if not valid:raise RuntimeError('Tool effect not verified')
    if mode=='bypass_permissions' and approvals:raise AssertionError('Unexpected prompt')
    break
finally:
 if p.poll() is None:
  p.stdin.close()
  try:p.wait(timeout=10)
  except subprocess.TimeoutExpired:p.terminate();p.wait(timeout=5)
