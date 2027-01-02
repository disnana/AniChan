import test from 'node:test';
import assert from 'node:assert/strict';
import {editions} from '../src/editions.ts';
import {parseWork,initialSnapshot} from '../src/model.ts';
import {visibleSnapshot} from '../src/visibility.ts';

const work=fields=>parseWork({key:'a',id:1,title:'作品',link:'https://tv.dmm.com/vod/',...fields});
test('prioritizes broadcast by default and keeps multi-service schedules separate',()=>{
 const w=work({other:'アニメタイムズ：1/1(金) 25:00～(健全版)｜1/4(月) 24:00～(限界突破版／ギリ見せ版)／dアニメストア：1/1(金) 25:00～(健全版)／AnimeFesta：1/1(金) 25:30～(限界突破版／ギリ見せ版)｜1/4(月) 24:00～(健全版)'});
 assert.equal(editions(w)[0].label,'健全版');
 assert.deepEqual(editions(w)[0].services,['アニメタイムズ','dアニメストア','AnimeFesta']);
 assert.deepEqual(editions(w,false)[0].services,['アニメタイムズ','AnimeFesta']);
 assert.equal(editions(w,false)[0].url,undefined);
});
test('explicit URLs apply only to matching editions and do not bypass NSFW',()=>{
 const w=work({genre:'NSFW',dmm:'デレギュラ版／オンエア版',broadcastUrl:'https://example.com/s',alternateUrl:'https://example.com/a'});
 assert.equal(editions(w)[0].url,w.broadcastUrl);
 assert.equal(editions(w,false)[0].url,w.alternateUrl);
 assert.deepEqual(visibleSnapshot(initialSnapshot([w]),true).works,[]);
 assert.throws(()=>work({broadcastUrl:'http://example.com/'}));
});
test('does not invent an edition from a generic link or NSFW tag',()=>{
 assert.deepEqual(editions(work({genre:'NSFW'})),[]);
 assert.equal(editions(work({other:'AnimeFesta：完全デレギュラ版／オンエア版'}))[0].label,'オンエア版');
});

import {groupEditions} from '../src/editions.ts';
test('the listed editions are not all mapped to the regular DMM URL',()=>{
 const row=work({dmm:'DMM TV【健全版】配信予定\n配信版： 健全版・ギリ見せ版・限界突破版',link:'https://tv.dmm.com/vod/detail/?season=abc'});
 assert.deepEqual(editions(row).map(e=>[e.label,e.url]),[['健全版',row.link],['ギリ見せ版',undefined],['限界突破版',undefined]]);
 assert.equal(editions(row,false)[0].label,'ギリ見せ版');
});
test('one entry per title, season and type, preserving lists and each cut URL',()=>{
 const source=initialSnapshot([
  work({title:'作品【健全版】',key:'a',link:'https://example.com/a'}),
  work({title:'作品（通常版）',key:'b',link:'https://example.com/b'}),
  work({title:'作品',key:'c',season:'冬'}),
  work({title:'作品',key:'d',type:'映画'})
 ]);
 source.collection.favorites=['a'];
 source.collection.assignments.a=['気になる'];
 const grouped=groupEditions(source);
 assert.equal(grouped.works.length,3);
 assert.equal(grouped.works[0].title,'作品');
 assert.deepEqual(editions(grouped.works[0]).map(e=>e.url),['https://example.com/b','https://example.com/a']);
 assert.deepEqual(grouped.collection.favorites,['b']);
 assert.deepEqual(grouped.collection.assignments.b,['気になる']);
 assert.equal(source.works.length,4);
});
