"""Offline adapters: approvals, fail-closed errors, backend discovery; no CLI launch."""
import pathlib,sys,unittest,queue
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent.parent/'native'))
from providers import Codex,Claude,discover
class AdapterTests(unittest.TestCase):
 def fake(self,cls):
  a=cls.__new__(cls);a.q=queue.Queue();a.permissions={};a.pending={};a.session='test';a.prompt_id=4;a.turn=None;a.cancel_requested=False;a.streamed=False;a.counter=0;a.mode='default';a.cwd='/example';a.approval_mode='manual';a.writes=[];a.wire=a.writes.append;return a
 def test_codex_permission_exact(self):
  a=self.fake(Codex);a.receive({'id':5,'method':'item/commandExecution/requestApproval','params':{'command':'dummy','availableDecisions':['accept','decline',{'networkPolicyAmendment':{}}]}})
  kind,r=a.q.get();self.assertEqual(kind,'acp');self.assertEqual(len(r['params']['options']),2)
  a.write({'id':r['id'],'result':{'outcome':{'outcome':'selected','optionId':'accept'}}});self.assertEqual(a.writes[-1],{'id':5,'result':{'decision':'accept'}})
 def test_claude_permission_original_input(self):
  a=self.fake(Claude);data={'command':'dummy'}
  a.receive({'type':'control_request','request_id':'test','request':{'subtype':'can_use_tool','tool_name':'Bash','input':data}})
  _,r=a.q.get();a.write({'id':r['id'],'result':{'outcome':{'outcome':'selected','optionId':'allow'}}})
  result=a.writes[-1]['response']['response'];self.assertEqual(result,{'behavior':'allow','updatedInput':data})
 def test_fail_fast_service_errors(self):
  a=self.fake(Claude);a.receive({'type':'system','subtype':'api_retry','error':'rate_limit'});self.assertEqual(a.q.get()[0],'failure')
  a=self.fake(Codex);a.receive({'method':'error','params':{'willRetry':True}});self.assertEqual(a.q.get()[0],'failure')
 def test_codex_cancel_before_turn_started(self):
  a=self.fake(Codex);a.send('session/cancel',{},False);self.assertTrue(a.cancel_requested)
  a.receive({'method':'turn/started','params':{'turn':{'id':'dummy-turn'}}});self.assertEqual(a.writes[-1]['method'],'turn/interrupt');self.assertEqual(a.writes[-1]['params']['turnId'],'dummy-turn')
 def test_no_web_commands(self):
  with self.assertRaises(ValueError):discover('arbitrary',{'cwd':'/example'})
  with self.assertRaises(ValueError):discover('codex',{'cwd':'/example','agents':{'codex':{'cli':'relative-executable'}}})
 def test_codex_permission_modes(self):
  a=self.fake(Codex);a.send('session/prompt',{'prompt':[{'type':'text','text':'dummy'}]});self.assertEqual(a.writes[-1]['params']['approvalPolicy'],'on-request');self.assertEqual(a.writes[-1]['params']['sandboxPolicy']['type'],'workspaceWrite')
  a.mode='bypass_permissions';a.send('session/prompt',{'prompt':[]});self.assertEqual(a.writes[-1]['params']['approvalPolicy'],'never');self.assertEqual(a.writes[-1]['params']['sandboxPolicy']['type'],'dangerFullAccess')
if __name__=='__main__':unittest.main()
