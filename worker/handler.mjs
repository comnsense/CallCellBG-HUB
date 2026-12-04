const clientsPath = '/allianz-clients';
const clientsSheet = 'https://docs.google.com/spreadsheets/d/16NA2FfDcgKjRogoFNM80ohLZTovwf8Fu/edit?usp=sharing&ouid=115139880877609073866&rtpof=true&sd=true';
const noStore = {'Cache-Control':'no-store','Referrer-Policy':'no-referrer'};

const sessionPath = '/service-session';
const cookieName = '__Host-callcell-session';
const hour = 3600000;
const tokenPattern = /^[a-f0-9]{64}$/;

function readSession(request){
  const pair=(request.headers.get('Cookie')||'').split(';').map(value=>value.trim()).find(value=>value.startsWith(cookieName+'='));
  const [token,expiry]=(pair?.slice(cookieName.length+1)||'').split('.');
  const expires=Number(expiry);
  return tokenPattern.test(token)&&Number.isSafeInteger(expires)&&expires>Date.now()?{token,expires}:null;
}

function sessionCookie(session){
  const seconds=session?Math.ceil((session.expires-Date.now())/1000):0;
  const value=session?session.token+'.'+session.expires:'';
  return cookieName+'='+value+'; Path=/; Max-Age='+seconds+'; Secure; HttpOnly; SameSite=Lax';
}

function sameOrigin(request, url){
  const origin=request.headers.get('Origin');
  // Same-origin forms with a strict referrer policy can send an opaque origin.
  return origin===url.origin || ((origin===null||origin==='null')&&request.headers.get('Sec-Fetch-Site')==='same-origin');
}

function sessionJson(value,status=200,headers={}){
  return Response.json(value,{status,headers:{...noStore,...headers}});
}

function passwordPage(message='', status=200) {
  const error = message ? '<p class="error" role="alert">'+message+'</p>' : '';
  return new Response(`<!doctype html>
<html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Клиенти Алианц – списък · CALLCELL BG HUB</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:1rem;background:#edf4f8;color:#173c56;font:1rem/1.5 system-ui,sans-serif}
main{width:min(100%,28rem);padding:clamp(1rem,5vw,2rem);background:white;border:1px solid #cfe0eb;border-radius:16px;box-shadow:0 8px 26px #173c5615}
h1{margin:0 0 1rem;font-size:1.55rem}label{display:block;font-weight:650;margin-bottom:.35rem}input,button{width:100%;min-height:44px;font:inherit;border-radius:8px;padding:.6rem .75rem}
input{border:1px solid #9db9ca}button{margin-top:.75rem;border:0;background:#075582;color:white;font-weight:650;cursor:pointer}.error{color:#a12727}
:focus-visible{outline:3px solid #2784ab;outline-offset:2px}
</style>
<main><h1>Клиенти Алианц – списък</h1>
<form method="post" action="${clientsPath}">
<label for="password">Служебна парола</label>
<input id="password" name="password" type="password" autocomplete="current-password" maxlength="256" required>
${error}<button>Отвори списъка</button>
</form></main></html>`, {status,headers:{
    ...noStore,'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'same-origin',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://docs.google.com; base-uri 'none'; frame-ancestors 'none'"
  }});
}

