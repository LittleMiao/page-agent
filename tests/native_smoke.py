#!/usr/bin/python3
"""Actual native bridge smoke test. Never invokes a task with write operations."""
import json,pathlib,struct,subprocess,sys,threading,queue,time
base=pathlib.Path(__file__).resolve().parent.parent
p=subprocess.Popen(['/usr/bin/python3',str(base/'native/host.py')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
def send(obj):
 d=json.dumps(obj,ensure_ascii=False).encode();p.stdin.write(struct.pack('<I',len(d))+d);p.stdin.flush()
q=queue.Queue()
def read():
 while True:
  h=p.stdout.read(4)
  if len(h)!=4:break
  n=struct.unpack('<I',h)[0];q.put(json.loads(p.stdout.read(n)))
 q.put({'type':'exit'})
threading.Thread(target=read,daemon=True).start()
send({'type':'ping'})
assert q.get(timeout=10)['type']=='pong'
if '--live' not in sys.argv:
 p.stdin.close();p.wait(timeout=10);print('PASS native framing and host launch');sys.exit(0)
send({'type':'run','id':'smoke-test','task':'这是网页扩展的只读链路自测。只回复“网页助手已连接”，不要调用工具，不读文件，不修改任何数据。','context':{'url':'https://example.com/extension-smoke-test','title':'浏览器扩展只读链路自测','text':'此页面只有模拟的测试标题，没有生产数据。'}})
end=time.monotonic()+100
try:
 while time.monotonic()<end:
  obj=q.get(timeout=max(1,end-time.monotonic()))
  print(json.dumps(obj,ensure_ascii=False),flush=True)
  if obj['type']=='permission':
   opts=obj['options'];reject=next((o for o in opts if o.get('kind','').startswith('reject')),None)
   if reject:send({'type':'permission','id':'smoke-test','optionId':reject['optionId']})
   else:send({'type':'cancel','id':'smoke-test'})
  if obj['type']=='done':
   assert obj['status']=='completed' and '网页助手已连接' in obj.get('text','');print('PASS actual Doubao task');break
  if obj['type'] in ('exit','error'):raise RuntimeError(obj)
 else:raise TimeoutError('No completion within 100 seconds')
finally:
 if p.poll() is None:
  send({'type':'cancel','id':'smoke-test'});p.stdin.close()
  try:p.wait(timeout=8)
  except subprocess.TimeoutExpired:p.terminate()
