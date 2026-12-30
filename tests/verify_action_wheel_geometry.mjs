// Source geometry regression from actual authored CSS declarations. This is
// not a fake DOM or claimed browser screenshot; actual Playwright HUD harness
// and managed browser verify CSS cascade, text, safe insets and touch input.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import prettier from 'prettier';
const css=fs.readFileSync('web/style.css','utf8'),marker='/* Touch HUD polish';
assert(css.includes(marker));
const {ast}=await prettier.__debug.parse(css.slice(css.indexOf(marker)),{parser:'css'});
const touch='html[data-control="touch"]',norm=s=>s.replace(/\s+/g,' ').trim(),has=s=>n=>n.type==='css-rule'&&norm(n.raws.selector)===norm(s);
function decl(nodes,sel,required=true){
 const n=nodes.find(has(sel));if(!n&&!required)return {};assert(n,'authored rule '+sel);
 return Object.fromEntries(n.nodes.filter(x=>x.type==='css-decl').map(x=>[x.prop,x.value.text]));
}
const base=ast.nodes,land=base.find(n=>n.type==='css-atrule'&&n.name==='media')?.nodes;
assert(land,'authored short landscape');
const px=(s,vars)=>Number((s?.startsWith('var(')?vars[s.slice(4,-1)]:s).replace('px',''));
const merged=(sel,L)=>({...decl(base,sel),...(L?decl(land,sel,false):{})});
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
 assert(px(V['--wheel-utility-face'],V)/p.w>=1/3&&px(V['--wheel-utility-face'],V)/p.w<=.5,'utility face is one-third to one-half of attack');
 assert(pc[0]>=cluster[0]*.70&&pc[1]>=cluster[1]*.65,'attack anchor lower-right, not symmetric arch center');
 assert(dc[0]<pc[0]&&dc[1]>pc[1]&&mc[0]>pc[0]&&mc[1]<pc[1],'Lướt SW and Ngự NE near attack');
 assert(Math.hypot(dc[0]-pc[0],dc[1]-pc[1])<=78&&Math.hypot(mc[0]-pc[0],mc[1]-pc[1])<=78,'utilities close to attack');
 const ac=arcs.map(center);
 assert(ac.every((p,i)=>i===0||(p[0]>ac[i-1][0]&&p[1]<ac[i-1][1])),'outer arc climbs from lower-left to above attack');
 assert(ac[0][0]<pc[0]-85&&Math.abs(ac[0][1]-pc[1])<=18&&ac[3][1]<pc[1]-85,'distinct lower-left and top attack positions');
 assert(ac.slice(0,3).every(p=>p[0]<pc[0]),'outer arc stays left of attack');
 return {cluster,objects};
}
const portrait=geometry(false),landscape=geometry(true);
for(const [w,h] of [[320,568],[360,640],[390,780],[430,932],[568,320],[640,360],[780,390],[844,390]]){
 const L=w>h&&h<=525,g=L?landscape:portrait,edge=7,bottom=7;
 const x=w-edge-g.cluster[0],y=h-bottom-g.cluster[1];
 // Touch compact controls width88, safe left edge.
 assert(x+Math.min(...g.objects.map(r=>r.x))>=edge+88,'wheel vs left controls authored bound');
 assert(y>=0,'wheel remains inside viewport');
 if(L){
   // Existing shortest landscape minimap/footer was actual bottom123px
   // at 568×320. Earliest wheel target must leave a gap.
   assert(g.cluster[1]<=164&&y+Math.min(...g.objects.map(r=>r.y))>=132);
   assert(x>=edge+88+48+8,'room for expanded rail between controls');
 }else{
   // Existing quick rail ends belt + 10px above the cluster.
   assert(y-10<h-bottom&&g.cluster[1]<=164);
 }
 console.log('PASS authored wheel',w,h,'cluster',g.cluster.join('×'),'attack',g.objects[0].w,'utility',g.objects[1].w,'hit');
}
