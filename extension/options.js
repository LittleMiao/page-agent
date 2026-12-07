const status=document.querySelector('#status');
async function display(){const p=await chrome.permissions.getAll();status.textContent='已允许：'+((p.origins||[]).join('、')||'仅点击扩展图标临时使用');}
document.querySelector('#all').addEventListener('click',async()=>{try{const ok=await chrome.permissions.request({origins:['https://*/*','http://*/*']});status.textContent=ok?'已开启。请刷新需要使用的网页。':'未授权，不会在网页常驻。';}catch(e){status.textContent=e.message;}});
document.querySelector('#remove').addEventListener('click',async()=>{const p=await chrome.permissions.getAll();if(p.origins?.length)await chrome.permissions.remove({origins:p.origins});status.textContent='已取消常驻权限，请刷新网页移除已显示头像。';});
document.querySelector('#grant').addEventListener('click',async()=>{try{const u=new URL(document.querySelector('#site').value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw new Error('请输入普通 HTTP(S) 网站地址。');const ok=await chrome.permissions.request({origins:[u.origin+'/*']});status.textContent=ok?'已允许该网站，请刷新网页。':'未授权。';}catch(e){status.textContent=e.message;}});
display();
