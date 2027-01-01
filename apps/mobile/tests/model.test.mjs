import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,parseBackup,parseActions,applyActions,mergeBackup,initialSnapshot,mergeHistory,parseHistoryInput,safeUrl,matchWork} from '../src/model.ts';
const w={id:1,key:'work-test',title:'作品A',season:'冬',type:'TVアニメ',status:'見放題',air:'',dmm:'',link:'https://tv.dmm.com/example',other:'ABEMA',genre:'ファンタジー',official:'https://example.test/',updated:'2027-01-01'};
test('valid backup can round-trip without credentials',()=>{
 const value=parseBackup(JSON.stringify({version:1,works:[w],collection:{...empty(),token:'unexpected'}}));
 assert.deepEqual(value.works,[w]); assert(!('token' in value.collection));
});
test('malicious/incompatible backup rejected',()=>{
 assert.throws(()=>parseBackup(JSON.stringify({version:1,works:[{...w,key:'__proto__'}],collection:empty()})));
 assert.throws(()=>parseBackup(JSON.stringify({version:1,works:[{...w,link:'javascript:alert(1)'}],collection:empty()})));
 assert.throws(()=>parseBackup(JSON.stringify({version:1,works:[w,w],collection:empty()})));
 assert.equal(safeUrl('https://user:pw@example.test'),'');
});
test('backup import merges collections without deleting current records',()=>{
 const current=initialSnapshot([w]);
 const backup=parseBackup(JSON.stringify({version:1,collection:{favorites:[w.key],categories:['予定'],assignments:{[w.key]:['予定']},history:[{title:'未登録作品',provider:'ABEMA'}]}}));
 const result=mergeBackup(current,backup);
 assert.equal(result.works.length,1);assert.deepEqual(result.collection.favorites,[w.key]);assert.equal(result.collection.history[0].title,'未登録作品');
});
test('history duplicate handling by provider / identifier / episode / date',()=>{
 const h={title:'作品A',provider:'DMM TV',workKey:w.key,episode:'1'};
 assert.equal(mergeHistory([h],[{...h},{...h,provider:'ABEMA'},{...h,episode:'2'}]).length,3);
 assert.equal(parseHistoryInput('作品A\n作品B','ABEMA').length,2);
 assert.throws(()=>parseHistoryInput('[{"title":"作品A","provider":"unknown"}]','ABEMA'));
});
test('AI actions only operate on known works',()=>{
 const actions=parseActions(JSON.stringify({version:1,actions:[{op:'favorite',id:w.key,value:true},{op:'category',id:w.key,category:'観たい'}]}),[w]);
 assert.equal(empty().favorites.length,0);
 const result=applyActions(empty(),actions);assert.deepEqual(result.favorites,[w.key]);assert.deepEqual(result.assignments[w.key],['観たい']);
 assert.throws(()=>parseActions(JSON.stringify({version:1,actions:[{op:'delete',id:w.key}]}),[w]));
 assert.throws(()=>parseActions(JSON.stringify({version:1,actions:[{op:'favorite',id:'unknown',value:true}]}),[w]));
});
test('search combines all explicit filters',()=>{assert(matchWork(w,'ファンタジー','冬','DMM TV','見放題'));assert(!matchWork(w,'作品A','夏','ABEMA',''));assert(!matchWork(w,'作品A','','Prime Video',''));});
