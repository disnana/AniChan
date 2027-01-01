import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const built=spawnSync(process.execPath,['build.mjs'],{stdio:'inherit'});if(built.status)process.exit(built.status);
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://localhost'), f=resolve(root,'.'+u.pathname);
    if(!f.startsWith(root+'/')&&f!==root)throw Error('bad path');
    const path=(await stat(f)).isDirectory()?join(f,'index.html'):f;
    res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(await readFile(path));
  }catch{res.writeHead(404);res.end()}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
  // No external media retrieval: verify only that the official iframe is created on a tap.
  await context.route(/^https:\/\//,route=>route.request().url().includes('youtube-nocookie.com/embed/')?route.fulfill({status:200,contentType:'text/html',body:'<p>Test player</p>'}):route.abort());
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.waitForSelector('.card');assert.equal(await page.locator('.card').count(),3);
  assert.equal(await page.title(),'アニちゃん | AniChan');
  await page.locator('#searchTab').click();await page.locator('#search').fill('真の聖女');assert.equal(await page.locator('.card').count(),1);
  await page.locator('.card').click();assert.equal(await page.locator('#detail').evaluate(d=>d.open),true);
  assert.equal(await page.locator('iframe[data-pv-player]').count(),0);
  await page.locator('[data-pv]').click();assert.ok((await page.locator('iframe[data-pv-player]').getAttribute('src')).includes('youtube-nocookie.com/embed/'));
  await page.locator('[data-fav]').click();await page.locator('#close').click();
  await page.locator('#dataTab').click();assert.equal(await page.locator('.card').count(),1);
  await page.locator('#manage').click();
  await page.locator('#historyText').fill('真の聖女である私は追放されました。だからこの国はもう終わりです\n未収録の作品');
  await page.locator('#historyPreview').click();assert.ok((await page.locator('#historyResult').innerText()).includes('新規 2件'));
  await page.locator('#historyApply').click();assert.ok((await page.locator('#historyResult').innerText()).includes('追加しました'));
  await page.locator('#importJSON').fill('{"version":1,"actions":[{"op":"favorite","id":"work-7959d117109adc24","value":true}]}');
  await page.locator('#importPreview').click();
  let raw=await page.evaluate(()=>JSON.parse(localStorage.getItem('anichan-v1')));
  assert.equal(raw.collection.favorites.length,1); // Preview did not apply.
  await page.locator('#importApply').click();
  raw=await page.evaluate(()=>JSON.parse(localStorage.getItem('anichan-v1')));
  assert.equal(raw.collection.favorites.length,2);
  const download=page.waitForEvent('download');await page.locator('#exportJSON').click();assert.equal((await download).suggestedFilename(),'anichan-backup.json');
  await page.locator('#dataClose').click();
  await page.locator('[data-list="history"]').click();assert.equal(await page.locator('.history-row').count(),2);
  await page.reload();await page.locator('[data-list="history"]').click();assert.equal(await page.locator('.history-row').count(),2);
  await page.locator('#updatesTab').click();assert.equal(await page.locator('.update').count(),3);
  await page.locator('#homeTab').click();assert.equal(await page.locator('.card').count(),3);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const cached=await page.evaluate(async()=>{const keys=await caches.keys();const c=await caches.open(keys.find(k=>k.startsWith('anichan-shell-')));return (await c.keys()).map(r=>r.url)});
  assert.ok(cached.length>=10&&cached.every(u=>u.startsWith(base)));
  await context.setOffline(true);await page.reload();await page.waitForSelector('.card');assert.equal(await page.locator('.card').count(),3);await context.setOffline(false);
  await page.setViewportSize({width:320,height:568});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1440,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log('PASS: 390/320/1440 viewport, four screens, search, favorite, PV embed entry, history preview/apply, AI preview/apply, backup download, persistence, app-shell cache, offline reload, no page errors.');
}finally{
  await browser?.close();server.close();
}
