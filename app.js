/* 6 on 1 – web app. Zespół 6 agentów AI, kanban, artefakty.
   Modele: łańcuch zapasowy Puter (Claude) → Gemini → Groq → OpenRouter.
   Dane: localStorage + (po zalogowaniu do Puter) synchronizacja w chmurze Puter KV. */
{
const AG=[
 {id:'pm',name:'PM',full:'Kierownik projektu',ini:'PM',c:'#ff6b4a',role:'Rozumiesz cel Marcina, dzielisz pracę na konkretne zadania, przydzielasz je właściwym agentom, ustalasz kolejność i priorytety, pilnujesz zakresu i podsumowujesz postęp.'},
 {id:'arch',name:'Architekt',full:'Architekt systemu',ini:'AR',c:'#7aa2ff',role:'Projektujesz strukturę rozwiązania: moduły, model danych, przepływ danych, integracje, wybór technologii, ryzyka i ograniczenia.'},
 {id:'ux',name:'UX/UI',full:'Projektant UX/UI',ini:'UX',c:'#ff7ab6',role:'Projektujesz ścieżki użytkownika, mapy ekranów, układ, teksty w interfejsie, dostępność i wygodę na telefonie.'},
 {id:'fe',name:'Frontend',full:'Programista frontend',ini:'FE',c:'#4fd1c5',role:'Piszesz kod interfejsu (HTML, CSS, JavaScript, React): komponenty, stan, responsywność, obsługę błędów w przeglądarce.'},
 {id:'be',name:'Backend',full:'Programista backend',ini:'BE',c:'#b69cff',role:'Piszesz logikę serwera: API, bazy danych, automatyzacje, uwierzytelnianie i bezpieczeństwo danych.'},
 {id:'qa',name:'QA',full:'Tester QA',ini:'QA',c:'#9ae66e',role:'Dbasz o jakość: scenariusze testowe, przypadki brzegowe, błędy; przenosisz zadania z Weryfikacji do Gotowe albo odsyłasz do W trakcie z uwagami.'}
];
const AGM=Object.fromEntries(AG.map(a=>[a.id,a]));
const COLS=[{id:'todo',n:'Do zrobienia'},{id:'doing',n:'W trakcie'},{id:'review',n:'Weryfikacja'},{id:'done',n:'Gotowe'}];
const COLN=Object.fromEntries(COLS.map(c=>[c.id,c.n]));
const DEF=[{id:'alfi',name:'Alfi'},{id:'kucharska',name:'Książka kucharska'},{id:'hyrox',name:'HYROX'},{id:'redmiau',name:'redmiau.pl'},{id:'frog',name:'Frog',desc:'Generator Promptów.'}];
const PROV={
 puter:{name:'Puter (Claude)',model:'claude-sonnet-5-5',key:false,info:'Bez klucza. Zaloguj się do darmowego konta Puter.',link:'https://puter.com'},
 gemini:{name:'Gemini',model:'gemini-flash-latest',key:true,info:'Darmowy klucz z Google AI Studio.',link:'https://aistudio.google.com/apikey'},
 groq:{name:'Groq',model:'openai/gpt-oss-120b',key:true,info:'Darmowy klucz z konsoli Groq.',link:'https://console.groq.com/keys'},
 openrouter:{name:'OpenRouter',model:'openrouter/free',key:true,info:'Darmowe modele. Klucz z OpenRouter.',link:'https://openrouter.ai/keys'}
};
const $=i=>document.getElementById(i);
const h=(t,p={},...k)=>{const e=document.createElement(t);for(const[a,v]of Object.entries(p)){if(a==='on')for(const[ev,f]of Object.entries(v))e.addEventListener(ev,f);else if(a==='style')e.style.cssText=v;else if(a==='text')e.textContent=v;else if(v!=null&&v!==false)e.setAttribute(a,v===true?'':v)}for(const c of k.flat())if(c!=null&&c!==false)e.append(c);return e};
const av=id=>{const a=AGM[id];return a?h('div',{class:'av',style:'--c:'+a.c,text:a.ini}):h('div',{class:'av',style:'--c:#e9e2d6',text:'Ty'})};
const tm=ts=>new Date(ts).toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'});
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l').replace(/Ł/g,'L');
const LS='6on1/';
const lsGet=(k,d)=>{try{const v=localStorage.getItem(LS+k);return v?JSON.parse(v):d}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(LS+k,JSON.stringify(v))}catch(e){toast('Pamięć przeglądarki pełna – usuń stare artefakty.')}};

