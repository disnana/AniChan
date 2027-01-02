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
