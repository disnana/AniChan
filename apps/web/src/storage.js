'use strict';
/* Data-only validation. No imported code, provider cookies, auth headers or credentials are accepted. */
(() => {
  const MAX_BYTES=1_000_000, MAX_WORKS=3000, MAX_HISTORY=8000, MAX_CATEGORIES=200, MAX_ACTIONS=100;
  const providers=['DMM TV','ABEMA','Prime Video','manual'];
  const reminders=['通知なし','1週間前','前日','配信開始'];
  const fields={title:300,season:40,type:80,status:80,air:300,dmm:800,link:2048,other:1000,genre:300,official:2048,updated:80};
  const blank=()=>({favorites:[],categories:[],assignments:Object.create(null),reminders:Object.create(null),history:[]});
  const fail=m=>{throw new Error(m)};
  const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const str=(x,max,label,optional=false)=>{
    if(optional && (x===null||x===undefined||x===''))return '';
    if(typeof x!=='string'||(!optional&&!x.trim())||x.length>max||/[\u0000-\u001f\u007f]/.test(x))fail(label+' の形式が正しくありません');
    return x.trim();
  };
  const key=x=>{const s=str(x,120,'作品ID');if(!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(s)||['__proto__','prototype','constructor'].includes(s))fail('作品IDの形式が正しくありません');return s};
  const list=(x,max,label)=>{if(!Array.isArray(x)||x.length>max)fail(label+' は'+max+'件以内で指定してください');return x};
  const unique=xs=>[...new Set(xs)];
  function https(s,label,dmm=false){
    if(!s)return '';
    let u;try{u=new URL(s)}catch{fail(label+' はHTTPSのURLを指定してください')}
    if(u.protocol!=='https:'||u.username||u.password||dmm&&u.hostname!=='tv.dmm.com')fail(label+' は許可されたHTTPSのURLを指定してください');
    return u.href;
  }
  function work(w,i){
    if(!record(w))fail('作品データの形式が正しくありません');
    const out={id:i+1,key:key(w.key)};
    for(const [f,max] of Object.entries(fields))out[f]=str(w[f],max,f,f!=='title');
    out.link=https(out.link,'DMM TVリンク');
    out.official=https(out.official,'公式リンク');
    if(w.image){const image=https(w.image,'公式画像URL'),u=new URL(image),h=u.hostname.toLowerCase();if(!h.includes('.')||h.endsWith('.local')||h.endsWith('.internal')||h.endsWith('.localhost')||/^\d+(?:\.\d+)*$/.test(h)||h.includes(':')||u.port)fail('画像URLは公開HTTPSのみです');out.image=image;if(w.imageSource)out.imageSource=https(w.imageSource,'画像出典');if(['portrait','landscape','square'].includes(w.imageAspect))out.imageAspect=w.imageAspect;}
    if(w.pv!=null&&w.pv!==''){
      if(typeof w.pv!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(w.pv))fail('YouTube動画IDの形式が正しくありません');
      out.pv=w.pv;
    }
    return out;
  }
  function works(xs){const a=list(xs,MAX_WORKS,'作品').map(work);if(new Set(a.map(x=>x.key)).size!==a.length)fail('作品IDが重複しています');return a}
  function historyEntry(x){
    if(!record(x))fail('視聴履歴の形式が正しくありません');
    const h={title:str(x.title,300,'作品名'),provider:str(x.provider,30,'配信先')};
    if(!providers.includes(h.provider))fail('配信先が未対応です');
    if(x.workKey!==undefined&&x.workKey!=='')h.workKey=key(x.workKey);
    const e=str(x.episode,100,'話数',true);if(e)h.episode=e;
    const dt=str(x.viewedAt,64,'視聴日時',true);
    if(dt)h.viewedAt=dt;
    return h;
  }
  const norm=x=>x.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
  const histKey=h=>JSON.stringify([h.provider,h.workKey||h.title.normalize('NFKC').toLowerCase(),h.episode||'',h.viewedAt||'']);
  function mergeHistory(a,b){
    const map=new Map(); for(const h of [...a,...b]){
      const k=histKey(h);
      if(!map.has(k))map.set(k,h);
    }
    if(map.size>MAX_HISTORY)fail('視聴履歴の上限は'+MAX_HISTORY+'件です');
    return [...map.values()];
  }
  function collection(x){
    if(!record(x))fail('コレクションの形式が正しくありません');
    const out=blank();
    out.favorites=unique(list(x.favorites??[],MAX_WORKS,'お気に入り').map(key));
    out.categories=unique(list(x.categories??[],MAX_CATEGORIES,'カテゴリ').map(c=>str(c,40,'カテゴリ名')));
    for(const [name,value] of [['assignments',x.assignments??{}],['reminders',x.reminders??{}]]){
      if(!record(value)||Object.keys(value).length>MAX_WORKS)fail(name+' の形式が正しくありません');
      for(const [k,v] of Object.entries(value)){
        if(name==='assignments'){
          const cats=unique(list(v,MAX_CATEGORIES,'割り当て').map(c=>str(c,40,'カテゴリ名')));
          if(cats.some(c=>!out.categories.includes(c)))fail('未登録のカテゴリが指定されています');
          out.assignments[key(k)]=cats;
        }else{
          if(!reminders.includes(v))fail('通知希望の値が正しくありません');
          out.reminders[key(k)]=v;
        }
      }
    }
    out.history=mergeHistory([],list(x.history??[],MAX_HISTORY,'視聴履歴').map(historyEntry));
    return out;
  }
  function mergeWorks(a,b){const map=new Map(a.map(x=>[x.key,x]));for(const x of b)map.set(x.key,x);return works([...map.values()])}
  function mergeCollection(a,b){
    return collection({favorites:unique([...a.favorites,...b.favorites]),categories:unique([...a.categories,...b.categories]),
      assignments:Object.fromEntries(unique([...Object.keys(a.assignments),...Object.keys(b.assignments)]).map(k=>[k,unique([...(a.assignments[k]||[]),...(b.assignments[k]||[])])])),
      reminders:{...a.reminders,...b.reminders},history:mergeHistory(a.history,b.history)});
  }
  function parse(raw,catalog){
    if(typeof raw!=='string'||raw.length>MAX_BYTES)fail('1MB以内のJSONを指定してください');
    let x;try{x=JSON.parse(raw)}catch{fail('JSONの形式が正しくありません')}
    if(!record(x)||x.version!==1)fail('version: 1 のデータを指定してください');
    if(x.actions!==undefined){
      if(x.works!==undefined||x.collection!==undefined)fail('バックアップとAI操作は別々に取り込んでください');
      const map=new Map(catalog.map(w=>[w.key,w]));
      const actions=list(x.actions,MAX_ACTIONS,'AI操作').map(a=>{
        if(!record(a))fail('操作の形式が正しくありません');
        const id=key(a.id);if(!map.has(id))fail('未登録の作品IDです: '+id);
        if(a.op==='favorite'&&typeof a.value==='boolean')return {op:a.op,id,value:a.value};
        if(a.op==='category')return {op:a.op,id,category:str(a.category,40,'カテゴリ名')};
        fail('未対応の操作です。favorite / category のみ');
      });
      return {kind:'actions',actions};
    }
    if(x.works===undefined&&x.collection===undefined&&x.history===undefined)fail('作品、コレクション、視聴履歴がありません');
    return {kind:'data',works:x.works===undefined?[]:works(x.works),collection:x.collection===undefined?blank():collection(x.collection),
      extraHistory:x.history===undefined?[]:list(x.history,MAX_HISTORY,'視聴履歴').map(historyEntry)};
  }
  function apply(parsed,currentWorks,currentCollection){
    const w=parsed.kind==='data'?mergeWorks(currentWorks,parsed.works):works(currentWorks);
    const c=parsed.kind==='data'?mergeCollection(currentCollection,parsed.collection):collection(currentCollection);
    if(parsed.kind==='data')c.history=mergeHistory(c.history,parsed.extraHistory);
    else for(const a of parsed.actions){
      if(a.op==='favorite')c.favorites=a.value?unique([...c.favorites,a.id]):c.favorites.filter(k=>k!==a.id);
      else{c.categories=unique([...c.categories,a.category]);c.assignments[a.id]=unique([...(c.assignments[a.id]||[]),a.category])}
    }
    return {works:w,collection:collection(c)};
  }
  function textHistory(raw,provider,catalog){
    if(typeof raw!=='string'||raw.length>MAX_BYTES)fail('1MB以内の視聴履歴を指定してください');
    if(!providers.includes(provider))fail('配信先を選択してください');
    const map=new Map(catalog.map(w=>[norm(w.title),w.key]));
    return mergeHistory([],list(raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),MAX_HISTORY,'視聴履歴').map(title=>historyEntry({title,provider,workKey:map.get(norm(title))})));
  }
  globalThis.AniStorage={blank,works,collection,mergeWorks,mergeCollection,mergeHistory,parse,apply,textHistory,MAX_BYTES};
})();