/* ---------- ustawienia ---------- */
const CFG=Object.assign({order:['puter','gemini','groq','openrouter'],keys:{},models:{}},lsGet('cfg',{}));
for(const p of Object.keys(PROV))if(!CFG.order.includes(p))CFG.order.push(p);
const saveCfg=()=>lsSet('cfg',CFG);
const health={};// prov -> {until, msg}

/* ---------- dane ---------- */
const S={projects:lsGet('projects',null)||DEF.map(p=>({...p,n:0})),cur:lsGet('cur','alfi'),D:{},tab:'chat',working:null,ctrl:null,open:null,busy:false};
const P=()=>S.projects.find(p=>p.id===S.cur)||S.projects[0];
const D=(id=S.cur)=>S.D[id]||(S.D[id]=Object.assign({tasks:[],arts:[],msgs:[],ts:0},lsGet('p/'+id,{})));
const puterOK=()=>{try{return !!(window.puter&&puter.auth.isSignedIn())}catch(e){return false}};
let syncT={};
function persist(id=S.cur){
 const d=D(id);d.ts=Date.now();
 if(d.msgs.length>300)d.msgs=d.msgs.slice(-300);
 lsSet('p/'+id,{tasks:d.tasks,arts:d.arts,msgs:d.msgs,ts:d.ts});
 lsSet('projects',S.projects);
 if(puterOK()){clearTimeout(syncT[id]);syncT[id]=setTimeout(()=>{
  puter.kv.set('6on1:p:'+id,JSON.stringify({tasks:d.tasks,arts:d.arts,msgs:d.msgs,ts:d.ts})).catch(()=>toast('Synchronizacja z chmurą nie powiodła się.'));
  puter.kv.set('6on1:projects',JSON.stringify({list:S.projects,ts:Date.now()})).catch(()=>{});
 },1200)}
}
async function pullCloud(){
 if(!puterOK())return;
 try{
  const pr=await puter.kv.get('6on1:projects');
  if(pr){const o=JSON.parse(pr);for(const r of o.list||[]){const ex=S.projects.find(p=>p.id===r.id);if(ex){if((r.n||0)>(ex.n||0))ex.n=r.n;if(r.desc&&!ex.desc)ex.desc=r.desc}else S.projects.push(r)}}
  for(const p of S.projects){const v=await puter.kv.get('6on1:p:'+p.id);if(!v)continue;const o=JSON.parse(v),d=D(p.id);if((o.ts||0)>(d.ts||0)){Object.assign(d,o);lsSet('p/'+p.id,o)}}
  lsSet('projects',S.projects);
  $('status').textContent='Zsynchronizowano z chmurą Puter.';setTimeout(()=>$('status').textContent='',2500);
 }catch(e){$('status').textContent='Nie udało się pobrać danych z chmury.'}
 renderMain();
}

