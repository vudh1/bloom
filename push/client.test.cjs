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
    {id:'e',type:'contraction',at:now,start:now-3600000}];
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
  assert.deepEqual(JSON.parse(JSON.stringify(calls.map(c=>c.data.events))),[['a'],['b']]);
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
