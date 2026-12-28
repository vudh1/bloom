// Run with node baby.test.cjs. In-memory fixtures only.
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm')
const html=fs.readFileSync('index.html','utf8')
const legacy=html.split('<script>')[1].split('</script>')[0]
new vm.Script(legacy)
const logic=fs.readFileSync('baby.js','utf8')
const nodes={}
const $=id=>nodes[id]??={close(){this.open=false},showModal(){this.open=true},querySelector:$}
let t=+new Date('2026-09-22T01:00:00')
const store={events:[{type:'movement',id:'old',at:10,start:10,count:1}],settings:{}}
const env={$,store,window:{},now:()=>t,uuid:()=>crypto.randomUUID(),setInterval(){},clearInterval(){},persist(){},scrollTo(){},confirm:()=>true,FormData:class {constructor(v){return Object.entries(v)}}}
vm.createContext(env)
vm.runInContext('const validTime=t=>Number.isFinite(t)&&t>=0;'+legacy.split('\n').find(s=>s.startsWith('function merge(')),env)
env.add=(type,data)=>{
 store.events=env.merge(store.events,[{type,...data,id:env.uuid(),at:t++}])
 env.window.paintBaby()
}
function load(){vm.runInContext(logic,env)}
const click=action=>$('baby').onclick({target:{closest:()=>({dataset:{do:action}})}})
const save=v=>$('form').onsubmit({preventDefault(){},target:v})
const screen=()=>$('baby').innerHTML
const latest=()=>store.events.at(-1)
load()
assert.match(screen(),/Start sleep/)
click('new:Sleep')
save({start:'2026-09-21T23:00',end:'2026-09-22T00:30'})
assert.match(screen(),/30m/)
click('page:History');click('prev');assert.match(screen(),/1h/)
click('page:Today');click('sleep');load()
assert.match(screen(),/Asleep/)
t+=60000;click('stop:'+latest().key)
assert.match(screen(),/31m/)
click('new:Diaper');save({start:'2026-09-22T00:10',detail:'Mixed'})
assert.match(screen(),/1 wet · 1 dirty/)
click('new:Bottle');save({start:'2026-09-22T00:20',volume:60})
assert.match(screen(),/60 ml bottle/)
const key=latest().key
click('edit:'+key)
env.add('baby',{key,child:'first',kind:'Bottle',start:t-500,ml:90})
save({start:'2026-09-22T00:20',volume:100})
assert.match($('.error').textContent,/changed/)
click('close');click('edit:'+key);click('remove:'+key)
load();assert.match(screen(),/0 ml bottle/)
click('new:Nursing')
const run=values=>$('[data-do=start]').onclick({stopPropagation(){},target:{form:{...values,reportValidity:()=>true}}})
run({start:'2026-09-22T01:00',detail:'Left'})
const nursing=latest().key
t+=60000;click('edit:'+nursing);click('switch:'+nursing)
t+=60000;click('pause:'+nursing)
t+=60000;click('stop:'+nursing)
assert.equal(latest().right,60001)
assert.ok(latest().left>=120000)
for(const [kind,values] of [['Growth',{weight:'4.2'}],['Pumping',{pumpL:'35',pumpR:'40'}],['Activity',{detail:'Tummy time'}]]){
 click('new:'+kind);save({start:'2026-09-22T01:00',...values});assert.equal(latest().kind,kind)
}
click('page:Reports');assert.match(screen(),/Daily patterns/)
click('page:Plan');click('schedule');save({morning:'07:00',naps:'3',awake:'90',nap:'45'})
assert.match(screen(),/Nap 3/)
click('profile');click('create');save({name:'Second',unit:'oz'})
click('page:Today');assert.match(screen(),/Second/);assert.doesNotMatch(screen(),/Tummy time/)
assert.equal(store.events[0].id,'old')
console.log('Baby tracker checks passed')

