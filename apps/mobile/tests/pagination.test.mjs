import test from 'node:test';
import assert from 'node:assert/strict';
import {pageWindow,CATALOG_PAGE_SIZE} from '../src/pagination.ts';
test('catalog pages contain up to 24 entries without gaps or repeats',()=>{
 assert.equal(CATALOG_PAGE_SIZE,24);
 const rows=Array.from({length:73},(_,i)=>i);
 const pages=Array.from({length:4},(_,i)=>pageWindow(rows.length,i));
 assert.deepEqual(pages.map(p=>p.end-p.start),[24,24,24,1]);
 assert.deepEqual(pages.flatMap(p=>rows.slice(p.start,p.end)),rows);
 assert.equal(pages[0].previous,false);assert.equal(pages[3].next,false);
});
test('page clamps when catalog shrinks or no works match',()=>{
 assert.deepEqual(pageWindow(0,10),{index:0,pages:0,start:0,end:0,previous:false,next:false});
 assert.equal(pageWindow(24,3).index,0);assert.equal(pageWindow(25,8).index,1);
 assert.equal(pageWindow(99,-1).index,0);assert.equal(pageWindow(99,NaN).index,0);
 assert.throws(()=>pageWindow(-1,0));assert.throws(()=>pageWindow(1,0,0));
});
