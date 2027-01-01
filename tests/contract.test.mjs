import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {normalizeCatalog,normalizeCollection,mergeHistory,parseBackup,parseActions,applyActions} from '../shared/contract.mjs';
const works=JSON.parse(await readFile(new URL('../shared/catalog.json',import.meta.url),'utf8'));
test('public demo catalog has valid durable keys and no personal state',()=>{
 const normalized=normalizeCatalog(works);
 assert.equal(normalized.length,3);
 assert.equal(new Set(normalized.map(x=>x.key)).size,3);
 assert.ok(normalized.every(x=>!('favorite' in x)&&!('history' in x)&&!('approval' in x)));
});
test('backup roundtrip, rejects duplicates and non-HTTPS links',()=>{
 const result=parseBackup(JSON.stringify({version:1,works,collection:{}})); assert.equal(result.works.length,3); assert.deepEqual(result.collection.favorites,[]);
 assert.throws(()=>normalizeCatalog([works[0],works[0]]));
 assert.throws(()=>normalizeCatalog([{...works[0],link:'javascript:alert(1)'}]));
 assert.throws(()=>parseBackup('{"version":9}'));
});
test('history merges without losing unknown works',()=>{
 const a={title:'Example title',provider:'DMM TV',episode:'1'};
 const b={title:'Example title',provider:'ABEMA',episode:'1'};
 assert.equal(mergeHistory([a,b],[a]).length,2);
});
test('AI preview validates, separate explicit apply produces state',()=>{
 const key=works[0].key;
 const original=normalizeCollection({});
 const ops=parseActions(JSON.stringify({version:1,actions:[{op:'favorite',id:key,value:true},{op:'category',id:key,category:'確認用'}]}),works.map(w=>w.key));
 assert.deepEqual(original.favorites,[]);
 const changed=applyActions(original,ops);
 assert.deepEqual(changed.favorites,[key]);
 assert.deepEqual(changed.assignments[key],['確認用']);
 assert.throws(()=>parseActions(JSON.stringify({version:1,actions:[{op:'favorite',id:'unknown',value:true}]}),works.map(w=>w.key)));
});
test('rejects unsafe object keys',()=>{
 assert.throws(()=>normalizeCollection(JSON.parse('{"assignments":{"__proto__":["x"]}}')));
 assert.throws(()=>normalizeCollection(JSON.parse('{"favorites":["constructor"]}')));
});
