import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,parsePublicCatalog,sheetSource,sheetURL,getPublicCatalog,mergePublicCatalog} from '../src/public-sheet.ts';
import {empty} from '../src/model.ts';
const id='aBCDef0123456789_QrsTuVWxyz',source=sheetSource(id);
const header=['作品ID','放送時期','作品名','種別','放送開始（JST）','DMM視聴条件','DMM TV配信日時・視聴条件','DMM公式リンク','その他の配信先','ジャンル','作品公式','確認日','公式PV','公式画像URL','公式画像出典','公式画像比率'];
const r=['ab12345678901234','2027年冬','日本語,「作品」','TVアニメ','2027-01-03 01:00','見放題予定','1月4日\n25:00、見放題予定','https://tv.dmm.com/title/','ABEMA, Prime Video','異世界','https://example.org/','2027-01-02','https://www.youtube.com/watch?v=abcdefghijk','https://example.org/image.jpg','https://example.org/','portrait'];
const csv=rows=>rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n');
const data=csv([header,r]);
const response=(text,status=200,headers={})=>new Response(text,{status,headers:{'content-type':'text/csv; charset=utf-8',...headers}});
test('source parser fixes docs host and allows only sheet id and gid',()=>{
 assert.equal(sheetURL(sheetSource('https://docs.google.com/spreadsheets/d/'+id+'/edit?usp=sharing#gid=42')), 'https://docs.google.com/spreadsheets/d/'+id+'/gviz/tq?tqx=out:csv&gid=42');
 for(const raw of ['https://docs.google.com.evil.test/spreadsheets/d/'+id+'/edit','https://evil.test/'+id,'https://docs.google.com/spreadsheets/d/'+id+'/edit?gid=1#gid=2','https://docs.google.com:444/spreadsheets/d/'+id+'/edit','https://docs.google.com/spreadsheets/d/'+id+'/edit#gid=oops','file:///a'])assert.throws(()=>sheetSource(raw));
});
test('RFC CSV quoted Japanese text, escaped quotes, multiline, BOM, trailing blanks',()=>{
 assert.deepEqual(parseCSV('\uFEFF"a","b"\r\n"x""y","z\nq"\r\n\r\n'),[['a','b'],['x"y','z\nq']]);
 for(const value of ['"unterminated','a"x,b','"ok"oops'])assert.throws(()=>parseCSV(value));
 const [w]=parsePublicCatalog(data);
 assert.equal(w.key,r[0]);assert.equal(w.title,r[2]);assert.equal(w.dmm,r[6]);assert.equal(w.status,'見放題予定');assert.equal(w.pv,'abcdefghijk');assert.equal(w.imageAspect,'portrait');
});
test('reject schema additions, duplicate keys and invalid URLs',()=>{
 assert.throws(()=>parsePublicCatalog(csv([[...header,'お気に入り'],[...r,'TRUE']])));
 assert.throws(()=>parsePublicCatalog(csv([header,r,r])));
 assert.throws(()=>parsePublicCatalog(csv([header])));
 const copy=r.slice();copy[7]='javascript:alert(1)';assert.throws(()=>parsePublicCatalog(csv([header,copy])));
});
test('fetch uses no auth and blocks non-Google redirect without a second request',async()=>{
 let calls=0;
 await assert.rejects(()=>getPublicCatalog(source,async(url,init)=>{calls++;assert.equal(url,sheetURL(source));assert.equal(init.credentials,'omit');assert.equal(init.redirect,'manual');assert.equal(init.method,'GET');assert.deepEqual(init.headers,{Accept:'text/csv'});return response('',302,{location:'https://accounts.google.com/signin'})}));
 assert.equal(calls,1);
});
test('fetches CSV, rejects HTML and oversized streams',async()=>{
 const result=await getPublicCatalog(source,async()=>response(data));
 assert.equal(result[0].title,r[2]);
 await assert.rejects(()=>getPublicCatalog(source,async()=>response('<html>login</html>',200,{'content-type':'text/html'})));
 await assert.rejects(()=>getPublicCatalog(source,async()=>response('a'.repeat(2_000_001))));
});
test('redirect allowed only to Google sheets download with no credentials',async()=>{
 const dest='https://doc-a1-foo-sheets.googleusercontent.com/export/sheet?token=temporary';
 let calls=0;
 const result=await getPublicCatalog(source,async(url,init)=>{
  calls++;assert.equal(init.credentials,'omit');
  if(calls===1)return response('',302,{location:dest});
  assert.equal(url,dest);assert.equal(init.redirect,'error');return response(data);
 });
 assert.equal(calls,2);assert.equal(result.length,1);
});
test('merging catalog preserves existing collection and past PV/art',()=>{
 const [w]=parsePublicCatalog(data),collection={...empty(),favorites:[w.key],history:[{title:w.title,workKey:w.key,provider:'manual'}]};
 const updated={...w,title:'updated',pv:undefined,image:undefined};
 const merged=mergePublicCatalog({version:1,works:[w],collection},[updated]);
 assert.equal(merged.works[0].title,'updated');assert.equal(merged.works[0].pv,w.pv);assert.equal(merged.works[0].image,w.image);assert.deepEqual(merged.collection,collection);
});

