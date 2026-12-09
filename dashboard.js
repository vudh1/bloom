/* Read-only visualization of recorded contractions. No network or storage access. */
(function(){
'use strict';
const ns='http://www.w3.org/2000/svg', valid=n=>typeof n==='number'&&Number.isFinite(n), minute=60000;
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const fmt=v=>v===null?'—':(v>=60?Math.floor(v/60)+'m ':'')+Math.floor(v%60)+'s';
const intensity={Mild:1,Moderate:2,Strong:3};
function summarize(records,range,now){
 const sorted=records.filter(r=>valid(r.start)&&r.start<=now).slice().sort((a,b)=>a.start-b.start);
 const from=range==='all'?Math.min(sorted[0]?.start??now-minute,now-minute):now-Number(range)*60*minute;
 const rows=sorted.map((r,i)=>({...r,gap:i? r.start-sorted[i-1].start:null})).filter(r=>r.start>=from);
 const lengths=rows.filter(r=>valid(r.end)&&r.end>=r.start&&r.end<=now).map(r=>(r.end-r.start)/1000);
 const gaps=rows.slice(1).map(r=>r.gap/1000);
 return {from,to:now,rows,count:rows.length,avgLength:avg(lengths),avgGap:avg(gaps),known:lengths.length,unknown:rows.filter(r=>!valid(r.end)&&r.unknown).length};
}
function el(name,attrs={},text){const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;}
function add(s,name,attrs,text){const n=el(name,attrs,text);s.append(n);return n;}
const clock=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
function frame(svg,stats,ylabels){
 svg.replaceChildren();const x0=42,x1=338,top=14,bottom=126;
 const x=t=>x0+(x1-x0)*Math.max(0,Math.min(1,(t-stats.from)/(stats.to-stats.from)));
 for(const [y,label] of ylabels){add(svg,'line',{x1:x0,x2:x1,y1:y,y2:y,class:'dash-grid'});add(svg,'text',{x:x0-6,y:y+4,'text-anchor':'end',class:'dash-axis'},label);}
 for(let i=0;i<=3;i++){const t=stats.from+(stats.to-stats.from)*i/3,p=x(t);add(svg,'line',{x1:p,x2:p,y1:top,y2:bottom,class:'dash-grid'});add(svg,'text',{x:p,y:145,'text-anchor':i===0?'start':i===3?'end':'middle',class:'dash-axis'},clock(t));}
 return {x,x0,x1,top,bottom};
}
function timeline(svg,stats,detail){
 const {x,x0,x1,bottom}=frame(svg,stats,[[38,'Strong'],[65,'Mod.'],[92,'Mild'],[126,'']]);
 const levels={1:34,2:61,3:88};
 for(const r of stats.rows){
  const a=x(r.start),complete=valid(r.end)&&r.end>=r.start&&r.end<=stats.to,known=!!intensity[r.intensity],active=!complete&&!r.unknown;
  const end=complete?r.end:active?stats.to:r.start;
  const b=x(end),width=b-a,peak=known?levels[intensity[r.intensity]]:20;
  const label=clock(r.start)+' · '+(complete?fmt((end-r.start)/1000):active?'In progress':'Duration unknown')+' · '+(known?r.intensity:'Intensity not recorded');
  let mark;
  if(!complete||width<2){mark=add(svg,'line',{x1:a,x2:a,y1:bottom,y2:bottom-(known?peak:14),class:active?'dash-active':'dash-mark', 'stroke-dasharray':!complete?'3 3':'none'});}
  else{mark=add(svg,'path',{d:'M '+a+' '+bottom+' Q '+(a+width*.25)+' '+(bottom-peak)+' '+(a+width*.5)+' '+(bottom-peak)+' Q '+(a+width*.75)+' '+(bottom-peak)+' '+b+' '+bottom,class:known?'dash-wave':'dash-unknown'});}
  mark.setAttribute('tabindex','0');mark.setAttribute('role','button');mark.setAttribute('aria-label',label);
  mark.append(el('title',{},label));const show=()=>detail.textContent=label;mark.addEventListener('click',show);mark.addEventListener('focus',show);mark.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show();}});
 }
 if(!stats.rows.length)add(svg,'text',{x:(x0+x1)/2,y:75,'text-anchor':'middle',class:'dash-axis'},'No contractions in this range');
}
function trend(svg,stats,detail,kind){
 const points=stats.rows.filter((r,i)=>kind==='gap'?i>0&&valid(r.gap):valid(r.end)&&r.end>=r.start&&r.end<=stats.to).map(r=>({start:r.start,value:kind==='gap'?r.gap/minute:(r.end-r.start)/1000}));
 const max=Math.max(kind==='gap'?5:30,...points.map(p=>p.value));const step=Math.pow(10,Math.floor(Math.log10(max)));const high=Math.ceil(max/step)*step;
 const y=v=>126-112*v/high;
 const units=kind==='gap'?'m':'s';
 const {x,x0,x1}=frame(svg,stats,[[14,high+units],[70,Number((high/2).toFixed(1))+units],[126,'0']]);
 if(points.length>1)add(svg,'polyline',{points:points.map(p=>x(p.start)+','+y(p.value)).join(' '),class:'dash-trend'});
 for(const p of points){const label=clock(p.start)+' · '+(kind==='gap'?fmt(p.value*60)+' apart':fmt(p.value)+' duration');const dot=add(svg,'circle',{cx:x(p.start),cy:y(p.value),r:3.5,class:'dash-point',tabindex:0,role:'button','aria-label':label});dot.append(el('title',{},label));const show=()=>detail.textContent=label;dot.addEventListener('click',show);dot.addEventListener('focus',show);dot.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show();}});}
 if(!points.length)add(svg,'text',{x:(x0+x1)/2,y:75,'text-anchor':'middle',class:'dash-axis'},'Not enough recorded data');
}
function render(records,now){
 const $=id=>document.getElementById(id),range=$('dashRange');if(!range)return;
 const s=summarize(records,range.value,now);
 $('dashCount').textContent=s.count;$('dashAvgGap').textContent=fmt(s.avgGap);$('dashAvgDuration').textContent=fmt(s.avgLength);
 $('dashCoverage').textContent=s.known+' of '+s.count+' contractions have a recorded duration.';
 timeline($('dashWave'),s,$('dashWaveDetail'));
 trend($('dashGap'),s,$('dashGapDetail'),'gap');trend($('dashLength'),s,$('dashLengthDetail'),'length');
}
window.BloomDashboard={render,summarize};
})();