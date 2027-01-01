import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSearchIndex,searchWorks,genreTags} from '../src/search-index.ts';
import {matchWork} from '../src/model.ts';
const seed = i=>({id:i+1,key:'w-'+i,title:'異世界魔法 '+(i%2?'勇者':'聖女')+' 第'+i+'期',season:['冬','夏','春'][i%3],type:'TVアニメ',status:['見放題','都度課金','未発表','見放題予定'][i%4],air:'2027-01-03',dmm:i%5?'2027年1月 DMM 見放題':'配信未定',link:i%5?'https://example.com/':'',other:i%3?'ABEMA Prime Video':'',genre:i%2?'異世界・転生':'ファンタジー',official:'',updated:'',});
const cases=[{}, {query:'異世界'}, {query:'勇者  ＴＶ'}, {query:'聖女　第123'}, {query:'異'}, {query:'DMM'}, {query:'ABEMA',platform:'Prime Video'}, {genre:'異世界・転生',fee:'見放題'}, {genre:'異世界'}, {genre:'転生'}, {season:'冬',platform:'DMM TV'}, {query:'ない'}, {query:'😀'}, {query:'　'}, {query:'123',platform:'ABEMA',genre:'異世界・転生'}];
test('small and 3000-item catalog match existing normalized substring + facets exactly',()=>{
 for(const size of [0,22,3000]){
  const works=Array.from({length:size},(_,i)=>seed(i)),index=buildSearchIndex(works);
  for(const f of cases)assert.deepEqual(searchWorks(index,f).map(w=>w.key),works.filter(w=>(!f.genre||genreTags(f.genre).every(t=>genreTags(w.genre).includes(t)))&&matchWork(w,f.query??'',f.season??'',f.platform??'',f.fee??'')).map(w=>w.key));
 }
});
test('index is stable in input order and no false positives for separated bigrams',()=>{
 const works=Array.from({length:256},(_,i)=>({...seed(i),title:i===10?'abc bcd':i===11?'abcd':'else'}));
 assert.deepEqual(searchWorks(buildSearchIndex(works),{query:'abcd'}).map(w=>w.key),['w-11']);
});

test('official artwork uses public HTTPS source; PV fallback is not 4:3', async()=>{
 const {parseWork,workImage,thumbnail}=await import('../src/model.ts');
 const base=seed(1),w=parseWork({...base,image:'https://official.example/visual.webp',imageSource:'https://official.example/',imageAspect:'portrait',pv:'abcdefghijk'});
 assert.equal(workImage(w),'https://official.example/visual.webp');
 assert.equal(w.imageAspect,'portrait');
 assert.equal(thumbnail('abcdefghijk'),'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg');
 assert.throws(()=>parseWork({...base,image:'https://127.0.0.1/secret'}));
 assert.throws(()=>parseWork({...base,image:'https://user:pass@official.example/visual.webp'}));
});

test('genres are individually searchable, aliases are normalized, composite filters work',()=>{const one={...seed(0),genre:'異世界転生・迷宮攻略／ファンタジー'},two={...seed(1),genre:'恋愛・ファンタジー'};const i=buildSearchIndex([one,two]);assert.deepEqual(genreTags(one.genre),['異世界','転生','ダンジョン','ファンタジー']);assert.deepEqual(searchWorks(i,{genre:'ダンジョン'}).map(x=>x.key),[one.key]);assert.deepEqual(searchWorks(i,{genre:'ファンタジー'}).map(x=>x.key),[one.key,two.key]);assert.deepEqual(searchWorks(i,{genre:'異世界・転生'}).map(x=>x.key),[one.key]);});
