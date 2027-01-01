import type {Work} from './model.ts';

const fold=(v:string)=>v.normalize('NFKC').toLowerCase();
export type SearchFilter={query?:string;genre?:string;platform?:string;fee?:string;season?:string};
type SearchRow={work:Work;text:string;other:string;dmm:boolean;tags:string[]};
export function genreTags(genre:string):string[]{
 const tags=new Set<string>();
 for(const raw of genre.split(/[・／/,、|]+/)){const t=raw.trim().normalize('NFKC');if(!t)continue;if(t==='異世界転生'){tags.add('異世界');tags.add('転生')}else if(t==='異世界召喚'){tags.add('異世界');tags.add('召喚')}else if(t==='迷宮攻略'||t==='ダンジョン攻略'){tags.add('ダンジョン')}else tags.add(t);}
 return [...tags];
}
export type SearchIndex={rows:SearchRow[];grams:Map<string,Uint16Array>;genres:Map<string,Uint16Array>;fees:Map<string,Uint16Array>;seasons:Map<string,Uint16Array>;dmm:Uint16Array;indexed:boolean};
const MIN_GRAM_INDEX=128;
function add(m:Map<string,number[]>,k:string,i:number){let a=m.get(k);if(a)a.push(i);else m.set(k,[i])}
function pack(m:Map<string,number[]>){return new Map([...m].map(([k,a])=>[k,Uint16Array.from(a)]))}
const gramsOf=(s:string)=>{const set=new Set<string>();for(let i=0;i+1<s.length;i++)set.add(s.slice(i,i+2));return set};
export function buildSearchIndex(works:readonly Work[]):SearchIndex{
 const rows:SearchRow[]=[],grams=new Map<string,number[]>(),genres=new Map<string,number[]>(),fees=new Map<string,number[]>(),seasons=new Map<string,number[]>(),dmm:number[]=[];
 // The portable model limits the catalog to 3,000 records. Uint16 postings are compact.
 const indexed=works.length>=MIN_GRAM_INDEX&&works.length<=65535;
 for(let i=0;i<works.length;i++){
  const work=works[i],text=fold([work.title,work.genre,work.type,work.season,work.other,work.dmm].join(' ')),hasDmm=!!work.link&&!['他社独占','未発表'].includes(work.status);
  const tags=genreTags(work.genre);
  rows.push({work,text,other:work.other.toLowerCase(),dmm:hasDmm,tags});
  if(indexed){
   for(const gram of gramsOf(text))add(grams,gram,i);
   for(const tag of tags)add(genres,tag,i);add(fees,work.status,i);add(seasons,work.season,i);
   if(hasDmm)dmm.push(i);
  }
 }
 return {rows,grams:pack(grams),genres:pack(genres),fees:pack(fees),seasons:pack(seasons),dmm:Uint16Array.from(dmm),indexed};
}
const absent=new Uint16Array(0);
function contains(a:Uint16Array,n:number){let low=0,high=a.length-1;while(low<=high){const mid=(low+high)>>>1,k=a[mid];if(k===n)return true;if(k<n)low=mid+1;else high=mid-1}return false}
export function searchWorks(index:SearchIndex,{query='',genre='',platform='',fee='',season=''}:SearchFilter={}):Work[]{
 const tokens=fold(query).trim().split(/\s+/).filter(Boolean),others=platform.toLowerCase(),requestedGenres=genreTags(genre),candidates:Uint16Array[]=[];
 if(index.indexed){
  for(const tag of requestedGenres)candidates.push(index.genres.get(tag)??absent);
  if(fee)candidates.push(index.fees.get(fee)??absent);
  if(season)candidates.push(index.seasons.get(season)??absent);
  if(platform==='DMM TV')candidates.push(index.dmm);
  for(const token of tokens)for(const gram of gramsOf(token))candidates.push(index.grams.get(gram)??absent);
 }
 candidates.sort((a,b)=>a.length-b.length);
 if(candidates[0]?.length===0)return [];
 const matches=(r:SearchRow)=> requestedGenres.every(tag=>r.tags.includes(tag))&&(!fee||r.work.status===fee)&&(!season||r.work.season===season)&&(!platform||(platform==='DMM TV'?r.dmm:r.other.includes(others)))&&tokens.every(t=>r.text.includes(t));
 if(!candidates.length)return index.rows.filter(matches).map(r=>r.work);
 const [smallest,...rest]=candidates,result:Work[]=[];
 for(const i of smallest){if(rest.every(a=>contains(a,i))&&matches(index.rows[i]))result.push(index.rows[i].work)}
 return result;
}
