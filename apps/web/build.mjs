import {mkdir, readdir, readFile, writeFile, copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const src=new URL('./src/', import.meta.url), dist=new URL('./dist/', import.meta.url);
await mkdir(dist,{recursive:true});
const files=(await readdir(src)).filter(x=>x!=='sw.js').sort();
const hash=createHash('sha256');
for(const f of files){const b=await readFile(new URL(f,src));hash.update(b);await copyFile(new URL(f,src),new URL(f,dist))}
const catalog=JSON.parse(await readFile(new URL('../../shared/catalog.json', import.meta.url),'utf8'));
const script='window.ANICHAN_CATALOG='+JSON.stringify(catalog).replaceAll('<','\\u003c')+';\n';
hash.update(script);await writeFile(new URL('catalog.js',dist),script);
files.push('catalog.js');
const sw=await readFile(new URL('sw.js',src),'utf8');hash.update(sw);
await writeFile(new URL('sw.js',dist),sw.replace('__VERSION__',hash.digest('hex').slice(0,16)).replace('__ASSETS__',JSON.stringify(files.map(x=>'./'+x))));
console.log('Built '+fileURLToPath(dist));
