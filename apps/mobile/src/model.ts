export interface Work {
  id: number; key: string; title: string; season: string; type: string; status: string;
  air: string; dmm: string; link: string; other: string; genre: string; tags?: string; editionRows?:Work[]; editionUrls?:Record<string,string>; broadcastUrl?:string; alternateUrl?:string; official: string;
  updated: string; pv?: string; image?:string; imageSource?:string; imageAspect?:'portrait'|'landscape'|'square';
}
export const providers = ['DMM TV','ABEMA','Prime Video','manual'] as const;
export type Provider = typeof providers[number];
export const reminderChoices=['通知なし','1週間前','前日','配信開始'] as const;
export interface HistoryEntry { workKey?: string; title: string; provider: Provider; episode?: string; viewedAt?: string }
export interface Collection {
  favorites: string[]; categories: string[]; assignments: Record<string,string[]>;
  reminders: Record<string, string>; history: HistoryEntry[];
}
export interface Snapshot { version:1; works:Work[]; collection:Collection }
export type Action =
  | {op:'favorite';id:string;value:boolean}
  | {op:'category';id:string;category:string};
export const empty = ():Collection => ({favorites:[],categories:[],assignments:{},reminders:{},history:[]});
export const initialSnapshot = (works:Work[]):Snapshot => ({version:1,works,collection:empty()});