/* ---------- render ---------- */
function renderTeam(){
 const d=D();$('team').replaceChildren(...AG.map(a=>{
  const open=d.tasks.filter(t=>t.agent===a.id&&t.status!=='done').length,on=S.working===a.id||(S.working==='team');
  return h('div',{class:'ag'+(on?' on':''),style:'--c:'+a.c,title:a.full},av(a.id),h('b',{text:a.name}),h('small',{text:on?'myśli…':open?open+' zad.':'gotowy'}))}));
}
function renderMain(){
 renderTeam();
 $('pname').textContent=P().name;
 $('cntT').textContent=D().tasks.filter(t=>t.status!=='done').length;
 $('cntA').textContent=D().arts.length;
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===S.tab));
 $('composer').style.display=S.tab==='chat'?'':'none';
 const m=$('main');
 if(S.tab==='chat')renderChat(m);else if(S.tab==='kanban')renderKanban(m);else renderArts(m);
}
function renderChat(m){
 const list=D().msgs;
 if(!list.length&&!S.working){
  const noProv=!availableProviders().length;
  m.replaceChildren(h('div',{class:'empty'},h('h2',{text:noProv?'Najpierw podłącz model':'Zespół czeka na polecenie'}),
   h('p',{text:noProv?'Otwórz Ustawienia (⚙) i zaloguj się do Puter albo wklej darmowy klucz Gemini, Groq lub OpenRouter.':'Napisz, co chcesz zrobić w projekcie „'+P().name+'”. Cały zespół odpowie w jednym zapytaniu, założy zadania na tablicy i zapisze wyniki w Artefaktach.'}),
   noProv?h('div',{class:'chips'},h('button',{type:'button',text:'Otwórz Ustawienia',on:{click:settingsSheet}})):
   h('div',{class:'chips'},...['Zaplanuj pierwszą wersję (MVP)','Rozpisz ekrany aplikacji','Co powinniśmy zrobić najpierw?'].map(s=>h('button',{type:'button',text:s,on:{click:()=>{$('msg').value=s;$('msg').focus()}}})))));
  return}
 const stick=m.scrollHeight-m.scrollTop-m.clientHeight<80||!m.querySelector('.msg');
 const els=list.map(x=>{
  const me=x.a==='user',a=AGM[x.a],notes=[];
  for(const n of x.notes||[])notes.push(h('span',{text:n}));
  if(x.art)notes.push(h('button',{type:'button',style:'--c:'+(a?a.c:'#fff'),text:'Artefakt: '+x.art.title,on:{click:()=>{S.tab='arts';S.open=x.art.id;renderMain()}}}));
  return h('div',{class:'msg'+(me?' me':''),style:'--c:'+(a?a.c:'#e9e2d6')},av(x.a),
   h('div',{class:'bd'},h('div',{class:'hd'},h('b',{text:me?'Ty':a?a.name:'?'}),' · '+tm(x.ts),x.via?h('span',{class:'via',text:'· '+x.via}):null),h('div',{class:'tx',text:x.t}),notes.length?h('div',{class:'notes'},...notes):null))});
 if(S.working){const a=AGM[S.working]||AGM.pm;els.push(h('div',{class:'msg',style:'--c:'+a.c},av(a.id),h('div',{class:'bd'},h('div',{class:'hd'},h('b',{text:S.working==='team'?'Zespół':a.name}),' myśli',S.via?h('span',{class:'via',text:'· '+S.via}):null),h('div',{class:'dots'},h('i'),h('i'),h('i')))))}
 m.replaceChildren(...els);
 if(stick)m.scrollTop=m.scrollHeight;
}
function renderKanban(m){
 const d=D();
 m.replaceChildren(h('div',{class:'kb'},...COLS.map(c=>{
  const ts=d.tasks.filter(t=>t.status===c.id);
  const col=h('div',{class:'col'},h('h3',{},c.n,h('span',{text:ts.length})),
   h('div',{class:'cards'},...ts.map(t=>{const a=AGM[t.agent]||AG[0];return h('button',{type:'button',class:'card',draggable:'true',style:'--c:'+a.c,
    on:{click:()=>taskSheet(t),dragstart:e=>e.dataTransfer.setData('text/plain',t.id)}},h('small',{},t.id+' · ',h('b',{text:a.name})),h('span',{text:t.title}))})),
   c.id==='todo'?h('button',{type:'button',class:'add',text:'+ Dodaj zadanie',on:{click:()=>taskSheet(null)}}):null);
  col.addEventListener('dragover',e=>{e.preventDefault();col.classList.add('over')});
  col.addEventListener('dragleave',()=>col.classList.remove('over'));
  col.addEventListener('drop',e=>{e.preventDefault();col.classList.remove('over');const t=d.tasks.find(x=>x.id===e.dataTransfer.getData('text/plain'));if(t&&t.status!==c.id){t.status=c.id;persist();renderMain()}});
  return col})));
}
function renderArts(m){
 const d=D();
 if(!d.arts.length){m.replaceChildren(h('div',{class:'empty'},h('h2',{text:'Brak artefaktów'}),h('p',{text:'Plany, mapy ekranów, kod i scenariusze testów od agentów pojawią się tutaj.'})));return}
 m.replaceChildren(...d.arts.map(x=>{
  const a=AGM[x.agent]||AG[0],open=S.open===x.id;
  return h('div',{class:'art'},
   h('button',{type:'button','aria-expanded':open,on:{click:()=>{S.open=open?null:x.id;renderMain()}}},av(a.id),h('div',{},h('b',{text:x.title}),h('small',{text:a.name+' · '+(x.type||'inne')+(x.lang?' · '+x.lang:'')+' · '+new Date(x.ts).toLocaleDateString('pl-PL')}))),
   open?h('div',{class:'body'},h('pre',{text:x.content}),h('div',{class:'row'},
    h('button',{type:'button',class:'btn p',text:'Kopiuj',on:{click:()=>copy(x.content)}}),
    h('button',{type:'button',class:'btn',text:'Pobierz',on:{click:()=>download(x)}}),
    h('button',{type:'button',class:'btn d',text:'Usuń',on:{click:e=>{if(e.currentTarget.dataset.c){d.arts=d.arts.filter(y=>y!==x);persist();renderMain()}else{e.currentTarget.dataset.c=1;e.currentTarget.textContent='Na pewno usunąć?'}}}}))):null)}));
}
const EXT={html:'html',js:'js',javascript:'js',css:'css',md:'md',markdown:'md',json:'json',py:'py',python:'py',gs:'gs',ts:'ts',typescript:'ts',sql:'sql',jsx:'jsx',tsx:'tsx'};
function saveFile(name,text,type='text/plain'){const u=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));const a=h('a',{href:u,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
function download(x){const ext=EXT[(x.lang||'').toLowerCase()]||'md';saveFile(slug(x.title||'artefakt').replace(/[^\w-]+/g,'-').slice(0,60)+'.'+ext,x.content)}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('Skopiowano.')}catch(e){toast('Nie udało się skopiować – zaznacz tekst ręcznie.')}}
let tt;function toast(s){const e=$('toast');e.textContent=s;e.style.display='block';clearTimeout(tt);tt=setTimeout(()=>e.style.display='none',3200)}

