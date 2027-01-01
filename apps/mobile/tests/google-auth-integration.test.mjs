import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../../api/src/index.mjs';
import {startPair,pollPair,revokeSession} from '../src/google-auth.ts';
import {getCatalog,getCollection,putCollection,mergeCatalog,Conflict} from '../src/sync.ts';
import {initialSnapshot} from '../src/model.ts';

const schema=await readFile(new URL('../../api/schema.sql',import.meta.url),'utf8');
const base='https://integration-test.invalid',owner='integration-test@gmail.com',callbackPath='/v1/auth/google/callback',confirmPath='/v1/auth/google/confirm';
function stubD1(){
 const db=new DatabaseSync(':memory:');db.exec(schema);
 return {sql:db,prepare(sql){const stmt=db.prepare(sql);let args=[];return {bind(...values){args=values;return this},async first(){return stmt.get(...args)??null},async run(){return {meta:{changes:Number(stmt.run(...args).changes)}}}}}}
}
test('actual Worker API + mobile pairing: Google callback, code confirmation, poll, catalog merge, CAS, revoke',async t=>{
 const DB=stubD1();t.after(()=>DB.sql.close());
 const staticToken='t'.repeat(43),env={DB,ANICHAN_API_TOKEN:staticToken,GOOGLE_OAUTH_CLIENT_ID:'mock-integration-client.apps.googleusercontent.com',GOOGLE_OAUTH_CLIENT_SECRET:'mock-integration-secret-not-real',GOOGLE_OAUTH_ALLOWED_EMAILS:owner,GOOGLE_OAUTH_REDIRECT_URI:base+callbackPath,ALLOWED_ORIGINS:'https://integration-web.invalid'};
 const providerCalls=[];
 const remoteWork={id:1,key:'work-integration',title:'更新された試験作品',season:'冬',type:'TVアニメ',status:'見放題',air:'',dmm:'',link:'',other:'',genre:'',official:'',updated:'2027-01-01'};
 const handle=createHandler({catalogImpl:async()=>({version:1,works:[remoteWork]}),fetchImpl:async(url,opts)=>{
  providerCalls.push(url);assert.equal(opts.redirect,'error');
  if(url==='https://oauth2.googleapis.com/token'){
    assert.equal(opts.body.get('client_id'),env.GOOGLE_OAUTH_CLIENT_ID);
    assert.equal(opts.body.get('redirect_uri'),env.GOOGLE_OAUTH_REDIRECT_URI);
    assert.equal(opts.body.get('code'),'fake-integration-code');
    return Response.json({access_token:'mock-integration-google-access',token_type:'Bearer'});
  }
  assert.equal(url,'https://openidconnect.googleapis.com/v1/userinfo');
  assert.equal(opts.headers.Authorization,'Bearer mock-integration-google-access');
  return Response.json({sub:'integration-sub',email:owner,email_verified:true});
 }});
 // In-process adapter: no server sockets, Google requests all mocked, real Worker route logic.
 const localFetch=async(url,opts={})=>handle(new Request(url,opts),env);
 const pair=await startPair(base,localFetch);
 assert.deepEqual(await pollPair(base,pair,localFetch),{status:'pending'});
 const state=new URL(pair.authorizationUrl).searchParams.get('state');
 const callback=await localFetch(base+callbackPath+'?'+new URLSearchParams({state,code:'fake-integration-code'}));
 assert.equal(callback.status,200);
 const html=await callback.text(),confirmation=html.match(/name="confirmation" value="([A-Za-z0-9_-]{43})"/)?.[1];
 assert.ok(confirmation);assert.ok(!html.includes(pair.deviceCode)&&!html.includes(pair.verificationCode));
 assert.deepEqual(await pollPair(base,pair,localFetch),{status:'pending'});
 const confirmed=await localFetch(base+confirmPath,{method:'POST',headers:{Origin:base,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({confirmation,code:pair.verificationCode})});
 assert.equal(confirmed.status,200);
 const result=await pollPair(base,pair,localFetch);assert.equal(result.status,'authorized');
 const session=result.session;
 assert.equal(session.base,base);assert.match(session.token,/^[A-Za-z0-9_-]{43}$/);
 assert.equal(providerCalls.length,2);
 const existing=initialSnapshot([{...remoteWork,title:'既存作品',pv:'abcdefghijk'}]);
 existing.collection.favorites=['work-integration'];existing.collection.history=[{title:'視聴済み試験作品',provider:'manual'}];
 const fetched=await getCatalog(session,localFetch),merged=mergeCatalog(existing,fetched.works);
 assert.equal(merged.works[0].title,remoteWork.title);assert.equal(merged.works[0].pv,'abcdefghijk');assert.deepEqual(merged.collection,existing.collection);
 const read=await getCollection(session,localFetch);assert.equal(read.revision,0);
 const saved=await putCollection(session,merged.collection,read.revision,localFetch);assert.equal(saved.revision,1);
 await assert.rejects(putCollection(session,merged.collection,read.revision,localFetch),Conflict);
 await revokeSession(session,localFetch);
 await assert.rejects(getCatalog(session,localFetch));
 assert.equal((await getCatalog({base,token:staticToken},localFetch)).works.length,1);
});
