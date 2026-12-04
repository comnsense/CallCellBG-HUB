const clientsPath = '/allianz-clients';
const clientsSheet = 'https://docs.google.com/spreadsheets/d/16NA2FfDcgKjRogoFNM80ohLZTovwf8Fu/edit?usp=sharing&ouid=115139880877609073866&rtpof=true&sd=true';
const noStore = {'Cache-Control':'no-store','Referrer-Policy':'no-referrer'};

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
    ...noStore,'Content-Type':'text/html; charset=utf-8',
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

  return {async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if(url.pathname===clientsPath || url.pathname===clientsPath+'/'){
      if(request.method==='GET') return passwordPage();
      if(request.method!=='POST') return new Response(null,{status:405,headers:{...noStore,Allow:'GET, POST'}});
      if(request.headers.get('Origin')!==url.origin) return new Response(null,{status:403,headers:noStore});
      if(Number(request.headers.get('Content-Length'))>4096) return new Response(null,{status:413,headers:noStore});
      let form;
      try{form=await request.formData();}catch{
        return passwordPage('Въведете служебната парола.',400);
      }
      const password=form.get('password');
      const token=form.get('token');
      const useSession=typeof token==='string' && /^[a-f0-9]{64}$/.test(token);
      if(!useSession&&(typeof password!=='string'||!password||password.length>256)) return passwordPage('Въведете служебната парола.',400);
      try{
        const response=useSession
          ? await callBackend('resourceList',{token})
          : await callBackend('contactLogin',{password});
        if(!response.ok) return passwordPage('Входът временно е недостъпен. Опитайте отново.',502);
        const result=await response.json();
        if(useSession){
          if(result.ok!==true) return passwordPage('Сесията не е потвърдена. Въведете служебната парола.',401);
          return new Response(null,{status:303,headers:{...noStore,Location:clientsSheet}});
        }
        if(result.ok!==true||typeof result.token!=='string'||!result.token){
          if(String(result.error||'').includes('Временно ограничение')) return passwordPage('Временно ограничение. Опитайте след минута.',429);
          return passwordPage('Паролата не е потвърдена. Проверете я и опитайте отново.',401);
        }
        ctx.waitUntil(callBackend('contactLogout',{token:result.token}).catch(()=>{}));
        return new Response(null,{status:303,headers:{...noStore,Location:clientsSheet}});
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
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset.bytes),char=>char.charCodeAt(0)),{headers});
  }};
}
