'use strict';
/* Private endpoint transport: no persistence, cookies, URL tokens, redirects or response logging. */
(()=>{
  const S=globalThis.AniStorage;
  const fail=(message,code='invalid')=>{const e=new Error(message);e.code=code;throw e};
  const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  function config(rawBase,rawToken){
    const base=typeof rawBase==='string'?rawBase.trim():'';
    const token=typeof rawToken==='string'?rawToken.trim():'';
    if(!base||rawBase.length>600||base.length>600||!/^https:\/\//i.test(base)||/[\u0000-\u001f\u007f]/.test(base))fail('接続先にはHTTPSのURLを入力してください。');
    let u;try{u=new URL(base)}catch{fail('接続先のURLが正しくありません。')}
    if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||(u.pathname!=='/'&&u.pathname!=='')||base.includes('?')||base.includes('#'))fail('接続先にはパス・認証情報・クエリのないHTTPSのルートURLを入力してください。');
    if(!/^[A-Za-z0-9_-]{32,512}$/.test(token)||rawToken.length>512)fail('専用のアクセストークンを入力してください。');
    let decoded=u.href;try{decoded=decodeURIComponent(decoded)}catch{}
    if(u.href.includes(token)||decoded.includes(token))fail('アクセストークンはURLではなく専用欄に入力してください。');
    return {base:u.href.replace(/\/+$/,''),token};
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
  function mergeCatalog(local,remote){
    const known=new Map(S.works(local).map(w=>[w.key,w]));
    const incoming=S.works(remote).map(w=>!w.pv&&known.get(w.key)?.pv?{...w,pv:known.get(w.key).pv}:w);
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
  globalThis.AniSync={config,envelope,request,mergeCatalog,counts,changes};
})();
