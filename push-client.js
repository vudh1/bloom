// Optional background Web Push. The existing encrypted sync gateway is independent.
let pushState=null,pushQueue=[],pushSending=false,pushPreparing=false,pushLastMessage='';
function pushURL(){try{const u=new URL(window.BLOOM_PUSH_URL);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash?u.href.replace(/\/$/,''):null}catch{return null}}
// Receive background push only in an installed app, not an ordinary browser tab.
function pushSupported(){return standalone()&&'Notification'in window&&'serviceWorker'in navigator&&'PushManager'in window}
function pushDevice(){let id=store.settings.pushDevice;if(!id){id=uuid();store.settings.pushDevice=id;persist()}return id}
function subscriptionData(device,sub){
  const data={device,endpoint:sub.endpoint};
  const pub=sub.getKey?.('p256dh'),auth=sub.getKey?.('auth');
  if(pub&&auth) data.keys={p256dh:to64(new Uint8Array(pub)),auth:to64(new Uint8Array(auth))};
  return data;
}
function notificationKind(e){
  if(e.type==='contraction')return e.end!=null||e.unknown?'contraction-recorded':'contraction-start';
  return ({finish:'contraction-end',movement:'movement',edit:'edit',delete:'delete',sessionStart:'session-start',sessionEnd:'session-end'})[e.type]||'update';
}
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
  const installed=standalone(),canReceive=pushSupported();
  b.hidden=!installed;
  b.disabled=!ready||!pushState?.reg||!canReceive;
  $('pushTest').hidden=!installed;
  $('pushStatus').textContent=installed?'Check registration':'Check connected devices';
  const enabled=store.settings.backgroundPush && pushState?.registration?.registered===true && !pushState?.setupResult?.includes('Previous push key');
  b.textContent=enabled?'Disable background push':'Register this device for background push';
  $('pushTest').disabled=!ready||!pushState?.reg||!canReceive;
  if($('pushOthers'))$('pushOthers').disabled=!ready;
  $('pushStatus').disabled=!connected||pushPreparing;
  const permission='Notification' in window?Notification.permission:'unsupported';
  const status=pushState?.registration;
  const info=[connected?(pushState?'Relay connected.':'Relay connection pending.'):'Pair this device first.',
    installed?'Permission: '+permission+'.':'',
    status?(installed?'This device '+(status.registered?'registered':'unregistered')+' · ':'')+status.otherDevices+' other registered.':'',
    !installed?'Browser mode: you can edit, sync and notify registered family devices. Install Bloom and open the app to receive background push.':!canReceive?'Background push is not supported in this installed app.':status && !status.registered?'Tap Register this device for background push.':'',installed?pushState?.setupResult||'':'',pushLastMessage];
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
    if(pushSupported()) try {
      await navigator.serviceWorker.register('./sw.js');
      // Use the active registration, not the possibly still installing registration.
      state.reg=await navigator.serviceWorker.ready;
      if(pairing!==current) return;
      state.subscription=await state.reg.pushManager.getSubscription();
      if(Notification.permission==='granted' && state.subscription && !store.settings.pushOptOut){
        const existingKey=state.subscription.options?.applicationServerKey;
        const bytes=existingKey&&new Uint8Array(existingKey);
        if(bytes && (bytes.length!==state.key.length || !bytes.every((v,i)=>v===state.key[i]))){
          state.setupResult='Previous push key differs. Tap Register this device to renew it.';
        }else{
          await pushRequest(state,'/subscribe',subscriptionData(state.device,state.subscription));
          store.settings.backgroundPush=true;
          store.settings.systemAlerts=false;
        }
      }else if(store.settings.backgroundPush){
        await pushRequest(state,'/unsubscribe',{device:state.device});
        store.settings.backgroundPush=false;
      }
      persist();
    }catch(e){
      // A browser subscription failure must not prevent this device from sending updates.
      state.setupResult='Device registration recovery failed. '+e.message+' Tap Register this device to retry.';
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
  if(pushPreparing)return;
  const disable=store.settings.backgroundPush && state.registration?.registered===true && !state.setupResult?.includes('Previous push key');
  pushPreparing=true;
  pushLastMessage='';
  state.setupResult='';
  let stage='Disabling background push';
  pushUI();
  try{
    if(disable){
      await pushRequest(state,'/unsubscribe',{device:state.device});
      const sub=await state.reg.pushManager.getSubscription();
      if(sub)await sub.unsubscribe();
      state.subscription=null;
      store.settings.backgroundPush=false;
      store.settings.pushOptOut=true;
    }else{
      stage='Requesting permission';
      if(Notification.permission!=='granted' && await Notification.requestPermission()!=='granted')
        throw Error('Check notification permission in device settings.');
      stage='Creating the device subscription';
      // subscribe() reuses an existing matching subscription. Call directly from the tap.
      let sub;
      const matchesKey=existing=>{
        const key=existing?.options?.applicationServerKey;
        return !!existing?.endpoint && (!key || (key.byteLength===state.key.length && new Uint8Array(key).every((v,i)=>v===state.key[i])));
      };
      if(matchesKey(state.subscription)) sub=state.subscription;
      else try{
        // Keep this call directly in the user tap when creating a subscription.
        sub=await state.reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:state.key});
      }catch(e){
        // Some engines fail after creating a subscription; reuse it if it actually exists.
        const existing=await Promise.resolve().then(()=>state.reg.pushManager.getSubscription()).catch(()=>null);
        if(matchesKey(existing)) sub=existing;
        else if(e.name==='InvalidStateError' && existing){
          await existing.unsubscribe();
          state.subscription=null;
          throw Error('Previous push key removed. Tap Register this device again.');
        }else{
          const detail=[e.name,e.message].filter(Boolean).join(': ');
          const active=state.reg.active?.state||'unknown';
          throw Error(detail+' (worker: '+active+').'+(e.name==='AbortError'?' Close and reopen Bloom; try another network or restart the device, then tap Register again.':''));
        }
      }
      if(!sub?.endpoint)throw Error('Browser returned no push endpoint. Close and reopen Bloom, then retry.');
      state.subscription=sub;
      stage='Registering the subscription with the relay';
      await pushRequest(state,'/subscribe',subscriptionData(state.device,sub));
      store.settings.backgroundPush=true;
      store.settings.pushOptOut=false;
      store.settings.systemAlerts=false;
      state.setupResult='Subscription saved by the relay.';
    }
    persist();
    await checkPushStatus();
  }catch(e){state.setupResult=stage+' failed. '+e.message}
  finally{pushPreparing=false;pushUI()}
}
// Persist only short-lived local signals. Never infer an outgoing signal from merged history.
function signalPrefix(){return 'bloom-push-pending:'+pushDevice()+':'}
// New live records and any deliberate edit/end/delete are family changes. Historical imports remain silent.
function pushChange(e) {
  return e.source!=='csv-restore' && Number.isFinite(e.at) &&
    (['baby','finish','edit','delete','sessionStart','sessionEnd'].includes(e.type) ||
      (['contraction','movement'].includes(e.type) && e.start>=now()-120000));
}
function queuePush(events) {
  if(!connected||!pushURL())return;
  for(const e of events){
    if(!pushChange(e)) continue;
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
    const kinds=Object.fromEntries(syncedEvents.filter(e=>ids.includes(e.id)).map(e=>[e.id,notificationKind(e)]));
    const result=await pushRequest(state,'/notify',{device:state.device,events:ids,kinds});
    if(state!==pushState)return;
    if(result.ok&&!result.retry){
      ids.forEach(discard);
      pushQueue=pushQueue.filter(e=>!ids.includes(e.id));
    }
    if(!result.duplicate || result.targets===0 && !result.retry) rememberAttempt(deliveryText(result));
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
    // A status refresh can repair a local subscription that was not saved on the relay.
    if(!pushPreparing && pushSupported() && state.reg && !state.registration.registered && !store.settings.pushOptOut && Notification.permission==='granted'){
      const sub=await state.reg.pushManager.getSubscription();
      const key=sub?.options?.applicationServerKey;
      if(sub?.endpoint && (!key || (key.byteLength===state.key.length && new Uint8Array(key).every((v,i)=>v===state.key[i])))){
        await pushRequest(state,'/subscribe',subscriptionData(state.device,sub));
        state.subscription=sub;
        store.settings.backgroundPush=true;
        store.settings.systemAlerts=false;
        state.registration=await pushRequest(state,'/status',{device:state.device});
        state.setupResult='Existing browser subscription recovered.';
        persist();
      }
    }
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
