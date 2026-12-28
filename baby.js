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
const timed=['Sleep','Nursing','Activity','Pumping']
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
const options=(arr,v)=>arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')
const field=(name,title,value='',type='text',extra='')=>`<label>${title}<input name="${name}" value="${esc(value)}" type="${type}" ${type==='number'?'step="any" min="0"':''} ${extra}></label>`
const choose=(name,arr,v)=>`<div class="choices">${arr.map(x=>`<label><input type="radio" name="${name}" value="${x}" ${x===(v||arr[0])?'checked':''}><span>${x}</span></label>`).join('')}</div>`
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
 return [r.detail,k==='Bottle'&&amount(r.ml),k==='Pumping'&&amount(r.ml),timed.includes(k)&&elapsed(r)>0&&dur(elapsed(r)),
 k==='Nursing'&&r.left!=null&&('L '+dur(r.left+ (r.detail==='Left'?secs(r):0))+' · R '+dur(r.right+(r.detail==='Right'?secs(r):0))),
 r.weight&&r.weight+' kg',r.length&&r.length+' cm',r.head&&'Head '+r.head+' cm',r.place,r.reaction,r.dose,r.temp&&r.temp+' °'+r.scale,r.color,r.texture,r.note].filter(Boolean).join(' · ')
}
const row=r=>btn('edit:'+r.key,badge(r.kind)+'<span>'+r.kind+'<small>'+esc(describe(r))+'</small></span><small>'+clock(r.start)+(r.end?' – '+clock(r.end):'')+'</small>','log row')
const stats=(...pairs)=>'<div class="stats">'+pairs.map(([x,y])=>'<div class="stat"><strong>'+x+'</strong><small>'+y+'</small></div>').join('')+'</div>'
const card=s=>'<div class="card">'+s+'</div>'
const tile=k=>{let last=records.find(r=>r.kind===k)
 return btn('new:'+k,badge(k)+k+'<small>'+(k==='More'?'Trackers':last?.running?'Active':last?(k==='Nursing'&&last.detail?esc(last.detail[0])+' · ':'')+ago(last.start):'Add')+'</small>','tile glass')}
