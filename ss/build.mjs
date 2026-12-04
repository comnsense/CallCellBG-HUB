import {mkdir,readFile,readdir,rm,writeFile,copyFile} from 'node:fs/promises';
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',webp:'image/webp'};
const assets={};
for(const name of (await readdir('site')).sort()){
  const type=types[name.split('.').at(-1)];
  if(!type) throw Error('Unsupported asset: '+name);
  assets[name]={type,bytes:(await readFile('site/'+name)).toString('base64')};
}
const hub=await readFile('site/hub.js','utf8');
const apiURL=hub.match(/^const API='(https:\/\/script\.google\.com\/[^']+)'/m)?.[1];
if(!apiURL) throw Error('Missing Apps Script endpoint');
const handler=await readFile('worker/handler.mjs','utf8');
await rm('dist',{recursive:true,force:true});
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
await writeFile('dist/server/index.js',handler+'\nexport default createWorker('+JSON.stringify(assets)+','+JSON.stringify(apiURL)+');\n');
