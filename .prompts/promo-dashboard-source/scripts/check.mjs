import { readFile, readdir, stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const sync=spawnSync(process.execPath,[path.join(root,'scripts/sync-styles.mjs')],{stdio:'inherit'});
if(sync.status!==0)process.exit(1);
async function walk(dir){
 const out=[];
 for(const ent of await readdir(dir,{withFileTypes:true})){
  const p=path.join(dir,ent.name);
  if(ent.isDirectory())out.push(...await walk(p));else if(ent.isFile())out.push(p);
 }
 return out;
}
let total=0;
for(const file of await walk(path.join(root,'src'))){
 if(!file.endsWith('.js'))continue;
 const p=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
 if(p.status!==0){console.error('Invalid JS:',file,p.stderr);process.exit(1)}
 total++;
}
const html=await readFile(path.join(root,'index.html'),'utf8');
if(!html.includes('<div id="root"></div>'))throw Error('Missing React mount point');
if(!html.includes('style-source.generated.js'))throw Error('Missing generated theme loader');
if(!html.includes('main.js'))throw Error('Missing app entry');
console.log(`PASS: ${total} JS files parsed; HTML entrypoint and styles loader present.`);
