
const categories=['Общи','БАБХ','Алианц Здраве','България Иншурънс','КОНЕ','Шиндлер','Байер','Рош','Янтра Технолоджи','НАДЯ','Лифт Холд'];
let resources=[];
let allianzClientsUrl='';

const API='https://script.google.com/macros/s/AKfycbwlrTgLKxK6p_LnFnQ0RNQcPjTjjOterqWeKhcG6EPPOdJYiSag026K9aIi4xZPNiye/exec';
const $=id=>document.getElementById(id);
const operatorPage = Boolean($('forum'));
const resourcePage = Boolean($('contacts'));
const staticServiceLogin=document.querySelector('meta[name=hub-static-service],meta[name=hub-service-site]')!==null ||
  (location.hostname==='comnsense.github.io'&&location.pathname.startsWith('/CallCellBG-HUB/'));
const staticSessionKey='callcell-github-pages-service-session';
if(staticServiceLogin){
  const hostedContacts='https://callcell-bg-work-hub.slowtuna5.chatgpt.site/resources.html#contacts';
  document.querySelectorAll('a[href="'+hostedContacts+'"]').forEach(link=>{
    link.setAttribute('href','resources.html#contacts');
  });
}

const serviceSessionLimit=60*60*1000;let rows=[],notesData=[];
function status(t){$('status').textContent=t}function el(tag,txt,cls){const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n}function button(t,fn){const b=el('button',t,'secondary');b.type='button';b.onclick=fn;return b}function values(f){return Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,v.trim()]))}
async function readJson(response, message){
  let result;
  try{
    result=await response.json();
  }catch{
    throw Error(response.ok?message:message+' (HTTP '+response.status+')');
  }
  if(!result||typeof result!=='object'||Array.isArray(result)) throw Error(message);
  if(!response.ok) throw Error(result.error||message+' (HTTP '+response.status+')');
  return result;
}
async function api(action,data={}){
  const list=action==='list';
  let response;
  try{
    response=await fetch(list?API+'?action=list':API,{
      method:list?'GET':'POST',
      body:list?undefined:JSON.stringify({action,...data}),
      credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)
    });
  }catch(error){
    throw Error(error.name==='TimeoutError'?'Източникът на данни отговаря бавно. Опитайте отново.':'Връзката с източника на данни прекъсна. Опитайте отново.');
  }
  const out=await readJson(response,'Източникът на данни временно не върна очаквания отговор. Опитайте отново.');
  if(!out.ok) throw Error(out.error||'Източникът на данни не изпълни заявката.');
  return out;
}
async function load(){status('Зарежда се…');try{rows=(await api('list')).rows.filter(r=>categories.includes(r.category));topics();status(stamp())}catch(e){status('Съобщения: '+e.message)}}
async function publish(f,action,data){const author=$('author').value.trim();const b=f.querySelector('button');b.disabled=true;try{await api(action,{...data,author});f.reset();await load()}catch(e){status(e.message)}finally{b.disabled=false}}
function post(p){
  const n=el('div',null,'post');
  if(p.kind==='topic') n.append(el('div',p.category||'Общи','forumTag'),el('h3',p.title));
  const meta=el('div',null,'forumMeta');
  meta.append(el('strong',p.author),el('small',new Date(p.created_at).toLocaleString('bg-BG')));
  n.append(meta,el('div',p.body,'forumMessage'));
  const actions=el('div',null,'forumActions');
  actions.append(button('Редактирай',()=>{
    if(!session){requestAccess();return;}
    forumEditForm(p,n);
  }),button('Изтрий',async()=>{
    if(!session){requestAccess();return;}
    if(!confirm(p.kind==='topic'?'Да се изтрие съобщението и всички негови отговори?':'Да се изтрие отговорът?'))return;
    try{await protectedApi('forumDelete',{id:p.id});await load();}catch(e){status(e.message);}
  }));
  n.append(actions);
  return n;
}
function forumEditForm(p,n){if(!session){status('За редакция отключете Тел. указател с общата парола и се върнете в раздел „Съобщения“.');return;}if(n.querySelector('form'))return;const f=el('form');for(const [key,label,max] of [['title','Заглавие',150],['body','Съобщение',3000],['author','Автор',100]]){if(key==='title'&&p.kind!=='topic')continue;const l=el('label',label),i=el(key==='body'?'textarea':'input');i.name=key;i.maxLength=max;i.value=p[key]||'';l.append(i);f.append(l);}const b=el('button','Запази');f.append(b,button('Отказ',()=>f.remove()));f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await protectedApi('forumEdit',{id:p.id,...values(f)});await load();}catch(e){status(e.message);}finally{b.disabled=false;}};n.append(f);}
function docs(){
  if(!session||currentPage!=='docs'||$('resourceTools').hidden)return;
  const q=$('docSearch').value.toLowerCase(),root=$('documents');
  const list=el('ul',null,'resourceList');
  const name='Клиенти Алианц – списък';
  if(name.toLowerCase().includes(q)){
    const row=el('li');
    const href=staticServiceLogin?allianzClientsUrl:'/allianz-clients';
    if(href){
      const link=el('a',name);
      link.href=href;
      link.target='_blank';
      link.rel='noopener noreferrer';
      row.append(link,el('span','Google Sheets · Защитен достъп'));
    }else{
      row.append(el('strong',name),el('span','Връзката се настройва в Apps Script.'));
    }
    list.append(row);
  }
  for(const record of resources.filter(r=>r.title.toLowerCase().includes(q))){
    const row=el('li'),link=el('a',record.title),download=el('a','Изтегли');
    link.href=download.href=record.file;
    link.target=download.target='_blank';
    link.rel=download.rel='noopener noreferrer';
    download.download='';
    row.append(link,el('span','PDF'),download);
    list.append(row);
  }
  root.replaceChildren(list,el('small',stamp()));
}


