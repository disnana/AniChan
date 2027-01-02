import type {Work,Snapshot,Collection} from './model.ts';

export type Edition = {label:string; broadcast:boolean; services:string[]; url?:string};
const broadcast = /^(オンエア|健全|通常|TV放送|放送|地上波)版$/;
const labels = /オンエア版|健全版|通常版|TV放送版|地上波版|放送版|完全デレギュラ版|デレギュラ版|限界突破版|ギリ見せ版|プレミアム版|規制解除版|無修正版|完全版/g;
const suffix=new RegExp('(?:[【（(「 ]+)('+labels.source+')[】）)」]*$');
const baseTitle=(w:Work)=>w.title.replace(suffix,'').trim()||w.title;

export function editions(work:Work,preferBroadcast=true):Edition[]{
  const byName=new Map<string,Edition>();
  function add(label:string,service?:string,url?:string){
    const item=byName.get(label)??{label,broadcast:broadcast.test(label),services:[] as string[]};
    if(service&&!item.services.includes(service))item.services.push(service);
    if(url)item.url=url;
    byName.set(label,item);
  }
  for(const row of work.editionRows??[work]){
    const schedule=row.dmm.split(/(?:^|\n)配信版[：:]/)[0];
    const primary=schedule.match(/DMM\s*(?:TV)?\s*【([^】]+版)】/)?.[1]??row.title.match(suffix)?.[1];
    const direct=row.link&&!/^https:\/\/tv\.dmm\.com\/(?:vod\/?)?$/.test(row.link);
    if(primary)add(primary,'DMM TV',direct?row.link:undefined);
    for(const name of schedule.match(labels)??[])add(name,'DMM TV');
    // The list of available cuts does not imply DMM carries every one.
    for(const line of row.dmm.matchAll(/(?:^|\n)配信版[：:]([^\n]+)/g)){
      for(const name of line[1].split(/[・、／,|]/).map(x=>x.trim())){
        if(/^[^：:]{1,40}版$/.test(name))add(name);
      }
    }
    for(const part of row.other.split(/(?:／|\n)(?=[^／｜\n：:]{1,35}[：:])/)){
      const service=part.match(/^([^：:｜／\n]{1,35})[：:]/)?.[1].trim();
      for(const name of part.match(labels)??[])add(name,service?.endsWith('版')?undefined:service);
    }
    for(const [name,url] of Object.entries(row.editionUrls??{}))add(name,undefined,url);
  }
  function attach(url:string|undefined,isBroadcast:boolean,fallback:string){
    if(!url)return;
    const matching=[...byName.values()].filter(item=>item.broadcast===isBroadcast);
    if(matching.length===1)add(matching[0].label,undefined,url);
    else if(!matching.length)add(fallback,undefined,url);
  }
  attach(work.broadcastUrl,true,'オンエア版');
  attach(work.alternateUrl,false,'別版');
  const rank=(item:Edition)=>(item.broadcast===preferBroadcast?0:10)+(item.label==='通常版'?0:item.url?1:2);
  return [...byName.values()].sort((a,b)=>rank(a)-rank(b));
}

// The raw snapshot retains every source row for refresh and backup.
export function groupEditions(snapshot:Snapshot):Snapshot{
  const groups=new Map<string,Work[]>();
  for(const w of snapshot.works){
    const id=JSON.stringify([baseTitle(w),w.season,w.type]).normalize('NFKC').toLowerCase();
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id)!.push(w);
  }
  if(groups.size===snapshot.works.length)return snapshot;
  const aliases=new Map<string,string>();
  const works=Array.from(groups.values(),rows=>{
    if(rows.length===1)return rows[0];
    const first=rows.find(r=>editions(r)[0]?.label==='通常版')??rows.find(r=>editions(r)[0]?.broadcast)??rows[0];
    for(const r of rows)aliases.set(r.key,first.key);
    const combine=(field:'genre'|'tags'|'other')=>[...new Set(rows.map(r=>r[field]).filter(Boolean))].join(field==='other'?'\n':'・');
    return {...first,title:baseTitle(first),genre:combine('genre'),tags:combine('tags'),other:combine('other'),editionRows:rows};
  });
  const key=(id:string)=>aliases.get(id)??id;
  const c=snapshot.collection;
  const assignments:Collection['assignments']={};
  for(const [id,names] of Object.entries(c.assignments)){
    const dest=key(id);
    assignments[dest]=[...new Set([...(Array.isArray(assignments[dest])?assignments[dest]:[]),...names])];
  }
  const collection={...c,assignments,favorites:[...new Set(c.favorites.map(key))],
    reminders:Object.fromEntries(Object.entries(c.reminders).map(([id,v])=>[key(id),v])),
    history:c.history.map(h=>h.workKey?{...h,workKey:key(h.workKey)}:h)};
  return {...snapshot,works,collection};
}
