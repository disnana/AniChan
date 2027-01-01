import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../src/storage.js';
import '../src/sync-core.js';
const S=globalThis.AniStorage,A=globalThis.AniSync;
const token='test_token_only_never_real_123456789';
const credentials={base:'https://private.example.test/',token};
const c0=S.blank(),key='work-one';
const row={id:1,key,title:'例',pv:'FKMTWu5Lzok'};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
test('endpoint rejects non-HTTPS, userinfo, query, fragment and token in URL',()=>{
  for(const url of ['http://example.test','https://user:pass@example.test','https://example.test/?x=y','https://example.test/#x','https://example.test/?','https://example.test/#','https://example.test/v1','https://'+token+'.example.test','https://example.test/'+token])
    assert.throws(()=>A.config(url,token));
  assert.equal(A.config(credentials.base,token).base,'https://private.example.test');
  assert.throws(()=>A.config(credentials.base,'short'));
  assert.throws(()=>A.config(credentials.base,'a'.repeat(31)));
  assert.throws(()=>A.config(credentials.base,'a'.repeat(513)));
  assert.throws(()=>A.config(credentials.base,'a'.repeat(31)+'.'));
  assert.equal(A.config(credentials.base,'a'.repeat(32)).token.length,32);
  assert.throws(()=>A.config(credentials.base,'good-token-abc\nInjected'));
});
test('bearer is header-only; network requests omit cookies, caching, redirects and referrers',async()=>{
  const result=await A.request(credentials,'catalog',{fetcher:async(url,opts)=>{
    assert.equal(url,'https://private.example.test/v1/catalog');
    assert.ok(!url.includes(token));
    assert.equal(opts.headers.Authorization,'Bearer '+token);
    assert.equal(opts.credentials,'omit');
    assert.equal(opts.cache,'no-store');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.referrerPolicy,'no-referrer');
    assert.equal(opts.method,'GET');
    return json({version:1,works:[{...row,token}],token});
  }});
  assert.equal(result.works.length,1);
  assert.ok(!JSON.stringify(result).includes(token));
});
test('merge updates by stable key but keeps known PV when remote omits it',()=>{
  const merged=A.mergeCatalog([row,{key:'work-two',title:'既存'}],[{key,title:'改題'},{key:'work-three',title:'新規'}]);
  assert.deepEqual(merged.map(w=>w.key),['work-one','work-two','work-three']);
  assert.equal(merged[0].title,'改題');assert.equal(merged[0].pv,'FKMTWu5Lzok');
});
test('collection GET validates revision; PUT includes only normalized collection and revision',async()=>{
  const remote=await A.request(credentials,'collection',{fetcher:async()=>json({version:1,collection:{favorites:[key],token},revision:4,token})});
  assert.equal(remote.revision,4);
  assert.ok(!JSON.stringify(remote).includes(token));
  const res=await A.request(credentials,'collection',{method:'PUT',revision:4,collection:{...remote.collection,token},fetcher:async(url,opts)=>{
    const b=JSON.parse(opts.body);
    assert.equal(url,'https://private.example.test/v1/collection');
    assert.equal(opts.method,'PUT');assert.equal(b.revision,4);
    assert.deepEqual(Object.keys(b).sort(),['collection','revision','version']);
    assert.ok(!opts.body.includes(token));return json({version:1,collection:b.collection,revision:5});
  }});
  assert.equal(res.revision,5);
  for(const revision of [-1,Infinity,null,1.5])await assert.rejects(()=>A.request(credentials,'collection',{method:'PUT',collection:c0,revision,fetcher:async()=>{throw Error('should not run')}}));
});
test('409 has conflict code, failed/malformed responses never echo server content or token',async()=>{
  for(const [response,code] of [
    [json({revision:5,secret:token},409),'conflict'],
    [json({secret:token},401),'auth'],
    [json({secret:token},500),'http'],
    [json({version:1,collection:c0,revision:'bad',secret:token}),'invalid'],
    [new Response('x'.repeat(1_000_001),{headers:{'Content-Type':'application/json'}}),'invalid']
  ])await assert.rejects(()=>A.request(credentials,'collection',{fetcher:async()=>response}),e=>e.code===code&&!e.message.includes(token));
  await assert.rejects(()=>A.request(credentials,'catalog',{fetcher:async()=>{throw Error(token)}}),e=>e.code==='network'&&!e.message.includes(token));
});
function fakeUi(){
  const ids=['syncBase','syncToken','syncStatus','syncReview','syncReviewTitle','syncReviewSummary','syncReviewData','syncReviewDetails','syncCatalog','syncCollection','syncPush','syncDisconnect','syncApply','syncCancel','dataDialog','googleStart','googleRevoke','googleStatus','googlePairPanel','googleVerificationCode','googleOpen','googlePoll','googleCancel'];
  const els=new Map(ids.map(id=>[id,{value:'',textContent:'',hidden:false,disabled:false,open:false,handlers:{},addEventListener(n,fn){this.handlers[n]=fn},removeAttribute(n){delete this[n]},scrollIntoView(){}}]));
  let state=S.collection(c0),works=S.works([row]),remote=S.collection({favorites:[key]}),revision=4,conflict=false,calls=[],pollStatus='pending';
  const L={snapshot:()=>({works:S.works(works),collection:S.collection(state)}),applyCatalog:w=>{works=S.works(w);return true},applyCollection:c=>{state=S.collection(c);return true}};
  const mock={...A,
    pairStart:async base=>{calls.push({kind:'pair'});return {...pairData(base),base}},
    pairPoll:async p=>{calls.push({kind:'poll'});return {status:pollStatus,expiresAt:Date.now()+60_000,...(pollStatus==='authorized'?{token:sessionToken}:{})}},
    revokeSession:async c=>{calls.push({kind:'revoke',auth:c.token});return true},
    request:async(c,kind,opts)=>{
    calls.push({kind,method:opts.method,revision:opts.revision,auth:c.token});
    if(kind==='catalog')return {version:1,works:S.works([{key,title:'改題'}])};
    if(opts.method==='PUT'){if(conflict){const e=Error('競合');e.code='conflict';throw e}remote=S.collection(opts.collection);revision++}
    return {version:1,collection:S.collection(remote),revision};
  }};
  vm.runInNewContext(fs.readFileSync(new URL('../src/sync-ui.js',import.meta.url),'utf8'),{
    window:{AniStorage:S,AniSync:mock,aniSyncLocal:L,isSecureContext:true},document:{getElementById:id=>els.get(id)},
    AbortController,setTimeout:(fn,ms)=>{const timer=setTimeout(fn,ms);timer.unref();return timer},clearTimeout
  });
  const e=id=>els.get(id),click=async id=>{assert.equal(e(id).disabled,false,id+' disabled');e(id).onclick();await new Promise(setImmediate)};
  e('syncBase').value=credentials.base;e('syncToken').value=token;e('syncBase').handlers.input();
  return {e,click,calls,state:()=>state,works:()=>works,setConflict:()=>{conflict=true},setState:c=>{state=S.collection(c)},setPollStatus:s=>{pollStatus=s}};
}
test('UI never syncs automatically; previews local merge before enable push, then confirms send',async()=>{
  const f=fakeUi();assert.equal(f.calls.length,0);assert.equal(f.e('syncPush').disabled,true);
  await f.click('syncCatalog');assert.equal(f.works()[0].title,'例');assert.equal(f.e('syncReview').hidden,false);await f.click('syncApply');assert.equal(f.works()[0].title,'改題');assert.equal(f.works()[0].pv,'FKMTWu5Lzok');
  await f.click('syncCollection');assert.deepEqual(f.state().favorites,[]);assert.equal(f.e('syncPush').disabled,true);
  await f.click('syncApply');assert.deepEqual(f.state().favorites,[key]);assert.equal(f.e('syncPush').disabled,false);
  const count=f.calls.length;await f.click('syncPush');assert.equal(f.calls.length,count);
  assert.equal(f.e('syncReview').hidden,false);await f.click('syncApply');assert.equal(f.calls.at(-1).method,'PUT');assert.equal(f.calls.at(-1).revision,4);
  assert.ok(f.e('syncStatus').textContent.includes('完了'));
  for(const id of ['syncStatus','syncReviewSummary','syncReviewData'])assert.ok(!f.e(id).textContent.includes(token));
});
test('UI detects local edits after confirmation preview and conflicts lock push until fresh GET',async()=>{
  const f=fakeUi();await f.click('syncCollection');await f.click('syncApply');
  await f.click('syncPush');const n=f.calls.length;f.setState({favorites:[]});await f.click('syncApply');assert.equal(f.calls.length,n);
  assert.ok(f.e('syncStatus').textContent.includes('変更'));
  await f.click('syncPush');f.setConflict();await f.click('syncApply');assert.equal(f.e('syncPush').disabled,true);assert.equal(f.calls.at(-1).method,'PUT');
  await f.click('syncCollection');assert.equal(f.e('syncPush').disabled,true);await f.click('syncApply');assert.equal(f.e('syncPush').disabled,false);
  f.e('syncToken').value=token+'z';f.e('syncToken').handlers.input();assert.equal(f.e('syncPush').disabled,true);
  await f.click('syncDisconnect');assert.equal(f.e('syncToken').value,'');assert.equal(f.e('syncBase').value,'');
});
const sessionToken='t'.repeat(43);
function pairData(base){
  const pairId='p'.repeat(43),deviceCode='d'.repeat(43),verificationCode='ABCDEFGH';
  const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search=new URLSearchParams({client_id:'test-owner.apps.googleusercontent.com',redirect_uri:base+'/v1/auth/google/callback',scope:'openid email',response_type:'code',state:'s'.repeat(43),code_challenge:'c'.repeat(43),code_challenge_method:'S256',access_type:'online',include_granted_scopes:'false',prompt:'select_account'}).toString();
  return {version:1,pairId,deviceCode,verificationCode,authorizationUrl:u.href,expiresAt:Date.now()+300_000,pollIntervalSeconds:2};
}
test('Google pair starts without bearer; validates exact external Google URL, root callback, identity scope and secret isolation',async()=>{
  const base='https://private.example.test';
  const p=await A.pairStart(base,{fetcher:async(url,opts)=>{
    assert.equal(url,base+'/v1/auth/pair');assert.equal(opts.method,'POST');assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.body,undefined);
    assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
    return json(pairData(base));
  }});
  assert.equal(p.base,base);assert.match(p.deviceCode,/^[A-Za-z0-9_-]{43}$/);assert.equal(p.verificationCode,'ABCDEFGH');assert.ok(!p.authorizationUrl.includes(p.deviceCode)&&!p.authorizationUrl.includes(p.verificationCode));
  for(const alter of [
    x=>x.authorizationUrl.replace('accounts.google.com','accounts.google.com.evil.test'),
    x=>x.authorizationUrl.replace(encodeURIComponent(base+'/v1/auth/google/callback'),encodeURIComponent('https://evil.test/v1/auth/google/callback')),
    x=>x.authorizationUrl.replace('openid+email','openid+email+drive'),
    x=>x.authorizationUrl+'&extra='+x.deviceCode,
    x=>x.authorizationUrl+'&extra='+x.verificationCode,
    x=>x.authorizationUrl+'&state='+'Z'.repeat(43)
  ])await assert.rejects(()=>A.pairStart(base,{fetcher:async()=>{const p=pairData(base);return json({...p,authorizationUrl:alter(p)})}}));
});
test('Google polling sends only pair proof in POST body; one-time bearer validated and revocation header-only',async()=>{
  const base='https://private.example.test',p={...pairData(base),base};
  const pending=await A.pairPoll(p,{fetcher:async(url,opts)=>{
    assert.equal(url,base+'/v1/auth/poll');assert.equal(opts.headers.Authorization,undefined);
    assert.deepEqual(JSON.parse(opts.body),{version:1,pairId:p.pairId,deviceCode:p.deviceCode});
    assert.ok(!url.includes(p.deviceCode)&&!opts.body.includes(p.verificationCode));
    return json({version:1,status:'pending',expiresAt:p.expiresAt});
  }});
  assert.equal(pending.status,'pending');
  const grant=await A.pairPoll(p,{fetcher:async()=>json({version:1,status:'authorized',token:sessionToken,expiresAt:Date.now()+86_400_000})});
  assert.equal(grant.token,sessionToken);
  await assert.rejects(()=>A.pairPoll(p,{fetcher:async()=>json({version:1,status:'authorized',token:'bad',expiresAt:Date.now()+60_000})}));
  await assert.rejects(()=>A.pairPoll(p,{fetcher:async()=>json({error:'expired',deviceCode:p.deviceCode},410)}),e=>e.code==='expired'&&!e.message.includes(p.deviceCode));
  assert.equal(await A.revokeSession({base,token:sessionToken},{fetcher:async(url,opts)=>{
    assert.equal(url,base+'/v1/auth/revoke');assert.equal(opts.headers.Authorization,'Bearer '+sessionToken);assert.equal(opts.body,undefined);
    return json({version:1,revoked:true});
  }}),true);
});
test('Google UI shows only verification code and explicit external link; auto-merges catalog, retains collection, CAS stays locked, revokes',async()=>{
  const f=fakeUi();
  f.setState({favorites:[key],history:[{title:'既存視聴',provider:'manual'}]});
  f.e('syncToken').value='';f.e('syncToken').handlers.input();
  await f.click('googleStart');
  assert.equal(f.e('googleVerificationCode').textContent,'ABCDEFGH');
  assert.equal(f.e('googlePairPanel').hidden,false);
  assert.equal(f.e('googleOpen').href.startsWith('https://accounts.google.com/o/oauth2/v2/auth?'),true);
  assert.equal(f.calls.length,1);assert.equal(f.calls[0].kind,'pair');assert.equal(f.e('syncPush').disabled,true);
  await f.click('googlePoll');assert.ok(f.e('googleStatus').textContent.includes('確認画面'));
  f.setPollStatus('authorized');await f.click('googlePoll');await new Promise(setImmediate);
  assert.equal(f.e('googlePairPanel').hidden,true);assert.equal(f.e('googleVerificationCode').textContent,'');assert.equal(f.e('googleOpen').href,undefined);
  assert.equal(f.calls.at(-1).kind,'catalog');assert.equal(f.calls.at(-1).auth,sessionToken);
  assert.equal(f.works()[0].title,'改題');assert.equal(f.works()[0].pv,'FKMTWu5Lzok');
  assert.deepEqual(f.state().favorites,[key]);assert.equal(f.state().history[0].title,'既存視聴');
  assert.equal(f.e('syncPush').disabled,true);assert.equal(f.e('syncToken').value,'');
  for(const id of ['syncStatus','googleStatus','syncReviewData','syncReviewSummary'])assert.ok(!f.e(id).textContent.includes(sessionToken));
  await f.click('googleRevoke');assert.equal(f.calls.at(-1).kind,'revoke');assert.equal(f.e('googleRevoke').hidden,true);assert.equal(f.e('syncPush').disabled,true);
});
test('Google UI cancellation and denied login discard pairing and never fetch catalog',async()=>{
  const f=fakeUi();f.e('syncToken').value='';f.e('syncToken').handlers.input();
  await f.click('googleStart');await f.click('googleCancel');assert.equal(f.e('googlePairPanel').hidden,true);assert.equal(f.e('googleOpen').href,undefined);
  assert.ok(!f.calls.some(c=>c.kind==='catalog'));
  await f.click('googleStart');f.setPollStatus('denied');await f.click('googlePoll');
  assert.equal(f.e('googlePairPanel').hidden,true);assert.equal(f.e('googleRevoke').hidden,true);
  assert.ok(!f.calls.some(c=>c.kind==='catalog'));
});
