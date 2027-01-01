import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('./dist',import.meta.url));
const portArg=process.argv.indexOf('--port');
const port=Number(process.env.PORT||((portArg>=0)?process.argv[portArg+1]:4173));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,'http://localhost'),f=resolve(root,'.'+decodeURIComponent(u.pathname));
    if(!f.startsWith(root+'/')&&f!==root)throw Error('bad path');
    const path=(await stat(f)).isDirectory()?join(f,'index.html'):f;
    res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');
    res.setHeader('Cache-Control','no-cache');
    res.end(await readFile(path));
  }catch{res.writeHead(404);res.end('Not Found')}
}).listen(port,'0.0.0.0',()=>console.log('AniChan Web ready at http://localhost:'+port));
