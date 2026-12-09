// Optional background Web Push. The existing encrypted sync gateway is independent.
let pushState=null,pushQueue=[],pushSending=false,pushPreparing=false,pushLastMessage='';
function pushURL(){try{const u=new URL(window.BLOOM_PUSH_URL);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?u.href.replace(/\/$/,''):null}catch{return null}}
function pushSupported(){return 'Notification'in window&&'serviceWorker'in navigator&&'PushManager'in window&&(!ios()||standalone())}
function pushDevice(){let id=store.settings.pushDevice;if(!id){id=uuid();store.settings.pushDevice=id;persist()}return id}
async function pushRequest(state,path,data) {
  const response=await fetch(state.url+path,{
    method:data?'POST':'GET',cache:'no-store',
    headers:{Authorization:'Bearer '+state.auth,...(data?{'Content-Type':'application/json'}:{})},
    ...(data?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(15000)
  });
  if(!response.ok) {
    const advice={401:'Check the relay family authorization.',403:'Check the relay app origin.',404:'Check the Worker deployment.',429:'Wait before retrying.',502:'Check the Worker configuration and storage.',503:'Check the Worker binding and secrets.'};
    throw Error('HTTP '+response.status+'. '+(advice[response.status]||'Try again later.'));
  }
  if(!response.headers.get('Content-Type')?.includes('application/json')) throw Error('Expected JSON. Check the Worker entry point.');
  return response.json();
}

function pushUI(message) {
  if(message) pushLastMessage=message;
  const b=$('backgroundPush'),ready=connected && !!pushState && !pushPreparing;
  b.disabled=!ready||!pushState?.reg||!pushSupported();
  b.textContent=store.settings.backgroundPush?'Disable background push':'Enable background push';
  $('pushTest').disabled=!ready||!pushState?.reg;
  if($('pushOthers'))$('pushOthers').disabled=!ready;
  $('pushStatus').disabled=!connected||pushPreparing;
  const permission='Notification' in window?Notification.permission:'unsupported';
  const status=pushState?.registration;
  const info=[connected?(pushState?'Relay connected.':'Relay connection pending.'):'Pair this device first.',
    'Permission: '+permission+'.',status?'This device '+(status.registered?'registered':'unregistered')+' · '+status.otherDevices+' other registered.':'',
    !pushSupported()?'On iPhone, open Bloom from the Home Screen.':'',pushLastMessage];
  $('pushHint').textContent=info.filter(Boolean).join(' ');
  if($('pushAttempt'))$('pushAttempt').textContent=store.settings.lastPushAttempt||'';
}

async function preparePush() {
  if(!connected||!pairing||!pushURL()||pushPreparing||pushState){pushUI();return}
  pushPreparing=true;
  pushUI();
  const current=pairing;
  try {
    const state={url:pushURL(),auth:to64(await digest('bloom-push-auth-v1',current.seed)),device:pushDevice()};
    const data=await pushRequest(state,'/key');
    state.key=from64(data.publicKey);
    if(state.key.length!==65||state.key[0]!==4) throw Error('Invalid public push key.');
    if(pairing!==current) return;
    pushState=state;
    if(pushSupported()){
      state.reg=await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      if(pairing!==current) return;
      state.subscription=await state.reg.pushManager.getSubscription();
      if(store.settings.backgroundPush){
        if(!state.subscription||Notification.permission!=='granted') {
          await pushRequest(state,'/unsubscribe',{device:state.device});
          store.settings.backgroundPush=false;
        } else await pushRequest(state,'/subscribe',{device:state.device,endpoint:state.subscription.endpoint});
        persist();
      }
    }
    pushLastMessage='';
    await checkPushStatus();
  } catch(e){
    if(pairing===current){pushState=null;pushLastMessage='Setup failed. '+e.message+' Retry with Check registration.'}
  } finally {pushPreparing=false;pushUI()}
}
async function togglePush(){
  const state=pushState;
  if(!state?.reg||!connected)return;
  pushPreparing=true;
  pushLastMessage='';
  pushUI();
  try{
    if(store.settings.backgroundPush){
      await pushRequest(state,'/unsubscribe',{device:state.device});
      const sub=await state.reg.pushManager.getSubscription();
      if(sub)await sub.unsubscribe();
      store.settings.backgroundPush=false;
    }else{
      // iOS requires this call within the button's activation, before network awaits.
      const permission=await Notification.requestPermission();
      if(permission!=='granted')throw Error('Permission '+permission+'. Check Bloom in iPhone Settings → Notifications.');
      let sub=await state.reg.pushManager.getSubscription();
      if(sub?.options?.applicationServerKey){
        const key=new Uint8Array(sub.options.applicationServerKey);
        if(key.length!==state.key.length||!key.every((v,i)=>v===state.key[i])){
          await sub.unsubscribe();
          sub=null;
        }
      }
      if(!sub)sub=await state.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:state.key});
      await pushRequest(state,'/subscribe',{device:state.device,endpoint:sub.endpoint});
      store.settings.backgroundPush=true;
      store.settings.systemAlerts=false;
    }
    persist();
    await checkPushStatus();
  }catch(e){pushLastMessage='Could not change background push. '+e.message}
  finally{pushPreparing=false;pushUI()}
}
// Persist only short-lived local signals. Never infer an outgoing signal from merged history.
function signalPrefix(){return 'bloom-push-pending:'+pushDevice()+':'}
function queuePush(events) {
  if(!connected||!pushURL())return;
  for(const e of events){
    if(!['contraction','movement'].includes(e.type)||e.source==='csv-restore'||e.start<now()-120000) continue;
    const item={id:e.id,at:e.at};
    pushQueue.push(item);
    try{localStorage.setItem(signalPrefix()+e.id,String(e.at))}catch{}
  }
}
function rememberAttempt(message) {
  store.settings.lastPushAttempt='Last attempt · '+new Date().toLocaleTimeString()+' · '+message;
  persist();
  pushUI();
}
async function flushPush(syncedEvents) {
  if(pushSending||!pushState||!connected||!syncedEvents)return;
  const state=pushState, prefix=signalPrefix(), cutoff=now()-120000;
  const pending=new Map(pushQueue.map(e=>[e.id,e.at]));
  try{
    for(const key of Object.keys(localStorage)) if(key.startsWith(prefix)) pending.set(key.slice(prefix.length),Number(localStorage.getItem(key)));
  }catch{}
  const discard=id=>{try{localStorage.removeItem(prefix+id)}catch{}};
  for(const [id,at] of pending) if(!(at>=cutoff)){pending.delete(id);discard(id)}
  pushQueue=pushQueue.filter(e=>e.at>=cutoff);
  const ids=syncedEvents.filter(e=>pending.has(e.id)).slice(0,64).map(e=>e.id);
  if(!ids.length)return;
  pushSending=true;
  try{
    const result=await pushRequest(state,'/notify',{device:state.device,events:ids});
    if(state!==pushState)return;
    if(result.ok&&!result.retry){
      ids.forEach(discard);
      pushQueue=pushQueue.filter(e=>!ids.includes(e.id));
    }
    if(!result.duplicate && (result.targets||!result.retry)) rememberAttempt(deliveryText(result));
  }catch(e){if(state===pushState) rememberAttempt('Relay request failed. '+e.message)}
  finally{pushSending=false}
}
function resetPush(){
  if(pushState&&store.settings.backgroundPush)pushRequest(pushState,'/unsubscribe',{device:pushState.device}).catch(()=>{});
  if(store.settings.pushDevice){
    const prefix=signalPrefix();
    try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k)}catch{}
  }
  pushState=null;pushQueue=[];pushLastMessage='';
}

