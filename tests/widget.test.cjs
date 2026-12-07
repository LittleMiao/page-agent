const assert=require('node:assert/strict'),widget=require('../extension/widget.js');
const p=widget.restore(null,1200,800);assert.deepEqual(p,{x:1122,y:716});
const moved=widget.clampPosition(-400,9000,1200,800);assert.deepEqual(moved,{x:8,y:744});
const stored=widget.store({x:500,y:300},1200,800);const restored=widget.restore(stored,1200,800);assert.deepEqual(restored,{x:500,y:300});
const resized=widget.restore(stored,600,400);assert(resized.x<=544&&resized.y<=344);
assert.equal(widget.normalize({x:'bad',y:0}),null);
for(const pos of [{x:8,y:8},{x:1122,y:716},{x:500,y:300}]){
 const panel=widget.panel(pos,1200,800);assert(pos.x+panel.left>=8);assert(pos.x+panel.left+panel.width<=1192);
 assert(panel.available>=100);
}
assert(widget.panel({x:1122,y:716},1200,800).upward);
assert(!widget.panel({x:8,y:8},1200,800).upward);
console.log('PASS drag boundaries, saved relative position, viewport resize, panel direction and horizontal bounds');
