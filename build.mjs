import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,rm,writeFile,copyFile} from 'node:fs/promises';
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',png:'image/png',webp:'image/webp',tsv:'text/tab-separated-values; charset=utf-8'};
const assets={};
const escapeHtml=value=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
function tableMarkup(headers,rows,regionOf){
  const cell=(value,index)=>{
    const text=escapeHtml(value||'—');
    if(value&&/^(Телефон|Служебен номер|Личен номер)$/.test(headers[index])){
      return value.split(/\s*\/\s*/).map(number=>{
        const digits=number.replace(/\s/g,'');
        const label=escapeHtml(number);
        return /^0\d{9}$/.test(digits)?'<a href="tel:'+digits+'">'+label+'</a>':label;
      }).join(' / ');
    }
    if(/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(value))return '<a href="mailto:'+text+'">'+text+'</a>';
    return text;
  };
  return '<div class="tableResults directoryTable"><table><thead><tr>'+
    headers.map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(row=>{
      const region=regionOf?' data-region="'+escapeHtml(regionOf(row))+'"':'';
      return '<tr'+region+'>'+row.map((value,index)=>'<td>'+cell(value,index)+'</td>').join(' ')+'</tr>';
    }).join('')+
    '</tbody></table></div>';
}
async function readTechnicians(file,columns){
  const data=await readFile('site/'+file+'-technicians.tsv','utf8');
  return data.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
    const fields=line.split('\t');
    return Array.from({length:columns},(_,index)=>(fields[index]||'').trim());
  });
}
const technicians={
  KONE:{headers:['Техник / изпълнител','Телефон','Екип','Квартал / обект','Район','Допълнителни данни'],
    regionOf:([,,team])=>team.replace(/^\*?[BВ]\d+\s*-?\s*/, '').replace(/^София МС$/, 'София')||'Без указан район на екипа',
    rows:(await readTechnicians('kone',6)).map(([name,team,object,area,extra,phone])=>[name,phone,team,object,area,extra])},
  LIFT:{headers:['Район','Контакт','Позиция','Служебен номер','Личен номер'],
    regionOf:row=>row[0],rows:await readTechnicians('lift-hold',5)},
  SCHINDLER:{headers:['Име','Роля / отдел','Телефон','Имейл'],rows:await readTechnicians('schindler',4)}
};

for(const name of (await readdir('site')).sort()){
  const type=types[name.split('.').at(-1)];
  if(!type) throw Error('Unsupported asset: '+name);
  let content=await readFile('site/'+name);
  if(name==='index2.html'){
    let html=content.toString('utf8');
    for(const [key,{headers,rows,regionOf}] of Object.entries(technicians)){
      const slot='<!-- '+key+'_TABLE -->';
      if(!html.includes(slot))throw Error('Missing technician table slot: '+key);
      html=html.replace(slot,tableMarkup(headers,rows,regionOf))
        .replace('<!-- '+key+'_COUNT -->','Намерени записи: '+rows.length);
    }
    content=Buffer.from(html);
  }
  const etag='"'+createHash('sha256').update(content).digest('hex')+'"';
  assets[name]={type,etag,bytes:content.toString('base64')};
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