/* ---------- arkusze ---------- */
function sheet(...k){$('sheetIn').replaceChildren(...k);$('sheet').classList.add('open')}
function closeSheet(){$('sheet').classList.remove('open')}
$('sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
function taskSheet(t){
 const isNew=!t;t=t||{status:'todo',agent:'pm',title:''};let status=t.status;
 const seg=h('div',{class:'seg'},...COLS.map(c=>h('button',{type:'button','aria-pressed':c.id===status,text:c.n,on:{click:e=>{status=c.id;seg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===e.currentTarget))}}})));
 const sel=h('select',{id:'tAg'},...AG.map(a=>{const o=h('option',{value:a.id,text:a.name+' – '+a.full});if(a.id===t.agent)o.selected=true;return o}));
 sheet(h('h2',{text:isNew?'Nowe zadanie':t.id+' · zadanie'}),
  h('label',{for:'tTitle',text:'Tytuł'}),h('textarea',{id:'tTitle',rows:'2'},t.title),
  h('label',{for:'tAg',text:'Agent'}),sel,h('label',{text:'Kolumna'}),seg,
  h('div',{class:'row',style:'margin-top:16px'},
   h('button',{type:'button',class:'btn p',text:'Zapisz',on:{click:()=>{const title=$('tTitle').value.trim();if(!title)return toast('Wpisz tytuł.');
    if(isNew)addTask(title,sel.value,'user',status);else{t.title=title;t.agent=sel.value;t.status=status}persist();closeSheet();renderMain()}}}),
   isNew?null:h('button',{type:'button',class:'btn d',text:'Usuń',on:{click:e=>{if(e.currentTarget.dataset.c){D().tasks=D().tasks.filter(x=>x!==t);persist();closeSheet();renderMain()}else{e.currentTarget.dataset.c=1;e.currentTarget.textContent='Na pewno?'}}}}),
   h('button',{type:'button',class:'btn',text:'Zamknij',on:{click:closeSheet}})));
}
function projSheet(){
 const p=P();
 sheet(h('h2',{text:'Projekty'}),
  h('div',{class:'plist'},...S.projects.map(x=>h('button',{type:'button','aria-current':x.id===p.id,on:{click:()=>{closeSheet();switchProject(x.id)}}},h('span',{text:x.name}),h('small',{style:'color:var(--mute)',text:x.id===p.id?'otwarty':''})))),
  h('label',{for:'pDesc',text:'Opis projektu „'+p.name+'” (agenci go czytają)'}),h('textarea',{id:'pDesc',rows:'3',placeholder:'Np. czym jest, dla kogo, na czym działa, co już istnieje.'},p.desc||''),
  h('div',{class:'row',style:'margin-top:10px'},h('button',{type:'button',class:'btn p',text:'Zapisz opis',on:{click:()=>{p.desc=$('pDesc').value.trim();persist();toast('Zapisano opis.')}}}),
   h('button',{type:'button',class:'btn d',text:'Wyczyść czat',on:{click:e=>{if(e.currentTarget.dataset.c){D().msgs=[];persist();closeSheet();renderMain()}else{e.currentTarget.dataset.c=1;e.currentTarget.textContent='Na pewno wyczyścić?'}}}})),
  h('label',{for:'pNew',text:'Nowy projekt'}),
  h('div',{class:'row'},h('input',{id:'pNew',placeholder:'Nazwa',style:'flex:1'}),h('button',{type:'button',class:'btn',text:'Dodaj',on:{click:()=>{const n=$('pNew').value.trim();if(!n)return;
   const id=(slug(n).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'p')+'-'+Date.now().toString(36).slice(-4);
   S.projects.push({id,name:n,desc:'',n:0});persist();closeSheet();switchProject(id)}}})));
}
function switchProject(id){
 if(S.busy)return toast('Poczekaj, aż zespół skończy.');
 S.cur=id;S.open=null;lsSet('cur',id);renderMain();
}
function settingsSheet(){
 const rows=CFG.order.map((id,i)=>{
  const p=PROV[id],hl=health[id];
  let state;
  if(id==='puter')state=!window.puter?['niedostępny (brak internetu?)','bad']:puterOK()?['zalogowany','ok']:['niezalogowany',''];
  else state=CFG.keys[id]?['klucz zapisany','ok']:['brak klucza',''];
  if(hl&&hl.until>Date.now())state=[hl.msg,'bad'];
  return h('div',{class:'prov'},
   h('h3',{},h('span',{text:(i+1)+'. '+p.name}),h('small',{class:state[1],text:state[0]})),
   h('p',{},p.info+' ',h('a',{href:p.link,target:'_blank',rel:'noopener',text:'Otwórz stronę'})),
   p.key?h('input',{id:'k_'+id,type:'password',autocomplete:'off',placeholder:'Wklej klucz API',value:CFG.keys[id]||''}):
    h('button',{type:'button',class:'btn',text:puterOK()?'Wyloguj z Puter':'Zaloguj do Puter',on:{click:async()=>{try{if(puterOK()){await puter.auth.signOut()}else{await puter.auth.signIn();await pullCloud()}}catch(e){toast('Logowanie przerwane.')}settingsSheet()}}}),
   h('label',{for:'m_'+id,text:'Model'}),h('input',{id:'m_'+id,value:CFG.models[id]||p.model}),
   h('div',{class:'ord',style:'margin-top:8px'},
    h('button',{type:'button','aria-label':'Wyżej',text:'↑',disabled:i===0,on:{click:()=>{collect();CFG.order.splice(i-1,0,CFG.order.splice(i,1)[0]);saveCfg();settingsSheet()}}}),
    h('button',{type:'button','aria-label':'Niżej',text:'↓',disabled:i===CFG.order.length-1,on:{click:()=>{collect();CFG.order.splice(i+1,0,CFG.order.splice(i,1)[0]);saveCfg();settingsSheet()}}}),
    h('button',{type:'button',class:'btn',text:'Testuj',on:{click:async e=>{collect();saveCfg();const b=e.currentTarget;b.textContent='Testuję…';
     try{const r=await callProv(id,'Odpowiedz jednym słowem: działa',new AbortController().signal);b.textContent='Działa: '+r.slice(0,30)}catch(er){b.textContent='Błąd: '+(er.msg||er.message||'nieznany').slice(0,60)}}}})));
 });
 function collect(){for(const id of CFG.order){const k=$('k_'+id),m=$('m_'+id);if(k)CFG.keys[id]=k.value.trim();if(m)CFG.models[id]=m.value.trim()||PROV[id].model}}
 sheet(h('h2',{text:'Ustawienia modeli'}),
  h('p',{style:'color:var(--mute);font-size:14px;margin:0 0 10px',text:'Aplikacja pyta dostawców po kolei. Gdy pierwszy ma limit albo błąd, odpowiada następny. Klucze zostają tylko w tej przeglądarce.'}),
  ...rows,
  h('div',{class:'row',style:'margin-top:6px'},
   h('button',{type:'button',class:'btn p',text:'Zapisz',on:{click:()=>{collect();saveCfg();closeSheet();toast('Zapisano ustawienia.');renderMain()}}}),
   h('button',{type:'button',class:'btn',text:'Kopia danych',on:{click:()=>{const all={projects:S.projects,data:Object.fromEntries(S.projects.map(p=>[p.id,D(p.id)]))};saveFile('6on1-kopia-'+new Date().toLocaleDateString('sv')+'.json',JSON.stringify(all,null,1),'application/json')}}}),
   h('button',{type:'button',class:'btn',text:'Zamknij',on:{click:closeSheet}})));
}

