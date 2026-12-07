const HOST = 'local.doubao.page_assistant';
const jobs = new Map();
const SCRIPT_ID = 'doubao-page-assistant';

async function syncScripts() {
  const { origins } = await chrome.permissions.getAll();
  const matches = (origins || []).filter(x => /^https?:/.test(x));
  await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] }).catch(() => {});
  if (matches.length) await chrome.scripting.registerContentScripts([{
    id: SCRIPT_ID, matches, js: ['content.js'], runAt: 'document_idle', allFrames: false,
    persistAcrossSessions: true
  }]);
}
chrome.runtime.onInstalled.addListener(() => {
  syncScripts();
  chrome.runtime.openOptionsPage();
});
chrome.runtime.onStartup.addListener(syncScripts);
chrome.permissions.onAdded.addListener(syncScripts);
chrome.permissions.onRemoved.addListener(syncScripts);

async function toggle(tab) {
  if (!tab?.id || !/^https?:\/\//.test(tab.url || '')) return;
  try { await chrome.tabs.sendMessage(tab.id, {type:'TOGGLE'}); }
  catch {
    await chrome.scripting.executeScript({target:{tabId:tab.id}, files:['content.js']});
    await chrome.tabs.sendMessage(tab.id, {type:'OPEN'});
  }
}
chrome.action.onClicked.addListener(tab => toggle(tab).catch(console.error));
chrome.commands.onCommand.addListener(async command => {
  if (command !== 'toggle-assistant') return;
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  await toggle(tab);
});
const notify = (tabId, event) => chrome.tabs.sendMessage(tabId, {type:'JOB_EVENT', event}).catch(()=>{});

async function startJob(tabId, message) {
  if (jobs.has(tabId)) throw new Error('这个标签页已有任务运行，请先停止。');
  if (!message.task?.trim()) throw new Error('请先输入任务。');
  if (!/^https?:\/\//.test(message.context?.url || '')) throw new Error('无法识别网页地址。');
  const id = crypto.randomUUID();
  const port = chrome.runtime.connectNative(HOST);
  const job = {id,port,finished:false,status:'connecting',output:'',context:message.context};
  jobs.set(tabId,job);
  await chrome.storage.session.set({['job:'+tabId]:{id,status:job.status,output:'',url:message.context.url}});
  port.onMessage.addListener(event => {
    if (event.id && event.id !== id) return;
    if (event.type === 'output') job.output = (job.output + event.text).slice(-120000);
    if (event.type === 'status') job.status = event.status;
    if (event.type === 'permission') { job.status = 'waiting_permission'; job.permission = event; }
    if (event.type === 'status' && event.status === 'running') job.permission = null;
    if (event.type === 'done' || event.type === 'error') {
      job.finished = true;
      job.permission = null;
      job.status = event.type === 'done' ? event.status : 'failed';
      if (event.text) job.output = event.text.slice(-120000);
      if (event.message) job.output += '\n'+event.message;
      jobs.delete(tabId);
      port.disconnect();
    }
    chrome.storage.session.set({['job:'+tabId]:{id,status:job.status,output:job.output,url:job.context.url,permission:job.permission||null}});
    notify(tabId,{...event,id});
  });
  port.onDisconnect.addListener(() => {
    const error = chrome.runtime.lastError?.message;
    if (!job.finished) {
      job.finished = true;
      jobs.delete(tabId);
      const explanation = error ? '本机桥接未连接：'+error+'。请先运行安装本机桥接.command。' : '本机通道中断。任务结果未知，请检查后再发送，不会自动重试。';
      chrome.storage.session.set({['job:'+tabId]:{id,status:'failed',output:explanation,url:job.context.url}});
      notify(tabId,{type:'error',id,message:explanation});
    }
  });
  port.postMessage({type:'run',id,task:message.task,context:message.context});
  return {id};
}
chrome.runtime.onMessage.addListener((msg,sender,reply) => {
  (async()=>{
    const tabId = sender.tab?.id;
    if (msg.type === 'OPEN_OPTIONS') { await chrome.runtime.openOptionsPage(); return {}; }
    if (msg.type === 'GET_STATE' && tabId) {
      const state = await chrome.storage.session.get('job:'+tabId);
      return state['job:'+tabId] || null;
    }
    if (msg.type === 'RUN' && tabId) {
      // Never trust a page-supplied tab ID. Bind jobs to the actual sending tab.
      const actual = new URL(sender.tab.url);
      const supplied = new URL(msg.context.url);
      if (actual.origin !== supplied.origin || actual.pathname !== supplied.pathname) throw new Error('页面已切换，请重新打开助手后发送。');
      return startJob(tabId,msg);
    }
    if (msg.type === 'PERMISSION' && tabId) {
      const job = jobs.get(tabId);
      if (!job?.permission?.options.some(o=>o.optionId===msg.optionId)) throw new Error('权限请求已失效。');
      job.port.postMessage({type:'permission',id:job.id,optionId:msg.optionId});
      return {};
    }
    if (msg.type === 'CANCEL' && tabId) {
      const job=jobs.get(tabId);
      if (job) job.port.postMessage({type:'cancel',id:job.id});
      return {};
    }
    throw new Error('无效请求。');
  })().then(result=>reply({ok:true,result}),error=>reply({ok:false,error:error.message}));
  return true;
});
chrome.tabs.onRemoved.addListener(tabId=>{
  const job=jobs.get(tabId);
  if (job) { job.port.postMessage({type:'cancel',id:job.id}); }
  chrome.storage.session.remove('job:'+tabId);
});
