// Fixed-path GitHub sync gateway. Store GITHUB_TOKEN and SYNC_AUTH as Worker secrets.
// The browser encrypts and decrypts; the gateway never receives the encryption key.
const ORIGIN='https://vudh1.github.io';
const CONTENTS_URL='https://api.github.com/repos/vudh1/constraction-timer/contents/bloom-events.enc.json';
const BRANCH='data', LIMIT=750000;
const baseHeaders={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, PUT, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store','Vary':'Origin','Content-Type':'application/json'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:baseHeaders});
const allowed=s=>typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s);
function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
function envelope(v){return v&&v.version===1&&allowed(v.iv)&&v.iv.length===16&&allowed(v.ciphertext)&&v.ciphertext.length>=22&&v.ciphertext.length<=LIMIT;}
const headers=env=>({Authorization:'Bearer '+env.GITHUB_TOKEN,Accept:'application/vnd.github+json','User-Agent':'Bloom-Sync','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'});
export default {async fetch(req,env){
 if(req.headers.get('Origin')!==ORIGIN)return reply({error:'Origin not allowed'},403);
 if(new URL(req.url).pathname!=='/sync')return reply({error:'Not found'},404);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:baseHeaders});
 if(!env.GITHUB_TOKEN||!env.SYNC_AUTH)return reply({error:'Gateway not configured'},503);
 if(!equal(req.headers.get('Authorization'),'Bearer '+env.SYNC_AUTH))return reply({error:'Unauthorized'},401);
 try{
 if(req.method==='GET'){
  const r=await fetch(CONTENTS_URL+'?ref='+BRANCH,{headers:headers(env),cache:'no-store'});
  if(r.status===404){const check=await fetch('https://api.github.com/repos/vudh1/constraction-timer/branches/'+BRANCH,{headers:headers(env)});if(!check.ok)return reply({error:'Data branch unavailable'},502);return reply({sha:null,encrypted:null})}
  if(!r.ok)return reply({error:'GitHub read failed'},502);
  const d=await r.json();const encrypted=JSON.parse(atob(d.content.replace(/\s/g,'')));if(!envelope(encrypted))return reply({error:'Unexpected data format'},409);
  return reply({sha:d.sha,encrypted});
 }
 if(req.method==='PUT'){
  if(Number(req.headers.get('Content-Length')||0)>LIMIT+500)return reply({error:'Record limit exceeded'},413);
  const body=await req.text();if(body.length>LIMIT+500)return reply({error:'Record limit exceeded'},413);
  const {sha,encrypted}=JSON.parse(body);
  if(!envelope(encrypted)||!(sha===null||typeof sha==='string'&&/^[a-f0-9]{40}$/.test(sha)))return reply({error:'Invalid encrypted payload'},400);
  const payload={message:'Update encrypted tracker records',branch:BRANCH,content:btoa(JSON.stringify(encrypted))};if(sha)payload.sha=sha;
  const r=await fetch(CONTENTS_URL,{method:'PUT',headers:headers(env),body:JSON.stringify(payload)});
  if([409,422].includes(r.status))return reply({error:'Concurrent update'},409);
  if(!r.ok)return reply({error:'GitHub write failed'},502);
  return reply({ok:true});
 }
 return reply({error:'Method not allowed'},405);
 }catch{return reply({error:'Gateway request failed'},502)}
}};