if (operatorPage) {
for(const c of categories){const o=el('option',c);o.value=c;$('category').append(o)}const all=el('option','Всички проекти');all.value='*';$('category').prepend(all);$('category').value='*';
{const o=el('option','Избери проект');o.value='';o.disabled=true;o.selected=true;$('topicProject').append(o)}for(const c of categories){const o=el('option',c);o.value=c;$('topicProject').append(o)}
}
function projectFilters(selectId,containerId,items,render){const select=$(selectId), counts=new Map();for(const x of items){const c=x.category||'Общи';counts.set(c,(counts.get(c)||0)+1)}if(select.value!=='*'&&!counts.has(select.value))select.value='*';const wrap=$(containerId);wrap.replaceChildren();for(const c of ['*',...categories.filter(c=>counts.has(c))]){const b=button((c==='*'?'Всички':c)+' ('+(c==='*'?items.length:counts.get(c))+')',()=>{select.value=c;if(c!=='*')$(selectId==='category'?'topicProject':'noteProject').value=c;render()});b.classList.toggle('secondary',select.value!==c);b.setAttribute('aria-pressed',String(select.value===c));wrap.append(b)}}
function topics(){
  const topicsList=rows.filter(row=>row.kind==='topic');
  projectFilters('category','forumFilters',topicsList,topics);
  const query=$('topicSearch').value.trim().toLowerCase();
  const project=$('category').value;
  const root=$('topics');
  const repliesByTopic=new Map();
  for(const row of rows){
    if(!row.parent) continue;
    if(!repliesByTopic.has(row.parent)) repliesByTopic.set(row.parent,[]);
    repliesByTopic.get(row.parent).push(row);
  }
  root.replaceChildren();
  for(const topic of topicsList.reverse()){
    if(project!=='*' && topic.category!==project) continue;
    const replies=repliesByTopic.get(topic.id)||[];
    if(query && ![topic,...replies].some(row=>[row.title,row.body,row.author,row.category].join(' ').toLowerCase().includes(query))) continue;
    const card=el('article',null,'forumThread');
    const discussion=el('details',null,'forumDiscussion');
    discussion.append(el('summary',replies.length?'Отговори ('+replies.length+')':'Добави отговор'),...replies.map(post));
    const form=el('form');
    form.innerHTML='<label>Отговор<textarea name="body" required maxlength="3000"></textarea></label><button>Изпрати</button>';
    form.onsubmit=e=>{e.preventDefault();publish(form,'reply',{parent:topic.id,...values(form)})};
    discussion.append(form);
    discussion.open=Boolean(query);
    card.append(post(topic),discussion);
    root.append(card);
  }
  if(!root.children.length) root.append(el('p',query?'Няма съобщения за това търсене.':'Няма теми в избрания проект.','forumEmpty'));
}
if (operatorPage) {
$('newTopic').onsubmit=e=>{e.preventDefault();publish(e.target,'topic',values(e.target))};
$('category').onchange=topics;$('topicSearch').oninput=topics;$('refresh').onclick=load;try{$('author').value=localStorage.getItem('callcell-author')||'';$('author').oninput=()=>{try{localStorage.setItem('callcell-author',$('author').value)}catch(e){}}}catch(e){}
}
if ($('docSearch')) $('docSearch').oninput=docs;
let contactGeneration=0;
let session=null;
let expiryTimer;

async function sessionRequest(method='GET',password){
  if(staticServiceLogin){
    if(method==='POST'){
      const {token,expires}=await api('contactLogin',{password});
      const limit=Math.min(Number(expires),Date.now()+serviceSessionLimit);
      if(!/^[a-f0-9]{64}$/.test(token)||!Number.isSafeInteger(limit)||limit<=Date.now()){
        throw Error('Служебният вход не върна валидна сесия.');
      }
      const nextSession={token,expires:limit};
      try{sessionStorage.setItem(staticSessionKey,JSON.stringify(nextSession));}catch{}
      return nextSession;
    }
    try{
      const cached=JSON.parse(sessionStorage.getItem(staticSessionKey));
      if(method==='GET'&&cached&&cached.expires>Date.now()&&/^[a-f0-9]{64}$/.test(cached.token))return cached;
      sessionStorage.removeItem(staticSessionKey);
    }catch{}
    return null;
  }
  const response=await fetch('/service-session',{
    method,cache:'no-store',credentials:'same-origin',
    headers:method==='POST'?{'Content-Type':'application/json'}:undefined,
    body:method==='POST'?JSON.stringify({password}):undefined,
    signal:AbortSignal.timeout(method==='POST'?18000:5000)
  });
  const result=await readJson(response,'Служебният вход е временно недостъпен. Опитайте отново.');
  return result.session;
}

