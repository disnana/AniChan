import {connection,type ApiFetcher,type Connection} from './sync.ts';

export type Pairing={version:1;pairId:string;deviceCode:string;verificationCode:string;authorizationUrl:string;expiresAt:string;pollIntervalSeconds:number};
export type OwnerSession=Connection & {expiresAt:string};
export type PairResult={status:'pending'}|{status:'denied'}|{status:'authorized';session:OwnerSession};
export class PairExpired extends Error {
 constructor(){super('認証コードの有効期限が切れました。Googleログインをやり直してください。');this.name='PairExpired'}
}
const MAX_BYTES=65_536;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function authBase(base:string):string{
 if(typeof base!=='string'||base.length>600)throw Error('HTTPSのAPI URLを確認してください');
 let u:URL;try{u=new URL(base.trim())}catch{throw Error('HTTPSのAPI URLを指定してください')}
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||(u.pathname!=='/'&&u.pathname!==''))throw Error('認証情報・パス・クエリを含まないHTTPSのAPIルートURLのみ利用できます');
 return u.href.replace(/\/+$/,'');
}
function futureDate(x:unknown,maxMs:number):string {
 // Accept ISO-8601 and Unix seconds/milliseconds; keep one canonical form on device.
 const t=typeof x==='string'?Date.parse(x):typeof x==='number'?(x<1e12?x*1000:x):NaN;
 const now=Date.now();if(!Number.isFinite(t)||t<=now||t>now+maxMs)throw Error('サーバーから不正な有効期限が返りました');
 return new Date(t).toISOString();
}
export function isExpired(expiresAt:string):boolean{
 const t=Date.parse(expiresAt);return !Number.isFinite(t)||t<=Date.now();
}
function safeValue(v:unknown,min:number,max:number):v is string{
 return typeof v==='string'&&v.length>=min&&v.length<=max&&/^[A-Za-z0-9_-]+$/.test(v);
}
export function validateAuthorizationURL(value:unknown,deviceCode:string,verificationCode:string,base?:string):string {
 if(typeof value!=='string'||value.length>4000)throw Error('Google認証URLが不正です');
 let url:URL;try{url=new URL(value)}catch{throw Error('Google認証URLが不正です')}
 if(url.origin!=='https://accounts.google.com'||url.username||url.password||url.hash||url.pathname!=='/o/oauth2/v2/auth')throw Error('公式Google認証ページ以外は開けません');
 let decoded=value;try{decoded=decodeURIComponent(value)}catch{}
 if([deviceCode,verificationCode].some(secret=>value.includes(secret)||decoded.includes(secret)))throw Error('認証URLに認証コードが含まれています');
 const allowed=new Set(['client_id','redirect_uri','response_type','scope','state','code_challenge','code_challenge_method','access_type','include_granted_scopes','prompt']);
 const seen=new Set<string>();
 for(const name of url.searchParams.keys()){if(!allowed.has(name)||seen.has(name))throw Error('Google認証リクエストが不正です');seen.add(name)}
 if(seen.size!==allowed.size||url.searchParams.get('access_type')!=='online'||url.searchParams.get('include_granted_scopes')!=='false'||url.searchParams.get('prompt')!=='select_account'||!url.searchParams.get('client_id'))throw Error('Google認証リクエストが不正です');
 const redirect=url.searchParams.get('redirect_uri');
 if(base&&redirect!==authBase(base)+'/v1/auth/google/callback')throw Error('Google認証の戻り先が一致しません');
 if(url.searchParams.get('scope')!=='openid email'||url.searchParams.get('code_challenge_method')!=='S256'||!safeValue(url.searchParams.get('state'),43,43)||!safeValue(url.searchParams.get('code_challenge'),43,43)||url.searchParams.get('response_type')!=='code')throw Error('Google認証リクエストが不正です');
 return url.href;
}
async function request(base:string,path:'/v1/auth/pair'|'/v1/auth/poll'|'/v1/auth/revoke',body?:Record<string,unknown>,token?:string,fetcher:ApiFetcher=fetch):Promise<Record<string,unknown>>{
 const root=authBase(base),endpoint=root+path;
 if(token)connection(root,token);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  let resp:Awaited<ReturnType<ApiFetcher>>;
  try{resp=await fetcher(endpoint,{method:'POST',headers:{Accept:'application/json','Cache-Control':'no-store',...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal,...(body?{body:JSON.stringify(body)}:{})})}
  catch{throw Error('認証APIに接続できませんでした')}
  if(resp.redirected||(resp.url&&resp.url!==endpoint))throw Error('認証APIのリダイレクトは許可されていません');
  if(resp.status===410)throw new PairExpired();
  if(resp.status===401||resp.status===403)throw Error('認証が拒否されました');
  if(!resp.ok)throw Error('認証APIからエラーが返りました（HTTP '+resp.status+'）');
  
  if(Number(resp.headers.get('content-length'))>MAX_BYTES)throw Error('認証APIの応答が大きすぎます');
  let raw='';
  try{
   if(resp.body){const reader=resp.body.getReader(),decoder=new TextDecoder();let size=0;try{while(true){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>MAX_BYTES){controller.abort();throw Error()}raw+=decoder.decode(r.value,{stream:true})}raw+=decoder.decode()}finally{reader.releaseLock()}}
   else raw=await resp.text();
  }catch{throw Error('認証APIの応答を読み込めませんでした')}
  if(raw.length>MAX_BYTES)throw Error('認証APIの応答が大きすぎます');
  let x:unknown;try{x=JSON.parse(raw)}catch{throw Error('認証APIの応答形式が不正です')}
  if(!record(x)||x.version!==1)throw Error('対応していない認証APIの応答です');
  return x;
 }finally{clearTimeout(timer)}
}
export async function startPair(base:string,fetcher:ApiFetcher=fetch):Promise<Pairing>{
 const root=authBase(base),r=await request(root,'/v1/auth/pair',undefined,undefined,fetcher);
 if(!safeValue(r.pairId,43,43)||!safeValue(r.deviceCode,43,43)||typeof r.verificationCode!=='string'||!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(r.verificationCode))throw Error('サーバーから不正な認証コードが返りました');
 const expiration=futureDate(r.expiresAt,60*60*1000);
 if(typeof r.pollIntervalSeconds!=='number'||!Number.isSafeInteger(r.pollIntervalSeconds)||r.pollIntervalSeconds<2||r.pollIntervalSeconds>30)throw Error('サーバーから不正な認証確認間隔が返りました');
 return {version:1,pairId:r.pairId,deviceCode:r.deviceCode,verificationCode:r.verificationCode,authorizationUrl:validateAuthorizationURL(r.authorizationUrl,r.deviceCode,r.verificationCode,root),expiresAt:expiration,pollIntervalSeconds:r.pollIntervalSeconds};
}
export function validateSession(base:string,token:unknown,expiresAt:unknown):OwnerSession{
 if(!safeValue(token,43,43))throw Error('サーバーから不正なセッションが返りました');
 return {...connection(authBase(base),token),expiresAt:futureDate(expiresAt,25*60*60*1000)};
}
export async function pollPair(base:string,pair:Pairing,fetcher:ApiFetcher=fetch):Promise<PairResult>{
 if(isExpired(pair.expiresAt))throw new PairExpired();
 if(!safeValue(pair.pairId,43,43)||!safeValue(pair.deviceCode,43,43))throw Error('認証コードが不正です');
 const root=authBase(base),r=await request(root,'/v1/auth/poll',{version:1,pairId:pair.pairId,deviceCode:pair.deviceCode},undefined,fetcher);
 if(r.status==='pending')return {status:'pending'};
 if(r.status==='denied')return {status:'denied'};
 if(r.status!=='authorized')throw Error('認証APIの状態が不正です');
 return {status:'authorized',session:validateSession(root,r.token,r.expiresAt)};
}
export async function revokeSession(session:OwnerSession,fetcher:ApiFetcher=fetch):Promise<void>{
 if(isExpired(session.expiresAt))return;
 const r=await request(session.base,'/v1/auth/revoke',undefined,session.token,fetcher);
 if(r.revoked!==true)throw Error('サーバーでログアウトを確認できませんでした');
}
