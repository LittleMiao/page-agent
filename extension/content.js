(() => {
  if(window.__doubaoPageAssistantLoaded)return;
  window.__doubaoPageAssistantLoaded=true;
  const host=document.createElement('div');host.id='doubao-page-assistant-root';
  host.style.cssText='all:initial;position:fixed;width:56px;height:56px;z-index:2147483647;display:block;';
  const root=host.attachShadow({mode:'closed'});
  root.innerHTML=`<style>
  :host{color-scheme:light}*{box-sizing:border-box}button,textarea,input,select{font:inherit}button{cursor:pointer;border:0}button:disabled{opacity:.5;cursor:not-allowed}
  .orb{width:56px;height:56px;touch-action:none;user-select:none;border-radius:50%;background:#fff;border:1px solid #e3e6ed;box-shadow:0 5px 22px #102b4c25;display:grid;place-items:center;cursor:grab}.orb:active{cursor:grabbing}.orb img{width:49px;height:49px;border-radius:50%;pointer-events:none}.orb.busy{outline:3px solid #79a8f5}
  .panel{position:absolute;font:14px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#273040;background:#fff;border:1px solid #e3e6ed;border-radius:20px;width:min(390px,calc(100vw - 16px));box-shadow:0 14px 60px #102b4c30;overflow:auto}
  [hidden]{display:none!important}.head{display:flex;align-items:center;gap:5px;padding:13px 16px;border-bottom:1px solid #f1f2f4}.head strong{flex:1;font-size:15px}.icon{background:transparent;color:#657082;padding:4px 7px;border-radius:7px}.icon:hover{background:#f0f3f8}
  .body{padding:16px}.target{font-size:12px;color:#657082;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:10px}.chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.chip{font-size:12px;background:#f2f5fa;color:#435269;border-radius:8px;padding:5px 10px}.chip:hover{background:#e7eef9}
  textarea{width:100%;min-height:95px;max-height:180px;resize:vertical;border:1px solid #e0e5ed;border-radius:12px;padding:11px;color:#273040;background:#fff;outline:none}textarea:focus{border-color:#8aacf0;box-shadow:0 0 0 3px #4788ef12}textarea:disabled{background:#f4f6fa;color:#7a8598;resize:none}
  .toolbar{display:flex;align-items:center;justify-content:space-between;margin-top:9px;font-size:12px;color:#657082}.toolbar select,.scope select{border:1px solid #dce2ec;padding:4px;border-radius:7px;color:#435269;background:#fff}
  .actions{display:flex;gap:9px;margin-top:10px}.primary{background:#3177df;color:#fff;padding:9px 14px;border-radius:10px;flex:1}.secondary{background:#f1f4f9;color:#53637a;padding:9px 12px;border-radius:10px}
  details{margin-top:12px;color:#657082;font-size:12px}summary{cursor:pointer}.preview{max-height:170px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:12px/1.6 -apple-system,sans-serif;color:#687487;background:#f6f8fb;padding:8px;border-radius:8px}.scope{margin:9px 0}
  .status{font-size:12px;color:#657082;margin-top:10px}.result{margin-top:12px;white-space:pre-wrap;word-break:break-word;max-height:30vh;overflow:auto;font-size:13px;border-top:1px solid #edf0f5;padding-top:12px}.note{font-size:11px;color:#8893a3;margin-top:9px}.permissions{font-size:12px}.permissions button{margin:3px}
  </style>
  <section class="panel" hidden aria-label="Page Agent"><div class="head"><strong>Page Agent</strong><button class="icon reset" title="新建会话">＋</button><button class="icon settings" title="设置">⚙</button><button class="icon collapse" title="收起面板">−</button><button class="icon close" title="当前页面临时隐藏">×</button></div>
  <div class="body"><div class="target"></div><div class="chips"></div><textarea placeholder="说动作就好，例如：解决 Conflict" aria-label="当前网页任务" maxlength="8000"></textarea>
  <div class="toolbar"><label>Agent <select class="agent" aria-label="Agent"><option value="doubao">豆包 CLI</option><option value="codex">Codex</option><option value="cursor">Cursor Agent</option><option value="traex">Traex</option><option value="claude">Claude Code</option></select></label></div>
  <div class="toolbar"><span class="conversation">新会话</span><label>执行模式 <select class="mode" aria-label="执行模式"><option value="default">需要审批</option><option value="bypass_permissions">始终允许</option></select></label></div>
  <div class="actions"><button class="primary send">发送任务</button><button class="secondary stop" hidden>停止</button></div>
  <details><summary>本次页面上下文 <span class="size"></span></summary><div class="scope"><label>范围 <select class="scope-select"><option value="smart">精简（默认）</option><option value="page">页面节选</option><option value="selection">仅选中文字</option><option value="link">仅链接与标题</option></select></label></div><pre class="preview"></pre></details>
  <div class="status" role="status"></div><div class="permissions" hidden></div><div class="result" hidden></div><div class="note">非官方扩展 · 连接本机 Agent CLI</div></div></section>
  <button class="orb" title="从当前网页发起 Agent 任务" aria-label="打开Page Agent"><img alt="" draggable="false" src="${chrome.runtime.getURL('icons/128.png')}"></button>`;
  document.documentElement.appendChild(host);
  const $=s=>root.querySelector(s);
  let snapshot,selected='',busy=false,currentId='',selectionUrl=location.href,viewKey='',hasSession=false;
  let keyboard=DoubaoPageKeys.normalize(null);
  let widgetPosition=null,position=DoubaoPageWidget.restore(null,innerWidth,innerHeight),drag=null,suppressClick=false;
  function layout(){
    position=DoubaoPageWidget.clampPosition(position.x,position.y,innerWidth,innerHeight);
    host.style.left=position.x+'px';host.style.top=position.y+'px';
    const p=DoubaoPageWidget.panel(position,innerWidth,innerHeight),panel=$('.panel');
    panel.style.left=p.left+'px';panel.style.width=p.width+'px';panel.style.maxHeight=p.available+'px';
    panel.style.top=p.upward?'auto':'70px';panel.style.bottom=p.upward?'70px':'auto';
  }
  layout();
  chrome.runtime.sendMessage({type:'GET_PREFERENCES'}).then(r=>{if(r?.ok&&!drag){widgetPosition=DoubaoPageWidget.normalize(r.result.position);position=DoubaoPageWidget.restore(widgetPosition,innerWidth,innerHeight);layout();}}).catch(()=>{});
  window.addEventListener('resize',()=>{position=DoubaoPageWidget.restore(widgetPosition,innerWidth,innerHeight);layout();});
  const clean=(text,max=30000)=>String(text||'').replace(/\u0000/g,'').replace(/\r/g,'').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim().slice(0,max);
  function safeUrl(value){
    const u=new URL(value,location.href);u.username='';u.password='';
    for(const k of [...u.searchParams.keys()])if(/token|secret|password|auth|credential|api.?key|signature|^code$|session/i.test(k))u.searchParams.set(k,'[redacted]');
    if(/token|secret|password|credential|access_token|id_token|code=/i.test(u.hash))u.hash='';return u.href;
  }
  function pageKey(value){const u=new URL(value);const mr=u.pathname.match(/^(.*?\/(?:-\/)?merge_requests\/\d+)|^(.*?\/pull\/\d+)/);return u.origin+(mr?mr[0]:u.pathname+u.search+u.hash);}
  function collect(){
    if(selectionUrl!==location.href){selected='';selectionUrl=location.href;}
    const scope=$('.scope-select').value,url=safeUrl(location.href),path=new URL(url).pathname;
    const mr=path.match(/^(.*?)\/(?:-\/)?merge_requests\/(\d+)/)||path.match(/^(.*?)\/pull\/(\d+)/);
    const target=mr?{kind:'merge_request',repository:mr[1].replace(/^\//,''),number:mr[2]}:{kind:'webpage'};
    let text='',rawChars=0,dropped=0;
    if(scope==='page'||scope==='smart'){
      const base=document.querySelector('main,[role="main"],article')||document.body;
      const walker=document.createTreeWalker(base,NodeFilter.SHOW_TEXT),seen=new Set(),parts=[];
      const budget=scope==='page'?8000:mr?1200:3000;let node,visited=0,total=0;
      while((node=walker.nextNode())&&visited++<25000){
        const p=node.parentElement;if(!p||p.closest('script,style,noscript,template,input,textarea,select,nav,[role="navigation"],[contenteditable]:not([contenteditable="false"]),[hidden],[aria-hidden="true"],#doubao-page-assistant-root'))continue;
        // Smart mode excludes code diffs, editor internals and collapsed code blocks.
        if(scope==='smart'&&p.closest('pre,code,[role="code"],.monaco-editor,.view-lines,[class*="diff-line"],[class*="diff-content"],table'))continue;
        let hidden=false;
        for(let a=p;a&&a!==base.parentElement;a=a.parentElement){const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden'){hidden=true;break;}}
        if(hidden||!p.getClientRects().length)continue;
        const line=clean(node.nodeValue,2000);if(!line||/^\d+$/.test(line))continue;
        rawChars+=line.length;const key=line.toLowerCase();
        if(seen.has(key)){dropped++;continue;}seen.add(key);
        if(total>=budget)continue;
        const clipped=line.slice(0,Math.max(0,budget-total));parts.push(clipped);total+=clipped.length+1;
      }
      text=parts.join('\n').slice(0,budget);
    }
    const selection=scope==='selection'?clean(selected,3000):'';
    const out={url,title:clean(document.title,240),scope,target};
    if(text)out.text=text;if(selection)out.selection=selection;
    out.stats={textChars:text.length,rawChars,duplicatesDropped:dropped,truncated:rawChars>text.length,selectionChars:selection.length};
    return out;
  }
  function refresh(){
    snapshot=collect();const key=$('.agent').value+'|'+pageKey(snapshot.url);
    if(viewKey&&viewKey!==key&&!busy){hasSession=false;currentId='';$('.result').hidden=true;$('.result').textContent='';$('.status').textContent='';$('textarea').value='';}
    viewKey=key;
    $('.target').textContent=(snapshot.target.kind==='merge_request'?`MR !${snapshot.target.number} · `:'')+snapshot.title;$('.target').title=snapshot.url;
    $('.preview').textContent=JSON.stringify(snapshot,null,2);$('.size').textContent=`· ${JSON.stringify(snapshot).length} 字符`;
    $('.conversation').textContent=hasSession?'继续当前会话':'新会话';
  }
  async function restore(){
    const state=await chrome.runtime.sendMessage({type:'GET_STATE',url:snapshot.url,agent:$('.agent').value}).catch(()=>null);
    if(state?.ok&&state.result){
      const s=state.result;currentId=s.id;hasSession=!!s.sessionId;
      if(['connecting','running','stopping','waiting_permission'].includes(s.status))$('.mode').value=s.mode||$('.mode').value;
      setBusy(['connecting','running','stopping','waiting_permission'].includes(s.status));
      if(s.output)showResult(s.output);$('.status').textContent=statusLabel(s.status);if(s.permission)showPermission(s.permission);
    }else{hasSession=false;setBusy(false);}
    $('.conversation').textContent=hasSession?'继续当前会话':'新会话';
  }
  async function open(){
    if(selectionUrl!==location.href){selected='';selectionUrl=location.href;}selected=window.getSelection()?.toString()||selected;
    host.style.display='block';$('.panel').hidden=false;layout();refresh();
    const prefs=await chrome.runtime.sendMessage({type:'GET_PREFERENCES'}).catch(()=>null);
    if(prefs?.ok){if(!busy)$('.agent').value=prefs.result.agent||'doubao';refresh();$('.mode').value=prefs.result.mode;keyboard=DoubaoPageKeys.normalize(prefs.result.keyboard);}
    $('textarea').title=`${DoubaoPageKeys.label(keyboard.send)} 发送；${DoubaoPageKeys.label(keyboard.newline)} 换行`;
    await restore();if(!busy)$('textarea').focus();
  }
  const statusLabel=s=>({connecting:'正在连接 Agent…',running:'Agent 正在处理…',stopping:'正在停止…',waiting_permission:'等待操作权限',completed:'本轮完成，可继续补充',cancelled:'已停止，可继续补充',failed:'本轮未完成，请核实后继续',timeout:'任务超时，请检查后再发起'}[s]||s);
  function showPermission(event){
    const box=$('.permissions');box.hidden=false;box.replaceChildren();const title=document.createElement('p');title.textContent=event.title;box.appendChild(title);
    const labels={allow_once:'允许本次',allow_always:'始终允许此操作',reject_once:'拒绝本次',reject_always:'始终拒绝此操作'};
    for(const o of event.options||[]){const b=document.createElement('button');b.className='secondary';b.textContent=labels[o.kind]||o.name||o.kind;b.addEventListener('click',async e=>{if(!e.isTrusted)return;const r=await chrome.runtime.sendMessage({type:'PERMISSION',optionId:o.optionId});if(r.ok)box.hidden=true;else $('.status').textContent=r.error;});box.appendChild(b);}
    $('.status').textContent='等待操作权限';
  }
  function setBusy(value){
    busy=value;$('.send').disabled=value;$('textarea').disabled=value;$('.agent').disabled=value;$('.mode').disabled=value;$('.scope-select').disabled=value;$('.reset').disabled=value;
    root.querySelectorAll('.chip').forEach(b=>b.disabled=value);$('.stop').hidden=!value;$('.orb').classList.toggle('busy',value);
    $('.send').textContent=value?'处理中…':hasSession?'继续会话':'发送任务';if(!value)$('.permissions').hidden=true;
  }
  function showResult(text){$('.result').hidden=false;$('.result').textContent=text;$('.result').scrollTop=$('.result').scrollHeight;}
  $('.orb').addEventListener('pointerdown',e=>{
    if(!e.isTrusted||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:{...position},moved:false,panelOpen:!$('.panel').hidden};
    $('.orb').setPointerCapture(e.pointerId);
  });
  $('.orb').addEventListener('pointermove',e=>{
    if(!e.isTrusted||!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    drag.moved=true;e.preventDefault();$('.panel').hidden=true;
    position=DoubaoPageWidget.clampPosition(drag.start.x+dx,drag.start.y+dy,innerWidth,innerHeight);layout();
  });
  function endDrag(e,cancel=false){
    if(!drag||drag.id!==e.pointerId)return;
    const finished=drag;drag=null;
    if($('.orb').hasPointerCapture?.(e.pointerId))$('.orb').releasePointerCapture(e.pointerId);
    if(finished.moved){
      suppressClick=true;widgetPosition=DoubaoPageWidget.store(position,innerWidth,innerHeight);
      chrome.runtime.sendMessage({type:'SET_POSITION',position:widgetPosition}).catch(()=>{});
      if(finished.panelOpen&&!cancel){$('.panel').hidden=false;layout();}
      setTimeout(()=>{suppressClick=false;},300);
    }
  }
  $('.orb').addEventListener('pointerup',e=>{if(e.isTrusted)endDrag(e);});
  $('.orb').addEventListener('pointercancel',e=>{if(e.isTrusted)endDrag(e,true);});
  $('.orb').addEventListener('click',e=>{if(e.isTrusted&&!suppressClick)$('.panel').hidden?open():$('.panel').hidden=true;});
  $('.orb').title='点击提问 · 拖动移动 · 右键临时隐藏';
  $('.orb').addEventListener('contextmenu',e=>{if(e.isTrusted){e.preventDefault();$('.panel').hidden=true;host.style.display='none';}});
  $('.collapse').addEventListener('click',e=>{if(e.isTrusted)$('.panel').hidden=true;});
  $('.close').addEventListener('click',e=>{if(e.isTrusted){$('.panel').hidden=true;host.style.display='none';}});
  $('.settings').addEventListener('click',e=>{if(e.isTrusted)chrome.runtime.sendMessage({type:'OPEN_OPTIONS'});});
  $('.reset').addEventListener('click',async e=>{
    if(!e.isTrusted||busy)return;const r=await chrome.runtime.sendMessage({type:'RESET',url:snapshot.url,agent:$('.agent').value});
    if(r.ok){hasSession=false;currentId='';$('textarea').value='';$('.result').hidden=true;$('.result').textContent='';$('.status').textContent='已新建会话；旧会话不会删除。';refresh();setBusy(false);}else $('.status').textContent=r.error;
  });
  $('.agent').addEventListener('change',async e=>{
    if(!e.isTrusted||busy)return;
    const r=await chrome.runtime.sendMessage({type:'SET_AGENT',agent:$('.agent').value});
    if(!r.ok){$('.status').textContent=r.error;return;}
    refresh();await restore();$('.note').textContent='非官方扩展 · '+$('.agent').selectedOptions[0].textContent+' · 网页数据交给所选服务，请确认允许';
  });
  $('.mode').addEventListener('change',async e=>{
    if(!e.isTrusted||busy)return;const r=await chrome.runtime.sendMessage({type:'SET_MODE',mode:$('.mode').value});
    $('.status').textContent=r.ok?($('.mode').value==='bypass_permissions'?'始终允许：后续工具操作将不逐项审批。':'需要审批：按 CLI 的权限请求确认。'):r.error;
  });
  $('.scope-select').addEventListener('change',refresh);$('details').addEventListener('toggle',()=>{if($('details').open&&!busy)refresh();});
  const quick=/\/merge_requests\/\d+|\/pull\/\d+/.test(location.pathname)?['解决 Conflict','检查这个 MR','解释当前改动']:['总结这个页面','解释选中内容','帮我处理这个页面'];
  for(const text of quick){const b=document.createElement('button');b.className='chip';b.textContent=text;b.addEventListener('click',e=>{if(e.isTrusted&&!busy){$('textarea').value=text;if(text==='解释选中内容'){$('.scope-select').value='selection';refresh();}$('textarea').focus();}});$('.chips').appendChild(b);}
  async function send(){
    if(busy)return;const task=$('textarea').value.trim();if(!task){$('.status').textContent='先告诉所选 Agent 要做什么。';return;}
    refresh();currentId='';$('.result').hidden=true;$('.result').textContent='';setBusy(true);$('.status').textContent='正在连接 Agent…';
    try{const r=await chrome.runtime.sendMessage({type:'RUN',task,context:snapshot,agent:$('.agent').value,mode:$('.mode').value});if(!r.ok)throw new Error(r.error);currentId=r.result.id;$('textarea').value='';}
    catch(e){setBusy(false);$('.status').textContent=/Extension context invalidated/i.test(e.message)?'扩展已重新加载，请刷新当前网页后使用。':e.message;}
  }
  $('.send').addEventListener('click',e=>{if(e.isTrusted)send();});
  $('textarea').addEventListener('keydown',e=>{
    if(!e.isTrusted||busy||e.isComposing||e.keyCode===229)return;
    const action=DoubaoPageKeys.action(e,keyboard);
    if(action==='send'){e.preventDefault();e.stopPropagation();send();}
    else if(action==='newline'){
      e.preventDefault();e.stopPropagation();
      const input=$('textarea'),start=input.selectionStart,end=input.selectionEnd;
      if(input.value.length-(end-start)<input.maxLength){input.setRangeText('\n',start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}
    }
  });
  $('.stop').addEventListener('click',e=>{if(e.isTrusted){chrome.runtime.sendMessage({type:'CANCEL'});$('.status').textContent='正在停止…';}});
  document.addEventListener('mouseup',()=>{const s=window.getSelection()?.toString();if(s){selected=s;selectionUrl=location.href;}});
  chrome.runtime.onMessage.addListener(msg=>{
    if(msg.type==='TOGGLE')$('.panel').hidden?open():$('.panel').hidden=true;if(msg.type==='OPEN')open();
    if(msg.type==='JOB_EVENT'){
      const e=msg.event;if((e.pageKey&&e.pageKey!==viewKey)||(currentId&&e.id&&e.id!==currentId))return;
      if(e.type==='session'){hasSession=true;$('.conversation').textContent='继续当前会话';}
      if(e.type==='permission')showPermission(e);
      if(e.type==='status'){$('.status').textContent=e.label||statusLabel(e.status);if(e.status==='running')$('.permissions').hidden=true;}
      if(e.type==='output')showResult($('.result').textContent+e.text);
      if(e.type==='done'){setBusy(false);$('.status').textContent=statusLabel(e.status);if(e.text)showResult(e.text);$('textarea').placeholder='补充要求，继续当前会话';}
      if(e.type==='error'){setBusy(false);$('.status').textContent=e.message;}
    }
  });
})();
