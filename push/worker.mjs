// Single-family relay. Opaque IDs and limited event categories only; no full records.
import { DurableObject } from 'cloudflare:workers';

const json = (value, status = 200) => Response.json(value, {status});
const utf8 = new TextEncoder();
const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
const decode = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0));
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const release = 'push-20261209-3';
const kindsAllowed = new Set(['contraction-start','contraction-end','contraction-recorded','movement','edit','delete','session-start','session-end','test','update']);
const concat = (...parts) => {const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length}return out};
const subURL = sub => typeof sub==='string'?sub:sub?.endpoint;
function validKeys(k){
  try{return k&&typeof k.p256dh==='string'&&typeof k.auth==='string'&&/^[A-Za-z0-9_-]{87}$/.test(k.p256dh)&&/^[A-Za-z0-9_-]{22}$/.test(k.auth)&&decode(k.p256dh)[0]===4&&decode(k.p256dh).length===65&&decode(k.auth).length===16}catch{return false}
}
// RFC 8291 + RFC 8188, one final aes128gcm record, a fresh ephemeral key and salt.
export async function encryptPayload(keys,payload){
  const ua=decode(keys.p256dh),auth=decode(keys.auth);
  const recipient=await crypto.subtle.importKey('raw',ua,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const ephemeral=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const as=new Uint8Array(await crypto.subtle.exportKey('raw',ephemeral.publicKey));
  const shared=await crypto.subtle.deriveBits({name:'ECDH',public:recipient},ephemeral.privateKey,256);
  const hkdf=async(ikm,salt,info,length)=>{
    const key=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,length*8));
  };
  const ikm=await hkdf(shared,auth,concat(utf8.encode('WebPush: info'),new Uint8Array([0]),ua,as),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const cek=await hkdf(ikm,salt,concat(utf8.encode('Content-Encoding: aes128gcm'),new Uint8Array([0])),16);
  const nonce=await hkdf(ikm,salt,concat(utf8.encode('Content-Encoding: nonce'),new Uint8Array([0])),12);
  const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const plain=concat(utf8.encode(JSON.stringify(payload)),new Uint8Array([2]));
  const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,plain));
  const header=new Uint8Array(21);header.set(salt);new DataView(header.buffer).setUint32(16,4096);header[20]=as.length;
  return concat(header,as,cipher);
}

function endpoint(value) {
  try {
    if (typeof value !== 'string' || value.length > 2048) return null;
    const u = new URL(value);
    const allowed = ['web.push.apple.com','fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com'];
    if (u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash &&
        (allowed.includes(u.hostname) || u.hostname.endsWith('.push.apple.com'))) return u;
  } catch {}
  return null;
}

function keys(env) {
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  return {jwk, publicKey: base64url([4, ...decode(jwk.x), ...decode(jwk.y)])};
}

