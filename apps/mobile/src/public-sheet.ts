import {parseWork,type Work,type Snapshot} from './model.ts';
import {mergeCatalog,type ApiFetcher} from './sync.ts';

export type SheetSource={id:string;gid:string};
const MAX_BYTES=2_000_000, MAX_ROWS=3001, MAX_FIELDS=24;
const allowedID=/^[A-Za-z0-9_-]{20,160}$/;
export function sheetSource(input:string):SheetSource {
 const raw=input.trim();
 if(allowedID.test(raw))return {id:raw,gid:'0'};
 let url:URL;try{url=new URL(raw)}catch{throw Error('GoogleスプレッドシートのURLまたはIDを入力してください')}
 if(url.origin!=='https://docs.google.com'||url.username||url.password)throw Error('GoogleスプレッドシートのHTTPS URLのみ利用できます');
 const m=url.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]{20,160})(?:\/(?:edit|view|export|gviz\/tq))?\/?$/);
 if(!m)throw Error('GoogleスプレッドシートのURLを確認してください');
 const gids=[...url.searchParams.getAll('gid'),...new URLSearchParams(url.hash.slice(1)).getAll('gid')];
 const gid=gids[0]||'0';
 if(!/^\d{1,12}$/.test(gid)||gids.some(g=>g!==gid))throw Error('シート番号が不正です');
 return {id:m[1],gid};
}
export function sheetURL(source:SheetSource):string {
 if(!allowedID.test(source.id)||!/^\d{1,12}$/.test(source.gid))throw Error('シートIDが不正です');
 return 'https://docs.google.com/spreadsheets/d/'+source.id+'/gviz/tq?tqx=out:csv&gid='+source.gid;
}
export function sourceURL(source:SheetSource){return 'https://docs.google.com/spreadsheets/d/'+source.id+'/edit#gid='+source.gid}
export function parseCSV(input:string):string[][]{
 const s=input.replace(/^\uFEFF/,'');
 if(!s||s.length>MAX_BYTES)throw Error('CSVのサイズが不正です');
 const rows:string[][]=[],row:string[]=[];let field='',quoted=false,closed=false;
 const endField=()=>{if(row.length>=MAX_FIELDS)throw Error('CSVの列数が多すぎます');row.push(field);field='';closed=false};
 const endRow=()=>{endField();if(row.some(v=>v!=='')){if(rows.length>=MAX_ROWS)throw Error('CSVの作品数が上限を超えています');rows.push(row.slice())}row.length=0};
 for(let i=0;i<s.length;i++){
  const ch=s[i];
  if(quoted){if(ch==='"'){if(s[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=ch;continue}
  if(ch===','){endField();continue}
  if(ch==='\r'||ch==='\n'){if(ch==='\r'&&s[i+1]==='\n')i++;endRow();continue}
  if(closed)throw Error('CSVの引用符の後に不正な文字があります');
  if(ch==='"'){if(field.length)throw Error('CSVの引用符が不正です');quoted=true;continue}
  field+=ch;
 }
 if(quoted)throw Error('CSVの引用符が閉じられていません');
 if(field.length||closed||row.length)endRow();
 return rows;
}
const headers=['作品ID','放送時期','作品名','種別','放送開始（JST）','DMM TV配信日時・視聴条件','DMM公式リンク','その他の配信先','ジャンル','作品公式','確認日','公式PV','公式画像URL','公式画像出典','公式画像比率'] as const;
function statusFrom(raw:string):string{
 if(/見放題予定|見放題[ 　]*配信予定|見放題.*予定/.test(raw))return '見放題予定';
 if(/他社独占/.test(raw))return '他社独占';
 if(/都度課金|レンタル|購入/.test(raw))return '都度課金';
 if(/見放題/.test(raw))return '見放題';
 if(/未発表|未確認|配信なし/.test(raw))return '未発表';
 return '';
}
function videoId(raw:string):string{
 if(/^[\w-]{11}$/.test(raw))return raw;
 if(!raw)return '';
 let u:URL;try{u=new URL(raw)}catch{return ''}
 if(u.protocol!=='https:'||u.username||u.password)return '';
 const id=u.hostname==='youtu.be'?u.pathname.slice(1):['www.youtube.com','youtube.com'].includes(u.hostname)?u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})$/)?.[1]||'':'';
 return /^[\w-]{11}$/.test(id)?id:'';
}
function numericKey(key:string){let n=2166136261;for(let i=0;i<key.length;i++)n=Math.imul(n^key.charCodeAt(i),16777619);return n>>>0}
function readEditionUrls(value:string,editionUrls:Record<string,string>){
    for(const line of value.split(/\r?\n/)){
      if(!line.trim())continue;
      const entry=line.match(/^\s*([^：:=]+版)\s*[：:=]\s*(https:\/\/\S+)\s*$/i);
      if(!entry)throw Error('配信版URLは「版名：https://…」の形式で入力してください');
      editionUrls[entry[1].trim()]=entry[2];
    }
}
export function parsePublicCatalog(csv:string):Work[]{
 const rows=parseCSV(csv),head=rows.shift()?.map(v=>v.trim())||[];
 if(new Set(head).size!==head.length||headers.some(h=>!head.includes(h)))throw Error('公開作品一覧の見出しが一致しません');
 const allowed=new Set<string>([...headers,'配信版URL','版別URL','通常版URL','オンエア版URL','健全版URL','別版URL','タグ','tags','DMM視聴条件','DMM TV視聴条件','DMM TV視聴区分']);
 const urlColumns=head.filter(h=>/^[^：:\n]{1,40}版URL$/.test(h)&&!allowed.has(h));
 if(head.some(h=>!allowed.has(h)&&!urlColumns.includes(h)))throw Error('公開作品一覧に未対応の列があります');
 const seen=new Set<string>(),works:Work[]=[];
 for(const row of rows){
  if(row.length>head.length)throw Error('CSVの列数が一致しません');
  const val=(h:string)=>{const i=head.indexOf(h);return i<0?'':(row[i]||'').trim()};
  const editionUrls:Record<string,string>={};
  for(const col of [...urlColumns,'通常版URL','健全版URL','オンエア版URL']){
    if(val(col))editionUrls[col.slice(0,-3)]=val(col);
  }
  for(const col of ['配信版URL','版別URL']){
    readEditionUrls(val(col),editionUrls);
  }
  const title=val('作品名'),key=val('作品ID');
  if(!title&&!key&&row.every(s=>!s.trim()))continue;
  if(!key||!title||seen.has(key))throw Error('作品IDが空欄または重複しています');
  seen.add(key);
  const dmm=val('DMM TV配信日時・視聴条件'), status=val('DMM視聴条件')||val('DMM TV視聴条件')||val('DMM TV視聴区分')||statusFrom(dmm);
  const aspect=val('公式画像比率'),pv=videoId(val('公式PV'));
  works.push(parseWork({id:numericKey(key),key,title,season:val('放送時期'),type:val('種別'),status,air:val('放送開始（JST）'),dmm,link:val('DMM公式リンク'),other:val('その他の配信先'),genre:val('ジャンル'),editionUrls,alternateUrl:val('別版URL'),tags:val('タグ')||val('tags'),official:val('作品公式'),updated:val('確認日'),pv,image:val('公式画像URL'),imageSource:val('公式画像出典'),imageAspect:aspect==='縦'?'portrait':aspect==='横'?'landscape':aspect==='正方形'?'square':aspect}));
 }
 if(!works.length)throw Error('公開作品一覧に作品がありません');
 return works;
}
const allowedDownload=(u:URL)=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^doc-[a-z0-9-]+-sheets\.googleusercontent\.com$/.test(u.hostname)&&u.pathname.startsWith('/export/');
async function downloadCSV(endpoint:string,fetcher:ApiFetcher):Promise<string>{
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000);
 try{
  let requested=endpoint;
  let resp=await fetcher(requested,{method:'GET',credentials:'omit',cache:'no-store',redirect:'manual',headers:{Accept:'text/csv'},signal:ctrl.signal});
  if(resp.redirected||(resp.url&&resp.url!==requested))throw Error('予期しないリダイレクトのため中止しました');
  // Export may redirect to its Google-hosted, one-time download URL. Do not contact other hosts.
  if([301,302,303,307,308].includes(resp.status)){
   const location=resp.headers.get('location');if(!location)throw Error('公開シートに接続できませんでした');
   const dest=new URL(location,requested);if(!allowedDownload(dest))throw Error('公開シートにログイン不要でアクセスできません');
   requested=dest.href;resp=await fetcher(requested,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',signal:ctrl.signal,headers:{Accept:'text/csv'}});
   if(resp.redirected||(resp.url&&resp.url!==requested))throw Error('予期しないリダイレクトのため中止しました');
  }
  if(!resp.ok)throw Error('公開シートの取得に失敗しました（HTTP '+resp.status+'）');
  const contentType=resp.headers.get('content-type')||'';
  if(!/^(?:text\/csv|application\/csv|application\/octet-stream)(?:;|$)/i.test(contentType))throw Error('公開シートがCSVを返しませんでした');
  if(Number(resp.headers.get('content-length'))>MAX_BYTES)throw Error('公開シートのCSVが2MBを超えています');
  if(!resp.body)throw Error('公開シートのCSVを読み込めませんでした');
  const decoder=new TextDecoder('utf-8',{fatal:true}),reader=resp.body.getReader(),chunks:string[]=[];let size=0;
  try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>MAX_BYTES){ctrl.abort();throw Error('公開シートのCSVが2MBを超えています')}chunks.push(decoder.decode(r.value,{stream:true}))}chunks.push(decoder.decode())}finally{reader.releaseLock()}
  return chunks.join('');
 } catch(e){if(e instanceof Error&&e.message.match(/公開シート|CSV|作品|リダイレクト|リンク/))throw e;throw Error('公開シートの取得に失敗しました。接続先と公開設定を確認してください')}finally{clearTimeout(timer)}
}
export const ANICHAN_SOURCE={id:'1hr5WLBLNkwr9hEfc3pSaU3715P979rb25ZrN57iImKo',gid:'1506169745'};
const EDITION_GID='681920271';
export function isAniChanCatalog(source:SheetSource){
 return source.id===ANICHAN_SOURCE.id && (source.gid===ANICHAN_SOURCE.gid||source.gid==='0');
}

