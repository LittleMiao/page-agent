"""Known CLI discovery and protocol adapters. Stdio only; never shell=True."""
import json, os, pathlib, queue, shutil, signal, subprocess, threading, uuid
NAMES={'doubao':'豆包 CLI','codex':'Codex','cursor':'Cursor Agent','traex':'Traex','claude':'Claude Code'}

def discover(name, config):
    if name not in NAMES: raise ValueError('不支持的 Agent。')
    spec=config.get('agents',{}).get(name,{})
    path=spec.get('cli') or (config.get('cli') if name=='doubao' else None)
    if not path:
        commands={'doubao':['doubao'],'codex':['codex'],'cursor':['cursor-agent','agent'],'traex':['traex','traecli'],'claude':['claude']}[name]
        search='/opt/homebrew/bin:/usr/local/bin:'+str(pathlib.Path.home()/'.local/bin')+':'+os.environ.get('PATH','')
        for directory in search.split(os.pathsep):
            if not os.path.isabs(directory):continue
            for command in commands:
                candidate=pathlib.Path(directory)/command
                if candidate.is_file() and os.access(candidate,os.X_OK):path=str(candidate);break
            if path:break
    if not path:
        home=pathlib.Path.home()
        patterns={'cursor':home/'.local/share/cursor-agent/versions/*/cursor-agent','traex':home/'.local/share/traex/releases/*/traex'}
        if name in patterns:
            pat=patterns[name]; candidates=list(pat.parent.parent.glob(pat.parent.name+'/'+pat.name))
            valid=[p for p in candidates if p.is_file() and os.access(p,os.X_OK)]
            if valid:path=str(max(valid,key=lambda p:p.stat().st_mtime))
        if name=='codex':
            for p in ['/Applications/Codex.app/Contents/Resources/codex','/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex']:
                if os.path.isfile(p) and os.access(p,os.X_OK):path=p;break
    if not path or not os.path.isabs(path) or not os.path.isfile(path) or not os.access(path,os.X_OK):
        raise ValueError(NAMES[name]+' CLI 未找到；请安装并登录，或用本机配置脚本指定路径。不会切换其它 Agent。')
    cwd=spec.get('cwd') or config['cwd']
    if not os.path.isabs(cwd) or not os.path.isdir(cwd):raise ValueError('Agent 工作目录不可用，请检查本机配置。')
    return {'cli':path,'cwd':cwd,'backend':name,'resume':config.get('_resume')}

class Process:
    def __init__(self,cmd,cwd,q):
        self.q=q;self.counter=0;self.pending={};self.session=None;self.turn=None;self.prompt_id=None;self.permissions={};self.mode='default';self.streamed=False;self.cancel_requested=False
        env=os.environ.copy();env['PATH']='/opt/homebrew/bin:/usr/local/bin:'+str(pathlib.Path.home()/'.local/bin')+':'+env.get('PATH','')
        self.write_lock=threading.Lock()
        self.p=subprocess.Popen(cmd,cwd=cwd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=env,start_new_session=True)
        def read():
            try:
                for line in self.p.stdout:
                    try:self.receive(json.loads(line))
                    except json.JSONDecodeError:continue
            except Exception:
                self.q.put(('failure','Agent 协议响应无法处理；未重发任务。'))
            self.q.put(('agent_exit',self.p.wait()))
        threading.Thread(target=read,daemon=True).start()
        def drain():
            for _ in self.p.stderr:pass
        threading.Thread(target=drain,daemon=True).start()
    def wire(self,obj):
        with self.write_lock:
            self.p.stdin.write((json.dumps(obj,ensure_ascii=False)+'\n').encode());self.p.stdin.flush()
    def response(self,i,result):self.q.put(('acp',{'id':i,'result':result}))
    def event(self,u):self.q.put(('acp',{'method':'session/update','params':{'sessionId':self.session,'update':u}}))
    def stop(self):
        if self.p.poll() is None:
            try:os.killpg(self.p.pid,signal.SIGTERM);self.p.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(self.p.pid,signal.SIGKILL);self.p.wait(timeout=5)
            except ProcessLookupError:pass
    def modes(self):return {'availableModes':[{'id':'default'},{'id':'bypass_permissions'}]}

