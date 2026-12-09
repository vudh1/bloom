// Run with Node and Miniflare 4 on NODE_PATH. All subscriptions and keys are synthetic.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {generateKeyPairSync, verify, randomUUID} = require('node:crypto');
const {mkdtemp,rm} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {Miniflare} = require('miniflare');

test('Worker routes, family registration, provider requests, retries and storage', async t=>{
  const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const origin='https://example.org',auth=randomUUID(), dir=await mkdtemp(join(tmpdir(),'bloom-test-'));
  const ids=Array.from({length:4},()=>randomUUID());
  const calls=[], replies=new Map();
  const options={modules:true,scriptPath:join(__dirname,'worker.mjs'),compatibilityDate:'2026-08-01',
    bindings:{APP_ORIGIN:origin,PUSH_AUTH:auth,VAPID_SUBJECT:origin,VAPID_PRIVATE_JWK:JSON.stringify(privateKey.export({format:'jwk'}))},
    durableObjects:{FAMILY:{className:'FamilyPush',useSQLite:true}},durableObjectsPersist:dir,
    outboundService:async req=>{
      const path=new URL(req.url).pathname;
      calls.push(path);
      assert.equal(req.method,'POST');
      assert.equal((await req.arrayBuffer()).byteLength,0);
      const [,jwt,key]=/^vapid t=([^,]+), k=(.+)$/.exec(req.headers.get('Authorization'));
      assert.equal(Buffer.from(key,'base64url').length,65);
      const [a,b,c]=jwt.split('.');
      assert(verify('sha256',Buffer.from(a+'.'+b),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(c,'base64url')));
      const claims=JSON.parse(Buffer.from(b,'base64url'));
      assert.equal(claims.aud,'https://web.push.apple.com');
      assert.equal(claims.sub,origin);
      assert(Math.abs(claims.exp-Date.now()/1000-3600)<5);
      return Response.json({reason:'ServiceUnavailable'},{status:replies.get(path)||201});
    }};
  let mf=new Miniflare(options);
  t.after(async()=>{await mf.dispose();await rm(dir,{recursive:true,force:true})});
  const call=(path,data,headers={})=>mf.dispatchFetch('https://relay.invalid'+path,{
    method:data?'POST':'GET',headers:{Origin:origin,Authorization:'Bearer '+auth,...headers},body:data?JSON.stringify(data):undefined});
  const post=async(path,data)=>(await call(path,data)).json();
  const sub=i=>post('/subscribe',{device:ids[i],endpoint:'https://web.push.apple.com/'+i});
  assert.equal((await call('/key',null,{Origin:''})).status,403);
  assert.equal((await call('/key',null,{Authorization:'Bearer wrong'})).status,401);
  const pre=await mf.dispatchFetch('https://relay.invalid/notify',{method:'OPTIONS',headers:{Origin:origin}});
  assert.equal(pre.status,204);assert.equal(pre.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal((await (await call('/key')).json()).publicKey.length,87);
  assert.equal((await call('/subscribe',{device:ids[0],endpoint:'https://example.org/'})).status,400);
  for(const i of [0,1,2]) assert((await sub(i)).ok);
  await mf.dispose();mf=new Miniflare(options);
  assert.equal((await post('/status',{device:ids[0]})).otherDevices,2);
  let tested=await post('/test',{device:ids[0],target:'others'});
  assert.equal(tested.accepted,2,JSON.stringify({tested,calls}));assert.deepEqual(calls.sort(),['/1','/2']);
  assert.equal((await call('/test',{device:ids[0],target:'self'})).status,429);
  assert.equal((await post('/test',{device:ids[1],target:'self'})).accepted,1);
  const event={device:ids[0],events:[randomUUID()]};
  replies.set('/2',503);
  const results=await Promise.all([post('/notify',event),post('/notify',event)]);
  assert.equal(results.reduce((n,r)=>n+r.accepted,0),1);
  assert.equal(results.reduce((n,r)=>n+r.failed,0),1);
  assert(results.some(r=>r.retry));
  await sub(3);
  replies.clear();const before=calls.length;
  await new Promise(done=>setTimeout(done,10100));
  assert.equal((await post('/notify',event)).accepted,1);
  assert.deepEqual(calls.slice(before),['/2']);
  assert((await post('/notify',event)).duplicate);
  replies.set('/0',410);
  const reverse=await post('/notify',{device:ids[1],events:[randomUUID()]});
  assert.equal(reverse.expired,1);assert.equal(reverse.accepted,2);
  assert.equal((await post('/status',{device:ids[0]})).registered,false);
  assert((await post('/unsubscribe',{device:ids[2]})).ok);
  assert.equal((await post('/status',{device:ids[1]})).otherDevices,1);
  replies.set('/3',307);
  const redirected=await post('/notify',{device:ids[1],events:[randomUUID()]});
  assert.equal(redirected.errors[0].status,307);
  assert.equal(redirected.accepted,0);
});

test('rich notification is encrypted for the receiving subscription and decrypts to expected event categories',async t=>{
  const {createECDH,hkdfSync,createDecipheriv,randomBytes}=require('node:crypto');
  const {privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const recipient=createECDH('prime256v1');const ua=recipient.generateKeys(),auth=randomBytes(16);
  const origin='https://example.org',token=randomUUID(),sender=randomUUID(),receiver=randomUUID();
  const received=[];
  const mf=new Miniflare({modules:true,scriptPath:join(__dirname,'worker.mjs'),compatibilityDate:'2026-08-01',
    bindings:{APP_ORIGIN:origin,PUSH_AUTH:token,VAPID_SUBJECT:origin,VAPID_PRIVATE_JWK:JSON.stringify(privateKey.export({format:'jwk'}))},
    durableObjects:{FAMILY:{className:'FamilyPush',useSQLite:true}},
    outboundService:async req=>{
      assert.equal(req.headers.get('Content-Encoding'),'aes128gcm');
      const body=Buffer.from(await req.arrayBuffer()),salt=body.subarray(0,16),len=body[20],as=body.subarray(21,21+len);
      assert.equal(len,65);assert.equal(body.readUInt32BE(16),4096);
      const derive=(ikm,salt,info,len)=>Buffer.from(hkdfSync('sha256',ikm,salt,info,len));
      const info=Buffer.concat([Buffer.from('WebPush: info'),Buffer.from([0]),ua,as]);
      const ikm=derive(recipient.computeSecret(as),auth,info,32);
      const cek=derive(ikm,salt,Buffer.concat([Buffer.from('Content-Encoding: aes128gcm'),Buffer.from([0])]),16);
      const nonce=derive(ikm,salt,Buffer.concat([Buffer.from('Content-Encoding: nonce'),Buffer.from([0])]),12);
      const cipher=body.subarray(21+len),decipher=createDecipheriv('aes-128-gcm',cek,nonce);
      decipher.setAuthTag(cipher.subarray(-16));
      const plain=Buffer.concat([decipher.update(cipher.subarray(0,-16)),decipher.final()]);
      assert.equal(plain.at(-1),2);
      received.push(JSON.parse(plain.subarray(0,-1)));
      return new Response(null,{status:201});
    }});
  t.after(()=>mf.dispose());
  const post=async(path,data)=>(await mf.dispatchFetch('https://relay.invalid'+path,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token},body:JSON.stringify(data)})).json();
  assert((await post('/subscribe',{device:receiver,endpoint:'https://web.push.apple.com/rich',keys:{p256dh:ua.toString('base64url'),auth:auth.toString('base64url')}})).ok);
  const first=randomUUID(),second=randomUUID();
  const result=await post('/notify',{device:sender,events:[first,second],kinds:{[first]:'contraction-start',[second]:'movement'}});
  assert.equal(result.accepted,1,JSON.stringify(result));
  assert.deepEqual(received,[{kinds:['contraction-start','movement']}]);
  assert.equal((await post('/test',{device:sender,target:'others'})).accepted,1);
  assert.deepEqual(received.at(-1),{kinds:['test-others']});
  assert.equal((await post('/test',{device:receiver,target:'self'})).accepted,1);
  assert.deepEqual(received.at(-1),{kinds:['test-self']});
});
