const vm=require('node:vm'), fs=require('node:fs'), path=require('node:path'),assert=require('node:assert/strict');
const handlers={}, store={},ports=[],notices=[];
function event(){const e={listeners:[],addListener(fn){this.listeners.push(fn);}};return e;}
const chrome={runtime:{onInstalled:event(),onStartup:event(),onMessage:event(),openOptionsPage:async()=>{},connectNative(){const port={onMessage:event(),onDisconnect:event(),sent:[],postMessage(x){this.sent.push(x)},disconnect(){}};ports.push(port);return port;}},permissions:{getAll:async()=>({origins:[]}),onAdded:event(),onRemoved:event()},scripting:{unregisterContentScripts:async()=>{},registerContentScripts:async()=>{},executeScript:async()=>{}},action:{onClicked:event()},commands:{onCommand:event()},tabs:{sendMessage:async(id,x)=>notices.push([id,x]),query:async()=>[],onRemoved:event()},storage:{session:{set:async obj=>Object.assign(store,obj),get:async key=>({[key]:store[key]}),remove:async key=>delete store[key]}}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/background.js'),'utf8'),{chrome,crypto:{randomUUID:()=>String(ports.length+1)},URL,console});
const handler=chrome.runtime.onMessage.listeners[0];
const send=(msg,tab)=>new Promise(resolve=>handler(msg,{tab},resolve));
(async()=>{
 const tab={id:7,url:'https://example.com/mr/1'};
 assert(!(await send({type:'RUN',task:'x',context:{url:'https://evil.com/mr/1'}},tab)).ok,'cross origin rejected');
 assert((await send({type:'RUN',task:'x',context:{url:tab.url}},tab)).ok);
 assert(!(await send({type:'RUN',task:'x',context:{url:tab.url}},tab)).ok,'duplicate refused');
 const port=ports[0];assert.equal(port.sent.length,1);
 port.onMessage.listeners[0]({id:'1',type:'permission',options:[{optionId:'once',name:'Allow once'}]});
 assert(!(await send({type:'PERMISSION',optionId:'bad'},tab)).ok,'invalid option refused');
 assert((await send({type:'PERMISSION',optionId:'once'},tab)).ok);
 assert.equal(port.sent[1].type,'permission');
 port.onMessage.listeners[0]({id:'1',type:'output',text:'hello'});
 port.onMessage.listeners[0]({id:'1',type:'done',status:'completed',text:'hello'});
 assert.equal(store['job:7'].status,'completed');assert.equal(store['job:7'].permission,null);
 assert((await send({type:'RUN',task:'next',context:{url:tab.url}},tab)).ok,'new run after completion');
 console.log('PASS: tab origin binding, duplicate guard, permission validation, result state, follow-up runs');
})().catch(e=>{console.error(e);process.exitCode=1;});