class Codex(Process):
    def __init__(self,config,q):
        self.cwd=config['cwd'];super().__init__([config['cli'],'app-server'],self.cwd,q)
    def send(self,method,params,request=True):
        self.counter+=1;i=self.counter
        if method=='session/set_mode':self.mode=params['modeId'];self.response(i,{});return i
        if method=='session/cancel':
            self.cancel_requested=True
            if self.turn:self.wire({'id':i,'method':'turn/interrupt','params':{'threadId':self.session,'turnId':self.turn}})
            return i
        if method=='initialize':m='initialize';p={'clientInfo':{'name':'page-assistant','version':'0.3.0'}}
        elif method in ('session/new','session/load'):
            m='thread/start' if method=='session/new' else 'thread/resume'
            p={'cwd':self.cwd,'approvalPolicy':'on-request','sandbox':'workspace-write'}
            if method=='session/load':p['threadId']=params['sessionId']
        elif method=='session/prompt':
            m='turn/start';self.prompt_id=i;self.streamed=False;self.cancel_requested=False
            p={'threadId':self.session,'input':params['prompt'],'cwd':self.cwd,
               'approvalPolicy':'never' if self.mode=='bypass_permissions' else 'on-request',
               'approvalsReviewer':'user',
               'sandboxPolicy':{'type':'dangerFullAccess'} if self.mode=='bypass_permissions' else {'type':'workspaceWrite','writableRoots':[self.cwd],'networkAccess':False}}
        else:raise ValueError('不支持的 Codex 协议动作。')
        self.pending[i]=method;self.wire({'id':i,'method':m,'params':p});return i
    def write(self,obj):
        if 'id' in obj and obj['id'] in self.permissions:
            original=self.permissions.pop(obj['id']);out=obj.get('result',{}).get('outcome',{})
            decision=out.get('optionId') if out.get('outcome')=='selected' else 'cancel'
            self.wire({'id':original,'result':{'decision':decision}})
        # Unknown server requests are rejected by receive, never executed.
    def receive(self,r):
        m=r.get('method');p=r.get('params',{})
        if not m and r.get('id') in self.pending:
            i=r['id'];stage=self.pending.pop(i)
            if 'error' in r:self.q.put(('acp',r));return
            result=r.get('result',{})
            if stage=='initialize':
                self.wire({'method':'initialized','params':{}});self.response(i,{'agentCapabilities':{'loadSession':True}})
            elif stage in ('session/new','session/load'):
                self.session=result['thread']['id'];self.response(i,{'sessionId':self.session,'modes':self.modes()})
            elif stage=='session/prompt':
                self.turn=result['turn']['id']
                if self.cancel_requested:
                    self.counter+=1;self.wire({'id':self.counter,'method':'turn/interrupt','params':{'threadId':self.session,'turnId':self.turn}})
        elif m=='turn/started':
            self.turn=p['turn']['id']
            # A turn/start response can arrive before the turn becomes interruptible.
            # Retry the cancellation notification only after the turn/started event.
            if self.cancel_requested:
                self.counter+=1;self.wire({'id':self.counter,'method':'turn/interrupt','params':{'threadId':self.session,'turnId':self.turn}})
        elif m=='item/agentMessage/delta':
            self.streamed=True;self.event({'sessionUpdate':'agent_message_chunk','content':{'type':'text','text':p.get('delta','')}})
        elif m=='item/completed' and p.get('item',{}).get('type')=='agentMessage' and not self.streamed:
            self.event({'sessionUpdate':'agent_message_chunk','content':{'type':'text','text':p['item'].get('text','')}})
        elif m=='item/started':
            item=p.get('item',{})
            if item.get('type')!='agentMessage':self.event({'sessionUpdate':'tool_call','title':'Codex · '+str(item.get('type','操作'))})
        elif m=='turn/completed' and self.prompt_id:
            t=p.get('turn',{});status=t.get('status');i=self.prompt_id;self.prompt_id=None;self.turn=None
            if status=='failed':self.q.put(('acp',{'id':i,'error':{'message':t.get('error',{}).get('message','Codex 本轮失败')}}))
            else:self.response(i,{'stopReason':'end_turn' if status=='completed' else 'cancelled'})
        elif m in ('item/commandExecution/requestApproval','item/fileChange/requestApproval') and 'id' in r:
            rid='codex-permission-'+str(r['id']);self.permissions[rid]=r['id']
            decisions=p.get('availableDecisions') or ['accept','decline','cancel']
            opts=[{'optionId':d,'kind':'allow_once' if d=='accept' else 'reject_once','name':d} for d in decisions if d in ('accept','decline','cancel')]
            title=p.get('command') or ('网络访问：'+str(p['networkApprovalContext'].get('host'))) if p.get('networkApprovalContext') else p.get('command') or p.get('reason') or 'Codex 请求修改文件'
            self.q.put(('acp',{'id':rid,'method':'session/request_permission','params':{'options':opts,'toolCall':{'title':str(title)[:1500]}}}))
        elif m and 'id' in r:
            self.wire({'id':r['id'],'error':{'code':-32601,'message':'This client does not support this interactive request'}})
            if self.prompt_id:self.q.put(('failure','Codex 请求了当前面板未支持的交互，请在原生客户端继续。'))
        elif m=='error':
            self.q.put(('failure','Codex 服务返回错误'+('（CLI 正在重试，桥接已停止本轮以避免反复等待）' if p.get('willRetry') else '')+'；请先在官方 CLI 检查登录、额度和连接。未切换 Agent。'))

