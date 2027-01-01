'use strict';
/* Private endpoint transport: no persistence, cookies, URL tokens, redirects or response logging. */
(()=>{
  const S=globalThis.AniStorage;
  const fail=(message,code='invalid')=>{const e=new Error(message);e.code=code;throw e};
  const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  function apiBase(rawBase){
    const base=typeof rawBase==='string'?rawBase.trim():'';
    if(!base||rawBase.length>600||base.length>600||!/^https:\/\//i.test(base)||/[\u0000-\u001f\u007f]/.test(base))fail('接続先にはHTTPSのURLを入力してください。');
    let u;try{u=new URL(base)}catch{fail('接続先のURLが正しくありません。')}
    if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||(u.pathname!=='/'&&u.pathname!=='')||base.includes('?')||base.includes('#'))fail('接続先にはパス・認証情報・クエリのないHTTPSのルートURLを入力してください。');
    return u.href.replace(/\/+$/,'');
  }
  function config(rawBase,rawToken){
    const base=apiBase(rawBase),token=typeof rawToken==='string'?rawToken.trim():'';
    if(!/^[A-Za-z0-9_-]{32,512}$/.test(token)||rawToken.length>512)fail('専用のアクセストークンを入力するか、Googleでログインしてください。');
    let decoded=base;try{decoded=decodeURIComponent(decoded)}catch{}
    if(base.includes(token)||decoded.includes(token))fail('アクセストークンはURLではなく専用欄に入力してください。');
    return {base,token};
  }
  function envelope(x,kind){
    if(!record(x)||x.version!==1)fail('同期データの形式が正しくありません。');
    if(kind==='catalog')return {version:1,works:S.works(x.works)};
    if(!Number.isSafeInteger(x.revision)||x.revision<0||!record(x.collection))fail('コレクションのリビジョンが正しくありません。');
    return {version:1,collection:S.collection(x.collection),revision:x.revision};
  }
  async function readJson(response){
    const type=response.headers.get('content-type')||'';
    if(!/^application\/(?:json|[^;\s]+\+json)(?:\s*;|$)/i.test(type))fail('サーバーからJSON形式の応答がありません。');
    const max=S.MAX_BYTES, bytesLimit=max*4;
    const length=Number(response.headers.get('content-length'));
    if(Number.isFinite(length)&&length>bytesLimit)fail('サーバーのデータが大きすぎます。');
    if(!response.body)fail('サーバーからデータが返されませんでした。');
    const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
    let bytes=0,text='';
    try{
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        bytes+=value.byteLength;
        if(bytes>bytesLimit)fail('サーバーのデータが大きすぎます。');
        text+=decoder.decode(value,{stream:true});
        if(text.length>max)fail('サーバーのデータが大きすぎます。');
      }
      text+=decoder.decode();if(text.length>max)fail('サーバーのデータが大きすぎます。');
      try{return JSON.parse(text)}catch{fail('サーバーのJSON形式が正しくありません。')}
    }finally{try{await reader.cancel()}catch{}reader.releaseLock()}
  }
  async function request(credentials,kind,{method='GET',collection,revision,signal,fetcher=globalThis.fetch}={}){
    if(!['catalog','collection'].includes(kind)||!['GET','PUT'].includes(method)||method==='PUT'&&kind!=='collection')fail('同期操作が正しくありません。');
    const c=config(credentials?.base,credentials?.token);
    const headers={Accept:'application/json',Authorization:'Bearer '+c.token};
    let body;
    if(method==='PUT'){
      if(!Number.isSafeInteger(revision)||revision<0)fail('サーバーのコレクションを先に確認してください。');
      headers['Content-Type']='application/json';
      body=JSON.stringify({version:1,collection:S.collection(collection),revision});
      if(body.length>S.MAX_BYTES)fail('送信データが大きすぎます。');
    }
    let response;
    try{
      response=await fetcher(c.base+'/v1/'+kind,{method,headers,...(body?{body}:{}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',mode:'cors',signal});
    }catch{
      fail('サーバーに接続できませんでした。接続先、HTTPS、CORSの設定をご確認ください。','network');
    }
    if(response.redirected||(response.url&&response.url!==c.base+'/v1/'+kind))fail('APIのリダイレクトは許可されていません。','invalid');
    if(response.status===409)fail('他の端末でデータが更新されています。サーバーのデータを再取得して確認してください。','conflict');
    if(response.status===401||response.status===403)fail('アクセストークンまたはアクセス許可をご確認ください。','auth');
    if(!response.ok)fail('サーバーがエラーを返しました（HTTP '+response.status+'）。','http');
    try{return envelope(await readJson(response),kind)}
    catch{fail('サーバーから有効な同期データを受け取れませんでした。','invalid')}
  }
  const opaque=/^[A-Za-z0-9_-]{43}$/;
  const verifyCode=/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
  const epoch=n=>Number.isSafeInteger(n)&&n>0;
  async function authRequest(rawBase,path,{body,token,signal,fetcher=globalThis.fetch}={}){
    const base=apiBase(rawBase);
    if(!['pair','poll','revoke'].includes(path))fail('ログイン操作が正しくありません。');
    const headers={Accept:'application/json'};
    if(token)headers.Authorization='Bearer '+config(base,token).token;
    let data;if(body){headers['Content-Type']='application/json';data=JSON.stringify(body)}
    const endpoint=base+'/v1/auth/'+path;
    let r;try{r=await fetcher(endpoint,{method:'POST',headers,...(data?{body:data}:{}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',mode:'cors',signal})}
    catch{fail('ログイン用サーバーに接続できませんでした。','network')}
    if(r.redirected||(r.url&&r.url!==endpoint))fail('ログインAPIのリダイレクトは許可されていません。');
    if(r.status===410)fail('ログイン確認の有効期限が切れました。','expired');
    if(r.status===401||r.status===403)fail('ログインを確認できませんでした。','auth');
    if(r.status===409)fail('ログインの受け取り結果を確認できません。もう一度ログインしてください。','conflict');
    if(r.status===429)fail('ログイン要求が混み合っています。時間をおいて再試行してください。','busy');
    if(r.status===503)fail('このAPIでGoogleログインは現在利用できません。','unavailable');
    if(!r.ok)fail('ログインAPIがエラーを返しました（HTTP '+r.status+'）。','http');
    let x;try{x=await readJson(r)}catch{fail('ログインAPIから有効な応答を受け取れませんでした。')}
    if(!record(x)||x.version!==1)fail('ログインAPIの応答形式が正しくありません。');
    return x;
  }
  async function pairStart(base,{signal,fetcher}={}){
    base=apiBase(base);
    const x=await authRequest(base,'pair',{signal,fetcher});
    if(!opaque.test(x.pairId??'')||!opaque.test(x.deviceCode??'')||!verifyCode.test(x.verificationCode??'')||!epoch(x.expiresAt)||!Number.isInteger(x.pollIntervalSeconds)||x.pollIntervalSeconds<2||x.pollIntervalSeconds>60||typeof x.authorizationUrl!=='string'||x.authorizationUrl.length>6000)fail('ログインの確認情報が正しくありません。');
    let u;try{u=new URL(x.authorizationUrl)}catch{fail('GoogleログインURLが正しくありません。')}
    const p=u.searchParams,allowed=['client_id','redirect_uri','response_type','scope','state','code_challenge','code_challenge_method','access_type','include_granted_scopes','prompt'];
    if(u.origin!=='https://accounts.google.com'||u.pathname!=='/o/oauth2/v2/auth'||u.username||u.password||u.hash||
      [...p.keys()].some(k=>!allowed.includes(k))||allowed.some(k=>p.getAll(k).length!==1)||
      !/^[A-Za-z0-9_-]{3,200}\.apps\.googleusercontent\.com$/.test(p.get('client_id')??'')||p.get('access_type')!=='online'||p.get('include_granted_scopes')!=='false'||p.get('prompt')!=='select_account'||
      p.get('redirect_uri')!==base+'/v1/auth/google/callback'||p.get('response_type')!=='code'||p.get('code_challenge_method')!=='S256'||
      !opaque.test(p.get('state')??'')||!opaque.test(p.get('code_challenge')??'')||p.get('scope')?.split(/\s+/).sort().join(' ')!=='email openid'||
      u.href.includes(x.deviceCode)||u.href.includes(x.verificationCode)||u.href.includes(x.pairId))fail('許可されたGoogleログインURLではありません。');
    return {base,pairId:x.pairId,deviceCode:x.deviceCode,verificationCode:x.verificationCode,authorizationUrl:u.href,expiresAt:x.expiresAt,pollIntervalSeconds:x.pollIntervalSeconds};
  }
  async function pairPoll(pair,{signal,fetcher}={}){
    if(!opaque.test(pair?.pairId??'')||!opaque.test(pair?.deviceCode??''))fail('ログインの確認情報がありません。');
    const x=await authRequest(pair.base,'poll',{signal,fetcher,body:{version:1,pairId:pair.pairId,deviceCode:pair.deviceCode}});
    if(!epoch(x.expiresAt))fail('ログインの有効期限が正しくありません。');
    if(x.status==='authorized'&&opaque.test(x.token??''))return {status:x.status,token:x.token,expiresAt:x.expiresAt};
    if(x.status==='pending'||x.status==='denied')return {status:x.status,expiresAt:x.expiresAt};
    fail('ログインの確認結果が正しくありません。');
  }
  async function revokeSession(credentials,{signal,fetcher}={}){
    const c=config(credentials?.base,credentials?.token);
    const x=await authRequest(c.base,'revoke',{signal,fetcher,token:c.token});
    if(x.revoked!==true)fail('セッションを無効化できませんでした。');
    return true;
  }
  function mergeCatalog(local,remote){
    const known=new Map(S.works(local).map(w=>[w.key,w]));
    const incoming=S.works(remote).map(w=>{const old=known.get(w.key);return {...w,...(!w.pv&&old?.pv?{pv:old.pv}:{}),...(!w.image&&old?.image?{image:old.image,imageSource:old.imageSource,imageAspect:old.imageAspect}:{})}});
    return S.mergeWorks([...known.values()],incoming);
  }
  function counts(c){
    const x=S.collection(c);
    return {favorites:x.favorites.length,categories:x.categories.length,assignments:Object.keys(x.assignments).length,reminders:Object.keys(x.reminders).length,history:x.history.length};
  }
  function changes(a,b){
    const labels={favorites:'お気に入り',categories:'カテゴリ',assignments:'分類設定',reminders:'通知希望',history:'視聴履歴'};
    const x=counts(a),y=counts(b);
    return Object.keys(labels).map(k=>labels[k]+'：'+x[k]+' → '+y[k]+'件').join('\n');
  }
  globalThis.AniSync={apiBase,config,envelope,request,mergeCatalog,counts,changes,pairStart,pairPoll,revokeSession};
})();
