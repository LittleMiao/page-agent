(() => {
  if (window.__doubaoPageAssistantLoaded) return;
  window.__doubaoPageAssistantLoaded = true;
  const host = document.createElement('div');
  host.id = 'doubao-page-assistant-root';
  host.style.cssText='all:initial;position:fixed;right:22px;bottom:28px;z-index:2147483647;display:block;';
  const root = host.attachShadow({mode:'closed'});
  root.innerHTML=`<style>
  :host{color-scheme:light}*{box-sizing:border-box}button,textarea,input{font:inherit}button{cursor:pointer;border:0}button:disabled{opacity:.5;cursor:wait}
  .orb{width:52px;height:52px;border-radius:50%;background:#fff;border:1px solid #e3e6ed;box-shadow:0 5px 22px #102b4c25;display:grid;place-items:center;float:right}
  .orb img{width:46px;height:46px;border-radius:50%}.orb.busy{outline:3px solid #79a8f5}
  .panel{font:14px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#273040;background:#fff;border:1px solid #e3e6ed;border-radius:20px;width:min(390px,calc(100vw - 32px));box-shadow:0 14px 60px #102b4c30;margin-bottom:14px;overflow:hidden}
  [hidden]{display:none!important}.head{display:flex;align-items:center;gap:8px;padding:14px 17px;border-bottom:1px solid #f1f2f4}.head strong{flex:1;font-size:15px}.icon{background:transparent;color:#657082;padding:4px 8px;border-radius:7px}.icon:hover{background:#f0f3f8}
  .body{padding:16px}.target{font-size:12px;color:#657082;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:12px}.chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.chip{font-size:12px;background:#f2f5fa;color:#435269;border-radius:8px;padding:5px 10px}.chip:hover{background:#e7eef9}
  textarea{width:100%;min-height:95px;max-height:200px;resize:vertical;border:1px solid #e0e5ed;border-radius:12px;padding:11px;color:#273040;background:#fff;outline:none}textarea:focus{border-color:#8aacf0;box-shadow:0 0 0 3px #4788ef12}
  .actions{display:flex;gap:10px;margin-top:10px}.primary{background:#3177df;color:#fff;padding:9px 14px;border-radius:10px;flex:1}.secondary{background:#f1f4f9;color:#53637a;padding:9px 14px;border-radius:10px}
  details{margin-top:12px;color:#657082;font-size:12px}summary{cursor:pointer}.preview{max-height:170px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:12px/1.6 -apple-system,sans-serif;color:#687487;background:#f6f8fb;padding:8px;border-radius:8px}
  .scope{display:flex;gap:8px;align-items:center;margin:9px 0}.scope select{font:inherit;border:1px solid #dce2ec;padding:4px;border-radius:6px;color:#435269;background:#fff}
  .status{font-size:12px;color:#657082;margin-top:10px}.result{margin-top:12px;white-space:pre-wrap;word-break:break-word;max-height:35vh;overflow:auto;font-size:13px;border-top:1px solid #edf0f5;padding-top:12px}.note{font-size:11px;color:#8893a3;margin-top:9px}
  </style>
  <section class="panel" hidden aria-label="豆包网页助手"><div class="head"><strong>豆包网页助手</strong><button class="icon settings" title="设置">⚙</button><button class="icon close" title="收起">×</button></div>
  <div class="body"><div class="target"></div><div class="chips"></div><textarea placeholder="说动作就好，例如：解决 Conflict" aria-label="当前网页任务" maxlength="8000"></textarea>
  <div class="actions"><button class="primary send">交给豆包</button><button class="secondary stop" hidden>停止</button></div>
  <details><summary>本次页面上下文</summary><div class="scope"><label>发送范围 <select><option value="page">页面正文</option><option value="selection">仅选中文字</option><option value="link">仅链接与标题</option></select></label></div><pre class="preview"></pre></details>
  <div class="status" role="status"></div><div class="permissions" hidden></div><div class="result" hidden></div><div class="note">自用原型 · 通过本机豆包 CLI 执行</div></div></section>
  <button class="orb" title="在当前网页问豆包" aria-label="打开豆包网页助手"><img alt="" src="${chrome.runtime.getURL('icons/128.png')}"></button>`;
  document.documentElement.appendChild(host);
  const $ = s=>root.querySelector(s);
  let snapshot, selected='', busy=false, jobUrl='', currentId='', selectionUrl=location.href;
  const clean = (text,max=30000)=>String(text||'').replace(/\u0000/g,'').replace(/\r/g,'').replace(/[ \t]+\n/g,'\n').replace(/\n{4,}/g,'\n\n').trim().slice(0,max);
  function safeUrl(value) {
    const u=new URL(value,location.href);
    u.username='';u.password='';
    for (const k of [...u.searchParams.keys()]) if (/token|secret|password|auth|credential|api.?key|signature|^code$|session/i.test(k)) u.searchParams.set(k,'[redacted]');
    if (/token|secret|password|credential|access_token|id_token|code=/i.test(u.hash)) u.hash='';
    return u.href;
  }
  function extractText() {
    const base=document.querySelector('main,[role="main"],article')||document.body;
    if (!base) return '';
    const walker=document.createTreeWalker(base,NodeFilter.SHOW_TEXT);
    const parts=[];let n,chars=0,visited=0;
    while ((n=walker.nextNode()) && visited++<40000 && chars<30000) {
      const p=n.parentElement;
      if (!p || p.closest('script,style,noscript,template,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[hidden],[aria-hidden="true"],#doubao-page-assistant-root')) continue;
      if (!(n.nodeValue||'').trim()) continue;
      const style=getComputedStyle(p);
      if (style.display==='none'||style.visibility==='hidden'||!p.getClientRects().length) continue;
      const text=clean(n.nodeValue,4000); parts.push(text); chars+=text.length;
    }
    return clean(parts.join('\n'));
  }
  function collect() {
    if(selectionUrl!==location.href){selected='';selectionUrl=location.href;}
    const mode=$('select').value;
    const links=[...document.querySelectorAll('a[href]')].slice(0,800).filter(a=>!host.contains(a)&&a.getClientRects().length&&/(merge_requests|\/pull\/|\/issues\/|\/tree\/|\/pipelines\/)/.test(a.href)).slice(0,25).map(a=>({text:clean(a.textContent,120),url:safeUrl(a.href)}));
    const url=safeUrl(location.href);
    const match=new URL(url).pathname.match(/^(.*?)\/(?:-\/)?merge_requests\/(\d+)/)||new URL(url).pathname.match(/^(.*?)\/pull\/(\d+)/);
    return {url,title:clean(document.title,500),capturedAt:new Date().toISOString(),scope:mode,selection:mode==='link'?'':clean(selected,8000),text:mode==='page'?extractText():'',links:mode==='page'?links:[],target:match?{kind:'merge_request',repository:match[1].replace(/^\//,''),number:match[2]}:{kind:'webpage'},limitations:'仅采集已加载、可读的顶层页面文本；不含密码、输入框、跨域 iframe、未加载差异或虚拟列表完整数据。'};
  }
  function refresh() {
    snapshot=collect();
    $('.target').textContent=(snapshot.target.kind==='merge_request'?`MR !${snapshot.target.number} · `:'')+snapshot.title;
    $('.target').title=snapshot.url;
    $('.preview').textContent=JSON.stringify(snapshot,null,2);
  }
  async function open() {
    selected=window.getSelection()?.toString()||selected;
    $('.panel').hidden=false;refresh();
    const state=await chrome.runtime.sendMessage({type:'GET_STATE'}).catch(()=>null);
    if (state?.ok&&state.result) {
      const s=state.result;currentId=s.id;jobUrl=s.url;setBusy(['connecting','running','stopping','waiting_permission'].includes(s.status));
      if(s.permission)showPermission(s.permission);
      if (s.output) showResult(s.output);
      $('.status').textContent=(jobUrl!==snapshot.url?'上一页面任务 · ':'')+statusLabel(s.status);
    }
    $('textarea').focus();
  }
  const statusLabel=s=>({connecting:'正在连接豆包…',running:'豆包正在处理…',stopping:'正在停止…',completed:'处理完成',cancelled:'已停止',failed:'任务未完成',timeout:'任务超时，请检查后再发起'}[s]||s);
  function showPermission(event){
    const box=$('.permissions');box.hidden=false;box.replaceChildren();
    const title=document.createElement('p');title.textContent=event.title;box.appendChild(title);
    for(const option of event.options||[]){const b=document.createElement('button');b.className='secondary';b.textContent=option.name||option.kind;b.addEventListener('click',async e=>{if(!e.isTrusted)return;const r=await chrome.runtime.sendMessage({type:'PERMISSION',optionId:option.optionId});if(r.ok)box.hidden=true;else $('.status').textContent=r.error;});box.appendChild(b);}
    $('.status').textContent='等待操作权限';
  }
  function setBusy(value){busy=value;$('.send').disabled=value;$('.stop').hidden=!value;$('.orb').classList.toggle('busy',value);if(!value)$('.permissions').hidden=true;}
  function showResult(text){$('.result').hidden=false;$('.result').textContent=text;$('.result').scrollTop=$('.result').scrollHeight;}
  $('.orb').addEventListener('click',e=>{if(e.isTrusted) $('.panel').hidden?open():$('.panel').hidden=true;});
  $('.close').addEventListener('click',e=>{if(e.isTrusted) $('.panel').hidden=true;});
  $('.settings').addEventListener('click',e=>{if(e.isTrusted) chrome.runtime.sendMessage({type:'OPEN_OPTIONS'});});
  $('select').addEventListener('change',refresh);
  $('details').addEventListener('toggle',()=>{if($('details').open)refresh();});
  const quick = /\/merge_requests\/\d+|\/pull\/\d+/.test(location.pathname)?['解决 Conflict','检查这个 MR','解释当前改动']:['总结这个页面','解释选中内容','帮我处理这个页面'];
  for (const text of quick){const b=document.createElement('button');b.className='chip';b.textContent=text;b.addEventListener('click',e=>{if(e.isTrusted){$('textarea').value=text;$('textarea').focus();}});$('.chips').appendChild(b);}
  async function send() {
    if(busy)return;
    const task=$('textarea').value.trim();if(!task){$('.status').textContent='先告诉豆包要做什么。';return;}
    refresh();currentId='';jobUrl=snapshot.url;$('.permissions').hidden=true;$('.result').hidden=true;$('.result').textContent='';setBusy(true);$('.status').textContent='正在连接豆包…';
    try {const res=await chrome.runtime.sendMessage({type:'RUN',task,context:snapshot});if(!res.ok)throw new Error(res.error);currentId=res.result.id;}
    catch(e){setBusy(false);$('.status').textContent=e.message;}
  }
  $('.send').addEventListener('click',e=>{if(e.isTrusted)send();});
  $('textarea').addEventListener('keydown',e=>{if(e.isTrusted&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();send();}});
  $('.stop').addEventListener('click',e=>{if(e.isTrusted){chrome.runtime.sendMessage({type:'CANCEL'});$('.status').textContent='正在停止…';}});
  document.addEventListener('mouseup',()=>{const s=window.getSelection()?.toString();if(s){selected=s;selectionUrl=location.href;}});
  chrome.runtime.onMessage.addListener(msg=>{
    if(msg.type==='TOGGLE')$('.panel').hidden?open():$('.panel').hidden=true;
    if(msg.type==='OPEN')open();
    if(msg.type==='JOB_EVENT'){
      const e=msg.event;if(currentId&&e.id&&e.id!==currentId)return;
      if(e.type==='permission')showPermission(e);
      if(e.type==='status'){$('.status').textContent=e.label||statusLabel(e.status);if(e.status==='running')$('.permissions').hidden=true;}
      if(e.type==='output')showResult($('.result').textContent+e.text);
      if(e.type==='done'){setBusy(false);$('.status').textContent=statusLabel(e.status);if(e.text)showResult(e.text);}
      if(e.type==='error'){setBusy(false);$('.status').textContent=e.message;}
    }
  });
})();
