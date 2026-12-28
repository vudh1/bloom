(()=>{
'use strict'
const root=$('baby'), sheet=$('sheet'), minute=60000
const paths={
 Sleep:'M20 14a9 9 0 0 1-10-11A9.3 9.3 0 1 0 20 14ZM17 3v5m-2.5-2.5h5',
 Diaper:'M3 6h18v5a9 9 0 0 1-18 0ZM3 10h4V8M21 10h-4V8M4 14q5 0 5 5m11-5q-5 0-5 5',
 Nursing:'M12 20S2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1q0 6-10 12ZM8 12h2l2-3 2 5 2-2',
 Bottle:'M7 9h10v10q0 2-2 2H9q-2 0-2-2ZM6 6h12v3H6ZM9 6l1.5-2V3a1.5 1.5 0 0 1 3 0v1L15 6M7 13h4m-4 4h3',
 Activity:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
 Pumping:'M12 2Q5 11 5 14a7 7 0 0 0 14 0Q19 11 12 2ZM9 14q0 3 3 3',
 Growth:'M4 21V3h6v18ZM4 7h3M4 12h2m-2 5h3M17 20V5m-4 4 4-4 4 4',
 More:'M5 12h.1m6.9 0h.1m6.9 0h.1',
 Today:'M3 10l9-7 9 7v10h-6v-6H9v6H3Z',
 History:'M3 6v5h5M3 11a9 9 0 1 1 2 7M12 7v6l3 2',
 Reports:'M5 20v-7m7 7V4m7 16V9',
 Plan:'M4 5h16v16H4ZM8 3v5m8-5v5M4 11h16',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 Solids:'M6 3v7q3 4 6 0V3M9 3v18M18 21V3q-5 7 0 11',
 Medicine:'M5 12l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7Zm4-4 7 7',
 Temperature:'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0ZM12 17v-6',
 Milestone:'M5 21V4q3-2 7 0t7 0v10q-3 2-7 0t-7 0',
 Note:'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h3'
}
const colors={Sleep:'#7063ae',Diaper:'#207c76',Nursing:'#b65371',Bottle:'#3879ac',Activity:'#b47723',Pumping:'#9060a3',Growth:'#568341',More:'#476452',Solids:'#b46331',Medicine:'#bb5353',Temperature:'#3879ac',Milestone:'#ac8130',Note:'#506557'}
const kinds=Object.keys(colors).filter(k=>k!=='More')
const timed=['Sleep','Bottle','Nursing','Activity','Pumping']
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=k=>`<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k==='More'?4:1.7}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const badge=k=>`<span class="symbol" style="--tone:${colors[k]}">${icon(k)}</span>`
$('settingsBtn').innerHTML=icon('settings')
const local=t=>new Date(+t-new Date(+t).getTimezoneOffset()*minute).toISOString().slice(0,19)
const date=t=>local(t).slice(0,10)
const clock=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
const day=(d,n=0)=>{let t=new Date(d+'T00:00');return t.setDate(t.getDate()+n)}
const dur=ms=>{let m=Math.floor(ms/minute);return m>=60?Math.floor(m/60)+'h '+m%60+'m':m?m+'m':Math.max(0,Math.floor(ms/1000))+'s'}
const stopwatch=ms=>[Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')
const ago=t=>now()-t<minute?'Just now':now()-t>=86400000?Math.floor((now()-t)/86400000)+'d ago':dur(now()-t)+' ago'
const sum=(a,f)=>a.reduce((v,r)=>v+(+f(r)||0),0)
const round=n=>Math.round(n*100)/100
const btn=(a,s,c='')=>`<button type="button" class="${c}" data-do="${esc(a)}">${s}</button>`
const tabs=(action,list,value,label=x=>x)=>'<div class="tapTabs">'+list.map(x=>'<button type="button" data-do="'+action+':'+x+'" aria-pressed="'+(value===x)+'">'+label(x)+'</button>').join('')+'</div>'
const field=(name,title,value='',type='text',extra='')=>`<label>${title}<input name="${name}" value="${esc(value)}" type="${type}" ${type==='number'?'step="any" min="0"':''} ${extra}></label>`
const swatches={Yellow:'#f6cd38',Green:'#689a49',Brown:'#905934',Black:'#242628',Red:'#dc5546',White:'#fff'}
function choose(name,arr,v,title=''){
 const current=v??arr[0]
 return '<fieldset class="tapGroup"><legend>'+esc(title||name)+'</legend><div class="choices">'+arr.map(x=>{
  const dot=name==='color'&&swatches[x]?'<i style="background:'+swatches[x]+'"></i>':''
  return '<label><input type="radio" name="'+name+'" value="'+esc(x)+'" '+(x===current?'checked':'')+'><span>'+dot+esc(x||'Skip')+'</span></label>'
 }).join('')+'</div></fieldset>'
}
let page='Today',selected=date(now()),filter='All',metric='Sleep',range=7,child=store.settings.child||'first',profiles,records,profile,prefs
function read(){
 const map=new Map()
 profiles=new Map([['first',{name:'Baby'}]])
 for(const e of store.events){
  if(e.type==='profile')profiles.set(e.child,e)
  if(e.type==='baby'&&e.child===child&&kinds.includes(e.kind))map.set(e.key,e)
 }
 if(!profiles.has(child))child='first'
 profile=profiles.get(child)
 prefs=store.settings.babies?.[child]||{}
 records=[...map.values()].filter(r=>!r.removed).sort((a,b)=>b.start-a.start)
}
const unit=()=>prefs.unit||'ml'
const volume=n=>round(n/(unit()==='oz'?29.57353:1))
const ml=n=>+n*(unit()==='oz'?29.57353:1)
const amount=n=>volume(n)+' '+unit()
const secs=r=>r.running&&!r.paused?Math.max(0,now()-r.since):0
const elapsed=r=>r.running?(r.total||0)+secs(r):Math.max(0,(r.end||r.start)-r.start-(r.breaks||0))
function daily(d){
 const a=day(d),b=day(d,1)
 const list=records.filter(r=>r.start<b&&(r.start>=a||r.kind==='Sleep'&&(r.running?now():r.end)>a))
 const by=k=>list.filter(r=>r.kind===k)
 return {list,Sleep:sum(by('Sleep'),r=>Math.max(0,Math.min(b,r.running?now():r.end)-Math.max(a,r.start))),Feeds:by('Bottle').length+by('Nursing').length,
 Bottle:sum(by('Bottle'),r=>r.ml),Nursing:sum(by('Nursing'),elapsed),Diaper:by('Diaper').length,
 Wet:by('Diaper').filter(r=>['Wet','Mixed'].includes(r.detail)).length,
 Dirty:by('Diaper').filter(r=>['Dirty','Mixed'].includes(r.detail)).length,
 Activity:sum(by('Activity'),elapsed),Pumping:sum(by('Pumping'),r=>r.ml)}
}
const art=`<svg class="art" viewBox="0 0 340 150" preserveAspectRatio="none" aria-hidden="true">
<defs><linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".68" stop-color="white"/></linearGradient><mask id="veil"><rect width="340" height="150" fill="url(#fade)"/></mask></defs>
<g mask="url(#veil)"><circle cx="270" cy="52" r="42" fill="#fff7de" opacity=".4"/><circle cx="270" cy="52" r="31" fill="#fff4cf"/>
<path d="M0 134Q108 127 188 88T290 78L340 55V150H0" fill="#c1d9ca"/>
<path d="M0 147Q98 78 198 110T340 75V150H0" fill="#96beac"/>
<path d="M0 150Q130 114 187 130T340 99V150" fill="#75a18d"/>
<path d="M140 150Q226 105 340 144V150" fill="#588674"/>
${[224,237,308,319,332].map((x,i)=>`<path transform="translate(${x} ${i<2?130:118-i*3}) scale(${[.53,.77,.7,1,.58][i]})" fill="#497866" d="M0-48l-9 22h4l-9 17h12V0h4v-9h12L5-26h4Z"/>`).join('')}
<path d="M188 50q5-2 8 3 2-6 7-6m7-15q4-2 7 2 2-5 6-5" fill="none" stroke="#537967" stroke-width="1.6" stroke-linecap="round"/></g></svg>`
function describe(r){
 const k=r.kind
 return [r.detail,k==='Bottle'&&(r.ml?amount(r.ml):r.running?'Feeding':'Add volume'),k==='Pumping'&&amount(r.ml),timed.includes(k)&&!r.running&&elapsed(r)>0&&dur(elapsed(r)),
 k==='Nursing'&&!r.running&&r.left!=null&&('L '+dur(r.left+ (r.detail==='Left'?secs(r):0))+' · R '+dur(r.right+(r.detail==='Right'?secs(r):0))),
 r.weight&&r.weight+' kg',r.length&&r.length+' cm',r.head&&'Head '+r.head+' cm',r.place,r.reaction,r.dose,r.temp&&r.temp+' °'+r.scale,r.color,r.texture,r.rash&&'Diaper rash',r.note].filter(Boolean).join(' · ')
}
const row=r=>btn('edit:'+r.key,badge(r.kind)+'<span>'+r.kind+'<small>'+esc(describe(r))+(r.running?' · '+liveClock(r):'')+'</small></span><small>'+clock(r.start)+(r.end?' – '+clock(r.end):'')+'</small>','log row')
const stats=(...pairs)=>'<div class="stats">'+pairs.map(([x,y])=>'<div class="stat"><strong>'+x+'</strong><small>'+y+'</small></div>').join('')+'</div>'
const card=s=>'<div class="card">'+s+'</div>'
const tile=k=>{
 const last=records.find(r=>r.kind===k)
 const info=last?.running?liveClock(last):last?ago(last.start):k==='More'?'All trackers':'Add entry'
 const detail=last&&!last.running&&(k==='Bottle'||k==='Pumping'?last.ml&&amount(last.ml):k==='Sleep'?dur(elapsed(last)):last.detail)
 return btn('new:'+k,badge(k)+'<span>'+k+'<small>'+info+(detail?' · '+esc(detail):'')+'</small></span>','tile glass')
}
function liveClock(r,side=''){
 return `<span class="counter" data-clock="${esc(r.key)}" data-side="${side}">${clockValue(r,side)}</span>`
}
function clockValue(r,side){
 return stopwatch(side?(r[side.toLowerCase()]||0)+(side===r.detail?secs(r):0):elapsed(r))
}
function refreshClocks(){
 for(const scope of [root,sheet]){
  if(scope===sheet&&!sheet.open)continue
  for(const node of scope.querySelectorAll('[data-clock]')){
   const current=records.find(r=>r.key===node.dataset.clock)
   const value=current?clockValue(current,node.dataset.side):'—'
   if(node.textContent!==value)node.textContent=value
  }
 }
}
setInterval(refreshClocks,250)
function previousNursing(r){
 const last=records.find(x=>x.kind==='Nursing'&&!x.running&&x.key!==r.key&&x.start<=r.start)
 if(!last)return '<small>No previous nursing session</small>'
 const when=date(last.start)===date(now())?'':new Date(last.start).toLocaleDateString('en-US',{month:'short',day:'numeric'})+' '
 return '<small>Last nursed · '+when+clock(last.start)+' · '+ago(last.start)+'<br>'+(['Left','Right'].includes(last.detail)?'Ended on ':'Sides · ')+esc(last.detail)+(last.left==null?'':' · Left '+dur(last.left)+' · Right '+dur(last.right))+'</small>'
}
function sideClocks(r){
 return '<div class="sideClocks">'+['Left','Right'].map(side=>'<div class="'+(r.detail===side?'currentSide':'')+'">'+(r.detail===side?'● ':'')+side+'<br>'+liveClock(r,side)+'</div>').join('')+'</div>'
}
function activeCard(r){
 const nursing=r.kind==='Nursing'
 return btn('edit:'+r.key,'<span class="row">'+badge(r.kind)+'<span>'+r.kind+(r.detail?' · '+esc(r.detail):'')+'<small>'+(r.paused?'Paused':'Started '+clock(r.start))+'</small></span><b>'+liveClock(r)+'</b></span>'+(nursing?sideClocks(r)+previousNursing(r):''),'activeRow')
}

function home(){
 const d=daily(date(now())),sleep=records.find(r=>r.kind==='Sleep'&&r.running)||records.find(r=>r.kind==='Sleep')
 const feed=records.find(r=>['Bottle','Nursing'].includes(r.kind))
 const active=records.filter(r=>r.running)
 const title=sleep?.running?'Asleep · '+liveClock(sleep):sleep?'Awake · '+dur(now()-sleep.end):'Track sleep'
 return `<div class="row between">${btn('profile',esc(profile.name)+' ⌄','plain')}<small>${new Date().toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})}</small></div>
 <div class="glass hero">${art}<div><span class="kicker">${sleep?.running?'Since '+clock(sleep.start):sleep?'Woke at '+clock(sleep.end):'Sleep timer'}</span><h2>${title}</h2>${sleep?.running?btn('stop:'+sleep.key,'End sleep')+' '+btn('retime:'+sleep.key,'Edit start'):btn('sleep','▷ &nbsp; Start sleep')}</div></div>
 ${active.filter(r=>r.kind!=='Sleep').map(activeCard).join('')}
 ${reminders()}
 ${card(stats([dur(d.Sleep),'Sleep'],[d.Feeds,'Feeds'],[d.Diaper,'Diapers'])+'<div class="row between" style="margin-top:10px"><small>'+amount(d.Bottle)+' bottle</small><small>'+d.Wet+' wet · '+d.Dirty+' dirty</small></div>'+(feed?'<p class="sub" style="margin-top:6px">Last feed · '+clock(feed.start)+' · '+ago(feed.start)+'</p>':''))}
 <div class="row between"><h2>Quick log</h2>${btn('quick','Text log ✧','plain')}</div>
 <div class="grid">${[...(prefs.tiles||kinds.slice(0,7)),'More'].map(tile).join('')}</div>
 ${card('<div class="row between"><h2>Recent</h2>'+btn('page:History','View all ›','plain')+'</div>'+(records.slice(0,4).map(row).join('')||'<p class="empty">Your first entry will appear here.</p>'))}`
}
let calendarMode='Week'
function selectPeriod(step){
 if(calendarMode==='Day'||calendarMode==='List')selected=date(Math.min(now(),day(selected,step)))
 else if(calendarMode==='Week')selected=date(Math.min(now(),day(selected,7*step)))
 else{
  const target=new Date(day(selected)),n=target.getDate()
  target.setDate(1)
  target.setMonth(target.getMonth()+step)
  const last=new Date(target.getFullYear(),target.getMonth()+1,0).getDate()
  selected=date(Math.min(now(),target.setDate(Math.min(n,last))))
 }
}
function calendarEntries(d){
 const a=day(d),b=day(d,1)
 return records.filter(r=>(filter==='All'||r.kind===filter)&&r.start<b&&(r.start>=a||(r.running?now():r.end)>a)).reverse()
}
function calendarDay(d,items){
 const dots=kinds.filter(k=>items.some(r=>r.kind===k)).map(k=>'<i style="background:'+colors[k]+'"></i>').join('')
 return `<button class="dateCell" data-do="day:${d}" aria-label="${d}, ${items.length} entries" aria-pressed="${d===selected}" ${d===date(now())?'aria-current="date"':''} ${d>date(now())?'disabled':''}>${Number(d.slice(-2))}<span>${dots}</span></button>`
}
function calendarTrack(d,items){
 const a=day(d),b=day(d,1)
 const fraction=t=>Math.max(0,Math.min(1,(t-a)/(b-a)))
 const lanes=[]
 const blocks=items.map(r=>{
  const top=Math.min(.978,fraction(r.start)),bottom=Math.max(top+.022,fraction(r.running?now():r.end||r.start))
  let lane=lanes.findIndex(end=>end<=top)
  if(lane<0)lane=lanes.length
  lanes[lane]=bottom
  return {r,lane,top,bottom}
 })
 return '<div class="track '+(selected===d?'chosen':'')+'">'+blocks.map(({r,lane,top,bottom})=>{
  const title=esc(r.kind+' · '+clock(r.start)+' '+describe(r))
  return `<button title="${title}" aria-label="${title}" data-do="edit:${esc(r.key)}" style="background:${colors[r.kind]};top:${100*top}%;height:${100*(bottom-top)}%;left:${100*lane/lanes.length}%;width:${100/lanes.length}%">${calendarMode==='Day'?esc((r.kind==='Diaper'||r.kind==='Sleep'?r.detail||r.kind:r.kind)+' · '+clock(r.start)):''}</button>`
 }).join('')+(d===date(now())?'<i class="nowLine" style="top:'+100*fraction(now())+'%"></i>':'')+'</div>'
}
function historyView(){
 const d=daily(selected),focus=new Date(day(selected)),week=calendarMode!=='Month'
 const first=week?day(selected,-focus.getDay()):new Date(focus.getFullYear(),focus.getMonth(),1).getTime()
 const count=week?7:new Date(focus.getFullYear(),focus.getMonth()+1,0).getDate()
 const days=Array.from({length:count},(_,i)=>date(day(date(first),i)))
 const items=days.map(calendarEntries)
 const headings=['Su','Mo','Tu','We','Th','Fr','Sa'].map(x=>'<small>'+x+'</small>').join('')
 const dates=days.map((v,i)=>calendarDay(v,items[i])).join('')
 const hours=Array.from({length:13},(_,i)=>'<small>'+((i*2)%12||12)+(i<6||i===12?'a':'p')+'</small>').join('')
 const tracks=calendarMode==='List'?'':calendarMode==='Day'?'<div class="dayTrack" data-date="'+selected+'"><div class="timeGrid"><div class="axis">'+hours+'</div>'+calendarTrack(selected,calendarEntries(selected))+'</div></div>':week?'<div class="timeGrid"><div class="axis">'+hours+'</div>'+days.map((v,i)=>calendarTrack(v,items[i])).join('')+'</div>':''
 const legend=tabs('legend',['All',...kinds.filter((k,i)=>i<7||k===filter||records.some(r=>r.kind===k))],filter,k=>(colors[k]?'<i style="background:'+colors[k]+'"></i>':'')+k)
 const title=week&&days[0].slice(0,7)!==days[6].slice(0,7)
  ?new Date(first).toLocaleDateString('en-US',{month:'short',day:'numeric'})+' – '+new Date(day(days[6])).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
  :focus.toLocaleDateString('en-US',{month:'long',year:'numeric'})
 const agenda=calendarEntries(selected).map(r=>'<div class="agenda" style="--event:'+colors[r.kind]+'">'+(r.start<day(selected)?'<small>From previous day</small>':'')+row(r)+'</div>').join('')
 return `<div class="row between"><h2>History</h2>${btn('today','Today','plain')}${btn('new:More','＋ Add')}</div>
 ${btn('import','Import Huckleberry CSV')}
 <div class="glass calendar">
 <div class="row between">${btn('prev','‹')}<strong>${title}</strong>${btn('next','›')}</div>
 ${tabs('mode',['Day','Week','Month','List'],calendarMode)}
 <div class="legend">${legend}</div>
 <div class="dateGrid ${week?'weekDates':''}">${headings}${week?'':'<span></span>'.repeat(new Date(first).getDay())}${dates}</div>${tracks}
 </div>
 <div class="row between">${btn('yesterday','‹')}<input aria-label="History date" id="datePick" type="date" max="${date(now())}" value="${selected}">${btn('tomorrow','›')}</div>
 ${card(stats([dur(d.Sleep),'Sleep'],[d.Feeds,'Feeds'],[d.Diaper,'Diapers'])+'<p class="sub" style="text-align:center;margin-top:12px">'+d.Wet+' wet · '+d.Dirty+' dirty · '+amount(d.Bottle)+' bottle · '+amount(d.Pumping)+' pumped</p>')}
 ${card(agenda||'<p class="empty">No matching entries for this day.</p>')}
 ${btn('csv','Export all baby entries as CSV')}`
}
function reports(){
 const days=Array.from({length:range},(_,i)=>date(day(date(now()),i-range+1)))
 const data=days.map(daily)
 const growth=['Weight','Length','Head'].includes(metric)
 const points=growth?records.filter(r=>r.kind==='Growth'&&+r[metric.toLowerCase()]).slice(0,range).reverse().map(r=>[date(r.start),+r[metric.toLowerCase()]]):data.map((v,i)=>[days[i],v[metric]])
 const fmt=n=>['Sleep','Nursing','Activity'].includes(metric)?dur(n):['Bottle','Pumping'].includes(metric)?amount(n):round(n)+(growth?(metric==='Weight'?' kg':' cm'):'')
 const max=Math.max(1,...points.map(p=>p[1])),total=sum(points,p=>p[1])
 return `<h2>Reports</h2><div class="glass reportTabs">${tabs('metric',['Sleep','Feeds','Bottle','Nursing','Diaper','Wet','Dirty','Activity','Pumping','Weight','Length','Head'],metric)}
 ${tabs('range',[7,14,30],range,n=>n+(growth?' entries':' days'))}</div>
 ${card(points.length?`<small>${growth?'Latest':'Daily average including empty days'}</small><h2>${fmt(growth?points.at(-1)[1]:total/range)}</h2>
 <div class="chart">${points.map(([d,v])=>'<div title="'+d+' · '+fmt(v)+'"><i style="height:'+Math.max(2,115*v/max)+'px"></i><small>'+(range===7?d.slice(8):'')+'</small></div>').join('')}</div>
 ${points.reverse().map(([d,v])=>btn('day:'+d,'<span>'+d+'</span>'+fmt(v),'row between log')).join('')}`:'<p class="empty">Add a growth measurement to see your chart.</p>')}
 <h2>Daily patterns</h2>
 ${card('<p class="sub">Sleep · Nursing · Bottle · Diaper</p>'+days.slice(-7).map(d=>{
 const start=day(d),end=day(d,1),pos=t=>100*(t-start)/(end-start)
 return '<div class="row"><small>'+d.slice(5)+'</small><div style="position:relative;flex:1;background:var(--soft);height:34px;margin:5px 0">'+daily(d).list.map(r=>{
 const lane=['Sleep','Nursing','Bottle','Diaper'].indexOf(r.kind)
 if(lane<0)return ''
 return '<i style="position:absolute;top:'+lane*8+'px;left:'+Math.min(99,Math.max(0,pos(r.start)))+'%;height:7px;background:'+colors[r.kind]+';border-radius:6px;width:'+Math.max(1,pos(Math.min(end,r.running?now():r.end||r.start))-Math.max(0,pos(r.start)))+'%"></i>'
 }).join('')+'</div></div>'}).join('')+'<div class="row between"><small>Midnight</small><small>Noon</small><small>Midnight</small></div>')}`
}
const alarms=['Feeds','Diaper','Pumping','Sleep','Medicine']
function reminders(){
 return alarms.map(k=>{
 const last=records.find(r=>k==='Feeds'?['Bottle','Nursing'].includes(r.kind):r.kind===k)
 if(!last||!+prefs[k]||last.running)return ''
 const due=(k==='Sleep'?last.end:last.start)+prefs[k]*minute
 return btn('page:Plan',k+' · '+(due<=now()?'Reminder due':clock(due)+' · in '+dur(due-now())),'glass')
 }).join('')
}
function plan(){
 const sleeps=records.filter(r=>r.kind==='Sleep'&&!r.running).slice(0,15)
 const gaps=sleeps.slice(0,-1).map((r,i)=>r.start-sleeps[i+1].end).filter(v=>v>0&&v<12*60*minute).sort((a,b)=>a-b)
 const median=gaps[Math.floor(gaps.length/2)]
 const ageOK=profile.birth&&new Date(profile.birth+'T00:00').setMonth(new Date(profile.birth+'T00:00').getMonth()+2)<=now()
 let estimate='Sleep estimates appear from two months with a birthday and four or more logged sleeps.'
 if(ageOK&&gaps.length>=3)estimate='Typical time awake · '+dur(median)+(records.some(r=>r.running&&r.kind==='Sleep')?'':'<br>Estimated next sleep · '+new Date(sleeps[0].end+median).toLocaleString())
 let t=+new Date(date(now())+'T'+(prefs.morning||'07:00'))
 const schedule=Array.from({length:+prefs.naps||0},(_,i)=>{t+=prefs.awake*minute;let start=t;t+=prefs.nap*minute;return '<p>Nap '+(i+1)+' · '+clock(start)+' – '+clock(t)+'</p>'})
 return '<h2>Plan</h2>'+card('<h3>Sleep patterns</h3><p>'+estimate+'</p><small>Based on recent logged intervals under 12 hours. Use as a reference only.</small>')+
 card('<div class="row between"><h2>Daily schedule</h2>'+btn('schedule','Edit')+'</div>'+(schedule.length?schedule.join('')+'<p>Bedtime · '+clock(t+prefs.awake*minute)+'</p>':'<small>Set your own wake time, nap lengths and time awake.</small>'))+
 card('<div class="row between"><h2>Reminders</h2>'+btn('alarms','Edit')+'</div><p class="sub">Shown on Today while Bloom is open. Intervals start at the last entry, or at wake-up for sleep.</p>'+alarms.filter(k=>+prefs[k]).map(k=>'<p>'+k+' · '+prefs[k]+' min</p>').join(''))+reminders()
}
function paint(){
 read()
 const timers=page==='Today'?'':records.filter(r=>r.running&&(page!=='History'||filter==='All'||filter===r.kind)).map(r=>btn('edit:'+r.key,esc(r.kind)+(r.detail?' · '+esc(r.detail):'')+'<b>'+(r.paused?'Paused · ':'')+liveClock(r)+'</b>','activeRow compactTimer')).join('')
 const output=timers+({Today:home,History:historyView,Reports:reports,Plan:plan})[page]()+
 '<nav class="glass dock">'+['Today','History','Reports','Plan'].map(k=>'<button data-do="page:'+k+'" aria-current="'+(page===k)+'">'+icon(k)+k+'</button>').join('')+'</nav>'
 if(root.lastOutput!==output){
  const oldTrack=root.querySelector('.dayTrack')
  const position=oldTrack?.dataset.date===selected?oldTrack.scrollTop:null
  root.innerHTML=output
  const track=root.querySelector('.dayTrack')
  if(track){
   const anchor=selected===date(now())?now():calendarEntries(selected).at(-1)?.start||day(selected)
   const fraction=(anchor-day(selected))/(day(selected,1)-day(selected))
   track.scrollTop=position??(fraction*track.scrollHeight-track.clientHeight*.65)
  }
  root.lastOutput=output
 }
 if(sheet.open&&openVersion&&sheet.querySelector('[data-clock]')&&typeof sheet.querySelectorAll==='function'){
  const node=sheet.querySelectorAll('[data-clock]')[0]
  if(node){
   const current=records.find(r=>r.key===node.dataset.clock)
   if(!current?.running)sheet.close()
   else if(current.id!==openVersion)editor(current)
  }
 }
}
window.paintBaby=paint
window.toggleLabor=on=>{
 $('settings').close()
 $('legacy').hidden=$('laborNotice').hidden=!on
 root.hidden=on
 scrollTo(0,0)
}
let openVersion
function dialog(title,html,save){
 openVersion=null
 sheet.oncancel=null
 sheet.innerHTML='<form><div class="row between"><h2>'+title+'</h2>'+btn('close','Close','link')+'</div>'+html+'<p role="alert" class="error"></p>'+(save?'<button class="solid">Save</button>':'')+'</form>'
 sheet.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  if(save)save(Object.fromEntries(new FormData(e.target)),e.target)
 }
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
const fail=s=>sheet.querySelector('.error').textContent=s
function commit(r,changes){
 const {at,id,type,...values}=r
 sheet.close()
 add('baby',{...values,...changes,child,key:r.key||uuid()})
}
function fresh(r){
 if(r.id&&records.find(e=>e.key===r.key)?.id!==r.id){fail('This entry changed on another device. Close and reopen it.');return false}
 return true
}
function start(r){
 if(records.some(x=>x.kind===r.kind&&x.running))return fail('A timer is already running.')
 commit(r,{running:true,since:r.start,total:0,left:r.kind==='Nursing'?0:undefined,right:r.kind==='Nursing'?0:undefined})
}
function advance(r,action){
 if(!fresh(r))return
 const since=now(),part=r.paused?0:Math.max(0,since-r.since)
 const total=(r.total||0)+part,delta={total,since,startCorrection:undefined}
 if(r.kind==='Nursing')delta[r.detail.toLowerCase()]=r[r.detail.toLowerCase()]+part
 if(action==='switch')delta.detail=r.detail==='Left'?'Right':'Left'
 if(action==='pause')delta.paused=!r.paused
 if(action==='stop')Object.assign(delta,{running:false,paused:false,end:delta.since,breaks:delta.since-r.start-total})
 commit(r,delta)
 if(action!=='stop'||['Pumping','Bottle'].includes(r.kind))editor(records.find(x=>x.key===r.key))
}
// Each pause, resume or side change creates a version. Rebuild the active
// intervals so moving the start forward never counts a pause as feeding.
function sessionSpans(r,until){
 const versions=store.events.filter(e=>e.type==='baby'&&e.child===child&&e.key===r.key&&e.running)
 const spans=[]
 for(let i=0;i<versions.length;i++){
  const v=versions[i]
  if(v.startCorrection){
   spans.length=0
   spans.push(...v.startCorrection)
  }
  const end=versions[i+1]?.since??until
  if(!v.paused&&end>v.since)spans.push([v.since,end,v.detail])
 }
 return spans
}
function editStart(r){
 const initial=local(r.start).slice(0,16)
 dialog('Edit start time','<div class="timer"><small>'+r.kind+(r.paused?' · Paused':' · Running')+'</small><div class="digits">'+liveClock(r)+'</div></div>'+
  field('start','Start date and time',initial,'datetime-local','required')+
  '<div class="presets">'+[-10,-5,-1,1,5,10].map(n=>'<button type="button" data-shift="'+n+'">'+(n>0?'+':'')+n+'</button>').join('')+'</div>'+
  '<small>Adjust by minutes. '+(r.kind==='Nursing'?'Extra time goes to the first side. ':'')+'Pauses stay excluded.</small>'+
  btn('edit:'+r.key,'Cancel','link'),v=>{
   if(!fresh(r))return
   const t=now(),start=v.start===shown?exact:Date.parse(v.start)
   if(!validTime(start)||start>t)return fail('Choose a start time no later than now.')
   if(start===r.start)return editor(r)
   if(r.kind==='Sleep'&&records.some(x=>x.kind==='Sleep'&&x.key!==r.key&&(x.running||x.end>start)))return fail('This overlaps another sleep entry.')
   const spans=sessionSpans(r,t)
   const side=spans[0]?.[2]||r.detail
   if(start<r.start)spans.unshift([start,r.start,side])
   const kept=spans.filter(([,end])=>end>start).map(([a,b,s])=>[Math.max(a,start),b,s])
   const delta={start,since:t,total:sum(kept,([a,b])=>b-a),startCorrection:kept}
   if(r.kind==='Nursing'){
    delta.left=sum(kept,([a,b,s])=>s==='Left'?b-a:0)
    delta.right=delta.total-delta.left
   }
   commit(r,delta)
   editor(records.find(x=>x.key===r.key))
  })
 openVersion=r.id
 const input=sheet.querySelector('input[name=start]')
 let shown=initial,exact=r.start
 sheet.querySelector('button.solid').textContent='Save start time'
 for(const b of sheet.querySelectorAll('[data-shift]'))b.onclick=()=>{
  const base=input.value===shown?exact:Date.parse(input.value)
  if(!validTime(base))return fail('Choose a start date and time.')
  const next=base+Number(b.dataset.shift)*minute
  if(next>now())return fail('Choose a start time no later than now.')
  exact=next
  input.value=shown=local(next).slice(0,16)
  fail('')
 }
}
function editor(r){
 const k=r.kind
 if(r.running){
 dialog(k,'<div class="timer"><small>'+(r.paused?'Paused · ':'')+esc(r.detail||k)+' · '+clock(r.start)+'</small><div class="digits">'+liveClock(r)+'</div></div>'+
 (k==='Nursing'?sideClocks(r)+previousNursing(r):'')+
 btn('retime:'+r.key,'Edit start time · '+clock(r.start))+
 (k==='Sleep'?'':btn('pause:'+r.key,r.paused?'Resume':'Pause'))+(k==='Nursing'?btn('switch:'+r.key,'Switch to '+(r.detail==='Left'?'Right':'Left')):'')+btn('stop:'+r.key,'End '+k.toLowerCase(),'solid')+btn('remove:'+r.key,'Discard timer','link'))
 openVersion=r.id;return
 }
 const num=(a,b,v=r[a],extra='')=>field(a,b,v,'number',extra)
 const pick=(a,b,arr)=>choose(a,arr,r[a],b)
 const quantity=(name,title,val,steps)=>num(name,title,val)+'<div class="presets">'+steps.map(n=>'<button type="button" data-set="'+name+'" value="'+n+'">'+n+'</button>').join('')+'</div>'
 const pour=(name,title,val)=>quantity(name,title+' ('+unit()+')',val?volume(val):'',unit()==='oz'?[.5,1,1.5,2,3,4]:[15,30,45,60,90,120])
 const timer=timed.includes(k)&&!r.id
 const nurse=timer&&k==='Nursing'
 const last=nurse&&records.find(x=>x.kind===k&&!x.running&&x.start<=r.start)
 const sideButtons=nurse?'<div class="startSides">'+['Left','Right'].map(side=>btn('begin:'+side,'<span>▶︎ '+side+'</span>'+(last?.detail===side?'<small>Last side</small>':''))).join('')+'</div>':''
 const text=(a,b)=>field(a,b,r[a],'text','required')
 let fields=''
 switch(k){
 case 'Diaper':fields=choose('detail',['Wet','Dirty','Mixed','Dry'],r.detail,'Diaper type')+
 '<div class="stool">'+pick('color','Color',['','Yellow','Green','Brown','Black','Red','White','Other'])+pick('texture','Consistency',['','Seedy','Soft','Runny','Firm','Hard','Mucousy','Loose','Solid','Pebbles'])+'</div>'+
 '<label class="check"><input type="checkbox" name="rash" '+(r.rash?'checked':'')+'>Diaper rash</label>';break
 case 'Sleep':fields=choose('detail',r.detail==='Sleep'?['Sleep','Nap','Night']:['Nap','Night'],r.detail,'Sleep type')+pick('place','Location',['','Crib','Bassinet','Contact','Stroller','Other']);break
 case 'Bottle':fields=choose('detail',['Breast milk','Formula','Mixed','Other'],r.detail,'Milk type')+pour('volume','Amount',r.ml);break
 case 'Nursing':fields=previousNursing(r)+sideButtons+
 (nurse?'<details class="manual"><summary>Manual entry</summary>':'')+
 choose('detail',['Left','Right',...(['Both','Unspecified'].includes(r.detail)?[r.detail]:[])],r.detail,'Ending side')+
 quantity('left','Left minutes',r.left==null?'':round(r.left/minute),[5,10,15,20,30])+
 quantity('right','Right minutes',r.right==null?'':round(r.right/minute),[5,10,15,20,30])+
 (nurse?'</details>':'');break
 case 'Pumping':fields=choose('pumpMode',['Total','Left / right'],r.pumpMode||(!r.pumpL&&!r.pumpR&&r.ml?'Total':'Left / right'),'Record by')+
 '<div class="combined">'+pour('combined','Total',r.ml)+'</div><div class="split">'+pour('pumpL','Left',r.pumpL)+pour('pumpR','Right',r.pumpR)+'</div>';break
 case 'Activity':fields=pick('detail','Activity',['Tummy time','Skin-to-skin','Story time','Outdoor play','Indoor play','Teeth brushing','Screen time','Bath time','Other']);break
 case 'Growth':fields=num('weight','Weight (kg)')+num('length','Length (cm)')+num('head','Head circumference (cm)');break
 case 'Solids':fields=text('detail','Food')+pick('reaction','Reaction',['','None observed','Liked','Disliked','Possible reaction']);break
 case 'Medicine':fields=text('detail','Medicine')+text('dose','Dose and unit');break
 case 'Temperature':fields=num('temp','Temperature',r.temp,'required')+choose('scale',['F','C'],r.scale,'Unit');break
 case 'Milestone':fields=text('detail','Milestone')
 }
 const end=timed.includes(k)&&k!=='Nursing'
 const feeding=timer&&['Nursing','Bottle'].includes(k)
 dialog(badge(k)+' '+k,(feeding?tabs('feed',['Nursing','Bottle'],k):'')+
 field('start','Start',local(r.start),'datetime-local','step="1" required')+fields+
 (timer&&!nurse?btn('begin','▶︎ Start timer','solid'):'')+
 (end?field('end','End'+(k==='Sleep'?'':' (optional)'),r.end?local(r.end):'','datetime-local','step="1"'):'')+
 field('note','Notes',r.note,'text',k==='Note'?'required':'')+(r.id?btn('remove:'+r.key,'Delete entry','link'):''),v=>save(v,false))
 openVersion=r.id
 const form=sheet.querySelector('form')
 let dirty=false
 const update=()=>{
  const data=new FormData(form)
  for(const [selector,show] of [['.stool',['Dirty','Mixed'].includes(data.get('detail'))],['.combined',data.get('pumpMode')==='Total'],['.split',data.get('pumpMode')!=='Total']]){
   const group=form.querySelector(selector)
   if(group){
    group.hidden=!show
    for(const input of group.querySelectorAll('input'))input.disabled=!show
   }
  }
  for(const b of form.querySelectorAll('[data-set]'))b.setAttribute('aria-pressed',data.get(b.dataset.set)===b.value)
 }
 update()
 form.oninput=()=>{dirty=true;update()}
 const discard=()=>!dirty||confirm('Discard unsaved changes?')
 sheet.oncancel=e=>{if(!discard())e.preventDefault()}
 form.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const [action,value]=(b.dataset.do||'').split(':')
  if(action==='close'&&!discard())return e.stopPropagation()
  if(b.dataset.set){
   form.elements.namedItem(b.dataset.set).value=b.value
   dirty=true;update()
  }
  if(action==='feed'){
   e.stopPropagation()
   if(value!==k&&discard())editor(records.find(x=>x.kind===value&&x.running)||{kind:value,start:r.start})
  }
  if(action==='begin'){
   e.stopPropagation()
   const data=Object.fromEntries(new FormData(form))
   if(value)data.detail=value
   if(form.reportValidity())save(data,true)
  }
 }
 function save(v,run){
 if(!fresh(r))return
 if(nurse&&!run)form.querySelector('details').open=true
 v.start=run&&v.start===local(r.start)&&date(r.start)===date(now())?now():Date.parse(v.start)
 v.end=v.end?Date.parse(v.end):null
 if(!validTime(v.start)||v.start>now()||v.end&&(v.end<v.start||v.end>now()))return fail('Check the start and end times. Both must be in the past.')
 if(k==='Sleep'&&!run&&!(v.end>v.start))return fail('Enter an end time or start the timer.')
 if(k==='Sleep'&&records.some(x=>x.kind===k&&x.key!==r.key&&v.start<(x.running?Infinity:x.end)&&x.start<(run?Infinity:v.end)))return fail('This overlaps another sleep entry.')
 if(k==='Growth'&&![v.weight,v.length,v.head].some(x=>+x>0))return fail('Add a measurement.')
 if(k==='Bottle'){
 if(!run&&!(v.volume>0))return fail('Enter an amount.')
 v.ml=v.volume?ml(v.volume):null
 }
 if(k==='Diaper')Object.assign(v,{color:v.color||'',texture:v.texture||'',rash:!!v.rash})
 if(k==='Pumping'){
  v.pumpL=ml(v.pumpL||0);v.pumpR=ml(v.pumpR||0)
  v.ml=v.pumpMode==='Total'?ml(v.combined):v.pumpL+v.pumpR
  delete v.combined
 }
 if(k==='Nursing'&&run&&(+v.left||+v.right))return fail('Use Save for entered minutes or clear them for the timer.')
 if(run&&v.end)return fail('Use Save for a completed entry.')
 if(k==='Nursing'&&!run){
 v.left=+v.left*minute;v.right=+v.right*minute
 if(!(v.left+v.right)&&r.id&&r.left==null)return commit(r,{start:v.start,note:v.note})
 if(!(v.left+v.right))return fail('Enter minutes or start a timer.')
 if(!v.left)v.detail='Right'
 if(!v.right)v.detail='Left'
 v.end=r.end&&r.left===v.left&&r.right===v.right?v.start+(r.end-r.start):v.start+v.left+v.right+(r.breaks||0)
 if(v.end>now()+1000)return fail('Choose an earlier start time for these minutes.')
 }
 if(run)return start({...r,...v,end:null})
 commit(r,v)
 }
}
function more(){
 dialog('All trackers','<div class="stack">'+kinds.map(k=>btn('new:'+k,badge(k)+k,'row')).join('')+btn('tiles','Customize Today')+btn('profile','Profiles & units')+'</div>')
}
function settings(mode){
 const savePrefs=patch=>{
  store.settings.babies={...store.settings.babies,[child]:{...prefs,...patch}}
  persist();sheet.close();paint()
 }
 if(mode==='tiles')dialog('Quick log',kinds.map(k=>'<label class="check"><input type="checkbox" name="'+k+'" '+((prefs.tiles||kinds.slice(0,7)).includes(k)?'checked':'')+'>'+k+'</label>').join(''),v=>savePrefs({tiles:Object.keys(v)}))
 if(mode==='alarms')dialog('Reminder intervals','<small>Minutes after each entry. Leave blank to turn off.</small>'+alarms.map(k=>field(k,k,prefs[k],'number')).join(''),savePrefs)
 if(mode==='schedule')dialog('Schedule',field('morning','Morning wake-up',prefs.morning||'07:00','time','required')+field('naps','Number of naps',prefs.naps,'number','required max="12"')+field('awake','Minutes awake',prefs.awake,'number','required')+field('nap','Minutes per nap',prefs.nap,'number','required'),v=>Number.isInteger(+v.naps)&&v.awake>0&&v.nap>0?savePrefs(v):fail('Check the nap count and durations.'))
 if(mode==='profile'||mode==='create'){
 const create=mode==='create'
 dialog(create?'Add child':'Baby profile',(create?'':[...profiles].map(([id,p])=>btn('child:'+id,esc(p.name)+(id===child?' ✓':''))).join('')+btn('create','＋ Add child'))+
 field('name','Name',create?'':profile.name,'text','required maxlength="36"')+field('birth','Birthday',create?'':profile.birth,'date','max="'+date(now())+'"')+
 choose('unit',['ml','oz'],unit(),'Volume unit')+btn('tiles','Customize quick log'),v=>{
 if(!v.name.trim())return fail('Enter a name.')
 if(create){child=uuid();prefs={}}
 store.settings.child=child
 add('profile',{name:v.name,birth:v.birth,child})
 savePrefs({unit:v.unit})
 })
 }
}
function quick(){
 dialog('Text log','<small>Try “60 ml formula”, “wet diaper”, “slept 45 min”, “left 12 min” or “tummy time 5 min”. Review before saving.</small>'+field('phrase','Entry','','text','required'),({phrase})=>{
 const s=phrase.toLowerCase(),qty=s.match(/(\d+(?:\.\d+)?)\s*(ml|oz)/),mins=s.match(/(\d+)\s*m(?:in(?:utes?)?)?\b/),duration=mins?+mins[1]*minute:0
 if(!Number.isFinite(duration)||duration>86400000)return fail('Use a duration of up to 24 hours.')
 let r={start:now()-duration,note:phrase}
 if(qty)Object.assign(r,{kind:'Bottle',ml:+qty[1]*(qty[2]==='oz'?29.57353:1),detail:s.includes('formula')?'Formula':'Breast milk'})
 else if(/wet|poop|dirty|mixed|pee/.test(s))Object.assign(r,{kind:'Diaper',detail:/mixed/.test(s)||(/wet|pee/.test(s)&&/poop|dirty/.test(s))?'Mixed':/wet|pee/.test(s)?'Wet':'Dirty'})
 else if(/sleep|slept|nap/.test(s))Object.assign(r,{kind:'Sleep',end:now()})
 else if(/left|right/.test(s))Object.assign(r,{kind:'Nursing',detail:s.includes('left')?'Left':'Right',left:s.includes('left')?duration:0,right:s.includes('right')?duration:0})
 else if(/tummy/.test(s))Object.assign(r,{kind:'Activity',end:now()})
 else r.kind='Note'
 editor(r)
 })
}
// Huckleberry dates are local wall times. Only normalized events enter family sync.
function parseHuckleberry(source){
 const rows=[]
 let row=[],value='',quoted=false
 const s=source.replace(/^\uFEFF/,'')+'\n'
 for(let i=0;i<s.length;i++){
  const c=s[i]
  if(c==='"'){
   if(quoted&&s[i+1]==='"'){value+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(c===','||c==='\n'||c==='\r')){
   row.push(value.trim());value=''
   if(c!==','){if(row.some(Boolean))rows.push(row);row=[]}
  }else value+=c
 }
 if(quoted||rows.shift()?.join('|')!=='Type|Start|End|Duration|Start Condition|Start Location|End Condition|Notes|Logged By'||!rows.length)throw Error('Choose a Huckleberry CSV with tracking entries.')
 return rows.map((cols,i)=>{
  const [type,a,b,d,x,mode,y,note]=cols
  const check=ok=>{if(!ok)throw Error('Unsupported or invalid entry on row '+(i+2)+'. Nothing imported.')}
  const time=t=>{
   const iso=t.replace(' ','T'),ms=Date.parse(iso)
   check(validTime(ms)&&local(ms).slice(0,16)===iso&&ms<=now()+minute)
   return ms
  }
  const liquid=v=>{
   const m=/^(\d+(?:\.\d+)?)\s*(oz|ml)$/i.exec(v)
   check(m&&Number.isFinite(+m[1]))
   return +m[1]*(m[2].toLowerCase()==='oz'?29.57353:1)
  }
  const side=(v,suffix)=>{
   if(!v)return 0
   check(/^\d{1,3}:[0-5]\d[RL]$/.test(v)&&v.endsWith(suffix))
   return (parseInt(v,10)*60+parseInt(v.split(':')[1],10))*minute
  }
  const r={kind:type,start:time(a),end:b?time(b):null,note}
  check(cols.length===9&&(!r.end||r.end>=r.start))
  if(type==='Feed'&&mode==='Breast'){
   const right=side(x,'R'),left=side(y,'L')
   r.kind='Nursing'
   r.detail=left&&right?'Both':left?'Left':right?'Right':'Unspecified'
   if(x||y)Object.assign(r,{left,right})
  }else if(type==='Feed'&&mode==='Bottle'){
   check(['Formula','Breast Milk','Mixed','Other'].includes(x))
   Object.assign(r,{kind:'Bottle',detail:x==='Breast Milk'?'Breast milk':x,ml:liquid(y)})
  }else if(type==='Sleep'){
   check(r.end>r.start)
   r.detail='Sleep'
  }else if(type==='Diaper'){
   const detail={Both:'Mixed',Pee:'Wet',Poo:'Dirty',Dry:'Dry'}[y.split(/[,:]/)[0]]
   check(typeof detail==='string')
   Object.assign(r,{detail,color:d.charAt(0).toUpperCase()+d.slice(1),texture:x,
    note:[y.includes(':')?y:'',note].filter(Boolean).join(' · ')})
  }else if(type==='Pump'){
   // The CSV does not label the sides. Retain both original readings.
   Object.assign(r,{kind:'Pumping',pumpMode:'Total',ml:liquid(x)+liquid(y),note:['Pump readings '+x+' / '+y,note].filter(Boolean).join(' · ')})
  }else if(type==='Growth'){
   check(/^\d+(?:\.\d+)?kg$/.test(x)&&!y&&!d)
   r.weight=parseFloat(x)
  }else check(false)
  return r
 })
}
function importPlan(rows){
 read()
 const seen=new Set(store.events.filter(e=>e.type==='baby'&&e.child===child).map(e=>e.key))
 const added=[],counts={}
 let conflicts=0
 for(const r of rows){
  if(seen.has(r.key))continue
  seen.add(r.key)
  if(records.some(e=>e.kind===r.kind&&(!e.key.startsWith('hb-')&&Math.floor(e.start/minute)===Math.floor(r.start/minute)||
    r.kind==='Sleep'&&r.start<(e.running?Infinity:e.end)&&e.start<r.end))||
    r.kind==='Sleep'&&added.some(e=>e.kind==='Sleep'&&r.start<e.end&&e.start<r.end)){conflicts++;continue}
  added.push(r)
  counts[r.kind]=(counts[r.kind]||0)+1
 }
 return {added,counts,conflicts}
}
function importCSV(){
 const target=child
 dialog('Import Huckleberry','<p>Choose a CSV for <b>'+esc(profile.name)+'</b>. Times use '+esc(Intl.DateTimeFormat().resolvedOptions().timeZone)+'. The file stays on this device. Saved entries follow your usual sync settings.</p><input type="file" aria-label="Huckleberry CSV" accept=".csv,text/csv">')
 const input=sheet.querySelector('input')
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  input.disabled=true
  try{
   if(file.size>2000000)throw Error('Choose a CSV under 2 MB.')
   const rows=parseHuckleberry(await file.text())
   await Promise.all(rows.map(async r=>{r.key='hb-'+to64(await digest('bloom-huckleberry-v1',JSON.stringify([target,r]))) }))
   if(connected){
    if(!busy)await sync()
    if(busy||$('syncStatus').textContent!=='Synced')throw Error('Wait for family sync and choose the file again.')
   }
   if(!sheet.open||!input.isConnected||child!==target)return
   const {added,counts,conflicts}=importPlan(rows)
   const dates=rows.map(r=>date(r.start)).sort()
   dialog('Review import','<b>'+esc(profile.name)+' · '+dates[0]+' – '+dates.at(-1)+'</b>'+
    Object.entries(counts).map(([k,n])=>'<div class="row between"><span>'+badge(k)+' '+k+'</span><b>'+n+'</b></div>').join('')+
    '<small>'+rows.length+' rows · '+(rows.length-added.length-conflicts)+' already imported · '+conflicts+' conflicts skipped</small>'+
    (added.length?'':'<p>No new entries.</p>'),added.length?()=>{
     if(child!==target||!persist()||importPlan(rows).added.length!==added.length)return fail('Records changed or storage unavailable. Reopen the import.')
     const before=store.events
     const events=added.map(r=>({...r,child,type:'baby',id:r.key,at:r.start}))
     store.events=merge(before,events)
     if(!persist()){store.events=before;return fail('Could not save. Check available storage.')}
     render()
     dialog('Import complete','<p>Added '+added.length+' entries for '+esc(profile.name)+'.</p>'+btn('close','Done','solid'))
     if(connected)sync()
    }:null)
   if(added.length)sheet.querySelector('form>button.solid').textContent='Import '+added.length+' entries'
  }catch(error){
   if(input.isConnected){input.disabled=false;input.value='';fail(error.message)}
  }
 }
}

function csvExport(){
 const rows=[['Kind','Start','End','Running','Details','Volume ml','Left ml','Right ml','Left seconds','Right seconds','Weight kg','Length cm','Head cm','Location','Reaction','Notes'],...records.map(r=>[r.kind,new Date(r.start).toISOString(),r.end?new Date(r.end).toISOString():'',!!r.running,describe(r),r.ml,r.pumpL,r.pumpR,r.left/1000||'',r.right/1000||'',r.weight,r.length,r.head,r.place,r.reaction,r.note])]
 const csv=rows.map(a=>a.map(v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='bloom-baby-'+date(now())+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function route(e){
 const target=e.target.closest('[data-do]')
 if(!target)return
 const [a,id]=target.dataset.do.split(':')
 const r=records.find(x=>x.key===id)
 if(sheet.open&&openVersion&&['remove','pause','stop','switch','retime'].includes(a)&&r?.id!==openVersion)return fail('Updated elsewhere. Reopen this entry.')
 switch(a){
 case 'close':return sheet.close()
 case 'page':page=id;selected=date(now());filter='All';break
 case 'new':if(id==='More')return more();return editor(records.find(x=>x.kind===id&&x.running)||{kind:id,start:page==='History'&&selected<date(now())?day(selected)+12*60*minute:now()})
 case 'sleep':return start({kind:'Sleep',start:now(),detail:new Date().getHours()>=19||new Date().getHours()<6?'Night':'Nap'})
 case 'retime':if(r?.running)return editStart(r);break
 case 'edit':if(r)return editor(r);break
 case 'pause':case 'stop':case 'switch':if(r?.running)return advance(r,a);return fail('Timer has ended.')
 case 'remove':if(r&&confirm('Delete this entry from family history?'))commit(r,{removed:true});return
 case 'profile':case 'create':case 'tiles':case 'alarms':case 'schedule':return settings(a)
 case 'child':child=store.settings.child=id;persist();sheet.close();break
 case 'prev':case 'next':selectPeriod(a==='next'?1:-1);break
 case 'yesterday':case 'tomorrow':selected=date(Math.min(now(),day(selected,a==='tomorrow'?1:-1)));paint();return
 case 'metric':metric=id;break
 case 'range':range=+id;break
 case 'mode':calendarMode=id;break
 case 'today':selected=date(now());break
 case 'legend':filter=filter===id?'All':id;break
 case 'day':selected=id;page='History';break
 case 'import':return importCSV()
 case 'csv':return csvExport()
 case 'quick':return quick()
 }
 paint();scrollTo(0,0)
}
root.onclick=sheet.onclick=route
root.onchange=({target:t})=>{
 if(t.id==='datePick')selected=t.value||date(now())
 paint()
}
paint()
})()