test('unchanged public catalog avoids snapshot rewrite',async()=>{
 const {mergePublicCatalog}=await import('../src/public-sheet.ts');
 const {initialSnapshot,parseWork}=await import('../src/model.ts');
 const w=parseWork({id:1,key:'work-test',title:'作品',season:'冬',type:'TVアニメ',status:'',air:'',dmm:'',link:'',other:'',genre:'',official:'',updated:'',image:'https://example.com/official.webp'});
 const snap=initialSnapshot([w]);
 assert.equal(mergePublicCatalog(snap,[w]),snap);
});
test('optional catalog tags survive import',()=>{
 for(const column of ['タグ','tags']){
  const [work]=parsePublicCatalog(csv([[...header,column],[...r,'冒険, NSFW']]));
  assert.equal(work.tags,'冒険, NSFW');
 }
});
test('optional edition columns accept direct HTTPS links',()=>{
 const [work]=parsePublicCatalog(csv([[...header,'オンエア版URL','別版URL'],[...r,'https://example.com/b','https://example.com/a']]));
 assert.equal(work.editionUrls['オンエア版'],'https://example.com/b');
 assert.equal(work.alternateUrl,'https://example.com/a');
});
test('multiple cut links from either named columns or a multiline cell',()=>{
 const [work]=parsePublicCatalog(csv([[...header,'配信版URL','ギリ見せ版URL'],[...r,'健全版：https://example.com/1\n限界突破版：https://example.com/2','https://example.com/3']]));
 assert.deepEqual(work.editionUrls,{'健全版':'https://example.com/1','限界突破版':'https://example.com/2','ギリ見せ版':'https://example.com/3'});
});

import {ANICHAN_SOURCE} from '../src/public-sheet.ts';
import {editions} from '../src/editions.ts';
test('AniChan joins the optional edition tab by work ID and keeps separate URLs',async()=>{
 const links=csv([['作品ID','作品名','配信版URL','未確認の別版'],
   ['other',r[2],'健全版: https://example.com/other',''],
   [r[0],'別表記','健全版: https://example.com/a\n限界突破版: https://example.com/b','別版（未確認）']]);
 const [item]=await getPublicCatalog(ANICHAN_SOURCE,async url=>response(url.includes('gid=681920271')?links:data));
 assert.equal(item.title,r[2]);
 assert.equal(editions(item)[0].url,'https://example.com/a');
 assert.equal(editions(item,false)[0].url,'https://example.com/b');
 assert.equal(editions(item).length,2);
});
test('invalid or unavailable edition sheet leaves the main catalog usable',async()=>{
 for(const extras of [response('',403),response(csv([['作品ID','配信版URL'],[r[0],'健全版: http://example.com']]))]){
  let warning=false;
  const items=await getPublicCatalog(ANICHAN_SOURCE,async url=>url.includes('gid=681920271')?extras:response(data),()=>{warning=true});
  assert.equal(warning,true);
  assert.deepEqual(items,parsePublicCatalog(data));
 }
});