async function restoreSession(){
  try{session=await sessionRequest();}catch{session=null;}
}
function clearContacts(){if(!resourcePage)return;contactGeneration++;clearTimeout(contactDebounce);contactRows=[];$('contactForm').reset();$('contactResults').replaceChildren();$('contactStatus').textContent='';}
function renderSession(){
  clearTimeout(expiryTimer);
  if(session && session.expires<=Date.now()){
    session=null;
    clearContacts();
    clearPrivate();
  }
  if(resourcePage){
    $('contactForm').hidden=!session;
    if(session) $('sessionInfo').textContent='Достъп до '+new Date(session.expires).toLocaleString('bg-BG');
  }
  if(session) expiryTimer=setTimeout(()=>{
    renderSession();
    openPage(currentPage);
  },Math.max(0,session.expires-Date.now()));
}

function requestAccess(){
  const dialog=$('accessDialog');
  if(dialog.open) return;
  $('accessError').textContent='';
  dialog.showModal();
  $('contactPassword').focus();
}

$('accessCancel').onclick=()=>$('accessDialog').close();
$('accessDialog').addEventListener('close',()=>{$('accessForm').reset();});
$('accessForm').onsubmit=async event=>{
  event.preventDefault();
  const submit=event.currentTarget.querySelector('[type=submit]');
  submit.disabled=true;
  $('accessError').textContent='';
  try{
    const nextSession=await sessionRequest('POST',$('contactPassword').value);
    if(!$('accessDialog').open) return;
    session=nextSession;
    $('accessDialog').close();
    activeRefresh=null;
    openCurrentSection();
    if(currentPage==='contacts') $('contactQuery').focus();
  }catch(error){
    $('accessError').textContent=error.message;
  }finally{
    $('contactPassword').value='';
    submit.disabled=false;
  }
};
let contactSearching=false;
let contactDebounce,contactRows=[],contactSort='',contactAsc=true;
const contactPhoneFields=[
  ['Business Number','Служебен'],
  ['Business Number 2','Служебен 2'],
  ['Mobile','Мобилен'],
  ['Mobile 2','Мобилен 2'],
  ['Home','Домашен'],
  ['Home 2','Домашен 2'],
  ['Other','Друг номер'],
  ['Business Fax','Служебен факс'],
  ['Home Fax','Домашен факс']
];
const contactSummaryFields=['First Name','Last Name','Company Name','City'];
const contactSummaryKeys=new Set([...contactSummaryFields,...contactPhoneFields.map(([key])=>key)]);
const contactDetailsLabels={
  Email:'Имейл','ZIP Code':'Пощенски код',Street:'Улица',State:'Област',
  Country:'Държава',Remark:'Бележка',Organization:'Организация',
  'Job Title':'Длъжност',Position:'Позиция',Industry:'Отрасъл',Supervisor:'Ръководител'
};
function contactValue(record,key){
  return String(record[key]??'').trim();
}
function drawContacts(){
  const root=$('contactResults');
  root.replaceChildren();
  if(!contactRows.length)return;
  const table=el('table',null,'contactResultsTable');
  table.setAttribute('aria-label','Намерени контакти');
  const head=table.createTHead().insertRow();
  for(const [key,label] of [['name','Контакт'],['phone','Телефони и факс']]){
    const cell=el('th');
    cell.scope='col';
    if(contactSort===key)cell.setAttribute('aria-sort',contactAsc?'ascending':'descending');
    cell.append(button(label,()=>{
      contactAsc=contactSort!==key||!contactAsc;
      contactSort=key;
      drawContacts();
    }));
    head.append(cell);
  }
  const rows=contactRows.map(record=>({
    record,
    name:contactSummaryFields.slice(0,2).map(key=>contactValue(record,key)).filter(Boolean).join(' '),
    context:contactSummaryFields.slice(2).map(key=>contactValue(record,key)).filter(Boolean).join(' · '),
    phones:contactPhoneFields.map(([key,label])=>({label,value:contactValue(record,key)})).filter(item=>item.value)
  }));
  if(contactSort){
    const sortValue=row=>contactSort==='name'?row.name||row.context:row.phones[0]?.value||'';
    rows.sort((a,b)=>sortValue(a).localeCompare(sortValue(b),'bg',{numeric:true})*(contactAsc?1:-1));
  }
  const body=table.createTBody();
  for(const {record,name,context,phones} of rows){
    const row=body.insertRow(), contact=row.insertCell(), numbers=row.insertCell();
    if(name)contact.append(el('strong',name));
    if(context)contact.append(el('div',context,'contactContext'));
    if(!name&&!context)contact.append(el('span','—'));
    const extraFields=Object.keys(record).filter(key=>!contactSummaryKeys.has(key)&&contactValue(record,key));
    if(extraFields.length){
      const details=el('details',null,'contactDetails');
      details.append(el('summary','Подробности'));
      const list=el('dl');
      for(const key of extraFields){
        const value=el('dd');
        textLinks(value,contactValue(record,key));
        list.append(el('dt',contactDetailsLabels[key]||key),value);
      }
      details.append(list);
      contact.append(details);
    }
    if(!phones.length){
      numbers.textContent='—';
      continue;
    }
    const list=el('ul',null,'contactNumbers');
    for(const {label,value} of phones){
      const item=el('li');
      item.append(el('span',label),el('span',value,'contactNumber'));
      list.append(item);
    }
    numbers.append(list);
  }
  root.append(table);
}
if (resourcePage) $('contactForm').onsubmit=async e=>{e.preventDefault();const g=++contactGeneration;contactRows=[];$('contactResults').replaceChildren();const query=$('contactQuery').value.trim();if(query.length<3){$('contactStatus').textContent='Въведете поне 3 символа.';return;}$('contactStatus').textContent='Търсене…';contactSearching=true;try{const out=await protectedApi('contactSearch',{query});if(g!==contactGeneration)return;contactRows=out.results;$('contactStatus').textContent='Намерени: '+contactRows.length+(out.more?' · уточнете търсенето':'')+' · '+stamp();drawContacts();}catch(err){if(g===contactGeneration)$('contactStatus').textContent=err.message;}finally{contactSearching=false;}};
if (resourcePage) $('contactQuery').oninput=()=>{clearTimeout(contactDebounce);contactGeneration++;contactRows=[];$('contactResults').replaceChildren();contactDebounce=setTimeout(()=>{if(session&&currentPage==='contacts')$('contactForm').requestSubmit();},450);};if (resourcePage) $('contactQuery').onkeydown=e=>{if(e.key==='Escape'){$('contactQuery').value='';$('contactQuery').oninput();}};
window.addEventListener('pagehide',()=>{clearContacts();clearPrivate();});window.addEventListener('pageshow', async e => {
  if (!e.persisted) return;
  await restoreSession();
  renderSession();
  openPage(currentPage);
});