/* ---------- dostawcy modeli ---------- */
const E=(status,msg)=>Object.assign(new Error(msg),{status,msg});
function availableProviders(){return CFG.order.filter(id=>id==='puter'?puterOK():!!CFG.keys[id])}
async function oaCompat(url,id,prompt,signal,json){
 const r=await fetch(url,{method:'POST',signal,headers:{'Content-Type':'application/json','Authorization':'Bearer '+CFG.keys[id]},
  body:JSON.stringify({model:CFG.models[id]||PROV[id].model,messages:[{role:'user',content:json&&!/json/i.test(prompt)?prompt+'\nOdpowiedz w formacie JSON.':prompt}],...(json?{response_format:{type:'json_object'}}:{})})});
 if(!r.ok)throw E(r.status,'HTTP '+r.status+' '+(await r.text()).slice(0,160));
 const j=await r.json();return j.choices?.[0]?.message?.content||'';
}
async function callProv(id,prompt,signal){
 const model=CFG.models[id]||PROV[id].model;
 if(id==='puter'){
  if(!puterOK())throw E(401,'niezalogowany');
  const r=await puter.ai.chat(prompt,{model});
  const c=r?.message?.content;if(typeof r==='string')return r;
  if(Array.isArray(c))return c.map(x=>x.text||'').join('');if(typeof c==='string')return c;return String(r);
 }
 if(id==='gemini'){
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',signal,
   headers:{'Content-Type':'application/json','x-goog-api-key':CFG.keys.gemini},
   body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}})});
  if(!r.ok)throw E(r.status,'HTTP '+r.status+' '+(await r.text()).slice(0,160));
  const j=await r.json();return (j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('');
 }
 if(id==='groq')return oaCompat('https://api.groq.com/openai/v1/chat/completions',id,prompt,signal,true);
 if(id==='openrouter')return oaCompat('https://openrouter.ai/api/v1/chat/completions',id,prompt,signal,false);
 throw E(0,'nieznany dostawca');
}
async function askChain(prompt,signal){
 const errs=[];
 for(const id of availableProviders()){
  const hl=health[id];if(hl&&hl.until>Date.now()){errs.push(PROV[id].name+': '+hl.msg);continue}
  S.via=PROV[id].name;renderMain();
  try{const t=await callProv(id,prompt,signal);if(!t)throw E(0,'pusta odpowiedź');delete health[id];return{text:t,via:PROV[id].name}}
  catch(e){
   if(signal.aborted)throw e;
   const st=e.status||0,txt=String(e.msg||e.message||e?.error?.message||e);
   const limit=st===429||/limit|quota|exhaust|insufficient|credit|funds/i.test(txt);
   health[id]=limit?{until:Date.now()+5*60e3,msg:'limit – przerwa 5 min'}:(st===401||st===403)?{until:Date.now()+36e5,msg:'zły klucz lub brak dostępu'}:{until:Date.now()+30e3,msg:'błąd – przerwa 30 s'};
   errs.push(PROV[id].name+': '+txt.slice(0,80));
  }
 }
 throw E(-1,errs.length?'Żaden dostawca nie odpowiedział. '+errs.join(' | '):'Brak podłączonego modelu. Otwórz Ustawienia (⚙).');
}
function parseJSON(t){
 const s=String(t).replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'');
 try{return JSON.parse(s)}catch(e){}
 const a=s.indexOf('{'),b=s.lastIndexOf('}');
 if(a>=0&&b>a)try{return JSON.parse(s.slice(a,b+1))}catch(e){}
 return null;
}

