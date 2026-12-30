#!/usr/bin/env node
import http from 'node:http';
import path from 'node:path';
import { readFile, stat, watch } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || process.argv[2] || 5173);
const mime = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml',
  '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp'
};
async function sync() {
  const p = spawnSync(process.execPath,[path.join(root,'scripts/sync-styles.mjs')],{cwd:root,stdio:'inherit'});
  if(p.status!==0) throw Error('Could not generate CSS integration module');
}
await sync();
const stylesDir=path.join(root,'src/styles');
const abort=new AbortController();
(async()=>{
  try {
    const watcher=watch(stylesDir,{recursive:false,signal:abort.signal});
    let last=0;
    for await (const event of watcher){
      if(!event.filename?.endsWith('.css')) continue;
      if(Date.now()-last<200) continue;
      last=Date.now();
      try{await sync()}catch(e){console.error('CSS sync error',e)}
    }
  }catch(e){if(e.name!=='AbortError')console.warn('CSS watching unavailable:',e.message)}
})();
const server=http.createServer(async(req,res)=>{
 try{
  const raw=new URL(req.url||'/', 'http://localhost');
  let pathname=decodeURIComponent(raw.pathname);
  if(pathname==='/'||pathname==='')pathname='/index.html';
  const name=path.resolve(root,'.'+pathname);
  if(name!==root && !name.startsWith(root+path.sep)){
    res.writeHead(403);res.end('Forbidden');return;
  }
  const info=await stat(name);
  if(!info.isFile()){res.writeHead(404);res.end('Not found');return;}
  const data=await readFile(name);
  res.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream','Cache-Control':'no-store'});
  if(req.method!=='HEAD')res.end(data);else res.end();
 }catch(e){res.writeHead(404);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Promo Dashboard running at http://localhost:${port}`));
process.on('SIGINT',()=>{abort.abort();server.close()});
process.on('SIGTERM',()=>{abort.abort();server.close()});
