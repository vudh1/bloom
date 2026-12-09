// Synthetic client storage and an isolated service worker. No production endpoints.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');

test('fresh local signals survive reload and require sync confirmation',async()=>{
  const storage={};
  Object.defineProperties(storage,{
    setItem:{value:(k,v)=>storage[k]=v},getItem:{value:k=>storage[k]},removeItem:{value:k=>delete storage[k]}
  });
  const calls=[],store={settings:{pushDevice:'local'}},now=Date.now(),events=[
    {id:'a',type:'contraction',at:now,start:now},{id:'b',type:'movement',at:now,start:now},
    {id:'c',type:'edit',at:now},{id:'d',type:'movement',at:now,start:now,source:'csv-restore'},
    {id:'e',type:'contraction',at:now,start:now-3600000},
    {id:'f',type:'finish',at:now,target:'a'},{id:'g',type:'delete',at:now,target:'b'}];
  function app(){
    const ctx=vm.createContext({localStorage:storage,now:()=>now,connected:true,store,persist(){},window:{BLOOM_PUSH_URL:'https://relay.invalid'},URL,calls});
    vm.runInContext(read('push-client.js')+`
      pushState={device:'local'};
      pushUI=()=>{};
      pushRequest=async(state,path,data)=>{calls.push({path,data});return {ok:true,accepted:1,targets:1}};
    `,ctx);
    return ctx;
  }
  let client=app();
  client.queuePush(events);
  await client.flushPush([]);
  assert.equal(calls.length,0);
  client=app();
  const history={id:'remote',type:'movement',at:now};
  await client.flushPush([events[0],history]);
  await client.flushPush([...events,history]);
  await client.flushPush(events);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.map(c=>c.data.events))),[['a'],['b','c','f','g']]);
  assert.equal(Object.keys(storage).length,0);
  await client.testPush('others');
  assert.equal(calls.at(-1).path,'/test');
  assert.equal(calls.at(-1).data.target,'others');
  assert.equal(Object.keys(storage).length,0);
});

test('background event displays a generic native notification without a window',async()=>{
  const handlers={},shown=[];
  const self={addEventListener:(event,fn)=>handlers[event]=fn,registration:{scope:'https://example.org/bloom/',
    async showNotification(...args){shown.push(args)}}};
  vm.runInNewContext(read('sw.js'),{self,URL});
  let promise;handlers.push({waitUntil:p=>promise=p});
  await promise;
  assert.equal(shown.length,1);
  assert.equal(shown[0][0],'Bloom');
  assert.equal(shown[0][1].body,'New family update. Open Bloom to view.');
});

test('granted permission subscribes inside the tap and registration errors survive a status check',async()=>{
  const calls=[],store={settings:{backgroundPush:true}},state={device:'synthetic',key:new Uint8Array(65),registration:{registered:false},
    reg:{pushManager:{subscribe(){calls.push('subscribe');return Promise.resolve({endpoint:'synthetic'})}}}};
  const ctx=vm.createContext({connected:true,store,state,Notification:{permission:'granted'},persist(){},calls});
  vm.runInContext(read('push-client.js')+`
    pushState=state;
    pushUI=()=>{};
    pushRequest=async(s,path)=>{
      calls.push(path);
      if(path==='/subscribe')throw Error('HTTP 400');
      return {registered:false,otherDevices:0};
    };`,ctx);
  const tapping=ctx.togglePush();
  assert.deepEqual(calls,['subscribe']);
  await tapping;
  await ctx.checkPushStatus();
  assert.deepEqual(calls,['subscribe','/subscribe','/status']);
  assert.match(state.setupResult,/Registering the subscription with the relay failed. HTTP 400/);
  vm.runInContext("pushRequest=async(s,path)=>path==='/status'?{registered:true,otherDevices:0}:{ok:true}",ctx);
  await ctx.togglePush();
  assert.equal(state.registration.registered,true);
  assert.equal(store.settings.backgroundPush,true);
});

test('existing browser subscription is restored without prompting; unregistered senders still send',async()=>{
  const calls=[],key=new Uint8Array(65);key[0]=4;
  const sub={endpoint:'https://web.push.apple.com/synthetic',options:{applicationServerKey:key.buffer}};
  const reg={pushManager:{getSubscription:async()=>sub}};
  const store={settings:{pushDevice:'synthetic'}};
  const storage={setItem(){},getItem(){},removeItem(){}};
  const ctx=vm.createContext({store,connected:true,pairing:{seed:'synthetic'},window:{BLOOM_PUSH_URL:'https://relay.invalid'},
    URL,now:()=>Date.now(),localStorage:storage,Notification:{permission:'granted'},navigator:{serviceWorker:{register:async()=>reg,ready:Promise.resolve(reg)}},
    persist(){},to64:()=>'',from64:()=>key,digest:async()=>key,calls});
  vm.runInContext(read('push-client.js')+`
    pushUI=()=>{};
    pushSupported=()=>true;
    pushRequest=async(s,path,data)=>{
      calls.push({path,data});
      if(path==='/key')return {publicKey:'synthetic'};
      if(path==='/status')return {registered:true,otherDevices:1};
      return {ok:true,accepted:1,targets:1};
    };`,ctx);
  await ctx.preparePush();
  assert.deepEqual(calls.map(c=>c.path),['/key','/subscribe','/status']);
  assert.equal(store.settings.backgroundPush,true);
  // A sender does not need a receiving subscription.
  vm.runInContext('pushState.registration={registered:false,otherDevices:1};pushState.reg=null',ctx);
  const edit={id:'edited',type:'edit',at:Date.now(),target:'original'};
  ctx.queuePush([edit]);
  await ctx.flushPush([edit]);
  assert.equal(calls.at(-1).path,'/notify');
  assert.equal(calls.at(-1).data.events[0],'edited');
});

