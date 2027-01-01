import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler,mapSheetRows} from '../src/index.mjs';
import {readFile} from 'node:fs/promises';
const token='test-only-'+'a'.repeat(48),origin='https://private.example';
const demo=JSON.parse(await readFile(new URL('../../../shared/catalog.json',import.meta.url),'utf8'));
const stubDB=()=>{
 let row=null;
 return {prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){return row?{...row}:null},async run(){
  if(sql.startsWith('INSERT')){if(row)return {meta:{changes:0}};row={revision:args[0],body:args[1]};return {meta:{changes:1}}}
  if(sql.startsWith('UPDATE')){if(!row||row.revision!==args[2])return {meta:{changes:0}};row={revision:args[0],body:args[1]};return {meta:{changes:1}}}
  throw Error('Unexpected SQL')
 }}}}
};
const makeEnv=()=>({ANICHAN_API_TOKEN:token,ALLOWED_ORIGINS:origin,DB:stubDB()});
const handler=createHandler({catalogImpl:async()=>({version:1,works:demo})});
const req=(path,{method='GET',auth=token,from=origin,body}={})=>new Request('https://api.example'+path,{method,headers:{...(auth?{Authorization:'Bearer '+auth}:{}),...(from?{Origin:from}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
test('unauthenticated, wrong origin and query rejected; no cache',async()=>{
 const env=makeEnv();
 for(const opts of [{auth:''},{auth:'wrong'}])assert.equal((await handler(req('/v1/catalog',opts),env)).status,401);
 assert.equal((await handler(req('/v1/catalog',{from:'https://other.example'}),env)).status,403);
 const res=await handler(req('/v1/catalog'),env);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');assert.equal(res.headers.get('access-control-allow-origin'),origin);assert.equal((await res.json()).works.length,3);
 assert.equal((await handler(req('/v1/catalog?x=1'),env)).status,400);
});
test('native originless client authorized; OPTIONS restricted',async()=>{
 const env=makeEnv();
 assert.equal((await handler(req('/v1/catalog',{from:''}),env)).status,200);
 assert.equal((await handler(req('/v1/catalog',{method:'OPTIONS',auth:''}),env)).status,204);
 assert.equal((await handler(req('/v1/catalog',{method:'OPTIONS',auth:'',from:'https://evil.example'}),env)).status,403);
});
test('collection revision CAS prevents stale client overwrite',async()=>{
 const env=makeEnv();
 const first=await (await handler(req('/v1/collection'),env)).json();
 assert.equal(first.revision,0);assert.deepEqual(first.collection.favorites,[]);
 const payload={version:1,revision:0,collection:{favorites:[demo[0].key]}};
 const save=await handler(req('/v1/collection',{method:'PUT',body:payload}),env);
 assert.equal(save.status,200);assert.equal((await save.json()).revision,1);
 const stale=await handler(req('/v1/collection',{method:'PUT',body:{...payload,collection:{favorites:[]}}}),env);
 assert.equal(stale.status,409);assert.deepEqual(await stale.json(),{error:'revision_conflict',revision:1});
 const current=await (await handler(req('/v1/collection'),env)).json();
 assert.deepEqual(current.collection.favorites,[demo[0].key]);
 const next=await handler(req('/v1/collection',{method:'PUT',body:{...payload,revision:1,collection:{favorites:[demo[1].key]}}}),env);
 assert.equal((await next.json()).revision,2);
});
test('invalid collection and unsafe keys rejected',async()=>{
 const env=makeEnv();
 for(const collection of [{favorites:['__proto__']},{history:[{title:'title',provider:'not allowed'}]},{assignments:{abc:['unknown']}}]){
  assert.equal((await handler(req('/v1/collection',{method:'PUT',body:{version:1,revision:0,collection}}),env)).status,400);
 }
});
test('upstream or database failure never reveals error content',async()=>{
 const env=makeEnv();const broken=createHandler({catalogImpl:async()=>{throw Error('sensitive debug output')}});
 const res=await broken(req('/v1/catalog'),env);assert.equal(res.status,503);assert.deepEqual(await res.json(),{error:'temporarily_unavailable'});
 env.DB={prepare(){throw new Error('db path')}};
 const write=await handler(req('/v1/collection',{method:'PUT',body:{version:1,revision:0,collection:{}}}),env);
 assert.equal(write.status,503);
});
test('Sheet adapter stable key and excludes interest, notes and uncertain source PV',async()=>{
 const title=demo[0].title,header=['放送時期','作品名','種別','登録・関心','放送開始（JST）','DMM TV 配信日時・視聴条件','DMM公式リンク','その他の配信先','ジャンル','作品公式','補足出典','確認日','備考'];
 const row=['2027年冬',title,'TVアニメ','private','2027-01-04 21:30','DMM見放題',demo[0].link,'','ファンタジー',demo[0].official,'https://youtube.com/watch?v=abcdefghijk','2027-01-01','private note'];
 const [w]=await mapSheetRows([header,row]);
 assert.equal(w.key,demo[0].key);assert.equal(w.status,'見放題');assert.notEqual(w.genre,'private');assert.ok(!JSON.stringify(w).includes('private'));assert.equal(w.pv,undefined);
 const [explicit]=await mapSheetRows([[...header,'公式PV'],[...row,'https://youtu.be/abcdefghijk']]);assert.equal(explicit.pv,'abcdefghijk');
});
test('Google OAuth request uses scoped signed JWT; token never included in catalog',async()=>{
 const {generateKeyPairSync,verify}=await import('node:crypto');
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const credential={client_email:'test@demo.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'})};
 const requests=[];
 const fetchImpl=async (url,opts)=>{
  requests.push([url,opts.method??'GET']);
  if(url==='https://oauth2.googleapis.com/token'){
   const jwt=opts.body.get('assertion');const parts=jwt.split('.');
   assert.equal(parts.length,3);
   const claim=JSON.parse(Buffer.from(parts[1],'base64url'));
   assert.equal(claim.scope,'https://www.googleapis.com/auth/spreadsheets.readonly');
   assert.equal(claim.iss,credential.client_email);
   assert.equal(claim.exp-claim.iat,300);
   assert.ok(verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),publicKey,Buffer.from(parts[2],'base64url')));
   return Response.json({access_token:'test-google-access-token'});
  }
  assert.match(url,/^https:\/\/sheets\.googleapis\.com\/v4\/spreadsheets\//);
  assert.equal(opts.headers.Authorization,'Bearer test-google-access-token');
  const h=['作品名','放送時期','種別','放送開始（JST）','DMM公式リンク'];
  return Response.json({values:[h,['サンプル公開作品','2027年冬','TVアニメ','未発表','']]});
 };
 const env={...makeEnv(),GOOGLE_SERVICE_ACCOUNT_JSON:JSON.stringify(credential),SHEETS_SPREADSHEET_ID:'test-sheet-xxxxxxxxxxxxxxx'};
 const response=await createHandler({fetchImpl,now:()=>1700000000000})(req('/v1/catalog'),env);
 assert.equal(response.status,200);
 const result=await response.text();assert.equal(JSON.parse(result).works.length,1);assert.ok(!result.includes('test-google-access-token'));assert.equal(requests.length,2);
});
