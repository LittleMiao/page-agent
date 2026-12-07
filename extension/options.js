const status=document.querySelector('#status');
async function display(){const p=await chrome.permissions.getAll();status.textContent='已允许：'+((p.origins||[]).join('、')||'仅点击扩展图标临时使用');const s=await chrome.storage.local.get(['executionMode','keyboardShortcuts','preferredAgent']);document.querySelector('#preferred-agent').value=['doubao','codex','cursor','traex','claude'].includes(s.preferredAgent)?s.preferredAgent:'doubao';document.querySelector('#execution-mode').value=s.executionMode==='bypass_permissions'?'bypass_permissions':'default';const keys=DoubaoPageKeys.normalize(s.keyboardShortcuts);document.querySelector('#send-key').value=keys.send;document.querySelector('#newline-key').value=keys.newline;}
document.querySelector('#all').addEventListener('click',async()=>{try{const ok=await chrome.permissions.request({origins:['https://*/*','http://*/*']});status.textContent=ok?'已开启。请刷新需要使用的网页。':'未授权，不会在网页常驻。';}catch(e){status.textContent=e.message;}});
document.querySelector('#remove').addEventListener('click',async()=>{const p=await chrome.permissions.getAll();if(p.origins?.length)await chrome.permissions.remove({origins:p.origins});status.textContent='已取消常驻权限，请刷新网页移除已显示头像。';});
document.querySelector('#grant').addEventListener('click',async()=>{try{const u=new URL(document.querySelector('#site').value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw new Error('请输入普通 HTTP(S) 网站地址。');const ok=await chrome.permissions.request({origins:[u.origin+'/*']});status.textContent=ok?'已允许该网站，请刷新网页。':'未授权。';}catch(e){status.textContent=e.message;}});
document.querySelector('#execution-mode').addEventListener('change',async e=>{if(!e.isTrusted)return;await chrome.storage.local.set({executionMode:e.target.value});status.textContent='已保存，新一轮任务时生效；运行中的任务不变。';});
document.querySelector('#save-keys').addEventListener('click',async e=>{
 if(!e.isTrusted)return;
 const send=document.querySelector('#send-key').value,newline=document.querySelector('#newline-key').value;
 if(send===newline){status.textContent='发送和换行不能使用同一快捷键。';return;}
 await chrome.storage.local.set({keyboardShortcuts:{send,newline}});status.textContent='快捷键已保存，重新打开网页面板生效。';
});
document.querySelector('#reset-keys').addEventListener('click',async e=>{
 if(!e.isTrusted)return;const keys=DoubaoPageKeys.normalize(null);
 await chrome.storage.local.set({keyboardShortcuts:keys});document.querySelector('#send-key').value=keys.send;document.querySelector('#newline-key').value=keys.newline;status.textContent='已恢复回车发送、Command / Ctrl＋回车换行。';
});
document.querySelector('#preferred-agent').addEventListener('change',async e=>{if(!e.isTrusted)return;await chrome.storage.local.set({preferredAgent:e.target.value});status.textContent='已保存默认 Agent；网页重新打开面板生效。';});
display();