const loadHint='Натиснете „Зареди“, за да видите съдържанието на категорията.';
const navItems=[["home", "Начало"], ["docs", "Ресурси"], ["forum", "Съобщения"], ["contacts", "Тел. указател"], ["imaging", "ЯМР и КТ"], ["schindler", "Шиндлер – Асансьори"],["schindler-technicians","Шиндлер техници"], ["bfsa", "БАБХ – контакти и връзки"], ["lift-hold","Лифт Холд · Техници"],["kone","КОНЕ · Контакти"],["kone-technicians","Техници КОНЕ"],["bayer","Байер България ЕООД"],["yantra","Янтра Технолоджи"],["useful", "Полезни връзки и контакти"], ["allianz", "Помощни за Алианц"], ["clinics", "Алианц – лечебни заведения"], ["codes", "Алианц – Търсене кодове и покрития"], ["superdoc", "Откази Супердог Бг Иншурънс"], ["bg-health", "Помощни за БГ Иншурънс"], ["bg-deadlines","Срокове"],["bg-kasko", "БГ Иншурънс – Общо застраховане"],["schedule","График"]];


let currentPage='home', generation=0, timer=null, activeRefresh=null;
function stamp(){return 'Последно обновяване: '+new Date().toLocaleTimeString('bg-BG',{hour:'2-digit',minute:'2-digit'});}
function forumBusy(){return !!$('topics').querySelector('form:not(details form)')||[...$('topics').querySelectorAll('textarea,input')].some(n=>n.value.trim()||n===document.activeElement)||!!$('topics').querySelector('details[open]');}
async function refreshForum(){if(!forumBusy())await load();}
function scheduleRefresh(fn){activeRefresh=fn;timer=setInterval(()=>{if(!document.hidden)fn();},30000);}
const privatePages=navItems.slice(4).map(x=>x[0]);
function clearPrivate(){document.querySelectorAll('[data-resource-load]').forEach(n=>n.remove());activeRefresh=null;resources=[];allianzClientsUrl='';$('documents')?.replaceChildren();generation++;clearInterval(timer);document.querySelectorAll('.privateContent').forEach(n=>n.replaceChildren());}
function openPage(k){
  if(k===currentPage && activeRefresh){activeRefresh();return;}
  clearPrivate();
  clearContacts();
  currentPage=k;
  for(const [id] of navItems){
    const section=$(id);
    if(section) section.hidden=id!==k;
  }
  renderSession();
  if(k==='docs'){
    const tools=$('resourceTools');
    tools.hidden=true;
    if(!session){
      $('documents').append(el('p','За достъп до работните ресурси въведете служебната парола.'),
        button('Вход за работни ресурси',requestAccess));
      requestAccess();
      return;
    }
    const g=generation;
    let busy=false;
    const refresh=async()=>{
      if(busy||g!==generation||!session)return;
      busy=true;
      try{
        const out=await protectedApi('resourceList',{});
        if(g===generation&&session){
          resources=out.results;
          allianzClientsUrl=/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+(?:[/?#]|$)/.test(out.allianzClientsUrl||'')
            ? out.allianzClientsUrl : '';
          tools.hidden=false;
          docs();
        }
      }catch(error){
        if(g===generation)$('documents').textContent=error.message;
      }finally{busy=false;}
    };
    const load=button('Зареди',refresh);
    $('documents').after(load);
    load.dataset.resourceLoad='';
    refresh();
    return;
  }
  if(k==='forum'){rows=[];topics();load();}
  if(k==='contacts'){
    $('contactEntry').hidden=!!session;
    if(!session){requestAccess();return;}
    scheduleRefresh(()=>{
      if($('contactQuery').value.trim().length>=3&&!contactSearching&&!$('contactResults').querySelector('details[open]')) $('contactForm').requestSubmit();
    });
  }
  if(!privatePages.includes(k)) return;
  const root=$(k).querySelector('.privateContent');
  if(!root) return;
  if(['allianz','clinics'].includes(k)){
    const links=el('div',null,'quicklinks');
    links.append(externalLink('Доверени партньори Алианц','https://www.google.com/maps/d/viewer?hl=en&mid=1lsjhREjsYb2LPHPBc0u2GKoj71Ig6vcj&ll=42.53428547635659%2C25.763480501515367&z=8'));
    root.append(links);
  }
  if(!session&&!['imaging','bfsa','kone','bayer','yantra','bg-health'].includes(k)){
    root.append(button('Вход за служебен достъп',requestAccess));
    requestAccess();
    return;
  }
  if(directoryProjects.has(k))renderDirectory(k,root);
  else if(session||k!=='bg-health')renderPrivate(k,root);
  else root.append(button('Вход за редакция',requestAccess));
}
function textLinks(n,t){const parts=String(t||'').split(/(https:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}|(?:\+359|0)\d[\d /().-]{6,15}\d)/g);for(const p of parts){if(/^https:\/\//.test(p)||/^[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}$/.test(p)){const a=el('a',p);a.href=p.startsWith('https:')?p:'mailto:'+p;a.target='_blank';a.rel='noopener noreferrer';n.append(a);}else if(/^(?:\+359|0)\d[\d /().-]{6,15}\d$/.test(p)){n.append(document.createTextNode(p));}else n.append(document.createTextNode(p));}}
function block(parent,t,cls=''){if(!t)return;const n=el('div',null,cls);textLinks(n,t);parent.append(n);return n;}
function norm(t){return String(t||'').toLowerCase().normalize('NFKC').replace(/ё/g,'е');}
const coverageSearchTerms={
  'бременност':['бремен','женска консултация','фетална морфология','пренатал','биохимичен скрининг','кардиотокограф','доплер','раждан','родоразреш','002.008'],
  'физиотерапия':['физиотерап','рехабилитац','кинезитерап','лечебна физкултура','лечебна гимнастика','електротерап','магнитотерап','лазертерап','ултразвукова терапия']
};
const childbirthHelp=[
  {category:'Раждане',title:'Фиксирана сума',body:'Обяснявате, че е фиксирана сума. Проверявате код 002.008 / 002.008.002.'},
  {category:'Раждане',title:'Документи за фиксирана сума',body:'Епикриза + Заявление за обезщетение (винаги, дори при онлайн подаване, защото е фиксирана сума).',note:'Фрагментът е от смесена таблица; проверете приложимостта.'}
];
function childbirthRows(rows){
  const titles=new Set(rows.filter(row=>norm(row.category).trim()==='раждане').map(row=>norm(row.title).trim()));
  return [...rows,...childbirthHelp.filter(row=>!titles.has(norm(row.title)))];
}
function queryMatch(r,q,extraTerms=[]){const aliases={'скенер':'кт кат компютърни томографии','mri':'ямр ядрено-магнитен','ct':'кт кат','раздвижване':'физиотерапия кинезитерапия','очила':'корекционни диоптрични','камера на стомаха':'гастроскопия ендоскопски','камера на дебелото черво':'колоноскопия ендоскопски','умъртвяване':'пулпит ендодонт','щитовидна':'tsh ft3 ft4 хормонални'};const hay=norm(Object.values(r).join(' '));return !q||hay.includes(q)||extraTerms.some(term=>hay.includes(term))||(aliases[q]||'').split(' ').filter(Boolean).some(v=>hay.includes(v));}
async function protectedApi(action,d){try{return await api(action,{...d,token:session?.token});}catch(e){if(e.message==='SESSION_EXPIRED'){session=null;sessionRequest('DELETE').catch(()=>{});activeRefresh=null;openPage(currentPage);}throw e;}}
function renderPrivate(k,root){const g=generation;const toolbar=el('div',null,'tools'),q=el('input'),statusLine=el('p'),filters=el('div',null,'tools'),results=el('div',null,'tiles');q.placeholder='Търсене по всички полета…';toolbar.append(q);root.append(toolbar,filters,statusLine,results);if(!session)toolbar.append(button('Вход за редакция',requestAccess));if(k==='bfsa'){
  const central=el('details');
  central.append(el('summary','Централно управление и полезни връзки'));
  bfsaCentral(central);
  root.append(central);
  root.insertBefore(el('h3','Областни контакти'),toolbar);
}let loaded=false;statusLine.textContent=loadHint;statusLine.setAttribute('role','status');let data=[],viewRows=[],filter='*',busy=false,editing=false;let area='*',bfsaView='title';const external=['schindler','clinics'].includes(k);const fields=k==='imaging'?['title','city','address','phone','type','priceMRI','priceCT','contrast','confirm','hours','email','note']:k==='useful'?['project','title','body']:k==='bfsa'?['title','category','body']:k==='allianz'?['category','title','code','check','action','docs','answer','warning','body','note']:['title','body'];const labels={title:'Наименование',city:'Град',address:'Адрес',phone:'Телефон',type:'Вид (ЯМР / КТ / друго)',priceMRI:'Цена ЯМР',priceCT:'Цена КТ',contrast:'Контраст',confirm:'Потвърждение',hours:'Работно време',email:'Имейл',note:'Забележка',project:'Проект',body:'Информация',category:'Категория',code:'Код',check:'Проверка',action:'Действия',docs:'Документи (по редове)',answer:'Към клиента',warning:'Предупреждение'};const editable=!!session&&['imaging','useful','allianz','bg-health','bfsa'].includes(k);const filterKey=k==='clinics'?'Населено място':k==='schindler'?'Град':k==='imaging'?'city':k==='useful'?'project':k==='codes'?'module':'category';
function edit(r={}){if(editing)return;editing=true;const f=el('form',null,'card');f.append(el('h3',r.id?'Редакция':'Нов запис'));for(const key of fields){const l=el('label',labels[key]||key),i=el(['body','note','docs','answer','action','check','warning'].includes(key)?'textarea':'input');i.name=key;i.value=r[key]||'';i.required=key==='title';l.append(i);f.append(l);}const save=el('button','Запази');f.append(save,button('Отказ',()=>{editing=false;f.remove();}));f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await protectedApi('privateSave',{kind:k,id:r.id,record:values(f)});editing=false;f.remove();await refresh();}catch(e){statusLine.textContent=e.message;}finally{save.disabled=false;}};root.insertBefore(f,results);}
if(editable)toolbar.append(button('Добави',()=>edit()));
if(k==='codes') toolbar.append(el('p','Търсете по код, услуга или модул. Проверете приложимото покритие по полицата.','notice'));
const modules={'001':'Извънболнична помощ','002':'Болнична помощ','003':'Критично състояние','004':'Здравни стоки','005':'Дентална помощ','006':'Профилактика','007':'Други'};if(k==='bg-kasko')block(root,'Налични инструкции: Каско. За други видове общо застраховане проверете приложимата процедура; не прилагайте автоматично правилата за Каско.','warning');function draw(){if(g!==generation||!loaded)return;filters.replaceChildren();const keys=[...new Set(viewRows.map(r=>r[filterKey]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'bg'));if(k!=='bfsa')for(const v of ['*',...keys]){const b=button(v==='*'?'Всички':(k==='codes'?v+' · '+modules[v]:v),()=>{filter=v;draw();});b.classList.toggle('secondary',filter!==v);filters.append(b);}if(k==='bfsa'){
  const modes=el('div',null,'tools');
  for(const [key,label] of [['title','По области'],['category','По отдели']]){
    const control=button(label,()=>{bfsaView=key;draw();});
    control.classList.toggle('secondary',bfsaView!==key);
    control.setAttribute('aria-pressed',String(bfsaView===key));
    modes.append(control);
  }
  filters.append(modes);
  for(const [label,options,selected,change] of [
    ['Област',[...new Set(data.map(r=>r.title))],area,value=>{area=value;}],
    ['Отдел',keys,filter,value=>{filter=value;}]
  ]){
    const field=el('label',label);
    const select=el('select');
    for(const value of ['*',...options]){
      const option=el('option',value==='*'?(label==='Област'?'Всички области':'Всички отдели'):value);
      option.value=value;
      select.append(option);
    }
    select.value=selected;
    select.onchange=()=>{change(select.value);draw();};
    field.append(select);
    filters.append(field);
  }
}const query=norm(q.value.trim());const extraTerms=['codes','allianz'].includes(k)?(Object.hasOwn(coverageSearchTerms,query)?coverageSearchTerms[query]:[]):[];const list=viewRows.filter(r=>(area==='*'||r.title===area)&&(filter==='*'||r[filterKey]===filter)&&queryMatch(k==='bfsa'?{...r,keys:({'Контрол на храните':'магазини ресторанти хигиена срок годност храни','Растителна защита':'ПРЗ пестициди пръскане','Здравеопазване на животните':'ферми кучета животни ушни марки заболявания','Деловодство':'жалба сигнал входящ номер'})[r.category]||''}:r,query,extraTerms));results.replaceChildren();
if(k==='codes' && query==='бременност'){
  const childbirth=el('section',null,'notice');
  childbirth.append(el('h3','Раждане'));
  for(const item of childbirthHelp){
    childbirth.append(el('strong',item.title),el('p',item.body));
    if(item.note) childbirth.append(el('p',item.note,'warning'));
  }
  results.append(childbirth);
}
statusLine.textContent=list.length?'Намерени: '+list.length:'Няма записи за избраните критерии.';if(['imaging','bfsa','useful','allianz'].includes(k)){results.classList.add('tableResults');let cols=k==='imaging'?['title','city','address','phone','note']:k==='bfsa'?['title','category','body']:k==='useful'?['title','body','note']:['category','title','check','action','docs','answer','warning','body','note'];if(k==='allianz')cols=cols.filter(key=>list.some(r=>String(r[key]||'').trim()));const groups=k==='useful'?[...new Set(list.map(r=>r.project||'Други'))]:k==='bfsa'?[...new Set(list.map(r=>r[bfsaView]))].sort((a,b)=>a.localeCompare(b,'bg')):[''];for(const group of groups){const wrap=el('div',null,'projectTable');if(group)wrap.append(el('h3',group));const t=el('table'),h=el('thead'),hr=el('tr');for(const key of cols)hr.append(el('th',k==='bfsa'?({title:'Област',category:'Отдел',body:'Контакти'})[key]:labels[key]||key));if(editable)hr.append(el('th','Действия'));h.append(hr);t.append(h);const body=el('tbody'),seen=new Set();for(const r of list){if(group&&(k==='bfsa'?r[bfsaView]:(r.project||'Други'))!==group)continue;const sig=JSON.stringify(cols.map(key=>norm(r[key]).replace(/\s+/g,' ').trim()));if(seen.has(sig))continue;seen.add(sig);const tr=el('tr');for(const key of cols){const td=el('td');textLinks(td,r[key]);if(key==='answer')td.classList.add('client');tr.append(td);}if(editable){const td=el('td');if(r.id)td.append(button('Редактирай',()=>edit(r.sourceRecord||r)),button('Изтрий',async()=>{if(confirm('Изтриване на записа?')){try{await protectedApi('privateDelete',{kind:k,id:r.id});await refresh();}catch(e){statusLine.textContent=e.message;}}}));tr.append(td);}body.append(tr);}t.append(body);wrap.append(t);results.append(wrap);}return;}if(k==='schindler'||k==='codes'||k==='clinics'){results.classList.add('tableResults');const table=el('table');let cols=k==='schindler'?['№','Статус (оригинал)','Сериен номер','АСН','Обект','Адрес','Техник','Телефон','Град']:k==='clinics'?['№','Лечебно заведение','Филиал','Населено място','Вид','Дейност']:['code','title'];if(k==='clinics')cols=cols.filter(key=>list.some(r=>String(r[key]||'').trim()));const head=el('tr');for(const key of cols)head.append(el('th',key==='code'?'Код':key==='title'?'Покритие':key));const thead=el('thead');thead.append(head);table.append(thead);const tbody=el('tbody');let last='';for(const r of list){if(k==='codes'&&last!==r.module){last=r.module;const tr=el('tr'),td=el('td',last+' · '+modules[last],'moduleRow');td.colSpan=2;tr.append(td);tbody.append(tr);}const tr=el('tr');for(const key of cols){const td=el('td');textLinks(td,r[key]);tr.append(td);}tbody.append(tr);}table.append(tbody);results.append(table);return;}for(const r of list){const c=el('article',null,'card');c.append(el('h3',[r.code,r.title].filter(Boolean).join(' ')||'Резултат'));if(k==='allianz'){block(c,r.check,'system');block(c,r.action,'action');if(r.docs){c.append(el('strong','Необходими документи'));for(const d of r.docs.split('\n').filter(Boolean)){const l=el('label',null,'checkline'),i=el('input');i.type='checkbox';l.append(i,document.createTextNode(d));c.append(l);}}block(c,r.body,'sourcebody');block(c,r.answer,'client');block(c,r.warning,'warning');block(c,r.note,'warning');}else if(k==='imaging'){for(const key of fields.slice(1))if(r[key])block(c,labels[key]+': '+r[key]);}else if(external){for(const [key,v] of Object.entries(r))if(v)block(c,key+': '+v);}else{if(k==='bfsa'&&r.category)block(c,r.category);block(c,r.body,k==='superdoc'?'superdocAnswer':'');block(c,r.note,'warning');}if(k==='superdoc')c.append(button('Копирай отказа',async()=>{try{await navigator.clipboard.writeText(r.body);statusLine.textContent='Текстът е копиран.';}catch(e){statusLine.textContent='Копирането не е достъпно.';}}));if(editable){c.append(button('Редактирай',()=>edit(r)),button('Изтрий',async()=>{if(!confirm('Изтриване на записа за всички?'))return;try{await protectedApi('privateDelete',{kind:k,id:r.id});await refresh();}catch(e){statusLine.textContent=e.message;}}));}if(r.updated_at)c.append(el('small','Обновено: '+new Date(r.updated_at).toLocaleString('bg-BG')));results.append(c);}}
async function refresh(){if(busy||editing||g!==generation)return;busy=true;statusLine.textContent='Зарежда се…';try{const out=await (k==='bfsa'&&!session?api('publicBFSA'):k==='imaging'&&(!session)?api('publicImaging'):protectedApi(external?'externalSearch':'privateList',{kind:k,query:q.value.trim()}));if(g!==generation)return;data=k==='allianz'?childbirthRows(out.results):out.results;
viewRows=k==='bfsa'?data.flatMap(bfsaDepartmentRows):data;
loaded=true;
if(k==='codes') data.forEach(r=>r.module=r.code.slice(0,3));
draw();if(out.more)statusLine.textContent+=' · уточнете търсенето';statusLine.textContent+=' · '+stamp();}catch(e){if(g===generation)statusLine.textContent=e.message;}finally{busy=false;}}
let searchTimer;
q.oninput=()=>{
  clearTimeout(searchTimer);
  searchTimer=setTimeout(draw,120);
};
if(k==='codes'||k==='allianz'){
  const presets=k==='codes'?['Бременност','Физиотерапия']:['Бременност'];
  for(const label of presets){
    toolbar.append(button(label,()=>{
      q.value=label;
      filter='*';
      if(loaded)draw();
      else refresh();
    }));
  }
}
if(k!=='allianz') toolbar.append(button('Зареди',refresh));
if(session || k==='bfsa' || k==='imaging') refresh();
}
function sectionUrl(id) {
  const page = ['home','forum','schedule'].includes(id) ? 'index.html' :
    insuranceSections.includes(id) ? 'index3.html' :
    directorySections.includes(id) ? 'index2.html' : 'resources.html';
  return page + '#' + id;
}
function navigate(id) {
  if (!$(id)) {
    location.href = sectionUrl(id);
    return;
  }
  const hash = '#' + id;
  if (location.hash !== hash) history.pushState(null, '', hash);
  openCurrentSection();
}
function openCurrentSection() {
  const id = location.hash.slice(1);
  const mapped = ['bg-exclusions','bg-claims','bg-templates'].includes(id) ? 'bg-health' : id;
  const requested = navItems.some(([key]) => key === mapped) && $(mapped);
  const target = requested ? mapped : document.body.dataset.defaultSection || (operatorPage ? 'home' : 'docs');
  openPage(target);
  highlightMenu(id || target);
  const url=new URL(location.href);
  if(!staticServiceLogin&&url.searchParams.get('service-login')==='1'){
    url.searchParams.delete('service-login');
    history.replaceState(history.state,'',url);
    if(!session)requestAccess();
  }
  if(id==='bg-claims') $('claims-guide')?.scrollIntoView();
  if(id==='bg-exclusions') {
    const exclusions=document.querySelector('[data-note-category="4"]');
    if(exclusions){document.dispatchEvent(new Event('hub:show-exclusions'));exclusions.open=true;exclusions.scrollIntoView();}
  }
}
document.querySelectorAll('nav button[data-page]').forEach(b => {
  b.onclick = () => navigate(b.dataset.page);
});
function highlightMenu(id){
  const menu=$('hub-nav');
  for(const anchor of menu.querySelectorAll('a')){
    const url=new URL(anchor.href);
    const samePage=url.pathname.replace(/\.html$/,'').replace(/\/index$/,'/')===location.pathname.replace(/\.html$/,'').replace(/\/index$/,'/');
    const active=samePage&&(url.hash.slice(1)===id||(!url.hash&&id==='home'));
    if(!active){anchor.removeAttribute('aria-current');continue;}
    anchor.setAttribute('aria-current','page');
    let group=anchor.closest('details');
    while(group){group.open=true;group=group.parentElement.closest('details');}
  }
}
const menuToggle=document.querySelector('.hubMenuToggle');
menuToggle.onclick=()=>menuToggle.setAttribute('aria-expanded',String(menuToggle.closest('aside').classList.toggle('is-open')));
if(resourcePage) $('contactEntry').onclick=requestAccess;
window.addEventListener('popstate', openCurrentSection);
window.addEventListener('focus',async()=>{
  const dialog=$('accessDialog');
  const password=$('contactPassword');
  if(!dialog.open||password.value||session)return;
  try{
    const shared=await sessionRequest();
    if(!shared||!dialog.open||password.value||session)return;
    session=shared;
    dialog.close();
    activeRefresh=null;
    openCurrentSection();
  }catch{}
});



const insuranceSections=["allianz", "clinics", "codes", "imaging", "bg-health", "superdoc", "bg-kasko", "bg-deadlines", "bg-exclusions", "bg-claims", "bg-templates"];
const directorySections=["schindler","schindler-technicians", "lift-hold", "kone", "kone-technicians", "bfsa", "bayer", "yantra"];

document.querySelectorAll('[data-technician-directory]').forEach(initializeTechnicianDirectory);
const initialSection=location.hash.slice(1)||document.body.dataset.defaultSection||(operatorPage?'home':'docs');
const immediateSections=['home','forum','kone','lift-hold','kone-technicians','schindler-technicians','schedule'];
if(!new URLSearchParams(location.search).has('service-login')&&immediateSections.includes(initialSection)&&$(initialSection)){
  openCurrentSection();
  restoreSession().then(()=>{
    if(currentPage==='kone'&&session)openPage('kone');
    else renderSession();
  });
}else restoreSession().then(openCurrentSection);
