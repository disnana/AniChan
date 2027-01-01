// Shared v1 wire format, no storage, network or browser dependencies.
export const SCHEMA_VERSION = 1;
export const LIMITS = Object.freeze({ works: 3000, history: 8000, actions: 100, categories: 200, jsonChars: 1_000_000 });
const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const PV = /^[A-Za-z0-9_-]{11}$/;
const PROVIDERS = new Set(["DMM TV", "ABEMA", "Prime Video", "manual"]);
const REMINDERS = new Set(["通知なし", "1週間前", "前日", "配信開始"]);
const isRecord = x => !!x && typeof x === "object" && !Array.isArray(x);
const fail = message => { throw new TypeError(message); };
function string(x, field, max=500, optional=false) {
  if (x == null && optional) return "";
  if (typeof x !== "string" || x.length > max || (!optional && !x.trim())) fail(field + " is invalid");
  return x.trim();
}
function key(x) {
  if (typeof x !== "string" || !KEY.test(x) || ["__proto__", "constructor", "prototype"].includes(x)) fail("Invalid work key");
  return x;
}
function url(x) {
  if (x === "" || x == null) return "";
  const value=string(x,"URL",2048);
  let u; try{u=new URL(value)}catch {fail("Invalid URL")}
  if(u.protocol!=="https:" || u.username || u.password) fail("HTTPS URL required");
  return u.href;
}
function artworkUrl(x) {
 const safe=url(x);if(!safe)return '';
 const u=new URL(safe),h=u.hostname.toLowerCase();
 if(!h.includes('.')||h.endsWith('.local')||h.endsWith('.internal')||h.endsWith('.localhost')||/^\d+(?:\.\d+)*$/.test(h)||h.includes(':')||u.port)fail('Public HTTPS artwork URL required');
 return safe;
}
function arr(x, name, max) {
  if(!Array.isArray(x)||x.length>max) fail(name+" must be a bounded array");
  return x;
}
export function normalizeCatalog(items) {
  const keys=new Set();
  return arr(items,"works",LIMITS.works).map((x,i)=>{
    if(!isRecord(x)) fail("Invalid work");
    const k=key(x.key); if(keys.has(k)) fail("Duplicate work key: "+k); keys.add(k);
    const pv=string(x.pv,"pv",11,true); if(pv&&!PV.test(pv)) fail("Invalid YouTube ID");
    const image=artworkUrl(x.image),imageSource=url(x.imageSource),imageAspect=["portrait","landscape","square"].includes(x.imageAspect)?x.imageAspect:null;
    return {id:i+1,key:k,title:string(x.title,"title",300),season:string(x.season,"season",40,true),type:string(x.type,"type",80,true),status:string(x.status,"status",80,true),air:string(x.air,"air",300,true),dmm:string(x.dmm,"dmm",800,true),link:url(x.link),other:string(x.other,"other",1000,true),genre:string(x.genre,"genre",300,true),official:url(x.official),updated:string(x.updated,"updated",80,true),...(pv?{pv}:{}),...(image?{image,...(imageSource?{imageSource}:{}),...(imageAspect?{imageAspect}:{})}:{})};
  });
}
export function normalizeHistory(items) {
  return arr(items,"history",LIMITS.history).map(x=>{
    if(!isRecord(x)||!PROVIDERS.has(x.provider)) fail("Invalid viewing provider");
    return { ...(x.workKey?{workKey:key(x.workKey)}:{}),title:string(x.title,"title",300),provider:x.provider,...(x.episode?{episode:string(x.episode,"episode",100)}:{}),...(x.viewedAt?{viewedAt:string(x.viewedAt,"viewedAt",64)}:{}) };
  });
}
const historyKey = h => JSON.stringify([h.provider,h.workKey??h.title.normalize("NFKC").toLowerCase(),h.episode??"",h.viewedAt??""]);
export function mergeHistory(a,b) {
  const unique=new Map();
  for(const row of [...normalizeHistory(a),...normalizeHistory(b)]) {
    const k=historyKey(row); if(!unique.has(k)) unique.set(k,row);
    if(unique.size>LIMITS.history) fail("Too many history records");
  }
  return [...unique.values()];
}
export function normalizeCollection(x={}) {
  if(!isRecord(x)) fail("Invalid collection");
  const categories=[...new Set(arr(x.categories??[],"categories",LIMITS.categories).map(c=>string(c,"category",40)))];
  const favorites=[...new Set(arr(x.favorites??[],"favorites",LIMITS.works).map(key))];
  const assignments=Object.create(null), reminders=Object.create(null);
  if(!isRecord(x.assignments??{})||!isRecord(x.reminders??{})) fail("Invalid map");
  const pairs=Object.entries(x.assignments??{}), choices=Object.entries(x.reminders??{});
  if(pairs.length>LIMITS.works||choices.length>LIMITS.works) fail("Too many selections");
  for(const [k,v] of pairs) {
    key(k); const tags=[...new Set(arr(v,"assignments",LIMITS.categories).map(c=>string(c,"category",40)))];
    if(tags.some(c=>!categories.includes(c))) fail("Unknown category");
    assignments[k]=tags;
  }
  for(const [k,v] of choices) {key(k);if(!REMINDERS.has(v)) fail("Invalid reminder");reminders[k]=v}
  return {favorites,categories,assignments,reminders,history:mergeHistory([],x.history??[])};
}
export function parseBackup(text) {
  if(typeof text!=="string"||text.length>LIMITS.jsonChars) fail("Invalid backup size");
  const x=JSON.parse(text); if(!isRecord(x)||x.version!==SCHEMA_VERSION) fail("Unsupported backup version");
  const result={version:1};
  if(x.works!==undefined) result.works=normalizeCatalog(x.works);
  if(x.collection!==undefined) result.collection=normalizeCollection(x.collection);
  if(!result.works&&!result.collection) fail("Backup has no data");
  return result;
}
export function parseActions(text,workKeys) {
  if(typeof text!=="string"||text.length>LIMITS.jsonChars) fail("Invalid import size");
  const x=JSON.parse(text); if(!isRecord(x)||x.version!==SCHEMA_VERSION) fail("Unsupported operation version");
  const keys=new Set(workKeys.map(key));
  return arr(x.actions,"actions",LIMITS.actions).map(a=>{
    if(!isRecord(a)||!keys.has(key(a.id))) fail("Unknown work");
    if(a.op==="favorite"&&typeof a.value==="boolean") return {op:a.op,id:a.id,value:a.value};
    if(a.op==="category") return {op:a.op,id:a.id,category:string(a.category,"category",40)};
    fail("Unsupported operation");
  });
}
// Only call after UI previews the operation and the user confirms.
export function applyActions(collection,actions) {
  const result=normalizeCollection(collection);
  for(const a of arr(actions,"actions",LIMITS.actions)) {
    const id=key(a.id);
    if(a.op==="favorite"&&typeof a.value==="boolean") {
      result.favorites=result.favorites.filter(v=>v!==id);
      if(a.value) result.favorites.push(id);
    } else if(a.op==="category") {
      const cat=string(a.category,"category",40);
      if(!result.categories.includes(cat)) result.categories.push(cat);
      result.assignments[id]=[...new Set([...(result.assignments[id]??[]),cat])];
    } else fail("Unsupported operation");
  }
  return normalizeCollection(result);
}
