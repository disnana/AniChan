import {empty,parseBackup,mergeBackup,type Work,type Collection,type Snapshot,reminderChoices} from './model.ts';

export type Connection = {base: string; token: string};
export type RemoteCollection = {version: 1; collection: Collection; revision: number};
export type CatalogResponse = {version: 1; works: Work[]};
export class Conflict extends Error {
  constructor(){super('サーバー側のデータが更新されました。上書きせず、取り込みからやり直してください。');this.name='Conflict'}
}
const MAX_CHARS=1_000_000;
export type ApiFetcher = (input:string, init:RequestInit)=>Promise<Pick<Response,'status'|'ok'|'redirected'|'url'|'headers'|'text'|'body'>>;

export function connection(base: string, token: string): Connection {
  if(base.length>600||token.length>512)throw Error('接続先またはトークンが長すぎます');
  let u:URL;
  try{ u=new URL(base.trim()) }catch{throw Error('HTTPSのAPI URLを指定してください')}
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||(u.pathname!=='/'&&u.pathname!==''))throw Error('認証情報・パス・クエリを含まないHTTPSのAPIルートURLのみ利用できます');
  if(!/^[A-Za-z0-9_-]{32,512}$/.test(token.trim()))throw Error('プライベートトークンを確認してください');
  let decoded=base;try{decoded=decodeURIComponent(base)}catch{}
  if(base.includes(token.trim())||decoded.includes(token.trim())||u.href.includes(token.trim()))throw Error('接続先URLにトークンを含めないでください');
  return {base:u.href.replace(/\/+$/,''),token:token.trim()};
}
function isObj(x:unknown):x is Record<string,unknown>{return !!x&&typeof x==='object'&&!Array.isArray(x)}
function checkedRevision(value:unknown):number {
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0) throw Error('サーバーから不正なリビジョンが返りました');
  return value;
}
export async function callPrivateApi(conn:Connection,path:'/v1/catalog'|'/v1/collection', method:'GET'|'PUT',body?:string,fetcher:ApiFetcher=fetch):Promise<Record<string,unknown>> {
  const valid=connection(conn.base,conn.token);
  const endpoint=valid.base+path;
  if(body&&body.length>MAX_CHARS)throw Error('送信データが100万文字を超えています');
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
  try{
    let resp:Awaited<ReturnType<ApiFetcher>>;
    try{resp=await fetcher(endpoint,{method,headers:{Authorization:'Bearer '+valid.token,Accept:'application/json','Cache-Control':'no-store',...(body?{'Content-Type':'application/json'}:{})},credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal,...(body?{body}:{})})}
    catch{throw Error('プライベートAPIに接続できませんでした')}
    if(resp.redirected||(resp.url&&resp.url!==endpoint))throw Error('APIのリダイレクトは許可されていません');
    if(resp.status===409)throw new Conflict();
    if(resp.status===401||resp.status===403)throw Error('接続先トークンを確認してください');
    if(!resp.ok)throw Error('APIからエラーが返りました（HTTP '+resp.status+'）');
    if(Number(resp.headers.get('content-length'))>MAX_CHARS*4)throw Error('受信データが大きすぎます');
    let input:string;
    try{
      if(resp.body){
        const reader=resp.body.getReader(),decoder=new TextDecoder(),chunks:string[]=[];let bytes=0,chars=0;
        try{while(true){const r=await reader.read();if(r.done)break;bytes+=r.value.byteLength;const part=decoder.decode(r.value,{stream:true});chars+=part.length;if(bytes>MAX_CHARS*4||chars>MAX_CHARS){controller.abort();throw Error('受信データが100万文字を超えています')}chunks.push(part)}chunks.push(decoder.decode());input=chunks.join('')}finally{reader.releaseLock()}
      }else input=await resp.text()
    }catch(e){if(e instanceof Error&&e.message.includes('100万文字'))throw e;throw Error('API応答を読み込めませんでした')}
    if(input.length>MAX_CHARS)throw Error('受信データが100万文字を超えています');
    let value:unknown;
    try{value=JSON.parse(input)}catch{throw Error('API応答がJSONではありません')}
    if(!isObj(value)||value.version!==1)throw Error('対応していないAPI応答形式です');
    return value;
  }finally{clearTimeout(timer)}
}
export async function getCatalog(conn:Connection,fetcher:ApiFetcher=fetch):Promise<CatalogResponse> {
  const x=await callPrivateApi(conn,'/v1/catalog','GET',undefined,fetcher);
  if(!Array.isArray(x.works))throw Error('APIの作品一覧が不正です');
  const value=parseBackup(JSON.stringify({version:1,works:x.works,collection:empty()}));
  return {version:1,works:value.works};
}
export function mergeCatalog(current:Snapshot,works:Work[]):Snapshot {
  const m=new Map(current.works.map(w=>[w.key,w]));
  const remote=works.map(w=>{const old=m.get(w.key);return {...w,...(!w.pv&&old?.pv?{pv:old.pv}:{}),...(!w.image&&old?.image?{image:old.image,imageSource:old.imageSource,imageAspect:old.imageAspect}:{})}});
  return mergeBackup(current,{version:1,works:remote,collection:empty()});
}
function remote(x:Record<string,unknown>):RemoteCollection {
  if(!isObj(x.collection))throw Error('APIのコレクションが不正です');
  return {version:1,revision:checkedRevision(x.revision),collection:parseBackup(JSON.stringify({version:1,collection:x.collection})).collection};
}
export async function getCollection(conn:Connection,fetcher:ApiFetcher=fetch):Promise<RemoteCollection>{
  return remote(await callPrivateApi(conn,'/v1/collection','GET',undefined,fetcher));
}
export async function putCollection(conn:Connection,current:Collection,revision:number,fetcher:ApiFetcher=fetch):Promise<RemoteCollection>{
  if(Object.values(current.reminders).some(v=>!reminderChoices.includes(v as typeof reminderChoices[number])))throw Error('古い通知希望の入力があるため、作品詳細で通知希望を選択し直してください');
  const value=await callPrivateApi(conn,'/v1/collection','PUT',JSON.stringify({version:1,collection:current,revision:checkedRevision(revision)}),fetcher);
  const result=remote(value);
  if(result.revision<=revision)throw Error('更新後のリビジョンを確認できませんでした');
  return result;
}
export function mergeRemoteCollection(current:Snapshot, value:RemoteCollection):Snapshot{
  return mergeBackup(current,{version:1,works:[],collection:value.collection});
}
