importScripts('keybindings.js','widget.js');
const HOST = 'local.doubao.page_assistant';
const connections = new Map(), starting = new Set();
const SCRIPT_ID = 'doubao-page-assistant';
const MODES = new Set(['default', 'bypass_permissions']);
const AGENTS = new Set(['doubao','codex','cursor','traex','claude']);
const agentId = value => value || 'doubao';
const conversationKey = (url,agent) => agentId(agent) + '|' + pageKey(url);
const active = status => ['connecting','running','stopping','waiting_permission'].includes(status);
function pageKey(value) {
  const u = new URL(value);
  const mr = u.pathname.match(/^(.*?\/(?:-\/)?merge_requests\/\d+)|^(.*?\/pull\/\d+)/);
  return u.origin + (mr ? mr[0] : u.pathname + u.search + u.hash);
}
async function syncScripts() {
  const {origins} = await chrome.permissions.getAll();
  const matches = (origins||[]).filter(x=>/^https?:/.test(x));
  await chrome.scripting.unregisterContentScripts({ids:[SCRIPT_ID]}).catch(()=>{});
  if(matches.length) await chrome.scripting.registerContentScripts([{id:SCRIPT_ID,matches,js:['keybindings.js','widget.js','content.js'],runAt:'document_idle',allFrames:false,persistAcrossSessions:true}]);
}
chrome.runtime.onInstalled.addListener(()=>{syncScripts();chrome.runtime.openOptionsPage();});
chrome.runtime.onStartup.addListener(syncScripts);
chrome.permissions.onAdded.addListener(syncScripts);
chrome.permissions.onRemoved.addListener(syncScripts);
async function toggle(tab) {
  if(!tab?.id||!/^https?:\/\//.test(tab.url||''))return;
  try {await chrome.tabs.sendMessage(tab.id,{type:'TOGGLE'});}
  catch {await chrome.scripting.executeScript({target:{tabId:tab.id},files:['keybindings.js','widget.js','content.js']});await chrome.tabs.sendMessage(tab.id,{type:'OPEN'});}
}
chrome.action.onClicked.addListener(tab=>toggle(tab).catch(console.error));
chrome.commands.onCommand.addListener(async command=>{
  if(command==='toggle-assistant'){const [tab]=await chrome.tabs.query({active:true,currentWindow:true});await toggle(tab);}
});
const notify=(tabId,event)=>chrome.tabs.sendMessage(tabId,{type:'JOB_EVENT',event}).catch(()=>{});
const storageKey=id=>'conversations:'+id;
async function savedPages(tabId){const s=await chrome.storage.session.get(storageKey(tabId));return s[storageKey(tabId)]||{};}
function persist(c) {
  c.saveQueue=(c.saveQueue||Promise.resolve()).then(async()=>{
    const pages=await savedPages(c.tabId);
    pages[c.key]={id:c.id,status:c.status,output:c.output,url:c.url,sessionId:c.sessionId||null,permission:c.permission||null,mode:c.mode,agent:c.agent};
    const keys=Object.keys(pages);while(keys.length>20)delete pages[keys.shift()];
    await chrome.storage.session.set({[storageKey(c.tabId)]:pages});
  });return c.saveQueue;
}
async function stateFor(tabId,url,agent='doubao') {
  const key=conversationKey(url,agent), c=connections.get(tabId);
  if(c?.key===key){await c.saveQueue;return (await savedPages(tabId))[key]||null;}
  const pages=await savedPages(tabId);
  return pages[key]||(agent==='doubao'?pages[pageKey(url)]:null)||null;
}
async function startJob(tabId,msg) {
  if(starting.has(tabId)||active(connections.get(tabId)?.status))throw new Error('这个标签页已有任务运行，请等待或停止。');
  if(!msg.task?.trim())throw new Error('请先输入任务。');
  if(!MODES.has(msg.mode||'default'))throw new Error('不支持的执行模式。');
  const agent=agentId(msg.agent);if(!AGENTS.has(agent))throw new Error('不支持的 Agent。');
  starting.add(tabId);
  try {
    const key=conversationKey(msg.context.url,agent);let c=connections.get(tabId);
    if(c&&c.key!==key){c.closing=true;await c.saveQueue;c.port.disconnect();connections.delete(tabId);c=null;}
    if(!c){
      const previous=await stateFor(tabId,msg.context.url,agent);
      const port=chrome.runtime.connectNative(HOST);
      c={tabId,key,agent,port,closing:false,sessionId:previous?.sessionId||null,status:'idle',output:'',mode:msg.mode||'default'};
      connections.set(tabId,c);
      port.onMessage.addListener(event=>{
        if(event.id&&event.id!==c.id)return;
        if(event.type==='session')c.sessionId=event.sessionId;
        if(event.type==='output')c.output=(c.output+event.text).slice(-120000);
        if(event.type==='status') {c.status=event.status;if(event.status==='running')c.permission=null;}
        if(event.type==='permission'){c.status='waiting_permission';c.permission=event;}
        if(event.type==='done'||event.type==='error'){
          c.permission=null;c.status=event.type==='done'?event.status:'failed';
          if(event.text)c.output=event.text.slice(-120000);
          if(event.message)c.output+='\n'+event.message;
          // Keep the native port and ACP session alive after each turn.
        }
        persist(c);notify(tabId,{...event,pageKey:c.key,agent:c.agent});
      });
      port.onDisconnect.addListener(()=>{
        const error=chrome.runtime.lastError?.message;
        if(c.closing)return;
        if(connections.get(tabId)===c)connections.delete(tabId);
        if(active(c.status)){
          c.status='failed';c.permission=null;
          const explanation=error?'本机桥接未连接：'+error+'。请运行安装本机桥接.command。':'通道中断；原会话保留，不会自动重发任务。';
          c.output+='\n'+explanation;persist(c);notify(tabId,{type:'error',id:c.id,pageKey:c.key,message:explanation});
        }
      });
    }
    c.id=crypto.randomUUID();c.url=msg.context.url;c.output='';c.permission=null;c.status='connecting';c.mode=msg.mode||'default';
    await persist(c);
    c.port.postMessage({type:'run',id:c.id,task:msg.task,context:msg.context,mode:c.mode,agent:c.agent,sessionId:c.sessionId});
    return {id:c.id,continuing:!!c.sessionId};
  } finally {starting.delete(tabId);}
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  (async()=>{
    const tabId=sender.tab?.id;
    if(msg.type==='OPEN_OPTIONS'){await chrome.runtime.openOptionsPage();return {};}
    if(msg.type==='GET_PREFERENCES'){const p=await chrome.storage.local.get(['executionMode','keyboardShortcuts','widgetPosition','preferredAgent']);return {agent:AGENTS.has(p.preferredAgent)?p.preferredAgent:'doubao',mode:MODES.has(p.executionMode)?p.executionMode:'default',keyboard:DoubaoPageKeys.normalize(p.keyboardShortcuts),position:DoubaoPageWidget.normalize(p.widgetPosition)};}
    if(msg.type==='SET_POSITION'&&tabId){const p=DoubaoPageWidget.normalize(msg.position);if(!p)throw new Error('无效位置。');await chrome.storage.local.set({widgetPosition:p});return {};}
    if(msg.type==='SET_MODE'&&tabId){if(!MODES.has(msg.mode))throw new Error('无效模式。');if(active(connections.get(tabId)?.status))throw new Error('任务运行时不能修改模式。');await chrome.storage.local.set({executionMode:msg.mode});return {};}
    if(!tabId)throw new Error('无效标签页。');
    if(msg.type==='GET_STATE')return stateFor(tabId,msg.url||sender.tab.url,agentId(msg.agent));
    if(msg.type==='SET_AGENT'){if(!AGENTS.has(msg.agent))throw new Error('无效 Agent。');if(active(connections.get(tabId)?.status))throw new Error('请先停止运行中的任务。');await chrome.storage.local.set({preferredAgent:msg.agent});return {};}
    if(msg.type==='RUN'){
      const actual=new URL(sender.tab.url),supplied=new URL(msg.context.url);
      if(actual.origin!==supplied.origin||actual.pathname!==supplied.pathname)throw new Error('页面已切换，请重新打开助手后发送。');
      return startJob(tabId,msg);
    }
    if(msg.type==='RESET'){
      if(starting.has(tabId)||active(connections.get(tabId)?.status))throw new Error('请先停止运行中的任务。');
      const c=connections.get(tabId);if(c){c.closing=true;c.port.disconnect();await c.saveQueue;connections.delete(tabId);}
      const pages=await savedPages(tabId);delete pages[conversationKey(msg.url||sender.tab.url,msg.agent)];if(agentId(msg.agent)==='doubao')delete pages[pageKey(msg.url||sender.tab.url)];await chrome.storage.session.set({[storageKey(tabId)]:pages});return {};
    }
    const c=connections.get(tabId);
    if(msg.type==='PERMISSION'){
      if(!c?.permission?.options.some(o=>o.optionId===msg.optionId))throw new Error('权限请求已失效。');
      c.port.postMessage({type:'permission',id:c.id,optionId:msg.optionId});return {};
    }
    if(msg.type==='CANCEL'){if(c&&active(c.status))c.port.postMessage({type:'cancel',id:c.id});return {};}
    throw new Error('无效请求。');
  })().then(result=>reply({ok:true,result}),error=>reply({ok:false,error:error.message}));return true;
});
chrome.tabs.onRemoved.addListener(tabId=>{
  const c=connections.get(tabId);if(c){c.closing=true;c.port.disconnect();connections.delete(tabId);}
  chrome.storage.session.remove(storageKey(tabId));
});
