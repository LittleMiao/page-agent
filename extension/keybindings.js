// Shared by content scripts, options and offline tests. No page-owned configuration.
(function(root){
  const choices=['Enter','Mod+Enter','Shift+Enter','Alt+Enter'];
  const defaults={send:'Enter',newline:'Mod+Enter'};
  function normalize(value){
    const v=value||{};
    if(!choices.includes(v.send)||!choices.includes(v.newline)||v.send===v.newline)return {...defaults};
    return {send:v.send,newline:v.newline};
  }
  function matches(e,chord){
    if(e.key!=='Enter'||e.isComposing||e.keyCode===229||e.repeat)return false;
    const mod=!!e.metaKey||!!e.ctrlKey;
    if(chord==='Enter')return !mod&&!e.shiftKey&&!e.altKey;
    if(chord==='Mod+Enter')return mod&&!e.shiftKey&&!e.altKey&&!(e.metaKey&&e.ctrlKey);
    if(chord==='Shift+Enter')return e.shiftKey&&!mod&&!e.altKey;
    if(chord==='Alt+Enter')return e.altKey&&!mod&&!e.shiftKey;
    return false;
  }
  function action(e,value){
    const v=normalize(value);
    return matches(e,v.send)?'send':matches(e,v.newline)?'newline':null;
  }
  function label(chord){return chord.replace('Mod','Command / Ctrl').replace('+','＋');}
  const api={choices,defaults,normalize,matches,action,label};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DoubaoPageKeys=api;
})(typeof globalThis!=='undefined'?globalThis:this);
