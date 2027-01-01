// The actual web and mobile transports talking to the actual Worker handler,
// with in-process fetch and an in-memory D1 stub. No cloud calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../apps/api/src/index.mjs';
import '../apps/web/src/storage.js';
import '../apps/web/src/sync-core.js';
import {getCatalog,getCollection,putCollection,mergeRemoteCollection,Conflict} from '../apps/mobile/src/sync.ts';
import {initialSnapshot} from '../apps/mobile/src/model.ts';
const demo=JSON.parse(await readFile(new URL('../shared/catalog.json',import.meta.url),'utf8'));
const web=globalThis.AniSync;
const ownerToken='mock-only-'+ 'Z'.repeat(42), base='https://api.private.example', origin='https://app.private.example';

test('web and native clients exchange collection via Worker revision checks',async()=>{
 let row=null;
 const DB={prepare(sql){let args=[];return {bind(...values){args=values;return this},async first(){return row?{...row}:null},async run(){
  if(sql.startsWith('INSERT')){if(row)return {meta:{changes:0}};row={revision:args[0],body:args[1]};return {meta:{changes:1}}}
  if(sql.startsWith('UPDATE')){if(row?.revision!==args[2])return {meta:{changes:0}};row={revision:args[0],body:args[1]};return {meta:{changes:1}}}
  throw Error('Unexpected statement')
 }}}};
 const env={DB,ALLOWED_ORIGINS:origin,ANICHAN_API_TOKEN:ownerToken};
 const handler=createHandler({catalogImpl:async()=>({version:1,works:demo})});
 const conn={base,token:ownerToken};
 const nativeFetch=(url,init)=>handler(new Request(url,init),env);
 const webFetch=(url,init)=>handler(new Request(url,{...init,headers:{...init.headers,Origin:origin}}),env);
 const wCatalog=await web.request(conn,'catalog',{fetcher:webFetch});
 const mCatalog=await getCatalog(conn,nativeFetch);
 assert.equal(wCatalog.works.length,mCatalog.works.length);
 const webStart=await web.request(conn,'collection',{fetcher:webFetch});
 const mobileStart=await getCollection(conn,nativeFetch);
 assert.equal(webStart.revision,0);assert.equal(mobileStart.revision,0);
 const next={...webStart.collection,favorites:[demo[0].key]};
 const webSaved=await web.request(conn,'collection',{method:'PUT',collection:next,revision:webStart.revision,fetcher:webFetch});
 assert.equal(webSaved.revision,1);
 await assert.rejects(()=>putCollection(conn,mobileStart.collection,0,nativeFetch),Conflict);
 const remote=await getCollection(conn,nativeFetch);
 assert.deepEqual(remote.collection.favorites,[demo[0].key]);
 const merged=mergeRemoteCollection(initialSnapshot(demo),remote);
 const withHistory={...merged.collection,history:[{workKey:demo[0].key,title:demo[0].title,provider:'DMM TV',episode:'1'}]};
 const mobileSaved=await putCollection(conn,withHistory,remote.revision,nativeFetch);
 assert.equal(mobileSaved.revision,2);
 const webAfter=await web.request(conn,'collection',{fetcher:webFetch});
 assert.equal(webAfter.collection.history.length,1);
 assert.equal(webAfter.collection.history[0].title,demo[0].title);
});