test('two paired devices can independently edit and converge on identical records',()=>{
  const html=read('index.html');
  const modelCode=html.slice(html.indexOf('function merge(a,b)'),html.indexOf('const duration=ms'));
  const ctx=vm.createContext({store:{events:[]},validTime:t=>Number.isFinite(t)});
  vm.runInContext(modelCode,ctx);
  const record={id:'r',type:'contraction',at:1,start:10,end:null};
  const left={id:'a',type:'finish',at:2,target:'r',end:20};
  const right={id:'b',type:'edit',at:3,target:'r',start:10,end:22};
  const other={id:'c',type:'movement',at:4,start:30,count:1};
  const a=ctx.merge([record,left],[record,right,other]);
  const b=ctx.merge([record,right,other],[record,left]);
  assert.equal(JSON.stringify(a),JSON.stringify(b));
  ctx.store.events=a;
  assert.equal(ctx.model().contractions[0].end,22);
  assert.equal(ctx.model().movements[0].count,1);
  ctx.store.events=ctx.merge(a,[{id:'d',type:'delete',at:5,target:'r'}]);
  assert.equal(ctx.model().contractions.length,0);
});

test('AbortError retains browser reason and recovers a subscription created despite the error',async()=>{
  const calls=[],key=new Uint8Array(65),store={settings:{}};
  let existing=null;
  const state={device:'synthetic',key,registration:{registered:false},reg:{active:{state:'activated'},pushManager:{
    subscribe(){const e=Error('No connection to push daemon');e.name='AbortError';return Promise.reject(e)},
    getSubscription:async()=>existing
  }}};
  const ctx=vm.createContext({connected:true,store,state,Notification:{permission:'granted'},persist(){},calls});
  vm.runInContext(read('push-client.js')+`
    pushState=state;pushUI=()=>{};
    pushRequest=async(s,path,data)=>{calls.push(path);return path==='/status'?{registered:true,otherDevices:1}:{ok:true}};
  `,ctx);
  await ctx.togglePush();
  assert.ok(state.setupResult.includes('AbortError: No connection to push daemon (worker: activated)'));
  assert.equal(calls.length,0);
  existing={endpoint:'https://web.push.apple.com/synthetic'};
  await ctx.togglePush();
  assert.deepEqual(calls,['/subscribe','/status']);
  assert.equal(store.settings.backgroundPush,true);
});

test('browser mode hides receiving controls while preserving relay status and sending',()=>{
  const els={},store={settings:{}};
  let installed=false;
  const ctx=vm.createContext({store,connected:true,standalone:()=>installed,
    window:{Notification:{},PushManager:{}},navigator:{serviceWorker:{}},Notification:{permission:'granted'},
    $:id=>els[id]??(els[id]={}),els});
  vm.runInContext(read('push-client.js')+`
    pushState={registration:{registered:false,otherDevices:1},reg:{}};
  `,ctx);
  ctx.pushUI();
  assert.equal(els.backgroundPush.hidden,true);
  assert.equal(els.pushTest.hidden,true);
  assert.equal(els.pushOthers.disabled,false);
  assert.equal(els.pushStatus.textContent,'Check connected devices');
  assert.match(els.pushHint.textContent,/Browser mode/);
  assert.doesNotMatch(els.pushHint.textContent,/unregistered|Tap Register/);
  assert.equal(ctx.pushSupported(),false);
  installed=true;
  ctx.pushUI();
  assert.equal(els.backgroundPush.hidden,false);
  assert.equal(els.backgroundPush.disabled,false);
  assert.equal(els.pushTest.hidden,false);
  assert.equal(els.pushOthers.disabled,false);
  assert.match(els.pushHint.textContent,/Tap Register/);
  assert.equal(ctx.pushSupported(),true);
});

test('push messages distinguish event categories and preserve old generic alerts',async()=>{
  const handlers={},shown=[];
  const self={addEventListener:(name,fn)=>handlers[name]=fn,registration:{scope:'https://example.org/bloom/',showNotification:async(...args)=>shown.push(args)}};
  vm.runInNewContext(read('sw.js'),{self,URL});
  for(const kinds of [['contraction-start'],['contraction-end'],['movement','movement'],['edit','delete'],['test'],['test-others'],['test-self'],['invalid']]){
    let promise;handlers.push({data:{json:()=>({kinds})},waitUntil:p=>promise=p});await promise;
  }
  assert.deepEqual(shown.map(x=>x[1].body),['Contraction started','Contraction ended','New baby movement (×2)','Record updated · Record deleted','Test notification','Test notification from another family device. Push is working.','Test notification on this device. Push is working.','New family update. Open Bloom to view.']);
});