export function joinEditionSheet(works:Work[],csv:string):Work[]{
 const rows=parseCSV(csv);
 const head=rows.shift()?.map(v=>v.trim())??[];
 const keyIndex=head.indexOf('作品ID'),urlIndex=head.indexOf('配信版URL');
 if(keyIndex<0||urlIndex<0||new Set(head).size!==head.length)throw Error('配信版一覧の見出しが一致しません');
 const links=new Map<string,Record<string,string>>();
 for(const row of rows){
  const id=row[keyIndex]?.trim();
  if(!id||links.has(id))throw Error('配信版一覧の作品IDが空欄または重複しています');
  const urls:Record<string,string>={};
  readEditionUrls(row[urlIndex]??'',urls);
  links.set(id,urls);
 }
 return works.map(work=>{
  const extra=links.get(work.key);
  return extra?parseWork({...work,editionUrls:{...work.editionUrls,...extra}}):work;
 });
}

export async function getPublicCatalog(source:SheetSource,fetcher:ApiFetcher=fetch,onEditionError?:()=>void):Promise<Work[]>{
 const works=parsePublicCatalog(await downloadCSV(sheetURL(source),fetcher));
 if(!isAniChanCatalog(source))return works;
 try{
  const endpoint=sheetURL({...source,gid:EDITION_GID})+'&headers=1';
  return joinEditionSheet(works,await downloadCSV(endpoint,fetcher));
 }catch{
  onEditionError?.();
  return works;
 }
}
export function mergePublicCatalog(snapshot:Snapshot,works:Work[]):Snapshot{
 const merged=mergeCatalog(snapshot,works);
 if(JSON.stringify(merged).length>1_000_000)throw Error('保存する作品一覧が上限を超えています');
 // Avoid re-rendering and rewriting the snapshot when the feed is unchanged.
 if(JSON.stringify(merged.works)===JSON.stringify(snapshot.works))return snapshot;
 return merged;
}
