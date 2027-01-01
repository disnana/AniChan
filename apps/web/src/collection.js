'use strict';
(()=>{
  const el=id=>document.getElementById(id), S=window.AniStorage, STORE='anichan-v1';
  let state=S.blank(),selected='all',pending=null,historyPending=null,filterOpen=false,timer;
  function notify(msg){const e=el('toast');e.textContent=msg;e.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{e.hidden=true},4500)}
  try{
    const raw=localStorage.getItem(STORE);
    if(raw){const stored=S.parse(raw,data);const result=S.apply(stored,data,state);data.splice(0,data.length,...result.works);state=result.collection}
  }catch(e){notify('保存データを読み込めませんでした。バックアップをご確認ください')}
  function commit(next,newWorks=data){
    try{
      const c=S.collection(next),w=S.works(newWorks);
      const raw=JSON.stringify({version:1,works:w,collection:c});
      if(raw.length>S.MAX_BYTES)throw Error('端末内保存の上限を超えています');
      localStorage.setItem(STORE,raw);
      state=c;
      if(newWorks!==data)data.splice(0,data.length,...w);
      return true;
    }catch(e){notify('保存できませんでした：'+e.message);return false}
  }
  function refreshTags(){
    el('categoryTags').innerHTML=state.categories.map((c,i)=>'<button class="tag'+(selected==='cat:'+i?' active':'')+'" data-list="cat:'+i+'">'+esc(c)+'</button>').join('');
    document.querySelectorAll('#collections [data-list]').forEach(b=>{b.classList.toggle('active',b.dataset.list===selected);b.setAttribute('aria-pressed',String(b.dataset.list===selected))});
  }
  function rerender(){refreshTags();render()}
  function getWork(key){return data.find(x=>x.key===key)}
  function platformMatch(x,p){if(!p)return true;if(p==='DMM TV')return !!x.link&&x.status!=='他社独占'&&x.status!=='未発表';return (x.other+' '+x.dmm).toLowerCase().includes(p.toLowerCase())}
  function media(x){
    if(!x.pv||!/^[A-Za-z0-9_-]{11}$/.test(x.pv))return '';
    const id=esc(x.pv);
    return '<div class="detail-media"><div class="pv-stage"><button class="pv-play" data-pv="'+id+'" aria-label="サイト内で公式PVを再生"><img alt="公式PVのサムネイル" src="https://i.ytimg.com/vi/'+id+'/mqdefault.jpg" referrerpolicy="no-referrer"><span class="play-icon">▶</span><span class="play-label">公式PVを見る</span></button></div><div class="media-caption"><span>公式YouTube</span><a href="https://www.youtube.com/watch?v='+id+'" target="_blank" rel="noopener noreferrer">YouTubeで開く</a></div></div>';
  }
  const atlas={
    media,filterOpen:()=>filterOpen,selectedList:()=>selected,historyRows:()=>state.history,
    matches(x,screen){if(screen==='search')return platformMatch(x,el('platform').value);if(screen!=='library')return true;return (selected==='all'&&(state.favorites.includes(x.key)||(state.assignments[x.key]||[]).length>0))||(selected==='favorites'&&state.favorites.includes(x.key))||(selected.startsWith('cat:')&&(state.assignments[x.key]||[]).includes(state.categories[Number(selected.slice(4))]))},
    isFavorite:x=>state.favorites.includes(x.key),
    thumbnail(x){if(x.image)return '<div class="card-visual official-art '+(x.imageAspect==='portrait'?'portrait':'landscape')+'"><img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="公式キービジュアル" src="'+esc(x.image)+'"></div>';if(!x.pv||!/^[A-Za-z0-9_-]{11}$/.test(x.pv))return '';return '<div class="card-visual"><img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="公式PVのサムネイル" src="https://i.ytimg.com/vi/'+esc(x.pv)+'/mqdefault.jpg"><span>公式PV</span></div>'},
    details(x){
      const cats=state.assignments[x.key]||[],fav=state.favorites.includes(x.key);
      return '<div class="detail-item personal-section"><small>マイリスト</small><div class="collection-controls"><button class="secondary" data-fav="'+esc(x.key)+'" aria-pressed="'+fav+'">'+(fav?'♥ お気に入り済み':'♡ お気に入りに追加')+'</button>'+state.categories.map(c=>'<button class="tag'+(cats.includes(c)?' active':'')+'" data-cat="'+esc(c)+'" data-work="'+esc(x.key)+'" aria-pressed="'+cats.includes(c)+'">'+esc(c)+'</button>').join('')+'</div><label class="remind">通知希望（設定のみ）<select data-reminder="'+esc(x.key)+'">'+['通知なし','1週間前','前日','配信開始'].map(v=>'<option'+((state.reminders[x.key]||'通知なし')===v?' selected':'')+'>'+v+'</option>').join('')+'</select></label><p><button class="secondary" data-watch="'+esc(x.key)+'">視聴済みとして記録</button></p></div>'
    },
    removeHistory(i){
      if(!Number.isInteger(i)||i<0||i>=state.history.length)return;
      if(!confirm('「'+state.history[i].title+'」の視聴履歴を削除しますか？'))return;
      if(commit({...state,history:state.history.filter((_,j)=>j!==i)}))rerender();
    }
  };
  window.atlas=atlas;
  function editWork(k){const x=getWork(k);if(x){rerender();const panel=el('detail-content').querySelector('.personal-section');if(panel)panel.outerHTML=atlas.details(x)}}
  el('cards').addEventListener('error', e=>{if(e.target.matches?.('.card-visual img'))e.target.parentElement.hidden=true},true);
  el('collections').addEventListener('click',e=>{const b=e.target.closest('[data-list]');if(b){selected=b.dataset.list;limit=24;rerender()}});
  el('newCategory').addEventListener('click',()=>{
    let n=prompt('カテゴリ名を入力');if(!n)return;
    n=n.trim();if(!n||n.length>40||/[\u0000-\u001f\u007f]/.test(n)){notify('カテゴリ名は40文字以内で入力してください');return}
    if(!state.categories.includes(n)&&commit({...state,categories:[...state.categories,n]}))rerender();
  });
  function filterSummary(){const n=Number(!!el('platform').value)+Number(!!el('fee').value);el('filterToggle').textContent=n?'絞り込み '+n:'絞り込み';el('filterToggle').setAttribute('aria-expanded',String(filterOpen));el('filterPanel').hidden=!filterOpen}
  el('filterToggle').onclick=()=>{filterOpen=!filterOpen;filterSummary()};
  el('clearFilters').onclick=()=>{el('platform').value='';el('fee').value='';filterSummary();limit=24;render()};
  el('platform').addEventListener('change',()=>{filterSummary();limit=24;render()});
  el('fee').addEventListener('change',filterSummary);
  el('detail-content').addEventListener('click',e=>{
    const play=e.target.closest('[data-pv]');
    if(play){
      const id=play.dataset.pv;if(!/^[A-Za-z0-9_-]{11}$/.test(id)||!data.some(x=>x.pv===id))return;
      const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&playsinline=1&rel=0';
      frame.title='公式YouTube PV';frame.setAttribute('data-pv-player','true');frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';play.parentElement.replaceChildren(frame);return;
    }
    const f=e.target.closest('[data-fav]'),c=e.target.closest('[data-cat]'),w=e.target.closest('[data-watch]');
    if(f){
      const k=f.dataset.fav;if(!getWork(k))return;
      const favorites=state.favorites.includes(k)?state.favorites.filter(x=>x!==k):[...state.favorites,k];
      if(commit({...state,favorites}))editWork(k);
    }else if(c){
      const k=c.dataset.work,n=c.dataset.cat,a=state.assignments[k]||[];if(!getWork(k)||!state.categories.includes(n))return;
      if(commit({...state,assignments:{...state.assignments,[k]:a.includes(n)?a.filter(x=>x!==n):[...a,n]}}))editWork(k);
    }else if(w){
      const x=getWork(w.dataset.watch);if(!x)return;
      const provider=prompt('配信先（DMM TV / ABEMA / Prime Video / manual）','manual');if(!provider)return;
      const episode=prompt('話数・メモ（任意）','');if(episode===null)return;
      try{const h=S.collection({...S.blank(),history:[{workKey:x.key,title:x.title,provider,episode,viewedAt:new Date().toISOString()}]}).history;
        if(commit({...state,history:S.mergeHistory(state.history,h)})){rerender();notify('視聴履歴に登録しました')}
      }catch(e){notify('登録できません：'+e.message)}
    }
  });
  el('detail-content').addEventListener('change',e=>{if(e.target.dataset.reminder){const k=e.target.dataset.reminder;if(!commit({...state,reminders:{...state.reminders,[k]:e.target.value}}))editWork(k)}});
  el('manage').onclick=()=>el('dataDialog').showModal();el('dataClose').onclick=()=>el('dataDialog').close();
  el('dataDialog').addEventListener('close',()=>{pending=null;historyPending=null;el('importApply').hidden=true;el('historyApply').hidden=true;el('importResult').textContent='';el('historyResult').textContent=''});
  const download=(name,body,type)=>{const u=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
  el('exportJSON').onclick=()=>download('anichan-backup.json',JSON.stringify({version:1,works:data,collection:state},null,2),'application/json');
  el('exportCSV').onclick=()=>{
    const csv=x=>'"'+String(x??'').replace(/^\s*[=+\-@]/,"'$&").replaceAll('"','""')+'"';
    download('anichan-history.csv','\uFEFF'+[['作品ID','作品','配信元','話数','視聴日時'],...state.history.map(h=>[h.workKey,h.title,h.provider,h.episode,h.viewedAt])].map(r=>r.map(csv).join(',')).join('\r\n'),'text/csv;charset=utf-8');
  };
  el('importFile').onchange=async()=>{
    const f=el('importFile').files?.[0];if(!f)return;
    pending=null;el('importApply').hidden=true;
    if(f.size>S.MAX_BYTES){el('importResult').textContent='1MB以内のファイルを指定してください';return}
    try{el('importJSON').value=await f.text();el('importResult').textContent='読み込みました。変更内容を確認してください'}catch{el('importResult').textContent='ファイルを読み込めません'}
  };
  el('importPreview').onclick=()=>{
    pending=null;el('importApply').hidden=true;
    try{
      const parsed=S.parse(el('importJSON').value,data);
      const next=S.apply(parsed,data,state);
      let lines=[];
      if(parsed.kind==='actions')lines=parsed.actions.map(a=>getWork(a.id).title+'：'+(a.op==='favorite'?'お気に入り'+(a.value?'追加':'解除'):'カテゴリ「'+a.category+'」に追加'));
      else lines=['作品：'+data.length+'→'+next.works.length+'件（同じIDは更新）','お気に入り：'+state.favorites.length+'→'+next.collection.favorites.length+'件','カテゴリ：'+state.categories.length+'→'+next.collection.categories.length+'件','視聴履歴：'+state.history.length+'→'+next.collection.history.length+'件','既存データを残して統合します。外部リンクは信頼できるデータのみ取り込んでください。'];
      if(lines.length){pending=parsed;el('importApply').hidden=false}
      el('importResult').textContent=lines.join('\n')||'変更なし';
    }catch(e){el('importResult').textContent='取り込み不可：'+e.message}
  };
  el('importJSON').oninput=()=>{pending=null;el('importApply').hidden=true;el('importResult').textContent=''};
  el('importApply').onclick=()=>{
    if(!pending)return;
    try{const next=S.apply(pending,data,state);if(commit(next.collection,next.works)){el('importResult').textContent='端末内のデータに適用しました';pending=null;el('importApply').hidden=true;rerender()}}
    catch(e){el('importResult').textContent='取り込み不可：'+e.message}
  };
  function invalidateHistory(){historyPending=null;el('historyApply').hidden=true;el('historyResult').textContent=''}
  el('historyText').oninput=invalidateHistory;el('historyProvider').onchange=invalidateHistory;
  el('historyPreview').onclick=()=>{
    invalidateHistory();
    try{
      const h=S.textHistory(el('historyText').value,el('historyProvider').value,data);
      const next=S.mergeHistory(state.history,h),added=next.length-state.history.length;
      el('historyResult').textContent='新規 '+added+'件／'+h.length+'件中\n'+h.slice(0,25).map(x=>x.title+(x.workKey?'（作品と一致）':'（未一致・そのまま保存）')).join('\n')+(h.length>25?'\nほか'+(h.length-25)+'件':'');
      if(added){historyPending=h;el('historyApply').hidden=false}
    }catch(e){el('historyResult').textContent='取り込み不可：'+e.message}
  };
  el('historyApply').onclick=()=>{
    if(!historyPending)return;
    try{if(commit({...state,history:S.mergeHistory(state.history,historyPending)})){invalidateHistory();el('historyResult').textContent='視聴履歴に追加しました';rerender()}}
    catch(e){el('historyResult').textContent='取り込み不可：'+e.message}
  };
  window.aniSyncLocal=Object.freeze({
    snapshot:()=>({works:S.works(data),collection:S.collection(state)}),
    applyCatalog:works=>{const ok=commit(state,works);if(ok)rerender();return ok},
    applyCollection:collection=>{const ok=commit(collection);if(ok)rerender();return ok}
  });
  rerender();
})();