/* ---------- logika zespołu ---------- */
function addTask(title,agent,by,status='todo'){
 const p=P();p.n=(p.n||0)+1;
 const t={id:'T'+p.n,title:String(title).slice(0,200),agent:AGM[agent]?agent:'pm',status:COLN[status]?status:'todo',by,ts:Date.now()};
 D().tasks.push(t);return t;
}
function context(){
 const p=P(),d=D();
 const tasks=d.tasks.length?d.tasks.map(t=>`${t.id} [${COLN[t.status]}] (${t.agent}) ${t.title}`).join('\n'):'(pusto)';
 const arts=d.arts.length?d.arts.slice(0,12).map(a=>`- ${a.title} (${a.agent}, ${a.type})`).join('\n'):'(brak)';
 const conv=d.msgs.slice(-18).map(m=>`${m.a==='user'?'Marcin':AGM[m.a]?.name||m.a}: ${String(m.t).slice(0,600)}`).join('\n\n')||'(początek rozmowy)';
 return `PROJEKT: ${p.name}\nOPIS: ${p.desc||'brak opisu – jeśli brakuje kluczowych informacji, zapytaj Marcina'}\n\nTABLICA KANBAN:\n${tasks}\n\nARTEFAKTY:\n${arts}\n\nOSTATNIA ROZMOWA:\n${conv}`;
}
const RULES=`Piszecie po polsku, krótko i konkretnie (Marcin czyta na telefonie), bez powitań. Nie twierdźcie, że coś wdrożono, uruchomiono lub przetestowano naprawdę – zespół tworzy plany, projekty i kod do przejrzenia. Gdy brakuje kluczowych informacji, zapytajcie Marcina zamiast zgadywać.`;
const ART=`"artifact": null albo {"title":"krótka nazwa","type":"plan|ekrany|kod|testy|inne","lang":"md|html|js|gs|...","content":"pełna treść, maks. ok. 120 linii"}`;
const AGJSON=`{"agent":"id","reply":"wiadomość, maks. ok. 120 słów","moves":[{"id":"T3","status":"todo|doing|review|done"}],"newTasks":[{"title":"...","agent":"fe"}],${ART}}`;
function teamPrompt(text){
 return `Symulujesz zespół 6 agentów AI pracujących dla Marcina. Każdy agent ma własną rolę i pisze własnym głosem:
${AG.map(a=>`- ${a.id} (${a.full}): ${a.role}`).join('\n')}
${RULES}

${context()}

NOWE POLECENIE OD MARCINA: ${text}

Najpierw PM rozumie cel i rozdziela pracę, potem 0–4 wybranych agentów (tylko potrzebnych, w sensownej kolejności, QA na końcu, jeśli jest co sprawdzić) wykonuje swoją część od razu. Gdy polecenie to proste pytanie albo brakuje informacji, odpowiada tylko PM.
Zwróć WYŁĄCZNIE obiekt JSON:
{"pm":{"reply":"jak PM rozumie cel i kto co robi, maks. ok. 100 słów","newTasks":[{"title":"...","agent":"arch|ux|fe|be|qa|pm"}]},"agents":[${AGJSON}]}
Zasady tablicy: nie dubluj zadań; agent kończący zadanie przenosi je do "review"; QA daje "done" albo z powrotem "doing". Artefakt tylko przy konkretnym wyniku (plan, mapa ekranów, kod, testy).`;
}
function agentPrompt(a,text){
 return `Jesteś agentem „${a.full}” (${a.name}) w zespole 6 agentów AI (${AG.map(x=>x.id+'='+x.name).join(', ')}). Twoja rola: ${a.role}
${RULES}

${context()}

POLECENIE OD MARCINA DO CIEBIE: ${text}

Wykonaj swoją część od razu. Zwróć WYŁĄCZNIE obiekt JSON: ${AGJSON.replace('"agent":"id",','')}`;
}
function apply(aid,r,via){
 const notes=[],d=D();
 for(const nt of (Array.isArray(r.newTasks)?r.newTasks:[]).slice(0,6)){if(nt&&nt.title){const t=addTask(nt.title,nt.agent,aid);notes.push('Nowe: '+t.id+' → '+AGM[t.agent].name)}}
 for(const mv of Array.isArray(r.moves)?r.moves:[]){const t=d.tasks.find(x=>x.id===String(mv&&mv.id).toUpperCase());if(t&&COLN[mv.status]&&t.status!==mv.status){t.status=mv.status;notes.push(t.id+' → '+COLN[mv.status])}}
 let art=null;const A=r.artifact;
 if(A&&typeof A==='object'&&A.content){art={id:'A'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),title:String(A.title||'Artefakt').slice(0,120),type:String(A.type||'inne').slice(0,20),lang:String(A.lang||'').slice(0,20),content:String(A.content).slice(0,60000),agent:aid,ts:Date.now()};d.arts.unshift(art)}
 d.msgs.push({a:aid,t:String(r.reply||'(brak odpowiedzi)').trim(),ts:Date.now(),via,notes,art:art&&{id:art.id,title:art.title}});
 persist();
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function run(text,target){
 S.ctrl=new AbortController();setBusy(true);
 D().msgs.push({a:'user',t:text,ts:Date.now()});persist();
 S.working=target==='team'?'team':target;renderMain();
 try{
  const prompt=target==='team'?teamPrompt(text):agentPrompt(AGM[target],text);
  const {text:out,via}=await askChain(prompt,S.ctrl.signal);
  const r=parseJSON(out);
  S.working=null;
  if(!r){apply(target==='team'?'pm':target,{reply:out},via);return}
  if(target!=='team'){apply(target,r,via);return}
  apply('pm',r.pm||{reply:r.reply||''},via);
  for(const x of (Array.isArray(r.agents)?r.agents:[]).filter(x=>x&&AGM[x.agent]&&x.agent!=='pm').slice(0,4)){
   S.working=x.agent;renderMain();await wait(450);S.working=null;apply(x.agent,x,via);
  }
 }catch(e){
  if(S.ctrl.signal.aborted)toast('Zatrzymano.');
  else D().msgs.push({a:'pm',t:'Nie udało się uzyskać odpowiedzi. '+(e.msg||e.message||''),ts:Date.now(),notes:['Sprawdź Ustawienia ⚙']});
 }finally{S.working=null;S.via=null;setBusy(false);renderMain()}
}
function setBusy(b){const s=$('send');s.textContent=b?'Stop':'Wyślij';s.classList.toggle('stop',b);S.busy=b}