function deliveryText(r) {
  const errors=(r.errors||[]).map(e=>[e.status||'Network',e.reason].filter(Boolean).join(' '));
  const parts=[(r.accepted||0)+' accepted by provider', (r.failed||0)+' failed'];
  if(r.expired)parts.push(r.expired+' expired. Re-enable push on the receiving device');
  if(errors.length)parts.push([...new Set(errors)].join(', '));
  if((r.errors||[]).some(e=>e.status===401||e.status===403))parts.push('Check the relay VAPID key and contact URI');
  if(r.retry)parts.push('Temporary rejection. Bloom will retry while the record is recent');
  if(r.targets===0)parts.push('No receiving devices registered');
  return parts.join(' · ')+'.';
}
async function checkPushStatus() {
  const state=pushState;
  if(!state){await preparePush();return}
  try{
    state.registration=await pushRequest(state,'/status',{device:state.device});
    if(state===pushState){pushLastMessage='';pushUI()}
  }catch(e){pushUI('Registration check failed. '+e.message)}
}
async function testPush(target='self') {
  const state=pushState;
  if(!state)return;
  try{
    const result=await pushRequest(state,'/test',{device:state.device,target:target==='others'?'others':'self'});
    if(state===pushState) rememberAttempt(deliveryText(result));
  }catch(e){if(state===pushState)rememberAttempt('Test failed. '+e.message)}
}
