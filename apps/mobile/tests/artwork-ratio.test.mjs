import test from 'node:test';
import assert from 'node:assert/strict';
import {intrinsicArtworkRatio,ratioClass,rememberRatio,rememberedRatio} from '../src/artwork-ratio.ts';
test('intrinsic art ratio preserves ordinary posters, landscape, squares without synthetic margins',()=>{
 assert.equal(intrinsicArtworkRatio(1200,1800),2/3);
 assert.equal(intrinsicArtworkRatio(1920,1080),16/9);
 assert.equal(intrinsicArtworkRatio(800,800),1);
 assert.equal(ratioClass(2/3),'portrait');
 assert.equal(ratioClass(16/9),'landscape');
 assert.equal(ratioClass(1),'square');
 assert.equal(intrinsicArtworkRatio(1,0),undefined);
 assert.equal(intrinsicArtworkRatio(Infinity,1),undefined);
 assert.equal(intrinsicArtworkRatio(5,100),.25);
 assert.equal(intrinsicArtworkRatio(100,5),4);
});
test('intrinsic ratio cache is keyed by loaded image URL and bounded',()=>{
 const url='https://example.org/image.png';
 assert.equal(rememberRatio(url,800,1000),.8);
 assert.equal(rememberedRatio(url),.8);
 assert.equal(rememberedRatio(url+'?different'),undefined);
 for(let i=0;i<513;i++)rememberRatio(url+i,1600,900);
 assert.equal(rememberedRatio(url),undefined);
 assert.equal(rememberedRatio(url+512),16/9);
});