/* ---------- zdarzenia ---------- */
$('target').append(h('option',{value:'team',text:'Zespół'}),...AG.map(a=>h('option',{value:a.id,text:a.name})));
$('composer').addEventListener('submit',e=>{e.preventDefault();
 if(S.busy){S.ctrl&&S.ctrl.abort();return}
 const t=$('msg').value.trim();if(!t)return;
 if(!availableProviders().length){settingsSheet();return toast('Najpierw podłącz model.')}
 const kf=document.body.classList.contains('focus');$('msg').value='';lsSet('draft','');grow();run(t,$('target').value);if(kf)$('msg').focus()});
const grow=()=>{const m=$('msg');m.style.height='auto';m.style.height=Math.min(m.scrollHeight,document.body.classList.contains('focus')?innerHeight*.45:160)+'px'};
$('msg').value=lsGet('draft','');
$('msg').addEventListener('input',()=>{grow();lsSet('draft',$('msg').value)});
$('msg').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();$('composer').requestSubmit()}});
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{S.tab=b.dataset.t;renderMain()}));

/* ---------- tryb pisania: czat na cały ekran, pole nad klawiaturą ---------- */
const vv=window.visualViewport;
const fitVV=()=>{if(vv)document.documentElement.style.setProperty('--vh',vv.height+'px');if(document.body.classList.contains('focus')){const m=$('main');m.scrollTop=m.scrollHeight}};
if(vv){vv.addEventListener('resize',fitVV);vv.addEventListener('scroll',()=>window.scrollTo(0,0));fitVV()}
const setFocus=on=>{if(document.body.classList.contains('focus')===on)return;document.body.classList.toggle('focus',on);const m=$('main');m.scrollTop=m.scrollHeight;grow()};
$('msg').addEventListener('focus',()=>{if(S.tab==='chat')setFocus(true)});
$('composer').addEventListener('focusout',()=>setTimeout(()=>{if(!$('composer').contains(document.activeElement))setFocus(false)},150));
$('fold').addEventListener('click',()=>{$('msg').blur();setFocus(false)});
$('proj').addEventListener('click',projSheet);
$('gear').addEventListener('click',settingsSheet);
if(!S.projects.find(p=>p.id===S.cur))S.cur=S.projects[0].id;
renderMain();
setTimeout(()=>{if(puterOK())pullCloud();renderMain()},800);
}
