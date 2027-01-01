import test from 'node:test';
import assert from 'node:assert/strict';
import {authBase,startPair,pollPair,revokeSession,validateAuthorizationURL,validateSession,PairExpired} from '../src/google-auth.ts';
const base='https://owner-test.invalid';
const pairId='a'.repeat(43),deviceCode='b'.repeat(43),verificationCode='ABCDEFGH',token='c'.repeat(43);
const state='d'.repeat(43),challenge='e'.repeat(43);
function authUrl(){
 const params=new URLSearchParams({response_type:'code',scope:'openid email',state,code_challenge:challenge,code_challenge_method:'S256',redirect_uri:base+'/v1/auth/google/callback',client_id:'fake-tests-only.apps.googleusercontent.com',access_type:'online',include_granted_scopes:'false',prompt:'select_account'});
 return 'https://accounts.google.com/o/oauth2/v2/auth?'+params;
}
function pairing(){return {version:1,pairId,deviceCode,verificationCode,authorizationUrl:authUrl(),expiresAt:Date.now()+300_000,pollIntervalSeconds:2}}
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
test('pair starts unauthenticated POST, no body, no secret in URL; validates exact Google destination',async()=>{
 assert.equal(authBase(base+'/'),base);
 assert.throws(()=>authBase('http://owner-test.invalid'));
 assert.throws(()=>authBase(base+'/v1'));
 const r=await startPair(base,async(url,opts)=>{
  assert.equal(url,base+'/v1/auth/pair');assert.equal(opts.method,'POST');assert.equal(opts.body,undefined);assert(!('Authorization' in opts.headers));assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
  return response(pairing())
 });
 assert.equal(r.verificationCode,verificationCode);assert.equal(r.deviceCode,deviceCode);
 assert.equal(r.authorizationUrl,authUrl());assert.equal(typeof r.expiresAt,'string');
});
test('reject Google domain spoof, callback mismatch, code leak and invalid PKCE',()=>{
 assert.throws(()=>validateAuthorizationURL(authUrl().replace('accounts.google.com','accounts.google.com.evil.invalid'),deviceCode,verificationCode,base));
 assert.throws(()=>validateAuthorizationURL(authUrl().replace('https%3A%2F%2Fowner-test.invalid','https%3A%2F%2Fevil.invalid'),deviceCode,verificationCode,base));
 assert.throws(()=>validateAuthorizationURL(authUrl()+'&code='+deviceCode,deviceCode,verificationCode,base));
 assert.throws(()=>validateAuthorizationURL(authUrl()+'&code='+verificationCode,deviceCode,verificationCode,base));
 assert.throws(()=>validateAuthorizationURL(authUrl().replace('S256','plain'),deviceCode,verificationCode,base));
 assert.throws(()=>validateAuthorizationURL(authUrl()+'&login_hint=unrequested@example.invalid',deviceCode,verificationCode,base));
 assert.throws(()=>validateAuthorizationURL(authUrl()+'&state='+state,deviceCode,verificationCode,base));
});
test('pending, denied and authorized poll consume pair/device codes only in POST JSON',async()=>{
 const p=await startPair(base,async()=>response(pairing()));
 let called=0;
 const request=async(url,opts)=>{
  called++;assert.equal(url,base+'/v1/auth/poll');
  assert.deepEqual(JSON.parse(opts.body),{version:1,pairId,deviceCode});
  assert(!('Authorization' in opts.headers));
  return response({version:1,status:'pending'})
 };
 assert.deepEqual(await pollPair(base,p,request),{status:'pending'});
 assert.equal(called,1);
 assert.deepEqual(await pollPair(base,p,async()=>response({version:1,status:'denied'})),{status:'denied'});
 const r=await pollPair(base,p,async()=>response({version:1,status:'authorized',token,expiresAt:Date.now()+86_400_000}));
 assert.equal(r.status,'authorized');assert.equal(r.session.token,token);assert.equal(r.session.base,base);
});
test('expiry refuses network, 410 maps to PairExpired',async()=>{
 const p=await startPair(base,async()=>response(pairing()));
 let called=0;await assert.rejects(pollPair(base,{...p,expiresAt:new Date(Date.now()-100).toISOString()},async()=>{called++;return response({version:1,status:'pending'})}),PairExpired);
 assert.equal(called,0);
 await assert.rejects(pollPair(base,p,async()=>response({version:1},410)),PairExpired);
 assert.throws(()=>validateSession(base,token,Date.now()-1));
 assert.throws(()=>validateSession(base,'short',Date.now()+86_400_000));
});
test('revoke uses owner bearer only in authorization header and requires revoked:true',async()=>{
 const session=validateSession(base,token,Date.now()+86_400_000);
 let called=0;
 await revokeSession(session,async(url,opts)=>{
  called++;assert.equal(url,base+'/v1/auth/revoke');assert.equal(opts.headers.Authorization,'Bearer '+token);assert(!opts.body);assert.equal(opts.redirect,'error');return response({version:1,revoked:true})
 });
 assert.equal(called,1);
 await assert.rejects(revokeSession(session,async()=>response({version:1,revoked:false})));
});
test('malformed pair, invalid interval and unauthorized API refused',async()=>{
 await assert.rejects(startPair(base,async()=>response({...pairing(),verificationCode:'invalid'})));
 await assert.rejects(startPair(base,async()=>response({...pairing(),deviceCode:'short'})));
 await assert.rejects(startPair(base,async()=>response({...pairing(),pollIntervalSeconds:0})));
 await assert.rejects(startPair(base,async()=>response({version:1},401)));
});
