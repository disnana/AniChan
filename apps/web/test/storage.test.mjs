import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../src/storage.js';
const S=globalThis.AniStorage;
const catalog=S.works(JSON.parse(fs.readFileSync(new URL('../../../shared/catalog.json',import.meta.url),'utf8')));
const key=catalog[0].key;
test('uses exactly the shared public catalog',()=>{assert.equal(catalog.length,3);assert.equal(catalog[0].id,1);assert.ok(catalog.every(w=>w.key.startsWith('work-')))});
test('validates AI operations, applies only explicit apply()',()=>{
  const initial=S.blank();
  const p=S.parse(JSON.stringify({version:1,actions:[{op:'favorite',id:key,value:true},{op:'category',id:key,category:'テスト'}]}),catalog);
  assert.equal(initial.favorites.length,0);
  const out=S.apply(p,catalog,initial);
  assert.deepEqual(out.collection.favorites,[key]);
  assert.deepEqual(out.collection.assignments[key],['テスト']);
  assert.equal(initial.favorites.length,0)
});
test('rejects unknown/unsafe IDs, URLs, video IDs and version',()=>{
  assert.throws(()=>S.parse(JSON.stringify({version:1,actions:[{op:'favorite',id:'__proto__',value:true}]}),catalog));
  assert.throws(()=>S.works([{...catalog[0],official:'javascript:alert(1)'}]));
  assert.throws(()=>S.works([{...catalog[0],pv:'"><script>alert(1)'}]));
  assert.throws(()=>S.parse('{"version":2}',catalog));
  assert.throws(()=>S.works([catalog[0],catalog[0]]))
});
test('history text input matches official work key but keeps unknown titles and deduplicates',()=>{
  const h=S.textHistory(catalog[0].title+'\n別作品\n別作品','ABEMA',catalog);
  assert.equal(h.length,2);assert.equal(h[0].workKey,key);assert.equal(h[1].title,'別作品');assert.equal(h[1].workKey,undefined);
  assert.equal(S.mergeHistory(h,h).length,2)
});
test('merges backups without dropping existing favorites/history, matches shared wire schema',()=>{
  const original=S.collection({...S.blank(),favorites:[key],history:S.textHistory('別作品','ABEMA',catalog)});
  const backup={version:1,works:[{...catalog[0],id:100,title:'改題'}],collection:{favorites:[catalog[1].key],categories:['例'],assignments:{[catalog[1].key]:['例']},reminders:{},history:[...original.history,{title:'未一致',provider:'manual'}]}};
  const merged=S.apply(S.parse(JSON.stringify(backup),catalog),catalog,original);
  assert.equal(merged.works.length,3);assert.equal(merged.works[0].title,'改題');assert.equal(merged.works[0].id,1);assert.deepEqual(merged.collection.favorites,[key,catalog[1].key]);assert.equal(merged.collection.history.length,2);
  const again=S.parse(JSON.stringify({version:1,...merged}),merged.works);assert.equal(again.collection.history.length,2);
});
test('protected fields never retained; imported prototype keys rejected',()=>{
  const w=S.works([{...catalog[0],password:'not allowed',cookie:'not allowed'}])[0];assert.equal(w.password,undefined);assert.equal(w.cookie,undefined);
  assert.throws(()=>S.collection(JSON.parse('{"assignments":{"__proto__":[]}}')));
});
test('cross-client size limits (1M characters, 3000 catalog entries, 8000 history records, 120-char ID)',()=>{
  assert.throws(()=>S.parse(' '.repeat(1_000_001),catalog));
  assert.throws(()=>S.works(Array(3001).fill({...catalog[0]})));
  assert.throws(()=>S.collection({...S.blank(),history:Array(8001).fill({title:'例',provider:'manual'})}));
  assert.throws(()=>S.works([{...catalog[0],key:'a'.repeat(121)}]));
});
