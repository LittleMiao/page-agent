#!/usr/bin/python3
"""Offline ACP protocol tests using a deterministic fake agent; no accounts or filesystem writes."""
import importlib.util,json,pathlib,unittest,sys
base=pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0,str(base/'native'))
spec=importlib.util.spec_from_file_location('bridge',base/'native/host.py')
bridge=importlib.util.module_from_spec(spec);spec.loader.exec_module(bridge)

class ProtocolTests(unittest.TestCase):
 def scenario(self,mode,action='allow'):
  records=[];events=[];pending_permission=None;current_q=None
  class Config:
   def read_text(self):return json.dumps({'cli':'dummy','cwd':'dummy'})
  class FakeAgent:
   def __init__(self,config,q):
    nonlocal current_q
    current_q=q;self.counter=0
   def send(self,method,params,request=True):
    nonlocal pending_permission
    self.counter+=1;i=self.counter;records.append((method,params))
    if method=='initialize':result={'agentCapabilities':{'loadSession':True}}
    elif method=='session/new':result={'sessionId':'dummy-session','modes':{'availableModes':[{'id':'default'},{'id':'bypass_permissions'}]}}
    elif method=='session/set_mode':result={}
    elif method=='session/prompt':
     pending_permission=i
     current_q.put(('acp',{'jsonrpc':'2.0','id':900,'method':'session/request_permission','params':{'options':[{'optionId':'allow','kind':'allow_once'},{'optionId':'reject','kind':'reject_once'}],'toolCall':{'title':'Dummy operation'}}}));return i
    elif method=='session/cancel':return i
    else:raise AssertionError(method)
    current_q.put(('acp',{'jsonrpc':'2.0','id':i,'result':result}));return i
   def write(self,obj):
    records.append(('permission_response',obj))
    current_q.put(('acp',{'id':pending_permission,'result':{'stopReason':'end_turn'}}))
   def stop(self):records.append(('stop',{}))
  def feed(q):q.put(('input',{'type':'run','id':'dummy-job','task':'Dummy task','mode':mode,'context':{'url':'https://example.com','title':'test'}}))
  def output(obj):
   events.append(obj)
   if obj['type']=='permission':current_q.put(('input',{'type':'cancel' if action=='cancel' else 'permission','id':'dummy-job','optionId':'allow'}))
   if obj['type'] in ('done','error'):current_q.put(('eof',None))
  saved=(bridge.CONFIG,bridge.Agent,bridge.inbound,bridge.emit,bridge.discover)
  bridge.discover=lambda n,c:c
  bridge.CONFIG=Config();bridge.Agent=FakeAgent;bridge.inbound=feed;bridge.emit=output
  try:bridge.main()
  finally:bridge.CONFIG,bridge.Agent,bridge.inbound,bridge.emit,bridge.discover=saved
  return records,events
 def test_approval(self):
  records,events=self.scenario('default')
  self.assertTrue(any(e['type']=='permission' for e in events))
  self.assertEqual(next(p for m,p in records if m=='session/set_mode')['modeId'],'default')
  self.assertEqual(events[-1]['status'],'completed')
 def test_always_allow(self):
  records,events=self.scenario('bypass_permissions')
  self.assertFalse(any(e['type']=='permission' for e in events))
  reply=next(p for m,p in records if m=='permission_response')
  self.assertEqual(reply['result']['outcome']['optionId'],'allow')
  self.assertEqual(events[-1]['status'],'completed')
 def test_cancel_permission(self):
  records,events=self.scenario('default','cancel')
  reply=next(p for m,p in records if m=='permission_response')
  self.assertEqual(reply['result']['outcome']['outcome'],'cancelled')
  self.assertEqual(events[-1]['status'],'cancelled')
 def test_context_not_resent(self):
  context={'url':'https://example.com','text':'test'}
  self.assertNotIn('页面快照',bridge.make_prompt('follow-up',context,True))
  self.assertEqual(bridge.context_hash(context),bridge.context_hash({**context,'stats':{'textChars':4},'capturedAt':'dummy'}))
 def test_oversized_rejected(self):
  with self.assertRaises(ValueError):bridge.make_prompt('task',{'url':'https://example.com','text':'x'*21000})

if __name__=='__main__':unittest.main()
