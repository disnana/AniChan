import test from 'node:test';
import assert from 'node:assert/strict';
import {youtubePlayerSource} from '../src/player-source.ts';
test('native YouTube embed discloses real installed app ID',()=>{
 const request=youtubePlayerSource('abcdefghijk','host.exp.Exponent');
 assert.equal(request.headers.Referer,'https://host.exp.exponent/');
 assert.equal(new URL(request.uri).hostname,'www.youtube-nocookie.com');
 assert.equal(new URL(request.uri).searchParams.get('playsinline'),'1');
 assert.equal(new URL(request.uri).searchParams.has('autoplay'),false);
});
test('standalone app ID supported; invalid identity/video rejected',()=>{
 assert.equal(youtubePlayerSource('abcdefghijk','com.disnana.anichan').headers.Referer,'https://com.disnana.anichan/');
 for (const bad of [null,'https://wrong.example','wrong.example/extra','invalid id'])assert.equal(youtubePlayerSource('abcdefghijk',bad),null);
 assert.equal(youtubePlayerSource('bad?abcde12','com.disnana.anichan'),null);
});
