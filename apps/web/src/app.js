'use strict';
const data=AniStorage.works(window.ANICHAN_CATALOG||[]);
const $=id=>document.getElementById(id);
let season='全部',mode='home',limit=24;
const esc=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
function compact(value){
  if(!value)return '未発表';
  const m=value.match(/\d{4}[-年](\d{1,2})[-月](\d{1,2})(?:日)?(?:\([^)]*\)|（[^）]*）)?\s*(\d{1,2}:\d{2})?/)||value.match(/(\d{1,2})月(\d{1,2})日(?:\([^)]*\)|（[^）]*）)?\s*(\d{1,2}:\d{2})?/)||value.match(/(\d{1,2})\/(\d{1,2})(?:\([^)]*\)|（[^）]*）)?\s*(\d{1,2}:\d{2})?/);
  if(m)return Number(m[1])+'/'+Number(m[2])+(m[3]?' '+m[3]:'');
  const month=value.match(/\d{4}年\d{1,2}月/);
  if(month)return month[0]+'（日時未発表）';
  return value.includes('未発表')?'未発表':value.length>45?value.slice(0,42)+'…':value;
}
function compactDmm(x){if(x.status==='他社独占')return 'DMM配信なし（現時点）';if(x.status==='未発表')return '未発表';return compact(x.dmm)}
function seasonName(x){const y=x.air.match(/\d{4}/)?.[0];return x.season==='時期未定'||!x.season?'放送時期未定':(y?y+'年':'')+x.season}
function chip(x){const c=x.season==='夏'?'summer':x.season==='冬'?'winter':'unknown';return '<span class="chip '+c+'">'+esc(seasonName(x))+'</span>'}
function badge(x){const c=['見放題','見放題予定'].includes(x.status)?'green':['都度課金','他社独占'].includes(x.status)?'amber':'';return '<span class="status '+c+'">'+esc(x.status||'未確認')+'</span>'}
const tabs={home:'homeTab',search:'searchTab',library:'dataTab',updates:'updatesTab'};
function showMode(m,{focus=false}={}){
  if(!Object.hasOwn(tabs,m))m='home';
  mode=m;document.body.dataset.screen=m;
  for(const [key,id] of Object.entries(tabs)){
    const tab=$(id);tab.classList.toggle('active',key===m);
    if(key===m)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
  }
  const titles={home:'ホーム',search:'検索',library:'マイリスト',updates:'続報'};
  $('screenTitle').textContent=titles[m];
  document.querySelector('.seasons').hidden=m!=='home';
  document.querySelector('.toolbar').hidden=m!=='search';
  document.querySelector('.stats').hidden=m!=='home';
  document.querySelector('.intro .eyebrow').hidden=m!=='home';
  document.querySelector('.intro .sub').textContent={home:'観たい作品の放送・配信予定',search:'作品名・ジャンル・配信先から探す',library:'お気に入りとカテゴリ・視聴履歴',updates:'作品の最新確認情報'}[m];
  limit=24;render();window.scrollTo(0,0);
  if(focus&&m==='search')$('search').focus();
}
function navigate(m,focus=false){if(location.hash!=='#'+m)history.pushState(null,'','#'+m);showMode(m,{focus})}
window.addEventListener('popstate',()=>showMode(location.hash.slice(1)));
function loadMore(rows){
  let more=$('loadMore');
  if(!more){more=document.createElement('button');more.id='loadMore';more.className='secondary loadmore';more.textContent='さらに表示';more.addEventListener('click',()=>{limit+=24;render()});$('cards').after(more)}
  more.hidden=rows.length<=limit;
}
function emptyMessage(message,show){$('empty').textContent=message;$('empty').hidden=!show}
function render(){
  $('total').textContent=data.length;$('summer').textContent=data.filter(x=>x.season==='夏').length;$('pending').textContent=data.filter(x=>x.type.includes('続編')).length;
  document.querySelector('.intro .eyebrow').textContent='アニメカタログ';
  $('collections').hidden=mode!=='library';
  document.querySelector('.platformbar').hidden=mode!=='search'||!window.atlas?.filterOpen();
  if(mode==='updates'){
    const rows=data.filter(x=>x.updated).sort((a,b)=>b.updated.localeCompare(a.updated));
    $('section-title').textContent='確認履歴';$('count').textContent=rows.length+'件';
    $('cards').innerHTML=rows.slice(0,limit).map(x=>'<article class="update">'+chip(x)+'<h3>'+esc(x.title)+'</h3><p>'+esc(x.updated)+' 確認</p><p>'+esc(x.air)+'</p>'+(safeURL(x.official)?'<a href="'+esc(safeURL(x.official))+'" target="_blank" rel="noopener noreferrer">公式情報</a>':'')+'</article>').join('');
    emptyMessage('確認情報のある作品はまだありません。',!rows.length);loadMore(rows);return;
  }
  if(mode==='library'&&window.atlas?.selectedList()==='history'){
    const rows=window.atlas.historyRows();
    $('section-title').textContent='視聴履歴';$('count').textContent=rows.length+'件';
    $('cards').innerHTML=rows.slice(0,limit).map((h,i)=>'<article class="history-row"><div><h3>'+esc(h.title)+'</h3><p>'+esc(h.provider==='manual'?'手入力':h.provider)+' '+esc(h.episode||'')+' '+esc(h.viewedAt||'日付未指定')+'</p></div><button class="secondary" data-history-remove="'+i+'">削除</button></article>').join('');
    emptyMessage('まだ視聴履歴はありません。作品詳細またはデータ管理から登録できます。',!rows.length);loadMore(rows);return;
  }
  let q=mode==='search'?$('search').value.normalize('NFKC').toLowerCase().trim():'',fee=mode==='search'?$('fee').value:'';
  const rows=data.filter(x=>(mode!=='home'||season==='全部'||x.season===season)&&(!q||(x.title+' '+x.genre+' '+x.other+' '+x.dmm).normalize('NFKC').toLowerCase().includes(q))&&(!fee||x.status===fee)&&(!window.atlas||window.atlas.matches(x,mode)));
  $('section-title').textContent=mode==='search'?'検索結果':mode==='library'?'保存した作品':season==='全部'?'放送予定':season==='時期未定'?'時期未定':season+'アニメ';
  $('count').textContent=rows.length+'作品';
  $('cards').innerHTML=rows.slice(0,limit).map(x=>'<button class="card" data-id="'+x.id+'">'+(window.atlas?window.atlas.thumbnail(x):'')+'<div class="top">'+chip(x)+badge(x)+'</div><h3>'+esc(x.title)+'</h3><div class="dates"><div class="date-row"><span>放送開始</span><span>'+esc(compact(x.air))+'</span></div><div class="date-row"><span>DMM TV</span><span>'+esc(compactDmm(x))+'</span></div></div><div class="hint"><span>'+esc(x.type)+(window.atlas&&window.atlas.isFavorite(x)?'　♥':'')+'</span><span>詳細を見る</span></div></button>').join('');
  emptyMessage(mode==='library'?'まだ登録された作品はありません。作品詳細からお気に入りやカテゴリに追加できます。':'該当する作品はありません。検索条件を変更してください。',!rows.length);
  loadMore(rows);
}
function details(x){
  if(!x)return;
  const item=(label,v)=>'<div class="detail-item"><small>'+esc(label)+'</small><p>'+esc(v||'未確認')+'</p></div>';
  const links=[['DMM TVで作品を見る',x.link],['作品公式サイト',x.official]].filter(([_,s])=>safeURL(s)).map(([t,s])=>'<a href="'+esc(safeURL(s))+'" target="_blank" rel="noopener noreferrer">'+esc(t)+'</a>').join('');
  $('detail-content').innerHTML=(window.atlas?window.atlas.media(x):'')+chip(x)+' '+badge(x)+'<h2>'+esc(x.title)+'</h2>'+item('放送開始',x.air)+item('DMM TVの配信・視聴条件',x.dmm)+item('他の配信先',x.other)+item('ジャンル',x.genre)+item('確認日',x.updated)+(window.atlas?window.atlas.details(x):'')+'<div class="links">'+links+'</div>';
  $('detail').showModal();
}
document.querySelector('.seasons').addEventListener('click',e=>{const b=e.target.closest('[data-season]');if(!b)return;season=b.dataset.season;limit=24;for(const x of document.querySelectorAll('[data-season]'))x.setAttribute('aria-pressed',String(x===b));render()});
$('search').addEventListener('input',()=>{limit=24;render()});$('fee').addEventListener('change',()=>{limit=24;render()});
$('cards').addEventListener('click',e=>{
  const remove=e.target.closest('[data-history-remove]');
  if(remove){window.atlas?.removeHistory(Number(remove.dataset.historyRemove));return}
  const card=e.target.closest('[data-id]');if(card)details(data.find(x=>x.id===Number(card.dataset.id)));
});
$('close').addEventListener('click',()=>$('detail').close());
$('detail').addEventListener('close',()=>{$('detail-content').querySelectorAll('iframe[data-pv-player]').forEach(e=>e.remove())});
$('detail').addEventListener('click',e=>{if(e.target===$('detail'))$('detail').close()});
$('homeTab').addEventListener('click',()=>navigate('home'));
$('updatesTab').addEventListener('click',()=>navigate('updates'));
$('searchTab').addEventListener('click',()=>navigate('search',true));
$('dataTab').addEventListener('click',()=>navigate('library'));
function theme(light){document.body.classList.toggle('light',light);$('theme').textContent=light?'☾':'☀';document.querySelector('meta[name=theme-color]').content=light?'#f3f5fb':'#0e1220'}
$('theme').addEventListener('click',()=>{const light=!document.body.classList.contains('light');theme(light);try{localStorage.setItem('anichan-theme',light?'light':'dark')}catch{}});
try{const choice=localStorage.getItem('anichan-theme');theme(choice?choice==='light':matchMedia('(prefers-color-scheme: light)').matches)}catch{}
showMode(location.hash.slice(1)||'home');
