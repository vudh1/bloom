// Single-family relay. Only opaque device and event IDs cross the sync boundary.
import { DurableObject } from 'cloudflare:workers';

const json = (value, status = 200) => Response.json(value, {status});
const utf8 = new TextEncoder();
const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
const decode = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0));
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const release = 'push-20261209-1';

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

async function sendPush(url, env) {
  const u = endpoint(url);
  if (!u) return {status:410, reason:'InvalidEndpoint'};
  const {jwk, publicKey} = keys(env);
  const encode = value => base64url(utf8.encode(JSON.stringify(value)));
  const jwt = encode({typ:'JWT',alg:'ES256'}) + '.' + encode({
    aud:u.origin, exp:Math.floor(Date.now()/1000)+3600, sub:env.VAPID_SUBJECT
  });
  const key = await crypto.subtle.importKey('jwk', jwk, {name:'ECDSA',namedCurve:'P-256'}, false, ['sign']);
  const sig = base64url(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'}, key, utf8.encode(jwt)));
  const r = await fetch(u, {method:'POST', body:new Uint8Array(0), redirect:'manual',
    headers:{Authorization:'vapid t='+jwt+'.'+sig+', k='+publicKey, TTL:'120', Urgency:'high'},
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
      const previous = [...subs].find(([id,url])=>id!==key && url===u.href);
      if (!previous && !subs.has(key) && subs.size>=32) return json({error:'Device limit reached'},429);
      if (previous) await storage.delete(previous[0]);
      await storage.put(key,u.href);
      return json({ok:true});
    }
    if (path === '/status') return json({ok:true,registered:subs.has(key),otherDevices:subs.size-Number(subs.has(key)),total:subs.size,release});
    const targets = [...subs].filter(([id])=>path==='/test' && data.target==='self' ? id===key : id!==key);
    if (path === '/test') {
      const last = await storage.get('test:'+data.device);
      if (Date.now()-last<10000) return json({error:'Wait ten seconds before another test'},429);
      await storage.put('test:'+data.device,Date.now());
      return json(await this.deliver(targets,[]));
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
    if (fresh.length) await storage.put(Object.fromEntries(fresh.map(id=>['seen:'+id,{at:now,pending:Object.fromEntries(targets.map(([k])=>[k,0]))}])));
    const result=await this.deliver(targets,ids);
    if(fresh.length) delete result.duplicate;
    return json(result);
  }

  async deliver(targets, ids) {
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
          claimed.push(name);
        }
        return claimed;
      }) : [];
      if(ids.length && !claimed.length) return;
      result.targets++;
      try {
        const {status,reason,retryAfter} = await sendPush(url,this.env);
        if (status===404 || status===410) {
          await storage.transaction(async tx=>{if(await tx.get(key)===url) await tx.delete(key)});
          result.expired++;
          result.errors.push({status,reason});
        } else if(status>=200 && status<300) result.accepted++;
        else {
          result.failed++;
          result.errors.push({status,reason});
          if (claimed.length && (status===429 || status>=500)) {
            const due=Date.now()+Math.max(10000,retryAfter);
            await storage.transaction(async tx=>{
              for(const name of claimed) {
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
