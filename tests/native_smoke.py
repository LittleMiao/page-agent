#!/usr/bin/python3
"""Real read-only multi-turn test; never uses production data."""
import json,pathlib,struct,subprocess,sys,threading,queue,time
base=pathlib.Path(__file__).resolve().parent.parent
AGENT=sys.argv[sys.argv.index('--agent')+1] if '--agent' in sys.argv else 'doubao'

def connect():
 p=subprocess.Popen(['/usr/bin/python3',str(base/'native/host.py')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 q=queue.Queue()
 def read():
  while True:
   h=p.stdout.read(4)
   if len(h)!=4:break
   n=struct.unpack('<I',h)[0];q.put(json.loads(p.stdout.read(n)))
  q.put({'type':'exit'})
 threading.Thread(target=read,daemon=True).start();return p,q

def send(p,obj):
 d=json.dumps(obj,ensure_ascii=False).encode();p.stdin.write(struct.pack('<I',len(d))+d);p.stdin.flush()

def wait_turn(p,q,rid,task,session=None,mode='default'):
 send(p,{'type':'run','agent':AGENT,'id':rid,'task':task,'mode':mode,'sessionId':session,'context':{'url':'https://example.com/extension-smoke-test','title':'Read-only test','scope':'smart','text':'Dummy test fixture only'}})
 sid=session;end=time.monotonic()+100
 while time.monotonic()<end:
  obj=q.get(timeout=max(1,end-time.monotonic()))
  if obj.get('type')=='exit':raise RuntimeError('Native host exited')
  if obj.get('id')!=rid:continue
  if obj['type']=='status':print(AGENT,obj.get('status'),flush=True)
  if obj['type']=='session':sid=obj['sessionId']
  if obj['type']=='permission':
   reject=next((o for o in obj['options'] if o.get('kind','').startswith('reject')),None)
   if reject:send(p,{'type':'permission','id':rid,'optionId':reject['optionId']})
   else:send(p,{'type':'cancel','id':rid})
  if obj['type']=='done':
   assert obj['status']=='completed','Turn not completed: '+str(obj.get('status'))
   print('Completed',rid,'reply:',obj.get('text',''),flush=True);return sid,obj.get('text','')
  if obj['type'] in ('exit','error'):raise RuntimeError(obj.get('message','Native host closed'))
 raise TimeoutError('No completion in 100 seconds')

def close(p):
 if p.poll() is None:
  p.stdin.close()
  try:p.wait(timeout=8)
  except subprocess.TimeoutExpired:p.terminate()

p,q=connect()
try:
 send(p,{'type':'ping'});assert q.get(timeout=10)['type']=='pong'
 if '--live' not in sys.argv:print('PASS native framing');sys.exit(0)
 sid,reply=wait_turn(p,q,'turn-one','这是只读测试。记住测试口令 blue-orbit-731，只回复“已记住”。不调用工具，不读文件、不修改数据。')
 assert sid
 same,reply=wait_turn(p,q,'turn-two','只回复我上一轮让你记住的测试口令。不调用工具。',mode='bypass_permissions')
 assert 'blue-orbit-731' in reply and same==sid
 close(p);p,q=connect()
 loaded,reply=wait_turn(p,q,'turn-three','继续之前会话，只回复记住的测试口令。不调用工具。',session=sid,mode='default')
 assert loaded==sid and 'blue-orbit-731' in reply
 print('PASS actual multi-turn same-session + mode switch + reconnect/load continuation (session IDs not printed)')
finally:close(p)
