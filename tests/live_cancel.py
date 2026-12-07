#!/usr/bin/python3
"""Opt-in live cancellation probe; no tools, files, network tasks or business data."""
import json,pathlib,struct,subprocess,sys,threading,queue,time
base=pathlib.Path(__file__).resolve().parent.parent
if len(sys.argv)!=3 or sys.argv[1]!='--agent' or sys.argv[2] not in ('doubao','codex','cursor','traex','claude'):
 raise SystemExit('Usage: python3 tests/live_cancel.py --agent <agent>')
agent=sys.argv[2];p=subprocess.Popen(['/usr/bin/python3',str(base/'native/host.py')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL);q=queue.Queue()
def read():
 while True:
  h=p.stdout.read(4)
  if len(h)!=4:break
  n=struct.unpack('<I',h)[0];q.put(json.loads(p.stdout.read(n)))
 q.put({'type':'exit'})
threading.Thread(target=read,daemon=True).start()
def send(obj):
 data=json.dumps(obj,ensure_ascii=False).encode();p.stdin.write(struct.pack('<I',len(data))+data);p.stdin.flush()
context={'url':'https://example.com/cancel-probe','title':'Synthetic cancellation test','scope':'link'}
try:
 send({'type':'run','agent':agent,'id':'cancel-probe','task':'这是纯文字取消测试。不要调用任何工具，不读写文件。请按编号逐行输出 500 行，每行仅写 synthetic-test。','mode':'default','context':context})
 sid=None;cancelled=False;end=time.monotonic()+90
 while time.monotonic()<end:
  r=q.get(timeout=max(1,end-time.monotonic()))
  if r.get('type')=='exit':raise RuntimeError('Host closed')
  if r.get('type')=='error':raise RuntimeError(r.get('message'))
  if r.get('type')=='session':sid=r['sessionId']
  if r.get('type')=='status' and r.get('status')=='running' and not cancelled:
   send({'type':'cancel','id':'cancel-probe'});cancelled=True
  if r.get('type')=='done':
   assert cancelled and r['status']=='cancelled','Cancellation not acknowledged'
   assert '超时' not in r.get('text',''),'Cancellation timed out rather than protocol completion'
   print(agent,'PASS protocol cancellation acknowledged',flush=True);break
 else:raise TimeoutError('Cancellation not completed')
 send({'type':'run','agent':agent,'id':'after-cancel','sessionId':sid,'mode':'default','task':'只回复 resume-ok，不调用工具。','context':context})
 end=time.monotonic()+90
 while time.monotonic()<end:
  r=q.get(timeout=max(1,end-time.monotonic()))
  if r.get('type')=='exit':raise RuntimeError('Host closed')
  if r.get('type')=='error':raise RuntimeError(r.get('message'))
  if r.get('type')=='session':assert r['sessionId']==sid,'Session changed after cancel'
  if r.get('type')=='done':
   assert r['status']=='completed' and 'resume-ok' in r.get('text',''),'Followup failed'
   print(agent,'PASS followup in same session after cancel',flush=True);break
 else:raise TimeoutError('No followup result')
finally:
 if p.poll() is None:
  p.stdin.close()
  try:p.wait(timeout=10)
  except subprocess.TimeoutExpired:p.terminate();p.wait(timeout=5)
