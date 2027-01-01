import { normalizeCatalog, normalizeCollection, LIMITS } from '../../../shared/contract.mjs';
import {isOAuthBrowserRoute,googleBrowser,isPairRoute,googlePairRoute,authorizeSession} from './google-pairing.mjs';

const enc = new TextEncoder();
const dec = new TextDecoder('utf-8',{fatal:true});
const noStore = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
function allowedOrigin(request,env){
 const origin=request.headers.get('Origin');
 if(!origin)return '';
 const allowed=(env.ALLOWED_ORIGINS??'').split(',').map(s=>s.trim()).filter(Boolean);
 if(allowed.includes(origin)&&origin.startsWith('https://'))return origin;
 return null;
}
function json(body,status=200,origin=''){
 return new Response(JSON.stringify(body),{status,headers:{...noStore,...(origin?{'Access-Control-Allow-Origin':origin}:{})}});
}
async function tokenEqual(a,b){
 if(typeof a!=='string'||typeof b!=='string'||!/^[A-Za-z0-9_-]{32,512}$/.test(a)||!/^[A-Za-z0-9_-]{32,512}$/.test(b))return false;
 const [x,y]=await Promise.all([a,b].map(v=>crypto.subtle.digest('SHA-256',enc.encode(v))));
 const u=new Uint8Array(x),v=new Uint8Array(y);let difference=0;
 for(let i=0;i<u.length;i++)difference|=u[i]^v[i];
 return difference===0;
}
async function authorize(request,env,now){
 const auth=request.headers.get('Authorization')??'';
 if(auth.startsWith('Bearer ')&&await tokenEqual(auth.slice(7),env.ANICHAN_API_TOKEN))return true;
 return authorizeSession(request,env,now());
}
const b64url=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const encodeJson=x=>b64url(enc.encode(JSON.stringify(x)));
function secretCredential(value){
 const x=JSON.parse(value??'null');
 if(!x||typeof x.client_email!=='string'||!x.client_email.endsWith('.gserviceaccount.com')||typeof x.private_key!=='string')throw Error('Invalid Google credential');
 const pem=x.private_key.trim();
 if(!pem.startsWith('-----BEGIN PRIVATE KEY-----')||!pem.endsWith('-----END PRIVATE KEY-----'))throw Error('Invalid private key');
 const raw=pem.replace('-----BEGIN PRIVATE KEY-----','').replace('-----END PRIVATE KEY-----','').replace(/\s/g,'');
 return {email:x.client_email,key:Uint8Array.from(atob(raw),c=>c.charCodeAt(0))};
}
async function googleToken(env,fetchImpl,now){
 const {email,key}=secretCredential(env.GOOGLE_SERVICE_ACCOUNT_JSON);
 const imported=await crypto.subtle.importKey('pkcs8',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
 const iat=Math.floor(now()/1000);
 const assertionHead=encodeJson({alg:'RS256',typ:'JWT'})+'.'+encodeJson({iss:email,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat,exp:iat+300});
 const signature=new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',imported,enc.encode(assertionHead)));
 const response=await fetchImpl('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:assertionHead+'.'+b64url(signature)}),redirect:'error'});
 if(!response.ok)throw Error('Google token unavailable');
 const token=await response.json();
 if(typeof token.access_token!=='string'||!token.access_token)throw Error('Google token missing');
 return token.access_token;
}
const text=(x='')=>String(x??'').trim();
async function deterministicKey(title){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(title)));
 return 'work-'+[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,16);
}
function statusFrom(dmm,link){
 if(/他社独占|DMM配信なし|DMM TV配信なし/.test(dmm))return '他社独占';
 if(/都度課金|レンタル|個別購入/.test(dmm))return '都度課金';
 if(/見放題/.test(dmm)&&/予定|配信前/.test(dmm))return '見放題予定';
 if(/見放題/.test(dmm))return '見放題';
 if(!link&&/未発表|未定/.test(dmm))return '未発表';
 return '確認中';
}
function validLink(v){
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
function pvId(v){if(/^[A-Za-z0-9_-]{11}$/.test(v))return v;try{const u=new URL(v);if(u.protocol!=='https:')return '';const id=u.hostname==='youtu.be'?u.pathname.slice(1):['www.youtube.com','youtube.com'].includes(u.hostname)?u.searchParams.get('v'):null;return /^[A-Za-z0-9_-]{11}$/.test(id??'')?id:''}catch{return ''}}
export async function mapSheetRows(rows){
 if(!Array.isArray(rows)||rows.length===0)throw Error('Invalid sheet rows');
 const h=rows[0].map(text);
 for(const name of ['作品名','放送時期','種別','放送開始（JST）','DMM公式リンク'])if(!h.includes(name))throw Error('Required headers missing');
 const index=name=>h.indexOf(name),value=(row,name)=>index(name)<0?'':text(row[index(name)]);
 const results=[];
 for(const row of rows.slice(1)){
  const title=value(row,'作品名');if(!title)continue;
  const link=validLink(value(row,'DMM公式リンク'));
  const dmm=value(row,'DMM TV 配信日時・視聴条件')||value(row,'DMM TV配信日時・視聴条件');
  let key=value(row,'作品ID')||await deterministicKey(title);
  const pv=pvId(value(row,'公式PV')),image=validLink(value(row,'公式画像URL')),imageSource=validLink(value(row,'公式画像出典')),imageAspect=value(row,'公式画像比率');
  results.push({id:results.length+1,key,title,season:value(row,'放送時期').replace(/^\d{4}年/,''),type:value(row,'種別'),status:statusFrom(dmm,link),air:value(row,'放送開始（JST）'),dmm,link,other:value(row,'その他の配信先'),genre:value(row,'ジャンル'),official:validLink(value(row,'作品公式')),updated:value(row,'確認日'),...(pv?{pv}:{}),...(image?{image,...(imageSource?{imageSource}:{}),...(['portrait','landscape','square'].includes(imageAspect)?{imageAspect}:{})}:{})});
 }
 return normalizeCatalog(results);
}
async function catalog(env,fetchImpl,now){
 const id=env.SHEETS_SPREADSHEET_ID??'';
 if(!/^[A-Za-z0-9_-]{20,100}$/.test(id))throw Error('Sheet ID invalid');
 const token=await googleToken(env,fetchImpl,now);
 const range=encodeURIComponent("'作品一覧'!A1:Q3001");
 const url='https://sheets.googleapis.com/v4/spreadsheets/'+id+'/values/'+range+'?valueRenderOption=FORMATTED_VALUE';
 const result=await fetchImpl(url,{headers:{Authorization:'Bearer '+token},redirect:'error'});
 if(!result.ok)throw Error('Google Sheets unavailable');
 const payload=await result.json();
 return {version:1,works:await mapSheetRows(payload.values??[])};
}
const blank=()=>normalizeCollection({});
async function getCollection(env){
 const row=await env.DB.prepare('SELECT revision, body FROM owner_collection WHERE owner_id = 1').first();
 if(!row)return {version:1,collection:blank(),revision:0};
 const revision=Number(row.revision);
 if(!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid stored revision');
 return {version:1,collection:normalizeCollection(JSON.parse(row.body)),revision};
}
async function boundedJson(request){
 const size=Number(request.headers.get('Content-Length')??0);
 if(size>LIMITS.jsonChars*4)throw Error('Too large');
 if(!request.body)throw Error('Missing body');
 const reader=request.body.getReader();let total=0;const chunks=[];
 try{
  while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>LIMITS.jsonChars*4)throw Error('Too large');chunks.push(value)}
 }catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length}
 const raw=dec.decode(bytes);if(raw.length>LIMITS.jsonChars)throw Error('Too large');
 return JSON.parse(raw);
}
async function putCollection(request,env,origin){
 let body;
 if(!(request.headers.get('Content-Type')??'').toLowerCase().startsWith('application/json'))return json({error:'invalid_content_type'},415,origin);
 try{
  const x=await boundedJson(request);
  if(!x||x.version!==1||!x.collection||typeof x.collection!=='object'||Array.isArray(x.collection)||!Number.isSafeInteger(x.revision)||x.revision<0||x.revision>=Number.MAX_SAFE_INTEGER)throw Error('Invalid revision');
  body={revision:x.revision,collection:normalizeCollection(x.collection)};
 }catch{return json({error:'invalid_collection'},400,origin)}
 const serial=JSON.stringify(body.collection),next=body.revision+1;
 if(serial.length>LIMITS.jsonChars)return json({error:'invalid_collection'},400,origin);
 let result;
 if(body.revision===0){
  result=await env.DB.prepare('INSERT INTO owner_collection (owner_id, revision, body) VALUES (1, ?, ?) ON CONFLICT(owner_id) DO NOTHING').bind(next,serial).run();
 }else{
  result=await env.DB.prepare('UPDATE owner_collection SET revision = ?, body = ? WHERE owner_id = 1 AND revision = ?').bind(next,serial,body.revision).run();
 }
 if(result.meta?.changes!==1){
  const current=await getCollection(env);
  return json({error:'revision_conflict',revision:current.revision},409,origin);
 }
 return json({version:1,collection:body.collection,revision:next},200,origin);
}
export function createHandler({fetchImpl=fetch,now=Date.now,catalogImpl=catalog}={}){
 return async (request,env)=>{
  const url=new URL(request.url);
  if(isOAuthBrowserRoute(url.pathname))return googleBrowser(request,env,{fetchImpl,now});
  const origin=allowedOrigin(request,env);
  if(origin===null)return json({error:'origin_not_allowed'},403);
  if(request.method==='OPTIONS'){
   if(!origin)return json({error:'origin_required'},403);
   return new Response(null,{status:204,headers:{'Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, PUT, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type, Cache-Control','Access-Control-Max-Age':'600'}});
  }
  try {
   if(isPairRoute(url.pathname))return await googlePairRoute(request,env,{now,json,origin});
   if(!await authorize(request,env,now))return json({error:'unauthorized'},401,origin);
   if(url.search)return json({error:'query_not_supported'},400,origin);
   if(url.pathname==='/v1/catalog'&&request.method==='GET')return json(await catalogImpl(env,fetchImpl,now),200,origin);
   if(url.pathname==='/v1/collection'&&request.method==='GET')return json(await getCollection(env),200,origin);
   if(url.pathname==='/v1/collection'&&request.method==='PUT')return await putCollection(request,env,origin);
   return json({error:'not_found'},404,origin);
  }catch{return json({error:'temporarily_unavailable'},503,origin)}
 };
}
export default {fetch:createHandler()};