function home(){
 const d=daily(date(now())),sleep=records.find(r=>r.kind==='Sleep'&&r.running)||records.find(r=>r.kind==='Sleep')
 const feed=records.find(r=>['Bottle','Nursing'].includes(r.kind))
 const active=records.filter(r=>r.running)
 const title=sleep?.running?'Asleep · '+dur(elapsed(sleep)):sleep?'Awake · '+dur(now()-sleep.end):'Track sleep'
 return `<div class="row between">${btn('profile',esc(profile.name)+' ⌄','plain')}<small>${new Date().toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})}</small></div>
 <div class="glass hero">${art}<div><span class="kicker">${sleep?.running?'Since '+clock(sleep.start):sleep?'Woke at '+clock(sleep.end):'Sleep timer'}</span><h2>${title}</h2>${sleep?.running?btn('stop:'+sleep.key,'End sleep'):btn('sleep','▷ &nbsp; Start sleep')}</div></div>
 ${active.map(r=>btn('edit:'+r.key,badge(r.kind)+r.kind+' '+esc(r.detail||'')+'<small>'+(r.paused?'Paused · ':'')+dur(elapsed(r))+' ›</small>','row activeRow')).join('')}
 ${reminders()}
 ${card(stats([dur(d.Sleep),'Sleep'],[d.Feeds,'Feeds'],[d.Diaper,'Diapers'])+'<div class="row between" style="margin-top:10px"><small>'+amount(d.Bottle)+' bottle</small><small>'+d.Wet+' wet · '+d.Dirty+' dirty</small></div>'+(feed?'<p class="sub" style="margin-top:6px">Last feed · '+clock(feed.start)+' · '+ago(feed.start)+'</p>':''))}
 <div class="row between"><h2>Quick log</h2>${btn('quick','Text log ✧','plain')}</div>
 <div class="grid">${[...(prefs.tiles||kinds.slice(0,7)),'More'].map(tile).join('')}</div>
 ${card('<div class="row between"><h2>Recent</h2>'+btn('page:History','View all ›','plain')+'</div>'+(records.slice(0,4).map(row).join('')||'<p class="empty">Your first entry will appear here.</p>'))}`
}
function historyView(){
 const d=daily(selected)
 const list=records.filter(r=>filter==='All'||r.kind===filter)
 const groups=new Map()
 for(const r of list){
  const key=date(r.start)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(r)
 }
 return `<div class="row between"><h2>History</h2>${btn('new:More','＋ Add')}</div>
 <div class="row">${btn('prev','‹')}<input aria-label="History date" id="datePick" type="date" max="${date(now())}" value="${selected}">${btn('next','›')}</div>
 ${card(stats([dur(d.Sleep),'Sleep'],[d.Feeds,'Feeds'],[d.Diaper,'Diapers'])+'<p class="sub" style="text-align:center;margin-top:12px">'+d.Wet+' wet · '+d.Dirty+' dirty · '+amount(d.Bottle)+' bottle · '+amount(d.Pumping)+' pumped</p>')}
 <select id="filterPick" aria-label="Filter records">${options(['All',...kinds],filter)}</select>
 ${card(d.list.filter(r=>filter==='All'||r.kind===filter).map(row).join('')||'<p class="empty">No matching entries for this day.</p>')}
 <h2>Other dates</h2>${[...groups].filter(([d])=>d!==selected).map(([d,a])=>btn('day:'+d,d+' · '+a.length+' entries ›','glass')).join('')}
 ${btn('csv','Export all baby entries as CSV')}`
}
function reports(){
 const days=Array.from({length:range},(_,i)=>date(day(date(now()),i-range+1)))
 const data=days.map(daily)
 const growth=['Weight','Length','Head'].includes(metric)
 const points=growth?records.filter(r=>r.kind==='Growth'&&+r[metric.toLowerCase()]).slice(0,range).reverse().map(r=>[date(r.start),+r[metric.toLowerCase()]]):data.map((v,i)=>[days[i],v[metric]])
 const fmt=n=>['Sleep','Nursing','Activity'].includes(metric)?dur(n):['Bottle','Pumping'].includes(metric)?amount(n):round(n)+(growth?(metric==='Weight'?' kg':' cm'):'')
 const max=Math.max(1,...points.map(p=>p[1])),total=sum(points,p=>p[1])
 return `<h2>Reports</h2><div class="row"><select id="metric" aria-label="Report">${options(['Sleep','Feeds','Bottle','Nursing','Diaper','Wet','Dirty','Activity','Pumping','Weight','Length','Head'],metric)}</select><select id="range" aria-label="Range">${[7,14,30].map(n=>'<option value="'+n+'" '+(n===range?'selected':'')+'>'+n+(growth?' entries':' days')+'</option>').join('')}</select></div>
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
 const output=({Today:home,History:historyView,Reports:reports,Plan:plan})[page]()+
 '<nav class="glass dock">'+['Today','History','Reports','Plan'].map(k=>'<button data-do="page:'+k+'" aria-current="'+(page===k)+'">'+icon(k)+k+'</button>').join('')+'</nav>'
 if(root.lastOutput!==output){root.innerHTML=output;root.lastOutput=output}
}
window.paintBaby=paint
window.toggleLabor=on=>{
 $('settings').close()
 $('legacy').hidden=$('laborNotice').hidden=!on
 root.hidden=on
 scrollTo(0,0)
}
let liveInterval, openVersion
function dialog(title,html,save){
 clearInterval(liveInterval);openVersion=null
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
 const total=elapsed(r),delta={total,since:now()}
 if(r.kind==='Nursing')delta[r.detail.toLowerCase()]=r[r.detail.toLowerCase()]+secs(r)
 if(action==='switch')delta.detail=r.detail==='Left'?'Right':'Left'
 if(action==='pause')delta.paused=!r.paused
 if(action==='stop')Object.assign(delta,{running:false,paused:false,end:delta.since,breaks:delta.since-r.start-total})
 commit(r,delta)
 if(action!=='stop'||r.kind==='Pumping')editor(records.find(x=>x.key===r.key))
}
function editor(r){
 const k=r.kind
 if(r.running){
 dialog(k,'<div class="timer"><small>'+esc(r.detail)+' · '+clock(r.start)+'</small><div class="digits" id="live"></div></div>'+
 (k==='Sleep'?'':btn('pause:'+r.key,r.paused?'Resume':'Pause'))+(k==='Nursing'?btn('switch:'+r.key,'Switch to '+(r.detail==='Left'?'right':'left')):'')+btn('stop:'+r.key,'End '+k.toLowerCase(),'solid')+btn('remove:'+r.key,'Discard timer','link'))
 const tickLive=()=>{if(!$('live')||!sheet.open)return clearInterval(liveInterval);$('live').textContent=stopwatch(elapsed(r))}
 openVersion=r.id;liveInterval=setInterval(tickLive,500);tickLive();return
 }
 const num=(a,b,v=r[a],extra='')=>field(a,b,v,'number',extra)
 const pick=(a,b,arr)=>'<label>'+b+'<select name="'+a+'">'+options(arr,r[a])+'</select></label>'
 const text=(a,b)=>field(a,b,r[a],'text','required')
 let fields=''
 switch(k){
 case 'Diaper':fields=choose('detail',['Wet','Dirty','Mixed','Dry'],r.detail)+pick('color','Color',['','Yellow','Green','Brown','Black','Red','White','Other'])+pick('texture','Consistency',['','Seedy','Soft','Runny','Firm','Hard']);break
 case 'Sleep':fields=choose('detail',['Nap','Night'],r.detail)+pick('place','Location',['','Crib','Bassinet','Contact','Stroller','Other']);break
 case 'Bottle':fields=num('volume','Amount ('+unit()+')',r.ml?volume(r.ml):'','required')+choose('detail',['Breast milk','Formula','Mixed','Other'],r.detail);break
 case 'Nursing':fields='<small>Choose a side for the timer or enter minutes for a past feed.</small>'+choose('detail',['Left','Right'],r.detail)+num('left','Left minutes',r.left==null?'':round(r.left/minute))+num('right','Right minutes',r.right==null?'':round(r.right/minute));break
 case 'Pumping':fields=num('pumpL','Left ('+unit()+')',volume(r.pumpL||0)||'')+num('pumpR','Right ('+unit()+')',volume(r.pumpR||0)||'');break
 case 'Activity':fields=pick('detail','Activity',['Tummy time','Skin-to-skin','Story time','Outdoor play','Indoor play','Teeth brushing','Screen time','Bath time','Other']);break
 case 'Growth':fields=num('weight','Weight (kg)')+num('length','Length (cm)')+num('head','Head circumference (cm)');break
 case 'Solids':fields=text('detail','Food')+pick('reaction','Reaction',['','None observed','Liked','Disliked','Possible reaction']);break
 case 'Medicine':fields=text('detail','Medicine')+text('dose','Dose and unit');break
 case 'Temperature':fields=num('temp','Temperature',r.temp,'required')+choose('scale',['F','C'],r.scale);break
 case 'Milestone':fields=text('detail','Milestone')
 }
 const timer=timed.includes(k)&&!r.id
 const end=timed.includes(k)&&k!=='Nursing'
 dialog(badge(k)+' '+k,fields+field('start','Start',local(r.start),'datetime-local','step="1" required')+
 (timer?btn('start','▷ Start timer','solid'):'')+
 (end?field('end','End'+(k==='Sleep'?'':' (optional)'),r.end?local(r.end):'','datetime-local','step="1"'):'')+
 field('note','Notes',r.note,'text',k==='Note'?'required':'')+(r.id?btn('remove:'+r.key,'Delete entry','link'):''),v=>save(v,false))
 openVersion=r.id
 if(timer)sheet.querySelector('[data-do=start]').onclick=e=>{e.stopPropagation();const f=e.target.form;if(f.reportValidity())save(Object.fromEntries(new FormData(f)),true)}
 function save(v,run){
 if(!fresh(r))return
 v.start=Date.parse(v.start)
 v.end=v.end?Date.parse(v.end):null
 if(!validTime(v.start)||v.start>now()||v.end&&(v.end<v.start||v.end>now()))return fail('Check the start and end times. Both must be in the past.')
 if(k==='Sleep'&&!run&&!(v.end>v.start))return fail('Enter an end time or start the timer.')
 if(k==='Sleep'&&records.some(x=>x.kind===k&&x.key!==r.key&&v.start<(x.running?Infinity:x.end)&&x.start<(run?Infinity:v.end)))return fail('This overlaps another sleep entry.')
 if(k==='Growth'&&![v.weight,v.length,v.head].some(x=>+x>0))return fail('Add a measurement.')
 if(k==='Bottle'){
 if(!(v.volume>0))return fail('Enter an amount.')
 v.ml=ml(v.volume)
 }
 if(k==='Pumping'){v.pumpL=ml(v.pumpL);v.pumpR=ml(v.pumpR);v.ml=v.pumpL+v.pumpR}
 if(k==='Nursing'&&run&&(+v.left||+v.right))return fail('Use Save for entered minutes or clear them for the timer.')
 if(run&&v.end)return fail('Use Save for a completed entry.')
 if(k==='Nursing'&&!run){
 v.left=+v.left*minute;v.right=+v.right*minute
 if(!(v.left+v.right))return fail('Enter minutes or start a timer.')
 if(!v.left)v.detail='Right'
 if(!v.right)v.detail='Left'
 v.end=v.start+v.left+v.right+(r.breaks||0)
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
 choose('unit',['ml','oz'],unit())+btn('tiles','Customize quick log'),v=>{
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
 if(sheet.open&&openVersion&&['remove','pause','stop','switch'].includes(a)&&r?.id!==openVersion)return fail('Updated elsewhere. Reopen this entry.')
 switch(a){
 case 'close':return sheet.close()
 case 'page':page=id;selected=date(now());filter='All';break
 case 'new':if(id==='More')return more();return editor(records.find(x=>x.kind===id&&x.running)||{kind:id,start:page==='History'&&selected<date(now())?day(selected)+12*60*minute:now()})
 case 'sleep':return start({kind:'Sleep',start:now(),detail:new Date().getHours()>=19||new Date().getHours()<6?'Night':'Nap'})
 case 'edit':if(r)return editor(r);break
 case 'pause':case 'stop':case 'switch':if(r?.running)return advance(r,a);return fail('Timer has ended.')
 case 'remove':if(r&&confirm('Delete this entry from family history?'))commit(r,{removed:true});return
 case 'profile':case 'create':case 'tiles':case 'alarms':case 'schedule':return settings(a)
 case 'child':child=store.settings.child=id;persist();sheet.close();break
 case 'prev':case 'next':selected=date(Math.min(now(),day(selected,a==='next'?1:-1)));break
 case 'day':selected=id;page='History';break
 case 'csv':return csvExport()
 case 'quick':return quick()
 }
 paint();scrollTo(0,0)
}
root.onclick=sheet.onclick=route
root.onchange=({target:t})=>{
 if(t.id==='datePick')selected=t.value||date(now())
 if(t.id==='filterPick')filter=t.value
 if(t.id==='metric')metric=t.value
 if(t.id==='range')range=+t.value
 paint()
}
paint()
})()

