/* Google OAuth web code flow + explicit user/device confirmation.
 * Only owner-scoped session hashes are kept after one-time delivery.
 */
const enc=new TextEncoder();
const PAIR_TTL=5*60_000, SESSION_TTL=24*60*60_000, MAX_PAIRS=32, MAX_SESSIONS=32, MAX_ATTEMPTS=5;
const CALLBACK='/v1/auth/google/callback', CONFIRM='/v1/auth/google/confirm';
const opaque=/^[A-Za-z0-9_-]{43}$/;
const userCode=/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;
const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
function b64(bytes){return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
function randomToken(){return b64(crypto.getRandomValues(new Uint8Array(32)))}
function randomCode(){return [...crypto.getRandomValues(new Uint8Array(8))].map(v=>alphabet[v&31]).join('')}
const digest=async text=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text)));
const hash=async text=>[...await digest(text)].map(v=>v.toString(16).padStart(2,'0')).join('');
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const emailPattern=/^[^\s@,]{1,128}@[^\s@,]{1,128}$/;
const emailNormalize=x=>typeof x==='string'?x.trim().toLowerCase():'';
async function configuration(env,request){
 const clientId=env.GOOGLE_OAUTH_CLIENT_ID,clientSecret=env.GOOGLE_OAUTH_CLIENT_SECRET,uri=env.GOOGLE_OAUTH_REDIRECT_URI;
 if(typeof clientId!=='string'||!/^[A-Za-z0-9_-]{3,200}\.apps\.googleusercontent\.com$/.test(clientId)||typeof clientSecret!=='string'||clientSecret.length<8||clientSecret.length>512||/[\u0000-\u0020\u007f]/.test(clientSecret)||typeof uri!=='string')return null;
 const emails=[...new Set(String(env.GOOGLE_OAUTH_ALLOWED_EMAILS??'').split(',').map(emailNormalize).filter(Boolean))].sort();
 if(!emails.length||emails.length>20||emails.some(e=>!emailPattern.test(e)))return null;
 let u;try{u=new URL(uri)}catch{return null}
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!==CALLBACK||uri!==u.href||new URL(request.url).origin!==u.origin)return null;
 const policyHash=await hash(JSON.stringify([clientId,uri,emails]));
 return {clientId,clientSecret,uri,origin:u.origin,emails,policyHash};
}
function noRedirect(response,endpoint){if(response.redirected||(response.url&&response.url!==endpoint))throw Error('Upstream redirect')}
async function bodyText(body,maxBytes){
 if(!body)return '';
 const reader=body.getReader();let size=0,out='';const decoder=new TextDecoder('utf-8',{fatal:true});
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes)throw Error('Body too large');out+=decoder.decode(value,{stream:true})}
  return out+decoder.decode()
 }finally{try{await reader.cancel()}catch{}reader.releaseLock()}
}
async function smallJson(request,max=4096){
 if(Number(request.headers.get('Content-Length'))>max)throw Error('Too large');
 if(!request.body)return null;
 const text=await bodyText(request.body,max);
 if(!text.trim())return null;
 if(!(request.headers.get('Content-Type')??'').toLowerCase().startsWith('application/json'))throw Error('Invalid content type');
 return JSON.parse(text);
}
async function googleJson(response,endpoint){
 noRedirect(response,endpoint);
 if(!response.ok||Number(response.headers.get('Content-Length'))>65536)throw Error('Google request failed');
 return JSON.parse(await bodyText(response.body,65536));
}
async function verifiedGoogleEmail(fetchImpl,cfg,code,verifier){
 const tokenEndpoint='https://oauth2.googleapis.com/token',userinfoEndpoint='https://openidconnect.googleapis.com/v1/userinfo';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const t=await googleJson(await fetchImpl(tokenEndpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:cfg.uri,client_id:cfg.clientId,client_secret:cfg.clientSecret,code_verifier:verifier}),redirect:'error',cache:'no-store',signal:controller.signal}),tokenEndpoint);
  if(!isObj(t)||typeof t.access_token!=='string'||!t.access_token||t.access_token.length>8192||/[\u0000-\u0020\u007f]/.test(t.access_token)||String(t.token_type??'').toLowerCase()!=='bearer')throw Error('Google token unavailable');
  const user=await googleJson(await fetchImpl(userinfoEndpoint,{method:'GET',headers:{Authorization:'Bearer '+t.access_token,Accept:'application/json'},redirect:'error',cache:'no-store',signal:controller.signal}),userinfoEndpoint);
  if(!isObj(user)||typeof user.sub!=='string'||!user.sub||user.email_verified!==true)return false;
  const email=emailNormalize(user.email),domain=email.split('@').at(-1);
  // Google is authoritative for Gmail or a verified hosted Workspace domain.
  if(!emailPattern.test(email)||!cfg.emails.includes(email)||(domain!=='gmail.com'&&emailNormalize(user.hd)!==domain))return false;
  return true;
 }finally{clearTimeout(timer)}
}
function page(content,status=200){
 const wrap='<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>アニちゃん · Googleログイン</title><style>body{font:16px system-ui,-apple-system,sans-serif;background:#f5f3ff;color:#211a35;margin:0;padding:24px}main{max-width:460px;margin:10vh auto;background:#fff;border-radius:16px;padding:24px;box-shadow:0 8px 32px #25194c12}h1{font-size:22px;line-height:1.45}p,label{line-height:1.6}input,button{box-sizing:border-box;width:100%;min-height:48px;border-radius:9px;margin:8px 0;font:inherit;padding:8px}input{border:1px solid #9a91b6}button{color:white;background:#5746c7;border:0;font-weight:bold}</style><main>'+content+'</main></html>';
 return new Response(wrap,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Pragma':'no-cache','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'}});
}
const failed=()=>page('<h1>ログインできませんでした</h1><p>アニちゃんからログインをやり直してください。この画面を閉じても構いません。</p>',400);
const finished=()=>page('<h1>ログインできました</h1><p>アニちゃんのアプリに戻ってください。この画面は閉じて構いません。</p>');
function confirmationForm(token,retry=false){
 // Only random challenge token in the form; device secret and verification code are never rendered here.
 if(!opaque.test(token))return failed();
 return page('<h1>ログイン先の端末を確認</h1><p>アニちゃんのアプリに表示された8文字の確認コードを入力してください。自分で開始したログインだけを許可してください。他の人から送られたコードは使わないでください。</p>'+
  (retry?'<p role="alert">確認コードが一致しません。アプリに表示されたコードを確認してください。</p>':'')+
  '<form method="post" action="'+CONFIRM+'"><input type="hidden" name="confirmation" value="'+token+'"><label for="code">確認コード</label><input id="code" name="code" type="text" minlength="8" maxlength="8" pattern="[23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjklmnpqrstuvwxyz]{8}" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button type="submit">この端末でログイン</button></form>');
}
async function deny(env,id){
 await env.DB.prepare("UPDATE owner_oauth_pairs SET status='denied', state_hash=NULL, verifier=NULL, verification_hash=NULL, confirmation_hash=NULL WHERE pair_id=? AND status IN ('pending','processing','confirm')").bind(id).run()
}
async function cleanup(env,now){
 await env.DB.prepare('DELETE FROM owner_oauth_pairs WHERE expires_at<=? AND (session_expires_at IS NULL OR session_expires_at<=? OR revoked_at IS NOT NULL)').bind(now,now).run()
}
async function start(request,env,cfg,now,json,origin){
 try{
  const input=await smallJson(request);
  if(input!==null&&(!isObj(input)||Object.keys(input).some(k=>k!=='version')||(input.version!==undefined&&input.version!==1)))throw Error('Bad request');
 }catch{return json({error:'invalid_pairing_request'},400,origin)}
 await cleanup(env,now);
 const pairId=randomToken(),deviceCode=randomToken(),state=randomToken(),verifier=randomToken(),verificationCode=randomCode();
 const [stateHash,deviceHash,verificationHash,challenge]=await Promise.all([hash(state),hash(deviceCode),hash(pairId+':'+verificationCode),digest(verifier)]);
 const expiresAt=now+PAIR_TTL;
 const inserted=await env.DB.prepare("INSERT INTO owner_oauth_pairs(pair_id,state_hash,device_hash,verifier,verification_hash,policy_hash,status,expires_at) SELECT ?,?,?,?,?,?,'pending',? WHERE (SELECT COUNT(*) FROM owner_oauth_pairs WHERE status!='consumed' AND expires_at>?)<?").bind(pairId,stateHash,deviceHash,verifier,verificationHash,cfg.policyHash,expiresAt,now,MAX_PAIRS).run();
 if(inserted.meta?.changes!==1)return json({error:'pairing_busy'},429,origin);
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 url.search=new URLSearchParams({client_id:cfg.clientId,redirect_uri:cfg.uri,response_type:'code',scope:'openid email',state,code_challenge:b64(challenge),code_challenge_method:'S256',access_type:'online',include_granted_scopes:'false',prompt:'select_account'}).toString();
 return json({version:1,pairId,deviceCode,verificationCode,authorizationUrl:url.href,expiresAt,pollIntervalSeconds:2},200,origin)
}
async function callback(request,env,cfg,clock,fetchImpl){
 const now=clock();
 const url=new URL(request.url),p=url.searchParams;
 if(request.method!=='GET'||url.search.length>8000||p.getAll('state').length!==1||!opaque.test(p.get('state')??''))return failed();
 const stateHash=await hash(p.get('state'));
 const row=await env.DB.prepare("SELECT pair_id, verifier FROM owner_oauth_pairs WHERE state_hash=? AND policy_hash=? AND status='pending' AND expires_at>?").bind(stateHash,cfg.policyHash,now).first();
 if(!row||!opaque.test(row.verifier??''))return failed();
 // The callback is consumed before any upstream call, so concurrent callbacks cannot redeem the code twice.
 const claimed=await env.DB.prepare("UPDATE owner_oauth_pairs SET status='processing', state_hash=NULL, verifier=NULL WHERE pair_id=? AND state_hash=? AND policy_hash=? AND status='pending' AND expires_at>?").bind(row.pair_id,stateHash,cfg.policyHash,now).run();
 if(claimed.meta?.changes!==1)return failed();
 const code=p.get('code');
 if(p.has('error')||p.getAll('code').length!==1||typeof code!=='string'||!code||code.length>2048||/[\u0000-\u0020\u007f]/.test(code)){await deny(env,row.pair_id);return failed()}
 let verified=false;try{verified=await verifiedGoogleEmail(fetchImpl,cfg,code,row.verifier)}catch{}
 if(!verified){await deny(env,row.pair_id);return failed()}
 const confirmation=randomToken(),confirmationHash=await hash(confirmation);
 const updated=await env.DB.prepare("UPDATE owner_oauth_pairs SET status='confirm', confirmation_hash=? WHERE pair_id=? AND policy_hash=? AND status='processing' AND expires_at>?").bind(confirmationHash,row.pair_id,cfg.policyHash,clock()).run();
 if(updated.meta?.changes!==1)return failed();
 return confirmationForm(confirmation)
}
async function confirm(request,env,cfg,now){
 if(request.method!=='POST'||!(request.headers.get('Content-Type')??'').toLowerCase().startsWith('application/x-www-form-urlencoded')||Number(request.headers.get('Content-Length'))>4096)return failed();
 let form;try{form=new URLSearchParams(await bodyText(request.body,4096))}catch{return failed()}
 const confirmation=form.get('confirmation'),code=form.get('code')?.trim().toUpperCase();
 if(form.getAll('confirmation').length!==1||form.getAll('code').length!==1||!opaque.test(confirmation??''))return failed();
 const confirmationHash=await hash(confirmation);
 const row=await env.DB.prepare("SELECT pair_id, verification_hash, attempts FROM owner_oauth_pairs WHERE confirmation_hash=? AND policy_hash=? AND status='confirm' AND expires_at>? AND attempts<?").bind(confirmationHash,cfg.policyHash,now,MAX_ATTEMPTS).first();
 if(!row)return failed();
 const attemptHash=userCode.test(code??'')?await hash(row.pair_id+':'+code):'';
 // Hash equality is local; the only online confirmation capability is the unpredictable browser nonce.
 if(attemptHash&&row.verification_hash===attemptHash){
  const updated=await env.DB.prepare("UPDATE owner_oauth_pairs SET status='approved', verification_hash=NULL, confirmation_hash=NULL WHERE pair_id=? AND confirmation_hash=? AND policy_hash=? AND status='confirm' AND expires_at>? AND attempts<?").bind(row.pair_id,confirmationHash,cfg.policyHash,now,MAX_ATTEMPTS).run();
  return updated.meta?.changes===1?finished():failed()
 }
 const incremented=await env.DB.prepare("UPDATE owner_oauth_pairs SET attempts=attempts+1,status=CASE WHEN attempts+1>=? THEN 'denied' ELSE status END,verification_hash=CASE WHEN attempts+1>=? THEN NULL ELSE verification_hash END,confirmation_hash=CASE WHEN attempts+1>=? THEN NULL ELSE confirmation_hash END WHERE pair_id=? AND confirmation_hash=? AND policy_hash=? AND status='confirm' AND expires_at>? AND attempts<?").bind(MAX_ATTEMPTS,MAX_ATTEMPTS,MAX_ATTEMPTS,row.pair_id,confirmationHash,cfg.policyHash,now,MAX_ATTEMPTS).run();
 if(incremented.meta?.changes!==1||Number(row.attempts)+1>=MAX_ATTEMPTS)return failed();
 return confirmationForm(confirmation,true)
}
async function poll(request,env,cfg,now,json,origin){
 let x;try{x=await smallJson(request);if(!isObj(x)||x.version!==1||!opaque.test(x.pairId??'')||!opaque.test(x.deviceCode??''))throw Error('Invalid pairing')}catch{return json({error:'invalid_pairing_request'},400,origin)}
 const deviceHash=await hash(x.deviceCode);
 const row=await env.DB.prepare('SELECT status, expires_at FROM owner_oauth_pairs WHERE pair_id=? AND device_hash=? AND policy_hash=?').bind(x.pairId,deviceHash,cfg.policyHash).first();
 if(!row)return json({error:'invalid_pairing'},401,origin);
 if(Number(row.expires_at)<=now)return json({error:'pairing_expired'},410,origin);
 if(row.status==='denied')return json({version:1,status:'denied',expiresAt:Number(row.expires_at)},200,origin);
 if(['pending','processing','confirm'].includes(row.status))return json({version:1,status:'pending',expiresAt:Number(row.expires_at)},200,origin);
 if(row.status!=='approved')return json({error:'invalid_pairing'},401,origin);
 const token=randomToken(),sessionHash=await hash(token),expiresAt=now+SESSION_TTL;
 const updated=await env.DB.prepare("UPDATE owner_oauth_pairs SET status='consumed',device_hash=NULL,state_hash=NULL,verifier=NULL,verification_hash=NULL,confirmation_hash=NULL,session_hash=?,session_expires_at=? WHERE pair_id=? AND device_hash=? AND policy_hash=? AND status='approved' AND expires_at>? AND (SELECT COUNT(*) FROM owner_oauth_pairs WHERE status='consumed' AND session_expires_at>? AND revoked_at IS NULL AND policy_hash=?)<?").bind(sessionHash,expiresAt,x.pairId,deviceHash,cfg.policyHash,now,now,cfg.policyHash,MAX_SESSIONS).run();
 if(updated.meta?.changes!==1)return json({error:'pairing_unavailable'},409,origin);
 // No plaintext token is saved or recoverable after this successful, one-time response.
 return json({version:1,status:'authorized',token,expiresAt},200,origin)
}
export async function authorizeSession(request,env,now){
 const auth=request.headers.get('Authorization')??'';
 const token=auth.startsWith('Bearer ')?auth.slice(7):'';
 if(!opaque.test(token))return false;
 const cfg=await configuration(env,request);if(!cfg)return false;
 const sessionHash=await hash(token);
 const row=await env.DB.prepare("SELECT pair_id FROM owner_oauth_pairs WHERE session_hash=? AND policy_hash=? AND status='consumed' AND session_expires_at>? AND revoked_at IS NULL").bind(sessionHash,cfg.policyHash,now).first();
 return !!row;
}
async function revoke(request,env,cfg,now,json,origin){
 const auth=request.headers.get('Authorization')??'',token=auth.startsWith('Bearer ')?auth.slice(7):'';
 if(!opaque.test(token))return json({error:'unauthorized'},401,origin);
 const sessionHash=await hash(token);
 const changed=await env.DB.prepare("UPDATE owner_oauth_pairs SET session_hash=NULL, revoked_at=? WHERE session_hash=? AND policy_hash=? AND status='consumed' AND session_expires_at>? AND revoked_at IS NULL").bind(now,sessionHash,cfg.policyHash,now).run();
 return changed.meta?.changes===1?json({version:1,revoked:true},200,origin):json({error:'unauthorized'},401,origin)
}
// Browser callback/form handling ignores application CORS allowlist, never enables CORS, and uses exact configured origin.
export function isOAuthBrowserRoute(path){return path===CALLBACK||path===CONFIRM}
export async function googleBrowser(request,env,{fetchImpl,now}){
 try{
  const cfg=await configuration(env,request);
  if(!cfg)return failed();
  const origin=request.headers.get('Origin');
  if(origin&&origin!==cfg.origin)return failed();
  const url=new URL(request.url);
  if(url.pathname===CONFIRM&&url.search)return failed();
  return url.pathname===CALLBACK?await callback(request,env,cfg,now,fetchImpl):await confirm(request,env,cfg,now());
 }catch{return failed()}
}
export function isPairRoute(path){return ['/v1/auth/pair','/v1/auth/poll','/v1/auth/revoke'].includes(path)}
export async function googlePairRoute(request,env,{now,json,origin}){
 const cfg=await configuration(env,request);
 if(!cfg)return json({error:'oauth_unavailable'},503,origin);
 const url=new URL(request.url);
 if(request.method!=='POST'||url.search)return json({error:'invalid_pairing_request'},400,origin);
 if(url.pathname==='/v1/auth/pair')return start(request,env,cfg,now(),json,origin);
 if(url.pathname==='/v1/auth/poll')return poll(request,env,cfg,now(),json,origin);
 return revoke(request,env,cfg,now(),json,origin);
}