const MAX_CHARS = 1_000_000;
const MAX_RECORDS = 3000;
const MAX_HISTORY = 8000;
const MAX_ACTIONS = 100;
const badKeys = new Set(['__proto__','prototype','constructor']);
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x==='object' && !Array.isArray(x);
const safeKey=(x:unknown): x is string => typeof x==='string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(x) && !badKeys.has(x);
export function safeUrl(value:unknown): string {
  if (typeof value !== 'string' || !value || value.length>2048) return '';
  try {
    const u=new URL(value);
    return u.protocol==='https:' && !u.username && !u.password ? u.href : '';
  } catch {return '';}
}
const txt=(v:unknown,max=1000): string => typeof v==='string' ? v.trim().slice(0,max) : '';
const arr=(v:unknown, max=MAX_RECORDS):unknown[]=> {
  if (!Array.isArray(v)||v.length>max) throw Error('配列の形式または件数が不正です');
  return v;
};
const obj=(v:unknown):Record<string,unknown>=>{if(!isObj(v))throw Error('JSONオブジェクトが必要です');return v};
const unique=<T>(v:T[])=>[...new Set(v)];
const categoryName=(v:unknown)=> {
  if(typeof v!=='string'||!v.trim()||v.trim().length>40||badKeys.has(v.trim()))throw Error('カテゴリ名は1〜40文字です');
  return v.trim();
};
const key=(v:unknown)=> {if(!safeKey(v))throw Error('作品IDが不正です');return v};
export function parseWork(x:unknown):Work {
  const o=obj(x), k=key(o.key), title=txt(o.title,500);
  if(!title||!Number.isSafeInteger(o.id)||Number(o.id)<0)throw Error('作品のIDまたはタイトルが不正です');
  const link=safeUrl(o.link), official=safeUrl(o.official), image=safeArtworkUrl(o.image), imageSource=safeUrl(o.imageSource);
  if ((o.link&&!link)||(o.official&&!official)||(o.image&&!image)||(o.imageSource&&!imageSource))throw Error('リンクは認証情報を含まないHTTPS URLのみです');
  const editionUrls:Record<string,string>={};
  for(const [name,value] of Object.entries(obj(o.editionUrls??{}))){
    const url=safeUrl(value);
    if(!/^[^：:\n]{1,40}版$/.test(name)||!url)throw Error('配信版の名前またはHTTPSリンクが不正です');
    editionUrls[name]=url;
  }
  const broadcastUrl=safeUrl(o.broadcastUrl), alternateUrl=safeUrl(o.alternateUrl);
  if((o.broadcastUrl&&!broadcastUrl)||(o.alternateUrl&&!alternateUrl))throw Error('版別リンクにはHTTPS URLを使用してください');
  const tags=txt(Array.isArray(o.tags)?o.tags.map(t=>txt(t,500)).filter(Boolean).join('・'):o.tags,500);
  return {...(Object.keys(editionUrls).length?{editionUrls}:{}),...(broadcastUrl?{broadcastUrl}:{}),...(alternateUrl?{alternateUrl}:{}),...(tags?{tags}:{}),id:Number(o.id),key:k,title,season:txt(o.season,80),type:txt(o.type,100),status:txt(o.status,100),air:txt(o.air),
    dmm:txt(o.dmm,2000),link,other:txt(o.other,2000),genre:txt(o.genre,500),official,updated:txt(o.updated,80),
    ...((typeof o.pv==='string'&&/^[\w-]{11}$/.test(o.pv))?{pv:o.pv}:{}),...(image?{image,...(imageSource?{imageSource}:{}),...(['portrait','landscape','square'].includes(String(o.imageAspect))?{imageAspect:o.imageAspect as Work['imageAspect']}: {})}: {})};
}
export function parseHistory(x:unknown):HistoryEntry {
  const o=obj(x), title=txt(o.title,300), provider=o.provider;
  if(!title||typeof provider!=='string'||!providers.includes(provider as Provider))throw Error('視聴履歴のタイトル・配信元が不正です');
  const viewedAt=txt(o.viewedAt,64), episode=txt(o.episode,100);
  return {title,provider:provider as Provider,...(o.workKey!==undefined?{workKey:key(o.workKey)}:{}),...(episode?{episode}:{}),...(viewedAt?{viewedAt}:{})};
}
function normalizeCollection(x:unknown):Collection {
  const o=obj(x);
  const favorites=unique(arr(o.favorites??[]).map(key));
  const categories=unique(arr(o.categories??[],200).map(categoryName));
  const assignments:Record<string,string[]>={};
  for(const [k,v] of Object.entries(obj(o.assignments??{}))){
    if(Object.keys(assignments).length>=MAX_RECORDS)throw Error('分類件数が多すぎます');
    assignments[key(k)]=unique(arr(v,200).map(categoryName)).filter(c=>categories.includes(c));
  }
  const reminders:Record<string,string>={};
  for(const [k,v] of Object.entries(obj(o.reminders??{}))){
    if(Object.keys(reminders).length>=MAX_RECORDS)throw Error('通知希望件数が多すぎます');
    reminders[key(k)]=txt(v,80);
  }
  const history=arr(o.history??[],MAX_HISTORY).map(parseHistory);
  return {favorites,categories,assignments,reminders,history:mergeHistory([],history)};
}
function readJson(input:string):unknown {
  if(input.length>MAX_CHARS)throw Error('ファイルが大きすぎます（100万文字まで）');
  try{return JSON.parse(input)}catch{throw Error('JSON形式を確認してください')}
}
export function parseBackup(input:string):Snapshot {
  const o=obj(readJson(input));
  if(o.version!==1)throw Error('version: 1 のバックアップが必要です');
  const works=arr(o.works??[]).map(parseWork);
  if(new Set(works.map(w=>w.key)).size!==works.length)throw Error('作品IDに重複があります');
  return {version:1,works,collection:normalizeCollection(o.collection??{})};
}
export function mergeHistory(a:HistoryEntry[], b:HistoryEntry[]):HistoryEntry[] {
  const m=new Map<string,HistoryEntry>();
  for (const h of [...a,...b]) {
    const id=JSON.stringify([h.provider,h.workKey||h.title.trim().normalize('NFKC').toLowerCase(),h.episode||'',h.viewedAt||'']);
    m.set(id,h);
  }
  if (m.size>MAX_HISTORY) throw Error('視聴履歴の上限を超えます（8000件）');
  return [...m.values()];
}
export function mergeBackup(current:Snapshot, other:Snapshot):Snapshot {
  const works=new Map(current.works.map(w=>[w.key,w])); for(const w of other.works) works.set(w.key,w);
  if(works.size>MAX_RECORDS)throw Error('作品上限を超えます（3000件）');
  const a=current.collection,b=other.collection;
  const categories=unique([...a.categories,...b.categories]); if(categories.length>200)throw Error('カテゴリ上限を超えます（200件）');
  const assignments:Record<string,string[]>={};
  for(const k of unique([...Object.keys(a.assignments),...Object.keys(b.assignments)])) assignments[k]=unique([...(a.assignments[k]||[]),...(b.assignments[k]||[])]);
  return {version:1,works:[...works.values()],collection:{favorites:unique([...a.favorites,...b.favorites]),categories,assignments,reminders:{...a.reminders,...b.reminders},history:mergeHistory(a.history,b.history)}};
}
export function parseHistoryInput(input:string,provider:Provider):HistoryEntry[]{
  if(input.length>MAX_CHARS)throw Error('履歴の入力が大きすぎます');
  if(input.trim().startsWith('[')||input.trim().startsWith('{')){
    const o=readJson(input);
    const entries=Array.isArray(o)?o:obj(o).history;
    return arr(entries,MAX_HISTORY).map(x=>parseHistory({...obj(x),provider:obj(x).provider??provider}));
  }
  const lines=input.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(lines.length>MAX_HISTORY)throw Error('視聴履歴の上限を超えます');
  if(!lines.length)throw Error('作品タイトルを入力してください');
  return lines.map(title=>parseHistory({title,provider}));
}
export function parseActions(input:string, works:Work[]):Action[] {
  const o=obj(readJson(input)); if(o.version!==1)throw Error('version: 1 を指定してください');
  const known=new Set(works.map(w=>w.key));
  const actions=arr(o.actions,MAX_ACTIONS).map(v=>{
    const a=obj(v), id=key(a.id); if(!known.has(id))throw Error('未知の作品ID: '+id);
    if(a.op==='favorite'&&typeof a.value==='boolean')return {op:'favorite',id,value:a.value} as Action;
    if(a.op==='category')return {op:'category',id,category:categoryName(a.category)} as Action;
    throw Error('未対応の操作です。favorite と category のみ利用できます');
  });
  if(!actions.length)throw Error('操作がありません');
  return actions;
}
export function setFavorite(c:Collection,id:string,v:boolean):Collection {
  return {...c,favorites:v?unique([...c.favorites,id]):c.favorites.filter(x=>x!==id)};
}
export function addCategory(c:Collection,name:string):Collection {
  const n=categoryName(name);
  if(c.categories.includes(n))return c;
  if(c.categories.length>=200)throw Error('カテゴリ上限に達しました（200件）');
  return {...c,categories:[...c.categories,n]};
}
export function toggleCategory(c:Collection,id:string,name:string):Collection {
  const next=addCategory(c,name), prev=next.assignments[id]||[];
  return {...next,assignments:{...next.assignments,[id]:prev.includes(name)?prev.filter(s=>s!==name):[...prev,name]}};
}
export function applyActions(c:Collection, actions:Action[]):Collection {
  return actions.reduce((s,a)=>a.op==='favorite'?setFavorite(s,a.id,a.value):
    (s.assignments[a.id]||[]).includes(a.category)?s:toggleCategory(s,a.id,a.category),c);
}
export function matchWork(w:Work, query:string, season:string, platform:string, fee:string):boolean {
  if(season&&w.season!==season)return false;
  if(platform==='DMM TV'&&(!w.link||['他社独占','未発表'].includes(w.status)))return false;
  if(platform&&platform!=='DMM TV'&&!w.other.toLowerCase().includes(platform.toLowerCase()))return false;
  if(fee&&w.status!==fee)return false;
  const fold=(v:string)=>v.normalize('NFKC').toLowerCase();
  return fold(query).trim().split(/\s+/).every(t=>fold([w.title,w.genre,w.type,w.season,w.other,w.dmm].join(' ')).includes(t));
}
export function safeArtworkUrl(value:unknown):string {
 const safe=safeUrl(value);if(!safe)return '';
 const u=new URL(safe),h=u.hostname.toLowerCase();
 if(!h.includes('.')||h.endsWith('.local')||h.endsWith('.internal')||h.endsWith('.localhost')||/^\d+(?:\.\d+)*$/.test(h)||h.includes(':')||u.port)return '';
 return safe;
}
export const thumbnail=(pv?:string)=>pv&&/^[\w-]{11}$/.test(pv)?'https://i.ytimg.com/vi/'+pv+'/mqdefault.jpg':'';
export const workImage=(work:Work)=>safeArtworkUrl(work.image)||thumbnail(work.pv);