async function sendPush(sub, env, kinds) {
  const u = endpoint(subURL(sub));
  if (!u) return {status:410, reason:'InvalidEndpoint'};
  const {jwk, publicKey} = keys(env);
  const encode = value => base64url(utf8.encode(JSON.stringify(value)));
  const jwt = encode({typ:'JWT',alg:'ES256'}) + '.' + encode({
    aud:u.origin, exp:Math.floor(Date.now()/1000)+3600, sub:env.VAPID_SUBJECT
  });
  const key = await crypto.subtle.importKey('jwk', jwk, {name:'ECDSA',namedCurve:'P-256'}, false, ['sign']);
  const sig = base64url(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'}, key, utf8.encode(jwt)));
  const rich=validKeys(sub?.keys);
  const body=rich?await encryptPayload(sub.keys,{kinds}):new Uint8Array(0);
  const r = await fetch(u, {method:'POST', body, redirect:'manual',
    headers:{Authorization:'vapid t='+jwt+'.'+sig+', k='+publicKey, TTL:'120', Urgency:'high',...(rich?{'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream'}:{})},
    signal:AbortSignal.timeout(8000)});
  let reason = '';
  if (!r.ok) {
    try {
      const body = await r.json();
      if (/^[a-zA-Z0-9_-]{1,64}$/.test(body?.reason || '')) reason = body.reason;
    } catch {}
  }
  const delay = r.headers.get('Retry-After');
  const retryAfter = delay && /^\d+$/.test(delay) ? Number(delay)*1000 : Date.parse(delay)-Date.now();
  return {status:r.status, reason, retryAfter:Number.isFinite(retryAfter)?Math.max(0,retryAfter):0};
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin');
    if (origin !== env.APP_ORIGIN) return json({error:'Origin not allowed',release},403);
    const respond = r => {
      const headers = new Headers(r.headers);
      for (const [k,v] of Object.entries({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store',Vary:'Origin'})) headers.set(k,v);
      return new Response(r.body,{status:r.status,headers});
    };
    if (req.method === 'OPTIONS') return respond(new Response(null,{status:204}));
    if (!env.PUSH_AUTH || !env.VAPID_PRIVATE_JWK || !env.VAPID_SUBJECT || !env.FAMILY)
      return respond(json({error:'Missing relay secret, contact URI, or FAMILY binding'},503));
    const token = utf8.encode(req.headers.get('Authorization') || '');
    const expected = utf8.encode('Bearer '+env.PUSH_AUTH);
    if (token.length !== expected.length || !crypto.subtle.timingSafeEqual(token,expected)) return respond(json({error:'Family authorization rejected'},401));
    const path = new URL(req.url).pathname;
    try {
      if (path === '/key' && req.method === 'GET') return respond(json({publicKey:keys(env).publicKey,release}));
      if (req.method !== 'POST' || !['/subscribe','/unsubscribe','/notify','/status','/test'].includes(path)) return respond(json({error:'Not found'},404));
      const raw = await req.text();
      if (raw.length > 8192) return respond(json({error:'Request too large'},413));
      return respond(await env.FAMILY.get(env.FAMILY.idFromName('family')).fetch('https://internal'+path,{method:'POST',body:raw}));
    } catch {return respond(json({error:'Relay configuration or storage failure'},502))}
  }
};

export class FamilyPush extends DurableObject {
  // Keep concurrent client retries behind the original provider response.
  queue = Promise.resolve();
  fetch(req) {
    const next = this.queue.then(()=>this.handle(req));
    this.queue = next.catch(()=>{});
    return next;
  }
  async handle(req) {
    let data;
    try {data = await req.json()} catch {return json({error:'Invalid JSON'},400)}
    if (!uuid(data?.device)) return json({error:'Invalid device'},400);
    const key = 'sub:'+data.device, path = new URL(req.url).pathname, storage = this.ctx.storage;
    if (path === '/unsubscribe') {await storage.delete(key); return json({ok:true})}
    const subs = await storage.list({prefix:'sub:'});
    if (path === '/subscribe') {
      const u = endpoint(data.endpoint);
      if (!u) return json({error:'Invalid push endpoint'},400);
      const previous = [...subs].find(([id,sub])=>id!==key && subURL(sub)===u.href);
      if (!previous && !subs.has(key) && subs.size>=32) return json({error:'Device limit reached'},429);
      if(data.keys!=null&&!validKeys(data.keys))return json({error:'Invalid subscription keys'},400);
      if (previous) await storage.delete(previous[0]);
      const old=subs.get(key)??previous?.[1];
      const subscriptionKeys=data.keys??(subURL(old)===u.href?old?.keys:undefined);
      await storage.put(key,subscriptionKeys?{endpoint:u.href,keys:subscriptionKeys}:u.href);
      return json({ok:true});
    }
    if (path === '/status') return json({ok:true,registered:subs.has(key),otherDevices:subs.size-Number(subs.has(key)),total:subs.size,release});
    const targets = [...subs].filter(([id])=>path==='/test' && data.target==='self' ? id===key : id!==key);
    if (path === '/test') {
      const last = await storage.get('test:'+data.device);
      if (Date.now()-last<10000) return json({error:'Wait ten seconds before another test'},429);
      await storage.put('test:'+data.device,Date.now());
      return json(await this.deliver(targets,[],[data.target==='self'?'test-self':'test-others']));
    }
    if (path!=='/notify' || !Array.isArray(data.events) || !data.events.length || data.events.length>64 || !data.events.every(uuid))
      return json({error:'Invalid event IDs'},400);
    const ids = [...new Set(data.events)];
    const now = Date.now();
    const seen = await storage.list({prefix:'seen:'});
    const stale = [...seen].filter(([,v])=>(v.at ?? v)<now-600000).map(([k])=>k);
    for(let i=0;i<stale.length;i+=128) await storage.delete(stale.slice(i,i+128));
    if (seen.size-stale.length+ids.length>4096) return json({error:'Event limit reached'},429);
    // Snapshot recipients once. New subscriptions never receive replayed historical records.
    const fresh = ids.filter(id=>!seen.has('seen:'+id));
    if (fresh.length) await storage.put(Object.fromEntries(fresh.map(id=>['seen:'+id,{at:now,kind:kindsAllowed.has(data.kinds?.[id])&&data.kinds[id]!=='test'?data.kinds[id]:'update',pending:Object.fromEntries(targets.map(([k])=>[k,0]))}])));
    const result=await this.deliver(targets,ids);
    if(fresh.length) delete result.duplicate;
    return json(result);
  }

  async deliver(targets, ids, testKinds=[]) {
    const storage = this.ctx.storage;
    const result = {ok:true, targets:0,accepted:0,failed:0,expired:0,errors:[],retry:false};
    await Promise.all(targets.map(async ([key,url])=>{
      // Claim before external I/O so concurrent retries cannot double-send.
      const claimed = ids.length ? await storage.transaction(async tx=>{
        const claimed = [];
        for(const id of ids) {
          const name='seen:'+id, record=await tx.get(name), due=record?.pending?.[key];
          if (due===undefined) continue;
          if (due>Date.now()) {result.retry=true; continue}
          delete record.pending[key];
          await tx.put(name,record);
          claimed.push({name,kind:record.kind||'update'});
        }
        return claimed;
      }) : [];
      if(ids.length && !claimed.length) return;
      result.targets++;
      try {
        const {status,reason,retryAfter} = await sendPush(url,this.env,ids.length?claimed.map(c=>c.kind):testKinds);
        if (status===404 || status===410) {
          await storage.transaction(async tx=>{if(subURL(await tx.get(key))===subURL(url)) await tx.delete(key)});
          result.expired++;
          result.errors.push({status,reason});
        } else if(status>=200 && status<300) result.accepted++;
        else {
          result.failed++;
          result.errors.push({status,reason});
          if (claimed.length && (status===429 || status>=500)) {
            const due=Date.now()+Math.max(10000,retryAfter);
            await storage.transaction(async tx=>{
              for(const {name} of claimed) {
                const record=await tx.get(name);
                if(record) {record.pending[key]=due; await tx.put(name,record)}
              }
            });
            result.retry=true;
          }
        }
      } catch {result.failed++;result.errors.push({status:0,reason:'ProviderResponseUnknown'})}
    }));
    if(ids.length && !result.targets && !result.retry) result.duplicate=true;
    return result;
  }
}
