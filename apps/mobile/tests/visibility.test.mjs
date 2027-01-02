import test from 'node:test';
import assert from 'node:assert/strict';
import {initialSnapshot,parseWork,parseBackup} from '../src/model.ts';
import {visibleSnapshot} from '../src/visibility.ts';
import {planNotifications} from '../src/notification-plan.ts';

test('NSFW visibility matches whole normalized tags and keeps untagged works',()=>{
 const works=[
   {genre:'コメディ・＃ＮＳＦＷ／冒険'}, {tags:['Drama','nsfw']},
   {tags:'恋愛, #NsFw'}, {}, {title:'NSFW',genre:'notnsfw・NSFW2'},
 ].map((fields,id)=>parseWork({id,key:'w'+id,title:'作品'+id,...fields}));
 const snapshot=initialSnapshot(works);
 snapshot.collection.categories=['NSFW'];
 snapshot.collection.assignments.w3=['NSFW'];
 snapshot.collection.favorites=['w0','w4'];
 snapshot.collection.history=[
   {title:'作品0',workKey:'w0',provider:'manual'},
   {title:'作品1',provider:'manual'},
   {title:'未知',provider:'manual'},
 ];
 const original=JSON.stringify(snapshot);
 const restored=parseBackup(original);
 const visible=visibleSnapshot(restored,true);
 assert.deepEqual(visible.works.map(w=>w.key),['w4']);
 assert.deepEqual(visible.collection.history.map(h=>h.title),['未知']);
 assert.equal(visibleSnapshot(restored,false),restored);
 assert.deepEqual(restored.collection.favorites,['w0','w4']);
 assert.equal(restored.collection.history.length,3);
 assert.equal(restored.works.length,5);
});
test('filtering suppresses reminders without clearing their settings',()=>{
 const snapshot=initialSnapshot([parseWork({id:1,key:'a',title:'作品',genre:'NSFW',air:'2027-01-01 16:00'})]);
 snapshot.collection.reminders.a='配信開始';
 const count=hide=>planNotifications(visibleSnapshot(snapshot,hide),Date.UTC(2026,11,30)).items.length;
 assert.equal(count(true),0);
 assert.equal(count(false),1);
});

import {toggleCategory} from '../src/model.ts';
import {splitCatalog,HIDDEN,LATER,customCategories} from '../src/visibility.ts';
test('save for later independently, hide, then restore without losing lists or leaking blocked works',()=>{
 const snapshot=initialSnapshot(['a','b','c'].map((key,id)=>parseWork({key,id,title:key,genre:id===1?'NSFW':''})));
 const toggle=(key,label)=>{snapshot.collection=toggleCategory(snapshot.collection,key,label)};
 toggle('a',LATER);
 toggle('a','週末に見る');
 assert.deepEqual(snapshot.collection.favorites,[]);
 snapshot.collection.history=[{title:'a',provider:'manual'}];
 toggle('a',HIDDEN);
 toggle('b',HIDDEN);
 const {visible,hidden}=splitCatalog(snapshot,true);
 assert.deepEqual(visible.works.map(w=>w.key),['c']);
 assert.deepEqual(visible.collection.history,[]);
 assert.deepEqual(hidden.map(w=>w.key),['a']);
 assert.equal(splitCatalog(snapshot,false).hidden.length,2);
 assert.deepEqual(customCategories(snapshot.collection.categories),['週末に見る']);
 toggle('a',HIDDEN);
 const restored=splitCatalog(parseBackup(JSON.stringify(snapshot)),true).visible;
 assert.deepEqual(restored.works.map(w=>w.key),['a','c']);
 assert.deepEqual(restored.collection.assignments.a,[LATER,'週末に見る']);
 assert.equal(restored.collection.history.length,1);
 toggle('a',LATER);
 assert.deepEqual(snapshot.collection.assignments.a,['週末に見る']);
});
