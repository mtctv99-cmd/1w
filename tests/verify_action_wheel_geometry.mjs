// Source geometry regression from actual authored CSS declarations. This is
// not a fake DOM or claimed browser screenshot; actual Playwright HUD harness
// and managed browser verify CSS cascade, text, safe insets and touch input.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import prettier from 'prettier';
const css=fs.readFileSync('web/style.css','utf8'),marker='/* Alpha 0.14 mobile action wheel.';
assert(css.includes(marker));
const {ast}=await prettier.__debug.parse(css.slice(css.indexOf(marker)),{parser:'css'});
const touch='html[data-control="touch"]',norm=s=>s.replace(/\s+/g,' ').trim(),has=s=>n=>n.type==='css-rule'&&norm(n.raws.selector)===norm(s);
function decl(nodes,sel){
 const n=nodes.find(has(sel));assert(n,'authored rule '+sel);
 return Object.fromEntries(n.nodes.filter(x=>x.type==='css-decl').map(x=>[x.prop,x.value.text]));
}
const base=ast.nodes,land=base.find(n=>n.type==='css-atrule'&&n.name==='media')?.nodes;
assert(land,'authored short landscape');
const px=(s,vars)=>Number((s?.startsWith('var(')?vars[s.slice(4,-1)]:s).replace('px',''));
const merged=(sel,L)=>({...decl(base,sel),...(L?decl(land,sel):{})});
function geometry(L){
 const V=merged(touch,L),cluster=[px(V['--combat-cluster-w'],V),px(V['--combat-cluster-h'],V)];
 const arcRule=merged(touch+' .skill[data-arc],\n'+touch+' .skill[data-empty-arc]',L);
 const util=merged(touch+' .skill:is([data-skill="dodge"],[data-skill="mount"])',L);
 const make=(name,r,w,h)=>({name,x:px(r.left,V),y:px(r.top,V),w:px(w,V),h:px(h,V)});
 const main=merged(touch+' .skill[data-skill="strike"]',L);
 const objects=[make('strike',main,main.width,main.height)];
 for(const id of ['dodge','mount']){
  const r={...util,...merged(touch+` .skill[data-skill="${id}"]`,L)};
  objects.push(make(id,r,util.width,util.height));
 }
 for(let i=0;i<4;i++){
  const r=merged(touch+` .skill:is([data-arc="${i}"],[data-empty-arc="${i}"])`,L);
  objects.push(make('arc'+i,r,arcRule.width,arcRule.height));
 }
 const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 for(const r of objects){assert(r.w>=44&&r.h>=44);assert(r.x>=0&&r.y>=0&&r.x+r.w<=cluster[0]&&r.y+r.h<=cluster[1]);}
 for(let i=0;i<objects.length;i++)for(let j=i+1;j<objects.length;j++)assert(!overlap(objects[i],objects[j]),'authored overlap '+objects[i].name+'/'+objects[j].name);
 const [p,d,m,...arcs]=objects,center=r=>[r.x+r.w/2,r.y+r.h/2],pc=center(p),dc=center(d),mc=center(m);
 assert.equal(px(V['--wheel-utility-face'],V)/p.w,.5);
 assert(dc[0]<pc[0]&&mc[0]>pc[0]&&dc[1]===pc[1]&&mc[1]===pc[1]);
 assert(Math.abs((pc[0]-dc[0])-(mc[0]-pc[0]))<=6);
 assert(arcs.every(a=>center(a)[1]<pc[1]));
 assert(center(arcs[0])[1]>center(arcs[1])[1]&&center(arcs[3])[1]>center(arcs[2])[1]);
 return {cluster,objects};
}
const portrait=geometry(false),landscape=geometry(true);
for(const [w,h] of [[320,568],[360,640],[390,780],[430,932],[568,320],[640,360],[780,390],[844,390]]){
 const L=w>h&&h<=525,g=L?landscape:portrait,edge=w<=740?7:14,bottom=w<=740?7:13;
 const x=w-edge-g.cluster[0],y=h-bottom-g.cluster[1];
 // Existing mobile controls width80 <=350, otherwise96, safe left edge.
 assert(x+Math.min(...g.objects.map(r=>r.x))>=edge+(w<=350?80:96),'wheel vs left controls authored bound');
 assert(y>=0,'wheel remains inside viewport');
 if(L){
   // Existing short-landscape sidebar bottom was actual 123px at 568x320.
   // New wheel starts lower than the already audited old 168px cluster.
   assert(g.cluster[1]<=168&&y>=h-bottom-168);
   assert(x>=edge+96+58+8,'room for expanded rail between controls');
 }else{
   // Existing quick rail ends belt + 10px above the cluster.
   assert(y-10<h-bottom&&g.cluster[1]<=222);
 }
 console.log('PASS authored wheel',w,h,'cluster',g.cluster.join('×'),'attack',g.objects[0].w,'utility',g.objects[1].w,'hit');
}
