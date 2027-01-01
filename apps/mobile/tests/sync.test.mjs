import test from 'node:test';
import assert from 'node:assert/strict';
import {connection,getCatalog,getCollection,putCollection,mergeCatalog,Conflict,mergeRemoteCollection} from '../src/sync.ts';
import {empty,initialSnapshot} from '../src/model.ts';
const token='local-test-only-AaBbCcDdEeFfGgHhIiJj';
const conn=connection('https://private.invalid/',token);
const w={id:1,key:'work-test',title:'試験作品',season:'冬',type:'TVアニメ',status:'',air:'',dmm:'',link:'',other:'',genre:'',official:'',updated:'',pv:'abcdefghijk'};
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}});
test('validates HTTPS endpoint and never puts bearer token in URL or JSON',async()=>{
 assert.throws(()=>connection('http://private.invalid',token));
 assert.throws(()=>connection('https://private.invalid/?token=x',token));
 assert.throws(()=>connection('https://owner:pwd@private.invalid',token));
 assert.throws(()=>connection('https://private.invalid/v1',token));
 assert.throws(()=>connection('https://'+token+'.private.invalid',token));
 assert.throws(()=>connection('https://private.invalid','too-short'));
 const r=await getCatalog(conn,async(url,opts)=>{
   assert.equal(url,'https://private.invalid/v1/catalog');assert.equal(opts.headers.Authorization,'Bearer '+token);assert.equal(opts.redirect,'error');assert(!opts.body);return response({version:1,works:[w]});
 });
 assert.equal(r.works.length,1);
});
test('catalog merges by key and retains old PV if omitted',()=>{
 const {pv,...rest}=w;
 const snapshot=initialSnapshot([w]);
 const after=mergeCatalog(snapshot,[{...rest,title:'更新作品'}]);
 assert.equal(after.works.length,1);assert.equal(after.works[0].pv,pv);assert.equal(after.works[0].title,'更新作品');assert.deepEqual(after.collection,snapshot.collection);
});
test('pull returns validated revision and merge preserves local list',async()=>{
 const server={...empty(),favorites:[w.key]};
 const state=await getCollection(conn,async()=>response({version:1,revision:4,collection:server}));
 const current=initialSnapshot([w]);current.collection.categories=['ローカル'];
 const merged=mergeRemoteCollection(current,state);
 assert.equal(state.revision,4);assert.deepEqual(merged.collection.categories,['ローカル']);assert.deepEqual(merged.collection.favorites,[w.key]);
});
test('push only sends collection and CAS revision; conflict is not retried',async()=>{
 let calls=0;
 await assert.rejects(putCollection(conn,empty(),4,async(url,opts)=>{
   calls++;assert.equal(url,'https://private.invalid/v1/collection');
   assert.deepEqual(JSON.parse(opts.body),{version:1,revision:4,collection:empty()});
   return response({version:1,revision:5},409);
 }),Conflict);
 assert.equal(calls,1);
 const r=await putCollection(conn,empty(),4,async()=>response({version:1,collection:empty(),revision:5}));
 assert.equal(r.revision,5);
});
test('malformed response and old revision rejected',async()=>{
 await assert.rejects(getCatalog(conn,async()=>response({version:1,works:[{key:'bad'}]})));
 await assert.rejects(getCollection(conn,async()=>response({version:1,revision:-1,collection:empty()})));
 await assert.rejects(putCollection(conn,empty(),4,async()=>response({version:1,revision:4,collection:empty()})));
});