class Claude(Process):
    def __init__(self,config,q):
        self.cwd=config['cwd'];self.resume=config.get('resume');self.initial_sid=self.resume or str(uuid.uuid4())
        help_text=subprocess.run([config['cli'],'--help'],capture_output=True,text=True,timeout=15).stdout
        self.approval_mode='manual' if '"manual"' in help_text else 'default'
        cmd=[config['cli'],'-p','--input-format','stream-json','--output-format','stream-json','--verbose','--include-partial-messages','--permission-mode',self.approval_mode,'--permission-prompt-tool','stdio','--allow-dangerously-skip-permissions']
        cmd+=['--resume',self.resume] if self.resume else ['--session-id',self.initial_sid]
        super().__init__(cmd,self.cwd,q);self.session=self.initial_sid
    def send(self,method,params,request=True):
        self.counter+=1;i=self.counter
        if method in ('session/new','session/load'):
            self.response(i,{'sessionId':self.session,'modes':self.modes()});return i
        if method=='session/prompt':
            self.prompt_id=i;self.streamed=False;self.wire({'type':'user','session_id':self.session,'client_composed':True,'message':{'role':'user','content':params['prompt']},'parent_tool_use_id':None});return i
        req={'subtype':'initialize','hooks':None} if method=='initialize' else {'subtype':'set_permission_mode','mode':'bypassPermissions' if params.get('modeId')=='bypass_permissions' else self.approval_mode} if method=='session/set_mode' else {'subtype':'interrupt'} if method=='session/cancel' else None
        if req is None:raise ValueError('不支持的 Claude 控制动作。')
        self.pending[str(i)]=method;self.wire({'type':'control_request','request_id':str(i),'request':req});return i
    def write(self,obj):
        rid=obj.get('id')
        if rid in self.permissions:
            original,data=self.permissions.pop(rid);out=obj.get('result',{}).get('outcome',{})
            allow=out.get('outcome')=='selected' and out.get('optionId')=='allow'
            response={'behavior':'allow','updatedInput':data} if allow else {'behavior':'deny','message':'User denied or cancelled','interrupt':out.get('outcome')=='cancelled'}
            self.wire({'type':'control_response','response':{'subtype':'success','request_id':original,'response':response}})
    def receive(self,r):
        kind=r.get('type')
        if kind=='control_response':
            data=r.get('response',{});rid=data.get('request_id');stage=self.pending.pop(rid,None)
            if not stage:return
            if data.get('subtype')=='error':self.q.put(('acp',{'id':int(rid),'error':{'message':data.get('error','Claude 控制失败')}}))
            else:self.response(int(rid),{'agentCapabilities':{'loadSession':True}} if stage=='initialize' else {})
        elif kind=='control_request':
            req=r.get('request',{});original=r['request_id'];rid='claude-permission-'+original
            if req.get('subtype')=='can_use_tool':
                self.permissions[rid]=(original,req.get('input',{}))
                title=req.get('title') or req.get('tool_name','工具')+' · '+json.dumps(req.get('input',{}),ensure_ascii=False)[:1500]
                self.q.put(('acp',{'id':rid,'method':'session/request_permission','params':{'toolCall':{'title':title},'options':[{'optionId':'allow','kind':'allow_once'},{'optionId':'reject','kind':'reject_once'}]}}))
            else:
                self.wire({'type':'control_response','response':{'subtype':'error','request_id':original,'error':'Unsupported interactive request'}})
                self.q.put(('failure','Claude Code 请求了当前面板未支持的交互，已停止本轮；请在原生客户端继续。'))
        elif kind=='control_cancel_request':self.permissions.pop('claude-permission-'+r.get('request_id',''),None)
        elif kind=='stream_event' and r.get('parent_tool_use_id') is None:
            e=r.get('event',{})
            if e.get('type')=='content_block_delta' and e.get('delta',{}).get('type')=='text_delta':
                self.streamed=True;self.event({'sessionUpdate':'agent_message_chunk','content':{'type':'text','text':e['delta'].get('text','')}})
            if e.get('type')=='content_block_start' and e.get('content_block',{}).get('type')=='tool_use':self.event({'sessionUpdate':'tool_call','title':'Claude · '+e['content_block'].get('name','工具')})
        elif kind=='system' and r.get('subtype')=='api_retry':
            reason='限流或额度限制' if r.get('error')=='rate_limit' else 'API 请求失败'
            self.q.put(('failure','Claude Code 服务'+reason+'；已停止本轮，不自动重发。请先在官方 CLI 检查服务与额度。'))
        elif kind=='result' and self.prompt_id:
            i=self.prompt_id;self.prompt_id=None
            if r.get('is_error'):self.q.put(('acp',{'id':i,'error':{'message':'; '.join(r.get('errors',[])) or r.get('result','Claude 本轮失败')}}))
            else:
                if not self.streamed and r.get('result'):self.event({'sessionUpdate':'agent_message_chunk','content':{'type':'text','text':r['result']}})
                self.response(i,{'stopReason':'end_turn'})
