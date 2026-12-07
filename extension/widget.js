(function(root){
 const size=56,margin=8;
 function clampPosition(x,y,width,height){
  return {x:Math.max(0,Math.min(Math.max(0,width-size),Math.max(margin,x))),y:Math.max(0,Math.min(Math.max(0,height-size),Math.max(margin,y)))};
 }
 function normalize(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))}:null;}
 function restore(p,width,height){p=normalize(p);return clampPosition(p?p.x*Math.max(0,width-size):width-size-22,p?p.y*Math.max(0,height-size):height-size-28,width,height);}
 function store(p,width,height){return {x:width>size?p.x/(width-size):0,y:height>size?p.y/(height-size):0};}
 function panel(p,width,height){
  const panelWidth=Math.min(390,Math.max(160,width-16));
  const above=p.y-14,below=height-p.y-size-14;
  return {left:Math.max(8,Math.min(width-panelWidth-8,p.x+size-panelWidth))-p.x,
   upward:above>=below,available:Math.max(100,Math.max(above,below)-8),width:panelWidth};
 }
 const api={size,clampPosition,normalize,restore,store,panel};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.DoubaoPageWidget=api;
})(typeof globalThis!=='undefined'?globalThis:this);