export function createWorker(assets, apiURL, upstreamFetch=fetch) {
  function callBackend(action, data) {
    return upstreamFetch(apiURL, {
      method:'POST',
      headers:{'Content-Type':'text/plain;charset=UTF-8'},
      body:JSON.stringify({action,...data}),
      signal:AbortSignal.timeout(15000)
    });
  }

  async function login(password){
    if(typeof password!=='string'||!password||password.length>256) return {status:400,error:'Въведете служебната парола.'};
    const response=await callBackend('contactLogin',{password});
    if(!response.ok) throw Error('Login backend unavailable');
    const result=await response.json();
    if(result.ok!==true||!tokenPattern.test(result.token)){
      if(String(result.error||'').includes('Временно ограничение')) return {status:429,error:'Временно ограничение. Опитайте след минута.'};
      return {status:401,error:'Паролата не е потвърдена. Проверете я и опитайте отново.'};
    }
    const now=Date.now();
    const expires=Math.min(Number(result.expires),now+hour);
    if(!Number.isSafeInteger(expires)||expires<=now) throw Error('Invalid session expiry');
    return {session:{token:result.token,expires}};
  }

  async function sheetRedirect(session, clearOnExpiry=false){
    try{
      const response=await callBackend('resourceList',{token:session.token});
      if(!response.ok) throw Error('Session backend unavailable');
      const result=await response.json();
      if(result.ok===true) return new Response(null,{status:303,headers:{...noStore,Location:clientsSheet}});
      if(result.error==='SESSION_EXPIRED'){
        const page=passwordPage('Сесията е изтекла. Въведете служебната парола.',401);
        if(clearOnExpiry) page.headers.set('Set-Cookie',sessionCookie(null));
        return page;
      }
      return passwordPage('Достъпът временно не е потвърден. Опитайте отново.',502);
    }catch{
      return passwordPage('Входът временно е недостъпен. Опитайте отново.',502);
    }
  }

  return {async fetch(request) {
    const url = new URL(request.url);
    if(url.pathname===sessionPath){
      if(!sameOrigin(request,url)) return sessionJson({error:'Заявката е отказана.'},403);
      if(request.method==='GET') return sessionJson({session:readSession(request)});
      if(request.method==='DELETE') return sessionJson({session:null},200,{'Set-Cookie':sessionCookie(null)});
      if(request.method!=='POST') return sessionJson({error:'Неподдържана заявка.'},405,{Allow:'GET, POST, DELETE'});
      if(Number(request.headers.get('Content-Length'))>4096) return sessionJson({error:'Заявката е твърде голяма.'},413);
      let body;
      try{body=await request.json();}catch{return sessionJson({error:'Въведете служебната парола.'},400);}
      try{
        const result=await login(body?.password);
        if(!result.session) return sessionJson({error:result.error},result.status);
        return sessionJson({session:result.session},200,{'Set-Cookie':sessionCookie(result.session)});
      }catch{
        return sessionJson({error:'Входът временно е недостъпен. Опитайте отново.'},502);
      }
    }

    if(url.pathname===clientsPath || url.pathname===clientsPath+'/'){
      if(request.method==='GET'){
        const session=readSession(request);
        return session?sheetRedirect(session,true):passwordPage();
      }
      if(request.method!=='POST') return new Response(null,{status:405,headers:{...noStore,Allow:'GET, POST'}});
      if(!sameOrigin(request,url)) return passwordPage('Отворете защитената връзка от CALLCELL BG HUB и опитайте отново.',403);
      if(Number(request.headers.get('Content-Length'))>4096) return new Response(null,{status:413,headers:noStore});
      let form;
      try{form=await request.formData();}catch{return passwordPage('Въведете служебната парола.',400);}
      const token=form.get('token');
      if(typeof token==='string'&&tokenPattern.test(token)) return sheetRedirect({token});
      try{
        const result=await login(form.get('password'));
        if(!result.session) return passwordPage(result.error,result.status);
        return new Response(null,{status:303,headers:{...noStore,Location:clientsSheet,'Set-Cookie':sessionCookie(result.session)}});
      }catch{
        return passwordPage('Входът временно е недостъпен. Опитайте отново.',502);
      }
    }

    if(request.method!=='GET'&&request.method!=='HEAD') return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    const key=url.pathname.replace(/^\//,'').replace(/\/$/,'')||'index.html';
    const name=Object.hasOwn(assets,key)?key:key+'.html';
    if(!Object.hasOwn(assets,name)) return new Response('Страницата не е намерена.',{status:404});
    const asset=assets[name];
    const headers={'Content-Type':asset.type,'Cache-Control':name.endsWith('.html')?'no-cache':'private, max-age=300','X-Content-Type-Options':'nosniff'};
    if(asset.etag){
      headers.ETag=asset.etag;
      const tags=(request.headers.get('If-None-Match')||'').split(',').map(tag=>tag.trim().replace(/^W\//,''));
      if(tags.includes('*')||tags.includes(asset.etag)) return new Response(null,{status:304,headers});
    }
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset.bytes),char=>char.charCodeAt(0)),{headers});
  }};
}
