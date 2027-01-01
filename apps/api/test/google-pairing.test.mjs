import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../src/index.mjs';
const schema=await readFile(new URL('../schema.sql',import.meta.url),'utf8');
const base='https://api.example.test',appOrigin='https://app.example.test',owner='owner.test@gmail.com',staticToken='test-static-only-'+'a'.repeat(43);
const clientId='test-owner.apps.googleusercontent.com',clientSecret='test-secret-not-real-123456789';
const callbackPath='/v1/auth/google/callback',confirmPath='/v1/auth/google/confirm';
const digest=x=>createHash('sha256').update(x).digest('hex');
const stubD1=()=>{
 const db=new DatabaseSync(':memory:');db.exec(schema);
 return {sql:db,prepare(sql){const stmt=db.prepare(sql);let args=[];return {
  bind(...values){args=values;return this},
  async first(){return stmt.get(...args)??null},
  async run(){const x=stmt.run(...args);return {meta:{changes:Number(x.changes)}}}
 }}}
};
function fixture(){
 const DB=stubD1();
 const env={DB,ANICHAN_API_TOKEN:staticToken,ALLOWED_ORIGINS:appOrigin,GOOGLE_OAUTH_CLIENT_ID:clientId,GOOGLE_OAUTH_CLIENT_SECRET:clientSecret,GOOGLE_OAUTH_ALLOWED_EMAILS:owner,GOOGLE_OAUTH_REDIRECT_URI:base+callbackPath};
 let now=1_800_000_000_000,googleUser={sub:'test-subject',email:owner,email_verified:true},networkError=false;
 const calls=[];
 const fetchImpl=async(url,opts)=>{
  calls.push(url);
  if(networkError)throw Error('test sensitive upstream error');
  if(url==='https://oauth2.googleapis.com/token'){
    assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error');assert.equal(opts.body.get('grant_type'),'authorization_code');
    assert.equal(opts.body.get('client_id'),clientId);assert.equal(opts.body.get('client_secret'),clientSecret);assert.equal(opts.body.get('redirect_uri'),base+callbackPath);
    assert.match(opts.body.get('code_verifier'),/^[A-Za-z0-9_-]{43}$/);
    assert.match(opts.body.get('code'),/^test-code-/);
    return Response.json({access_token:'test-google-access-token-not-real',token_type:'Bearer',refresh_token:'test-google-refresh-token-not-real'});
  }
  assert.equal(url,'https://openidconnect.googleapis.com/v1/userinfo');assert.equal(opts.headers.Authorization,'Bearer test-google-access-token-not-real');assert.equal(opts.redirect,'error');
  return Response.json(googleUser)
 };
 const h=createHandler({fetchImpl,now:()=>now,catalogImpl:async()=>({version:1,works:[]})});
 const request=(path,{method='GET',body,auth,origin,asForm=false,originBase=base}={})=>h(new Request(originBase+path,{method,headers:{...(origin?{Origin:origin}:{}),...(auth?{Authorization:'Bearer '+auth}:{}),...(body?{'Content-Type':asForm?'application/x-www-form-urlencoded':'application/json'}:{})},...(body?{body:asForm?new URLSearchParams(body):JSON.stringify(body)}:{})}),env);
 async function start(){const response=await request('/v1/auth/pair',{method:'POST'});assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');return response.json()}
 const state=p=>new URL(p.authorizationUrl).searchParams.get('state');
 const callback=p=>request(callbackPath+'?state='+state(p)+'&code=test-code-abc');
 const confirm=(confirmation,code)=>request(confirmPath,{method:'POST',asForm:true,body:{confirmation,code},origin:base});
 const poll=(p,deviceCode=p.deviceCode)=>request('/v1/auth/poll',{method:'POST',body:{version:1,pairId:p.pairId,deviceCode}});
 const row=p=>DB.sql.prepare('SELECT * FROM owner_oauth_pairs WHERE pair_id=?').get(p.pairId);
 return {env,DB,request,start,state,callback,confirm,poll,row,calls,setUser:x=>googleUser=x,advance:n=>now+=n,clock:()=>now,setNetworkError:()=>networkError=true}
}
const hiddenChallenge=html=>html.match(/name="confirmation" value="([A-Za-z0-9_-]{43})"/)?.[1];
test('pair start: distinct device secret, verification code, OAuth state + S256 PKCE; query contains no pairing codes',async t=>{
 const f=fixture();t.after(()=>f.DB.sql.close());
 const p=await f.start(),u=new URL(p.authorizationUrl),row=f.row(p);
 assert.equal(p.version,1);assert.match(p.pairId,/^[A-Za-z0-9_-]{43}$/);assert.match(p.deviceCode,/^[A-Za-z0-9_-]{43}$/);assert.match(p.verificationCode,/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
 assert.equal(p.expiresAt-f.clock(),300_000);assert.equal(p.pollIntervalSeconds,2);assert.equal(u.origin,'https://accounts.google.com');
 assert.equal(u.searchParams.get('scope'),'openid email');assert.equal(u.searchParams.get('access_type'),'online');assert.equal(u.searchParams.get('redirect_uri'),base+callbackPath);
 assert.equal(u.searchParams.get('code_challenge_method'),'S256');assert.equal(u.searchParams.get('code_challenge'),createHash('sha256').update(row.verifier).digest('base64url'));
 assert.notEqual(f.state(p),p.deviceCode);assert.notEqual(f.state(p),p.pairId);assert.ok(!u.href.includes(p.deviceCode)&&!u.href.includes(p.verificationCode)&&!u.href.includes(p.pairId));
 assert.equal(row.state_hash,digest(f.state(p)));assert.equal(row.device_hash,digest(p.deviceCode));assert.equal(row.verification_hash,digest(p.pairId+':'+p.verificationCode));
 assert.ok(!JSON.stringify(row).includes(p.deviceCode));assert.ok(!JSON.stringify(row).includes(p.verificationCode));
 assert.equal(f.calls.length,0);
});
test('bad state rejected before Google; real callback is one-time, waits for browser device code confirmation',async t=>{
 const f=fixture();t.after(()=>f.DB.sql.close());
 const p=await f.start();
 const bad=await f.request(callbackPath+'?state='+'Z'.repeat(43)+'&code=test-code-bad');assert.equal(bad.status,400);assert.equal(f.calls.length,0);
 assert.equal((await (await f.poll(p)).json()).status,'pending');
 const r=await f.callback(p),html=await r.text();assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/form-action 'self'/);assert.equal(r.headers.get('referrer-policy'),'no-referrer');
 const challenge=hiddenChallenge(html);assert.ok(challenge);assert.ok(!html.includes(p.deviceCode)&&!html.includes(p.verificationCode)&&!html.includes(owner));assert.equal(f.row(p).status,'confirm');assert.equal(f.row(p).state_hash,null);assert.equal(f.row(p).verifier,null);assert.equal(f.row(p).confirmation_hash,digest(challenge));
 assert.equal(f.calls.length,2);assert.equal((await f.callback(p)).status,400);assert.equal(f.calls.length,2);
 assert.equal((await (await f.poll(p)).json()).status,'pending');
 assert.equal((await f.poll(p,'B'.repeat(43))).status,401);
 const other=await f.start();assert.equal((await f.poll(p,other.deviceCode)).status,401);
 const wrongCode=p.verificationCode[0]==='A'?'BBBBBBBB':'AAAAAAAA';
 const wrong=await f.confirm(challenge,wrongCode);assert.equal(wrong.status,200);assert.match(await wrong.text(),/一致しません/);
 assert.equal((await (await f.poll(p)).json()).status,'pending');
 const ok=await f.confirm(challenge,p.verificationCode);assert.equal(ok.status,200);assert.match(await ok.text(),/ログインできました/);
 assert.equal(f.row(p).confirmation_hash,null);assert.equal(f.row(p).verification_hash,null);
 assert.equal((await f.confirm(challenge,p.verificationCode)).status,400);
});
test('only initiating device can redeem, concurrent polls deliver exactly one bearer stored as hash; owner APIs and revoke',async t=>{
 const f=fixture();t.after(()=>f.DB.sql.close());
 const p=await f.start(),r=await f.callback(p),challenge=hiddenChallenge(await r.text());await f.confirm(challenge,p.verificationCode);
 assert.equal((await f.poll(p,'C'.repeat(43))).status,401);
 const both=await Promise.all([f.poll(p),f.poll(p)]);const ok=both.filter(r=>r.status===200);assert.equal(ok.length,1);
 const session=await ok[0].json();assert.equal(session.status,'authorized');assert.match(session.token,/^[A-Za-z0-9_-]{43}$/);assert.equal(session.expiresAt-f.clock(),86_400_000);
 const row=f.row(p);assert.equal(row.session_hash,digest(session.token));assert.equal(row.device_hash,null);assert.equal(row.verifier,null);
 assert.ok(!JSON.stringify(row).includes(session.token));assert.ok(!JSON.stringify(row).includes('test-google-access-token'));assert.ok(!JSON.stringify(row).includes('test-google-refresh-token'));assert.ok(!JSON.stringify(row).includes(owner));
 assert.equal((await f.poll(p)).status,401);
 assert.equal((await f.request('/v1/catalog',{auth:session.token})).status,200);
 assert.equal((await f.request('/v1/collection',{auth:session.token,origin:appOrigin})).status,200);
 assert.equal((await f.request('/v1/catalog',{auth:session.token,origin:'https://evil.example.test'})).status,403);
 assert.equal((await f.request('/v1/catalog',{auth:'x'.repeat(43)})).status,401);
 assert.equal((await f.request('/v1/auth/revoke',{method:'POST',auth:staticToken})).status,401);
 const revoke=await f.request('/v1/auth/revoke',{method:'POST',auth:session.token});assert.equal(revoke.status,200);assert.equal((await revoke.json()).revoked,true);
 assert.equal((await f.request('/v1/catalog',{auth:session.token})).status,401);assert.equal(f.row(p).session_hash,null);
 assert.equal((await f.request('/v1/catalog',{auth:staticToken})).status,200);
});
test('wrong email, unverified email, untrusted non-Gmail provider, Google cancellation and token error denied',async t=>{
 const f=fixture();t.after(()=>f.DB.sql.close());
 for(const u of [
   {sub:'test-subject',email:'different@gmail.com',email_verified:true},
   {sub:'test-subject',email:owner,email_verified:false},
   {sub:'',email:owner,email_verified:true}
 ]){
  const p=await f.start();f.setUser(u);const r=await f.callback(p);assert.equal(r.status,400);assert.ok(!hiddenChallenge(await r.text()));assert.equal((await (await f.poll(p)).json()).status,'denied');
 }
 f.env.GOOGLE_OAUTH_ALLOWED_EMAILS='owner@example.test';f.setUser({sub:'test-subject',email:'owner@example.test',email_verified:true});
 const external=await f.start();assert.equal((await f.callback(external)).status,400);assert.equal((await (await f.poll(external)).json()).status,'denied');
 const cancel=await f.start();assert.equal((await f.request(callbackPath+'?state='+f.state(cancel)+'&error=access_denied')).status,400);assert.equal((await (await f.poll(cancel)).json()).status,'denied');
 f.setNetworkError();const network=await f.start();const r=await f.callback(network);assert.equal(r.status,400);assert.ok(!(await r.text()).includes('sensitive'));assert.equal((await (await f.poll(network)).json()).status,'denied');
});
test('attempt cap, expired pairing/session, revoked policy and wrong callback origin fail closed',async t=>{
 const f=fixture();t.after(()=>f.DB.sql.close());
 const p=await f.start(),response=await f.callback(p),challenge=hiddenChallenge(await response.text());
 assert.equal((await f.request(confirmPath,{method:'POST',asForm:true,body:{confirmation:challenge,code:p.verificationCode},origin:'https://evil.example.test'})).status,400);
 const wrong=p.verificationCode[0]==='A'?'BBBBBBBB':'AAAAAAAA';
 for(let i=0;i<5;i++)await f.confirm(challenge,wrong);
 assert.equal(f.row(p).attempts,5);assert.equal((await (await f.poll(p)).json()).status,'denied');assert.equal((await f.confirm(challenge,p.verificationCode)).status,400);
 const expired=await f.start();f.advance(300_001);assert.equal((await f.callback(expired)).status,400);assert.equal((await f.poll(expired)).status,410);
 const q=await f.start(),r=await f.callback(q);await f.confirm(hiddenChallenge(await r.text()),q.verificationCode);
 const session=await (await f.poll(q)).json();assert.equal((await f.request('/v1/catalog',{auth:session.token,originBase:'https://other-api.example.test'})).status,401);
 f.env.GOOGLE_OAUTH_ALLOWED_EMAILS='other.owner@gmail.com';assert.equal((await f.request('/v1/catalog',{auth:session.token})).status,401);
 f.env.GOOGLE_OAUTH_ALLOWED_EMAILS=owner;f.advance(86_400_001);assert.equal((await f.request('/v1/catalog',{auth:session.token})).status,401);
});
test('OAuth not configured and malicious origins fail closed; static API auth unchanged and pairing capped',async t=>{
 const f=fixture();t.after(()=>f.DB.sql.close());
 delete f.env.GOOGLE_OAUTH_CLIENT_SECRET;assert.equal((await f.request('/v1/auth/pair',{method:'POST'})).status,503);assert.equal((await f.request('/v1/catalog',{auth:staticToken})).status,200);
 f.env.GOOGLE_OAUTH_CLIENT_SECRET=clientSecret;
 assert.equal((await f.request('/v1/auth/pair',{method:'POST',origin:'https://evil.example'})).status,403);
 assert.equal((await f.request('/v1/auth/pair?token=secret',{method:'POST'})).status,400);
 assert.equal((await f.request('/v1/auth/pair',{method:'POST',body:{redirect_uri:'https://evil.example'}})).status,400);
 for(let i=0;i<32;i++)await f.start();
 const cap=await f.request('/v1/auth/pair',{method:'POST'});assert.equal(cap.status,429);assert.equal(f.DB.sql.prepare('select count(*) AS n from owner_oauth_pairs').get().n,32);
 f.advance(300_001);await f.start();assert.equal(f.DB.sql.prepare('select count(*) AS n from owner_oauth_pairs').get().n,1);
});
