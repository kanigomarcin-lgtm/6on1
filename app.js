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
const HELPER={id:'helper',name:'Pomocnik',full:'Model zapasowy',ini:'ZA',c:'#9aa3b8'};
const AGM=Object.fromEntries([...AG,HELPER].map(a=>[a.id,a]));
const COLS=[{id:'todo',n:'Do zrobienia'},{id:'doing',n:'W trakcie'},{id:'review',n:'Weryfikacja'},{id:'done',n:'Gotowe'}];
const COLN=Object.fromEntries(COLS.map(c=>[c.id,c.n]));
const DEF=[{id:'alfi',name:'Alfi'},{id:'kucharska',name:'Książka kucharska'},{id:'hyrox',name:'HYROX'},{id:'redmiau',name:'redmiau.pl'},{id:'frog',name:'Frog',desc:'Generator Promptów.'}];
const $=i=>document.getElementById(i);
const h=(t,p={},...k)=>{const e=document.createElement(t);for(const[a,v]of Object.entries(p)){if(a==='on')for(const[ev,f]of Object.entries(v))e.addEventListener(ev,f);else if(a==='style')e.style.cssText=v;else if(a==='text')e.textContent=v;else if(v!=null&&v!==false)e.setAttribute(a,v===true?'':v)}for(const c of k.flat())if(c!=null&&c!==false)e.append(c);return e};
const av=id=>{const a=AGM[id];return a?h('div',{class:'av',style:'--c:'+a.c,text:a.ini}):h('div',{class:'av',style:'--c:#e9e2d6',text:'Ty'})};
const tm=ts=>new Date(ts).toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'});
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l').replace(/Ł/g,'L');
const LS='6on1/';
const lsGet=(k,d)=>{try{const v=localStorage.getItem(LS+k);return v?JSON.parse(v):d}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(LS+k,JSON.stringify(v))}catch(e){toast('Pamięć przeglądarki pełna – usuń stare artefakty.')}};

/* ---------- dane ---------- */
const S={projects:lsGet('projects',null)||DEF.map(p=>({...p,n:0})),cur:lsGet('cur','alfi'),D:{},tab:'chat',working:null,ctrl:null,open:null,busy:false};
const P=()=>S.projects.find(p=>p.id===S.cur)||S.projects[0];
const D=(id=S.cur)=>S.D[id]||(S.D[id]=Object.assign({tasks:[],arts:[],msgs:[],ts:0,state:null,queue:[],kind:''},lsGet('p/'+id,{})));
const puterOK=()=>{try{return !!(window.puter&&puter.auth.isSignedIn())}catch(e){return false}};
let syncT={};
function persist(id=S.cur){
 const d=D(id);d.ts=Date.now();
 if(d.msgs.length>300)d.msgs=d.msgs.slice(-300);
 lsSet('p/'+id,{tasks:d.tasks,arts:d.arts,msgs:d.msgs,ts:d.ts,state:d.state,queue:d.queue,kind:d.kind});
 lsSet('projects',S.projects);
 if(puterOK()){clearTimeout(syncT[id]);syncT[id]=setTimeout(()=>{
  puter.kv.set('6on1:p:'+id,JSON.stringify({tasks:d.tasks,arts:d.arts,msgs:d.msgs,ts:d.ts,state:d.state,queue:d.queue,kind:d.kind})).catch(()=>toast('Synchronizacja z chmurą nie powiodła się.'));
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
 if(S.tab==='chat')renderChat(m);else if(S.tab==='kanban')renderKanban(m);else if(S.tab==='models')renderModels(m);else renderArts(m);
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
  if(x.a==='sys')return h('div',{class:'sysmsg',text:x.t});
  const me=x.a==='user',a=AGM[x.a],notes=[];
  for(const n of x.notes||[])notes.push(h('span',{text:n}));
  if(x.art)notes.push(h('button',{type:'button',style:'--c:'+(a?a.c:'#fff'),text:'Artefakt: '+x.art.title,on:{click:()=>{S.tab='arts';S.open=x.art.id;renderMain()}}}));
  return h('div',{class:'msg'+(me?' me':''),style:'--c:'+(a?a.c:'#e9e2d6')},av(x.a),
   h('div',{class:'bd'},h('div',{class:'hd'},h('b',{text:me?'Ty':a?a.name:'?'}),' · '+tm(x.ts),x.via?h('span',{class:'via',text:'· '+x.via}):null),h('div',{class:'tx',text:x.t}),notes.length?h('div',{class:'notes'},...notes):null))});
 if(S.working){const a=AGM[S.working]||AGM.pm;els.push(h('div',{class:'msg',style:'--c:'+a.c},av(a.id),h('div',{class:'bd'},h('div',{class:'hd'},h('b',{text:S.working==='team'?'Zespół':a.name}),' myśli',S.via?h('span',{class:'via',text:'· '+S.via}):null),h('div',{class:'dots'},h('i'),h('i'),h('i')))))}
 const sg=(D().state&&D().state.stages)||[],pend=sg.filter(x=>!x.done);
 if(pend.length&&!S.busy)els.push(h('div',{class:'stagebar'},h('span',{text:'Etap '+(sg.length-pend.length+1)+'/'+sg.length+': '+pend[0].title}),h('button',{type:'button',class:'btn p',text:'Uruchom etap',on:{click:runStageUI}})));
 const q=D().queue||[];
 if(q.length)els.push(h('div',{class:'stagebar qbar'},h('span',{text:'W kolejce: '+q.length+' · rusza ok. '+tm(q[0].resetAt)+' („'+q[0].text.slice(0,36)+'…”)'}),h('button',{type:'button',class:'btn p',text:'Uruchom teraz',on:{click:()=>drainQueue(true)}}),h('button',{type:'button',class:'btn d',text:'Usuń',on:{click:()=>{D().queue=q.slice(1);persist();renderMain()}}})));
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
   h('button',{type:'button','aria-expanded':open,on:{click:()=>{S.open=open?null:x.id;renderMain()}}},av(a.id),h('div',{},h('b',{text:x.title}),h('small',{text:a.name+' · '+(x.type||'inne')+(x.lang?' · '+x.lang:'')+(x.draft?' · niezatwierdzony':'')+' · '+new Date(x.ts).toLocaleDateString('pl-PL')}))),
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
   isNew?null:h('button',{type:'button',class:'btn d',text:'Usuń',on:{click:()=>{D().tasks=D().tasks.filter(x=>x!==t);persist();closeSheet();renderMain();toast('Usunięto zadanie '+t.id+'.')}}}),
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
/* ---------- klucze, modele, zużycie ---------- */
async function addKeyText(text,after){
 try{const r=await R.Keys.add(text);toast((r.extra?'Dodano kolejny klucz (to samo konto): ':'Dodano klucz: ')+R.PROV[r.provider].name+'.');if(after)after();else if($('sheet').classList.contains('open'))settingsSheet();renderMain()}
 catch(e){toast(e.message||'Nie udało się dodać klucza.')}
}
async function pasteKey(after){
 try{const t=await navigator.clipboard.readText();if(!t)return toast('Schowek jest pusty.');await addKeyText(t,after)}
 catch(e){toast('Przeglądarka nie dała dostępu do schowka. Wklej klucz w polu poniżej.');const i=$('keyIn');if(i)i.focus()}
}
function settingsSheet(){
 const mask=k=>k.slice(0,5)+'…'+k.slice(-4);
 const cards=PROVS.map(id=>{
  const p=R.PROV[id],ks=id==='puter'?[]:R.Keys.list(id),has=id==='puter'?R.puterOK():ks.length>0;
  const state=has?(id==='puter'?'zalogowany':ks.length>1?ks.length+' klucze':'klucz zapisany'):(R.DEMO&&id!=='puter'?'tryb pokazowy':(id==='puter'?'niezalogowany':'brak klucza'));
  const link=h('a',{class:'btn lnk',href:p.link,target:'_blank',rel:'noopener',text:'1. Otwórz stronę'});
  return h('div',{class:'prov'},h('h3',{},h('span',{text:p.name}),h('small',{class:has?'ok':'',text:state})),
   h('p',{text:p.hint}),
   p.steps&&!has?h('ol',{class:'steps'},...p.steps.map(t=>h('li',{text:t}))):null,
   ...ks.map((k,i)=>h('div',{class:'krow'},h('small',{text:(i?'Klucz '+(i+1):'Klucz główny')+': '+mask(k)}),h('button',{type:'button',class:'btn sm d',text:'Usuń',on:{click:()=>{R.Keys.remove(id,i);settingsSheet();renderMain()}}}))),
   id==='puter'?h('div',{class:'row'},h('button',{type:'button',class:'btn',text:has?'Wyloguj z Puter':'Zaloguj do Puter',on:{click:async()=>{try{if(R.puterOK())await puter.auth.signOut();else{await puter.auth.signIn();await pullCloud()}}catch(e){toast('Logowanie przerwane.')}settingsSheet();renderMain()}}})):
   h('div',{class:'row'},link,ks.length<3?h('button',{type:'button',class:'btn p',text:has?'Dodaj kolejny klucz (to samo konto)':'2. Wklej klucz',on:{click:()=>pasteKey()}}):null));
 });
 const inp=h('input',{id:'keyIn',type:'password',autocomplete:'off',placeholder:'Wklej tutaj klucz (rozpoznam dostawcę sam)'});
 inp.addEventListener('input',()=>{if(R.Keys.detect(inp.value)){const v=inp.value;inp.value='';addKeyText(v)}});
 sheet(h('h2',{text:'Ustawienia'}),
  h('p',{style:'color:var(--mute);font-size:14px;margin:0 0 10px',text:'Klucza nie da się wygenerować za Ciebie. Otwórz stronę dostawcy, skopiuj klucz i wróć: aplikacja rozpozna dostawcę, sprawdzi klucz, zapisze go i włączy modele. Klucze zostają tylko w tej przeglądarce.'}),
  h('div',{class:'row',style:'margin-bottom:10px'},h('button',{type:'button',class:'btn p',text:'Wklej klucz ze schowka',on:{click:()=>pasteKey()}})),
  inp,h('div',{style:'height:10px'}),...cards,
  h('p',{class:'note',text:'Kolejne klucze (maks. 3 na dostawcę) pomagają tylko, gdy są z TEGO SAMEGO konta. Zakładanie wielu kont u jednego dostawcy łamie jego regulamin, więc tego nie rób. Przy Gemini limit liczy się na projekt, więc działa tylko klucz z innego projektu w tym samym koncie. Gdy klucz dostanie limit, aplikacja sama przełączy się na następny.'}),
  h('div',{class:'row'},h('button',{type:'button',class:'btn',text:'Kopia danych',on:{click:()=>{const all={projects:S.projects,data:Object.fromEntries(S.projects.map(p=>[p.id,D(p.id)]))};saveFile('6on1-kopia-'+new Date().toLocaleDateString('sv')+'.json',JSON.stringify(all,null,1),'application/json')}}}),
   h('button',{type:'button',class:'btn',text:'Zamknij',on:{click:closeSheet}})));
}
const PROVS=['puter','gemini','groq','openrouter','mistral','huggingface'];
const TIER={cheap:'tani',strong:'mocny'};
const KIND={team:'Plan zespołu (PM)',agent:'Pojedynczy agent',helper:'Pomocnicy',approval:'Zatwierdzanie',stage:'Etapy'};
const kindLabel=k=>{const c=/\+cascade$/.test(k);k=k.replace(/\+cascade$/,'');const[a,b]=k.split(':');return(KIND[a]||a)+(b?' · '+b:'')+(c?' (kaskada: mocny poprawia)':'')};
const fmtN=n=>n>=1e6?(n/1e6).toFixed(1)+' mln':n>=1e3?(n/1e3).toFixed(1)+' tys.':String(n);
function modelRow(mm){
 const row=modelRowBtn(mm);
 return h('div',{class:'mwrap'},row,h('div',{class:'macts'},h('button',{type:'button',class:'btn sm',text:'Wymień',on:{click:()=>pickSheet('replace',mm)}}),h('button',{type:'button',class:'btn sm',text:'Włącz nowy model',on:{click:()=>pickSheet('add',mm)}})));
}
const planCls=m=>({free:'ok',paid:'bad'}[R.planOf(m)]||'');
function modelRowBtn(mm){
 const st=R.status(mm),u=R.Usage.win(mm,'day'),um=R.Usage.win(mm,'minute');
 const lim=mm.limits.rpd!=null?R.Limiter.eff(mm.limits.rpd,mm):null,pct=lim?Math.min(100,Math.round(u.requests/lim*100)):0;
 return h('button',{type:'button',class:'mrow',on:{click:()=>modelSheet(mm)}},
  h('div',{class:'row2'},h('b',{text:mm.name}),h('span',{class:'badge',text:TIER[mm.tier||'cheap']}),h('span',{class:'badge '+planCls(mm),text:R.planLabel(mm)}),h('span',{class:'badge '+st.c,text:st.t})),
  h('div',{class:'bar'},h('i',{style:'width:'+pct+'%'})),
  h('small',{text:(lim?u.requests+' / '+lim+' zapytań dziś':u.requests+' zapytań dziś')+' · '+um.requests+' w tej minucie'}),
  h('small',{class:'lim',text:'Limity: '+R.limitText(mm)+(mm.verified?' (sprawdzone przez Ciebie)':' (nieweryfikowane)')}));
}
function keySheet(p,after){
 const pr=R.PROV[p],fin=()=>{closeSheet();if(after)after()};
 const inp=h('input',{id:'keyIn',type:'password',autocomplete:'off',placeholder:'Wklej tutaj klucz'});
 inp.addEventListener('input',()=>{if(R.Keys.detect(inp.value)){const v=inp.value;inp.value='';addKeyText(v,fin)}});
 sheet(h('h2',{text:'Dostęp: '+pr.name}),h('p',{class:'note',text:'Model jest już dodany. Zacznie działać po podłączeniu dostawcy. '+pr.hint}),pr.steps?h('ol',{class:'steps'},...pr.steps.map(t=>h('li',{text:t}))):null,
  p==='puter'?h('div',{class:'row'},h('button',{type:'button',class:'btn p',text:'Zaloguj do Puter',on:{click:async()=>{try{await puter.auth.signIn();await pullCloud();fin()}catch(e){toast('Logowanie przerwane.')}}}})):
  h('div',{},h('div',{class:'row'},h('a',{class:'btn lnk',href:pr.link,target:'_blank',rel:'noopener',text:'1. Otwórz stronę'}),h('button',{type:'button',class:'btn p',text:'2. Wklej klucz',on:{click:()=>pasteKey(fin)}})),h('div',{style:'height:10px'}),inp),
  h('div',{class:'row',style:'margin-top:12px'},h('button',{type:'button',class:'btn',text:'Później',on:{click:closeSheet}})));
}
function pickSheet(mode,mm){
 const teamName=mm.pool==='main'?'głównym zespole':'zespole zapasowym';
 const use=spec=>{
  const n=mode==='replace'?R.replaceModel(mm.id,spec):R.addModel(mm.pool,spec);
  closeSheet();renderMain();toast((mode==='replace'?'Wymieniono na: ':'Dodano: ')+n.name);
  if(!R.Keys.has(n))keySheet(n.provider,()=>renderMain());
 };
 const avail=R.CATALOG.filter(c=>!R.inUse(c.provider,c.model));
 const groups=PROVS.map(p=>{
  const it=avail.filter(c=>c.provider===p);if(!it.length)return null;
  return h('div',{class:'pool'},h('h4',{text:R.PROV[p].name+(R.Keys.has({provider:p})?'':' · brak klucza')}),
   ...it.map(c=>h('button',{type:'button',class:'mrow',on:{click:()=>use(c)}},h('div',{class:'row2'},h('b',{text:c.name}),h('span',{class:'badge',text:TIER[c.tier]}),h('span',{class:'badge '+planCls(c),text:R.planLabel(c)})),h('small',{text:c.model}),h('small',{class:'lim',text:'Limity: '+R.limitText(c)+' (nieweryfikowane)'}))));
 }).filter(Boolean);
 const cp=h('select',{id:'cProv'},...PROVS.slice(1).concat('puter').map(p=>h('option',{value:p,text:R.PROV[p].name})));
 sheet(h('h2',{text:mode==='replace'?'Wymień: '+mm.name:'Włącz nowy model'}),
  h('p',{class:'note',text:(mode==='replace'?'Nowy model zajmie to samo miejsce w '+teamName+' (rodzaj i priorytet bez zmian), a jego licznik zacznie od zera. ':'Model trafi do tej samej puli: '+teamName+'. ')+'Pokazuję tylko modele, których nie ma jeszcze w żadnym zespole.'}),
  ...groups,
  h('div',{class:'pool'},h('h4',{text:'Własny model'}),cp,h('input',{id:'cModel',placeholder:'Nazwa modelu u dostawcy, np. llama-3.1-8b-instant'}),h('div',{style:'height:8px'}),h('input',{id:'cName',placeholder:'Nazwa w aplikacji (opcjonalnie)'}),
   h('div',{class:'row',style:'margin-top:10px'},h('button',{type:'button',class:'btn p',text:mode==='replace'?'Wymień na własny':'Dodaj własny',on:{click:()=>{
    const model=$('cModel').value.trim();if(!model)return toast('Wpisz nazwę modelu.');
    if(R.inUse(cp.value,model))return toast('Ten model jest już w jednym z zespołów.');
    use({provider:cp.value,name:$('cName').value.trim()||model,model,tier:'cheap'})}}}))),
  h('div',{class:'row'},h('button',{type:'button',class:'btn',text:'Zamknij',on:{click:closeSheet}})));
}
function tokensPanel(){
 const s=R.Stats.data,tot=s.total.in+s.total.out;
 const rows=(obj,label)=>Object.entries(obj).map(([k,v])=>({k,t:v.in+v.out,v})).sort((a,b)=>b.t-a.t).slice(0,6).map(x=>h('div',{class:'trow'},h('div',{class:'row2'},h('span',{text:label(x.k)}),h('small',{text:fmtN(x.t)+' tok. · '+x.v.calls+'×'})),h('div',{class:'bar'},h('i',{style:'width:'+Math.round(x.t/Math.max(1,tot)*100)+'%'}))));
 if(!tot)return h('div',{class:'pool'},h('h3',{text:'Zużycie tokenów'}),h('p',{class:'note',text:'Brak danych – licznik ruszy po pierwszym poleceniu. Pamięć podręczna: '+((s.cache&&s.cache.hits)||0)+' trafień.'}));
 const top=Object.entries(s.kind).sort((a,b)=>(b[1].in+b[1].out)-(a[1].in+a[1].out))[0];
 return h('div',{class:'pool'},h('h3',{text:'Zużycie tokenów'}),
  h('p',{class:'note',text:'Razem '+fmtN(tot)+' (wejście '+fmtN(s.total.in)+', wyjście '+fmtN(s.total.out)+') w '+s.total.calls+' zapytaniach. Najwięcej zużywa: '+kindLabel(top[0])+'. Reguły ról załadowane '+s.rules+'×. Pamięć podręczna: '+((s.cache&&s.cache.hits)||0)+' trafień, oszczędzone ok. '+fmtN((s.cache&&s.cache.saved)||0)+' tok. Liczby są przybliżone, gdy dostawca nie podaje tokenów.'}),
  h('h4',{text:'Wg zadań'}),...rows(s.kind,kindLabel),h('h4',{text:'Wg modeli'}),...rows(s.model,id=>R.CFG.models.find(m=>m.id===id)?.name||id));
}
function stateMd(){
 const p=P(),st=D().state||{goal:'',decisions:[],changes:[],next:'',stages:[]};
 return `# Stan projektu: ${p.name}\n\n**Cel:** ${st.goal||'—'}\n\n## Decyzje\n${st.decisions.map(x=>'- '+x).join('\n')||'—'}\n\n## Zmiany\n${st.changes.map(x=>'- '+x).join('\n')||'—'}\n\n## Etapy\n${st.stages.map(s=>`- [${s.done?'x':' '}] ${s.id} (${s.agent}) ${s.title}`).join('\n')||'—'}\n\n## Następny krok\n${st.next||'—'}\n`;
}
function renderModels(m){
 const strat=h('select',{id:'strat','aria-label':'Strategia wyboru modelu'},...Object.entries(R.STRATEGY_NAMES).map(([k,v])=>{const o=h('option',{value:k,text:v});if(k===R.CFG.strategy)o.selected=true;return o}));
 strat.addEventListener('change',()=>{R.CFG.strategy=strat.value;if(strat.value==='manual'&&!R.CFG.manualModel)R.CFG.manualModel=(R.models('main')[0]||{}).id||'';R.saveCfg();renderMain()});
 const man=R.CFG.strategy==='manual'?h('select',{id:'manualM','aria-label':'Model ręcznie'},...R.CFG.models.map(x=>{const o=h('option',{value:x.id,text:x.name});if(x.id===R.CFG.manualModel)o.selected=true;return o})):null;
 if(man)man.addEventListener('change',()=>{R.CFG.manualModel=man.value;R.saveCfg()});
 const cb=h('input',{type:'checkbox',id:'strongHard',style:'width:auto;min-height:0'});cb.checked=R.CFG.strongOnlyHard!==false;
 cb.addEventListener('change',()=>{R.CFG.strongOnlyHard=cb.checked;R.saveCfg()});
 const cc=h('input',{type:'checkbox',id:'cacheOn',style:'width:auto;min-height:0'});cc.checked=R.CFG.cacheOn!==false;
 cc.addEventListener('change',()=>{R.CFG.cacheOn=cc.checked;R.saveCfg()});
 const pool=(p,t,n)=>h('div',{class:'pool'},h('h3',{text:t}),h('p',{class:'note',text:n}),...R.models(p).map(modelRow));
 m.replaceChildren(
  h('div',{class:'pool'},h('h3',{text:'Wybór modelu'}),strat,man,h('label',{class:'chk'},cb,' Mocny model tylko przy trudnych decyzjach (architektura, wybór technologii), resztę robi tani'),
   h('p',{class:'note',text:'Margines bezpieczeństwa: '+Math.round(R.CFG.safetyMargin*100)+'% limitu. Reset dobowy liczony osobno dla każdego modelu.'}),
   h('label',{class:'chk'},cc,' Pamięć podręczna: to samo lub bardzo podobne polecenie dostaje zapisaną odpowiedź (0 tokenów, ważna 24 h, dopóki stan projektu się nie zmieni)'),
   h('div',{class:'row'},h('button',{type:'button',class:'btn sm',text:'Wyczyść pamięć podręczną ('+lsGet('cache2',[]).length+')',on:{click:()=>{lsSet('cache2',[]);renderMain();toast('Pamięć podręczna wyczyszczona.')}}}))),
  pool('main','Główny zespół','Planuje, decyduje i zatwierdza wyniki.'),
  pool('backup','Zespół zapasowy','Osobne modele. Równolegle robią drobne części: szkice, podsumowania, testy QA, warianty kodu.'),
  tokensPanel(),
  h('div',{class:'row',style:'margin:6px 0 16px'},
   h('button',{type:'button',class:'btn',text:'Stan projektu (.md)',on:{click:()=>saveFile('stan-'+slug(P().name).replace(/[^\w-]+/g,'-')+'.md',stateMd())}}),
   h('button',{type:'button',class:'btn',text:'Zeruj liczniki',on:{click:()=>{R.Usage.reset();R.Stats.reset();renderMain();toast('Liczniki wyzerowane.')}}})));
}
function modelSheet(mm){
 const num=(id,val,ph)=>h('input',{id,inputmode:'numeric',placeholder:ph,value:val==null?'':String(val)});
 const sel=(id,opts,val)=>h('select',{id},...opts.map(([v,t])=>{const o=h('option',{value:v,text:t});if(v===val)o.selected=true;return o}));
 const cb=h('input',{id:'mEn',type:'checkbox',style:'width:auto;min-height:0'});cb.checked=!!mm.enabled;
 const val=id=>{const v=$(id).value.trim();if(v==='')return null;const n=Number(v);return Number.isFinite(n)&&n>=0?n:null};
 sheet(h('h2',{text:mm.name}),
  h('label',{text:'Zespół (model jest tylko w jednym)'}),sel('mPool',[['main','Główny zespół'],['backup','Zespół zapasowy']],mm.pool),
  h('label',{text:'Rodzaj'}),sel('mTier',[['cheap','Tani (domyślny)'],['strong','Mocny (trudne decyzje)']],mm.tier||'cheap'),
  h('label',{for:'mModel',text:'Nazwa modelu u dostawcy'}),h('input',{id:'mModel',value:mm.model}),
  h('label',{for:'mPri',text:'Priorytet (mniejszy = wcześniej)'}),num('mPri',mm.priority,'1'),
  h('label',{text:'Limity (puste = bez limitu)'}),
  h('div',{class:'seg'},num('mRpm',mm.limits.rpm,'zapytań/min'),num('mRpd',mm.limits.rpd,'zapytań/dzień'),num('mTpm',mm.limits.tpm,'tokenów/min'),num('mTpd',mm.limits.tpd,'tokenów/dzień')),
  h('label',{for:'mW',text:'Waga (rozkładanie ruchu, strategia „Wagi”; domyślnie 1)'}),num('mW',mm.weight||1,'1'),
  h('label',{for:'mSk',text:'Pasuje do projektów (kod, tekst, ux, research)'}),h('input',{id:'mSk',value:(mm.skills||R.ALLSK).join(', ')}),
  h('label',{text:'Plan'}),sel('mPlan',[['auto','Wykryj automatycznie'],['free','Darmowy'],['paid','Płatny'],['unknown','Nie wiem']],mm.plan||'auto'),
  h('label',{text:'Reset dobowy'}),sel('mReset',[['utc','00:00 UTC'],['pt','00:00 czasu Pacyfiku']],mm.reset),
  h('label',{class:'chk'},cb,' Włączony'),
  h('div',{class:'row',style:'margin-top:14px'},
   h('button',{type:'button',class:'btn p',text:'Zapisz',on:{click:()=>{
    mm.pool=$('mPool').value;mm.tier=$('mTier').value;mm.model=$('mModel').value.trim()||mm.model;mm.priority=val('mPri')??mm.priority;
    mm.limits={rpm:val('mRpm'),rpd:val('mRpd'),tpm:val('mTpm'),tpd:val('mTpd')};mm.reset=$('mReset').value;mm.plan=$('mPlan').value;mm.enabled=cb.checked;mm.manualOff=!cb.checked;mm.verified=true;mm.weight=Math.max(0.1,val('mW')||1);{const sk=$('mSk').value.toLowerCase().split(/[\s,;]+/).filter(x=>KINDS.includes(x));mm.skills=sk.length?sk:R.ALLSK.slice()}
    
    R.saveCfg();closeSheet();renderMain()}}}),
   h('button',{type:'button',class:'btn',text:'Zamknij',on:{click:closeSheet}})));
}

function availableProviders(){return R.CFG.models.filter(m=>m.pool==='main'&&m.enabled&&R.Keys.has(m))}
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
function stOf(){const d=D();return d.state||(d.state=newState())}
const newState=()=>({goal:'',decisions:[],changes:[],next:'',stages:[]});
function mergeState(s){
 if(!s||typeof s!=='object')return;const st=stOf();
 if(typeof s.goal==='string'&&s.goal.trim())st.goal=s.goal.trim().slice(0,200);
 for(const k of ['decisions','changes'])if(Array.isArray(s[k]))for(const x of s[k].slice(0,6)){const v=String(x).trim().slice(0,160);if(v&&!st[k].includes(v))st[k].push(v)}
 st.decisions=st.decisions.slice(-20);st.changes=st.changes.slice(-20);
 if(typeof s.next==='string'&&s.next.trim())st.next=s.next.trim().slice(0,200);
}
function setStages(list){stOf().stages=list.slice(0,5).map((s,i)=>({id:'E'+(i+1),title:String(s.title||'Etap').slice(0,100),agent:AGM[s.agent]&&s.agent!=='helper'?s.agent:'pm',task:String(s.task||s.title||'').slice(0,300),done:false}))}
/* Świeży kontekst + kompresja: model dostaje tylko skrócony stan, nie historię rozmowy */
function context(){
 const p=P(),d=D(),st=d.state||newState();
 const open=d.tasks.filter(t=>t.status!=='done'),done=d.tasks.length-open.length;
 const tasks=open.length?open.map(t=>`${t.id} [${COLN[t.status]}] (${t.agent}) ${t.title}`).join('\n'):'(brak otwartych)';
 const arts=d.arts.slice(0,8).map(a=>a.title).join('; ')||'brak';
 return `PROJEKT: ${p.name}${p.desc?' – '+p.desc:' (brak opisu – gdy brakuje kluczowych informacji, zapytaj)'}
STAN: cel: ${st.goal||'nieustalony'}; decyzje: ${st.decisions.slice(-8).join('; ')||'brak'}; zmiany: ${st.changes.slice(-6).join('; ')||'brak'}; następny krok: ${st.next||'nieustalony'}${st.stages.length?'\nETAPY: '+st.stages.map(s=>s.id+(s.done?'✓ ':' ')+s.title).join(' | '):''}
ZADANIA OTWARTE:
${tasks}${done?`\n(+${done} gotowych)`:''}
ARTEFAKTY: ${arts}`;
}
const BRIEF={pm:'planuje i rozdziela pracę',arch:'struktura, dane, integracje, ryzyka',ux:'ekrany, ścieżki, teksty w UI',fe:'kod interfejsu',be:'logika serwera, dane, automatyzacje',qa:'testy, błędy, odbiór zadań'};
/* Reguły ról ładowane tylko, gdy pasują do zadania */
const EXTR={
 qa:{re:/test|qa|błęd|bug|scenariusz|odbi/i,t:'Zasady QA: scenariusze Arrange-Act-Assert, przypadki brzegowe, testuj konkretny element, błąd = kroki odtworzenia.'},
 fe:{re:/kod|ekran|komponent|html|css|js|react|interfejs|szkic/i,t:'Zasady frontendu: komponenty funkcyjne, logika stanu osobno, mobile-first, obsługa błędów, bez zbędnych bibliotek.'},
 be:{re:/api|baz|dane|skrypt|apps script|serwer|autoryzac|zapis/i,t:'Zasady backendu: waliduj wejście, nie loguj sekretów, zapisy idempotentne, jasne kody błędów.'},
 ux:{re:/ekran|układ|ścież|ui|ux|dostęp|tekst/i,t:'Zasady UX: cele dotykowe min. 44px, jedna akcja główna na ekran, krótkie teksty, kontrast.'},
 arch:{re:/architekt|moduł|model danych|integrac|wybór/i,t:'Zasady architektury: najprostsze działające rozwiązanie, jawne ryzyka i alternatywy, bez zbędnych warstw.'},
 pm:{re:/priorytet|zakres|harmonogram|etap/i,t:'Zasady PM: zadania małe i sprawdzalne, jeden właściciel, kolejność wg zależności.'}
};
function roleRules(id,text){const x=EXTR[id];if(x&&x.re.test(text)){R.Stats.rule();return x.t}return ''}
const RULES=`Po polsku, zwięźle (Marcin czyta na telefonie): bez powitań, "reply" maks. 80 słów, nie wklejaj całych plików – kod tylko jako konieczny fragment w artefakcie. Nie twierdź, że coś wdrożono lub uruchomiono. Działaj samodzielnie, nie pytaj o zgodę na zwykłe kroki. Pytaj Marcina tylko przy: publikacji, kluczach i hasłach, płatnościach, usuwaniu danych albo gdy brakuje informacji niezbędnych do pracy.`;
const ART=`"artifact":null albo {"title":"...","type":"plan|ekrany|kod|testy|inne","lang":"md|html|js|gs","content":"maks. ok. 80 linii"}`;
const AGJSON=`{"agent":"id","reply":"...","moves":[{"id":"T3","status":"todo|doing|review|done"}],"newTasks":[{"title":"...","agent":"fe"}],"change":"co zrobiono, maks. 15 słów",${ART}}`;
function teamPrompt(text,backup){
 return `Symulujesz zespół 6 agentów AI dla Marcina: ${AG.map(a=>a.id+' ('+BRIEF[a.id]+')').join(', ')}. ${RULES}
${context()}

NOWE POLECENIE OD MARCINA: ${text}

PM rozumie cel i rozdziela pracę oraz ocenia rodzaj projektu ("kind": kod, tekst, ux albo research). Zwykłe polecenie: odpowiada 0–3 wybranych agentów (tylko potrzebni, QA na końcu). DUŻE polecenie (≥3 niezależne kroki): podaj "stages" (3–5 etapów, po jednym agencie) i zostaw "agents" puste – etapy uruchamiane są osobno, każdy ze świeżym kontekstem.${backup?'\nDrobne części pracy (szkice, podsumowania, testy QA, warianty kodu) zleć zespołowi zapasowemu w "delegate" (maks. 3), sam ich nie rób.':''}
Zwróć WYŁĄCZNIE JSON:
{"pm":{"reply":"...","kind":"kod|tekst|ux|research","newTasks":[{"title":"...","agent":"arch|ux|fe|be|qa|pm"}],"state":{"goal":"1 zdanie","decisions":["..."],"changes":[],"next":"..."},"stages":[{"title":"...","agent":"arch","task":"..."}]},"agents":[${AGJSON}]${backup?',"delegate":[{"for":"fe","kind":"szkic|podsumowanie|qa|wariant","task":"..."}]':''}}
Nie dubluj zadań; agent kończący zadanie daje "review", QA daje "done" albo "doing".`;
}
function agentPrompt(a,text){
 const rr=roleRules(a.id,text);
 return `Jesteś agentem „${a.full}” (${a.name}): ${BRIEF[a.id]}. ${RULES}${rr?'\n'+rr:''}

${context()}

POLECENIE: ${text}

Wykonaj od razu swoją część. Zwróć WYŁĄCZNIE JSON: ${AGJSON.replace('"agent":"id",','')}`;
}
function helperPrompt(x){
 const p=P(),st=D().state||newState(),rr=roleRules(x.for,x.task+' '+(x.kind||''));
 return `Jesteś pomocnikiem zespołu AI. ZADANIE POMOCNICZE (rodzaj: ${x.kind||'szkic'}): ${x.task}
Dla roli: ${AGM[x.for]?AGM[x.for].name:'zespół'}. Projekt: ${p.name}${st.goal?' – '+st.goal:''}. Decyzje: ${st.decisions.slice(-5).join('; ')||'brak'}.${rr?'\n'+rr:''}
${RULES}
Zwróć WYŁĄCZNIE JSON: {"summary":"1–2 zdania","title":"krótka nazwa","content":"wynik, maks. 60 linii"}`;
}
function approvalPrompt(items){
 return `ZATWIERDŹ wyniki pomocników (zespół zapasowy) jako PM. ${RULES}
${items.map((it,i)=>`POMOCNIK ${i+1} (${it.x.kind||'szkic'}, dla ${it.x.for||'zespołu'}): ${it.x.task}\n${String(it.j.content||it.j.summary||'').slice(0,900)}`).join('\n---\n')}
Oceń zgodność z celem projektu (${(D().state&&D().state.goal)||P().name}). Zwróć WYŁĄCZNIE JSON: {"reply":"werdykt, maks. 60 słów","verdicts":[{"n":1,"ok":true,"note":"jeśli odrzucone – dlaczego"}],"moves":[{"id":"T3","status":"review"}],"change":"maks. 15 słów"}`;
}
function apply(aid,r,via,extra=[]){
 const notes=[...extra],d=D();
 for(const nt of (Array.isArray(r.newTasks)?r.newTasks:[]).slice(0,6)){if(nt&&nt.title){const t=addTask(nt.title,nt.agent,aid);notes.push('Nowe: '+t.id+' → '+AGM[t.agent].name)}}
 for(const mv of Array.isArray(r.moves)?r.moves:[]){const t=d.tasks.find(x=>x.id===String(mv&&mv.id).toUpperCase());if(t&&COLN[mv.status]&&t.status!==mv.status){t.status=mv.status;notes.push(t.id+' → '+COLN[mv.status])}}
 if(r.state)mergeState(r.state);
 if(typeof r.change==='string'&&r.change.trim())mergeState({changes:[r.change]});
 let art=null;const A=r.artifact;
 if(A&&typeof A==='object'&&A.content){art={id:'A'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),title:String(A.title||'Artefakt').slice(0,120),type:String(A.type||'inne').slice(0,20),lang:String(A.lang||'').slice(0,20),content:String(A.content).slice(0,60000),agent:aid,ts:Date.now()};d.arts.unshift(art)}
 d.msgs.push({a:aid,t:String(r.reply||'(brak odpowiedzi)').trim(),ts:Date.now(),via,notes,art:art&&{id:art.id,title:art.title}});
 persist();
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const KINDS=['kod','tekst','ux','research'],KL={kod:'kod',tekst:'tekst',ux:'UX/projekt ekranów',research:'research'};
const guessKind=t=>/ekran|\bux\b|\bui\b|układ|interfejs/i.test(t)?'ux':/research|zbadaj|porównaj|analiz|rynek|konkuren/i.test(t)?'research':/artyku|tekst|opis|post\b|mail|przepis|treść|książk/i.test(t)?'tekst':'kod';
/* ocena trudności: łatwe -> tani model, trudne -> mocny */
function rate(text,target){
 let sc=target==='arch'?2:0;
 if(/architekt|decyzj|wybór technolog|bezpiecze|model danych|strategi|kompromis|optymaliz|migrac|skalowal/i.test(text))sc+=2;
 if(text.length>400)sc++;
 if(text.split(/[\n;]|\d+[.)]\s/).filter(x=>x.trim().length>3).length>=4)sc++;
 return{score:sc,hard:sc>=2};
}
function autoEnable(kind){
 const on=[];
 for(const m of R.CFG.models){if(m.pool!=='main'||m.enabled||m.manualOff||!R.Keys.has(m))continue;if((m.skills||R.ALLSK).includes(kind)){m.enabled=true;on.push(m.name)}}
 if(on.length)R.saveCfg();return on;
}
const totTok=()=>{const t=R.Stats.data.total;return t.in+t.out};
const weak=t=>{const x=String(t||'').trim();return x.length<15||/nie wiem|nie mogę|nie jestem pewn/i.test(x)||!parseJSON(x)};
/* kaskada: najpierw tani, mocny poprawia tylko słaby wynik */
async function askCascade(pool,prompt,opt){
 const res=await R.Router.route(pool,prompt,opt);
 if(opt.hard||R.CFG.strongOnlyHard===false||(res.model.tier||'cheap')==='strong'||!weak(res.text)||!R.hasStrong(pool))return res;
 const r2=await R.Router.route(pool,prompt+'\n\nPoprzednia odpowiedź była słaba lub niepoprawna ("'+String(res.text).slice(0,300)+'"). Odpowiedz poprawnie.',Object.assign({},opt,{hard:true,kind:(opt.kind||'inne')+'+cascade'}));
 r2.cascade=res.model.name;return r2;
}
const nts=(res,...x)=>[...x.filter(Boolean),...(res.cascade?['Kaskada: '+res.cascade+' dał słaby wynik, poprawił '+res.model.name]:[])];
/* pamięć podręczna */
const norm=t=>String(t).toLowerCase().replace(/[^a-ząćęłńóśźż0-9 ]+/g,' ').split(/\s+/).filter(Boolean);
const jac=(a,b)=>{const A=new Set(a),B=new Set(b);let i=0;for(const x of A)if(B.has(x))i++;return i/(A.size+B.size-i||1)};
const ctxSig=()=>{const d=D();return d.tasks.length+'/'+d.tasks.filter(t=>t.status==='done').length+'/'+d.arts.length+'/'+((d.state&&d.state.next)||'')};
function cacheFind(text,target){
 if(R.CFG.cacheOn===false)return null;
 const tk=norm(text),now=Date.now(),sg=ctxSig();
 return lsGet('cache2',[]).find(e=>e.p===S.cur&&e.t===target&&now-e.ts<864e5&&e.sig===sg&&(tk.length<4?e.n.join(' ')===tk.join(' '):jac(tk,e.n)>=.85))||null;
}
function cacheSave(text,target,n0,tok0){
 if(R.CFG.cacheOn===false)return;
 const ms=D().msgs.slice(n0).filter(m=>m.a!=='sys'&&m.a!=='user');if(!ms.length)return;
 const n=norm(text);let c=lsGet('cache2',[]).filter(e=>!(e.p===S.cur&&e.t===target&&e.n.join(' ')===n.join(' ')));
 c.unshift({p:S.cur,t:target,n,sig:ctxSig(),ts:Date.now(),tok:Math.max(0,totTok()-tok0),msgs:ms.map(m=>({a:m.a,t:m.t,art:m.art}))});
 lsSet('cache2',c.slice(0,40));
}
function replayCache(e){
 const d=D();
 e.msgs.forEach((m,i)=>d.msgs.push({a:m.a,t:m.t,ts:Date.now(),via:'pamięć podręczna',notes:i?[]:['Z pamięci: 0 tokenów'+(e.tok?' (oszczędność ok. '+fmtN(e.tok)+' tok.)':'')],art:m.art&&d.arts.some(a=>a.id===m.art.id)?m.art:undefined}));
 R.Stats.cacheHit(e.tok);persist();
}
/* kolejka z ponowieniem */
function enqueue(text,target,at){
 const d=D();d.queue=d.queue||[];d.queue.push({id:'Q'+Date.now().toString(36),text,target,resetAt:at,ts:Date.now()});
 d.msgs.push({a:'sys',t:'Limit wyczerpany. Zadanie czeka w kolejce do '+tm(at)+' i ruszy samo.',ts:Date.now()});persist();
}
function drainQueue(force){
 const d=D(),q=d.queue||[];if(!q.length)return;
 if(S.busy){if(force===true)toast('Zespół jeszcze pracuje.');return}
 if(!R.ready('main')){if(force===true)toast('Limit jeszcze nie wrócił.');return}
 const it=q[0];d.queue=q.slice(1);persist();run(it.text,it.target,{resume:true});
}
setInterval(drainQueue,8000);
const ropt=(kind,hard)=>({signal:S.ctrl.signal,hard,kind,pk:D().kind||S.pk,onModel:m=>{S.via=m.name;renderMain()}});
function failMsg(e){
 if(S.ctrl&&S.ctrl.signal.aborted)toast('Zatrzymano.');
 else D().msgs.push({a:'pm',t:'Nie udało się uzyskać odpowiedzi. '+(e.msg||e.message||''),ts:Date.now(),notes:['Sprawdź zakładkę Modele i ⚙']});
}
async function runStage(){
 const st=stOf(),sg=st.stages.find(s=>!s.done);if(!sg)return;
 const idx=st.stages.indexOf(sg)+1,n=st.stages.length;
 S.working=sg.agent;renderMain();
 const res=await askCascade('main',agentPrompt(AGM[sg.agent],`ETAP ${sg.id} (${idx}/${n}): ${sg.title}. ${sg.task}`),ropt('stage:'+sg.id,sg.agent==='arch'));
 S.working=null;sg.done=true;
 apply(sg.agent,parseJSON(res.text)||{reply:res.text},res.model.name,nts(res,'Etap '+sg.id+' gotowy ('+idx+'/'+n+'), stan zapisany'));
 mergeState({next:idx<n?'Etap '+st.stages[idx].id+': '+st.stages[idx].title:'Wszystkie etapy gotowe – odbiór przez QA.'});
 persist();
}
async function runStageUI(){
 S.ctrl=new AbortController();setBusy(true);S.pk=guessKind(stOf().goal||'');
 try{await runStage()}catch(e){S.working=null;failMsg(e)}finally{S.working=null;S.via=null;setBusy(false);renderMain()}
}
async function runDelegates(list){
 const d=D(),items=list.filter(x=>x&&x.task).slice(0,3);if(!items.length)return;
 $('status').textContent='Zespół zapasowy pracuje: '+items.length+' '+(items.length===1?'zadanie':'zadania')+' równolegle…';
 const res=await Promise.all(items.map(x=>R.Router.route('backup',helperPrompt(x),ropt('helper:'+(x.kind||'szkic'),false)).then(r=>({x,r}),e=>({x,e}))));
 $('status').textContent='';
 const ok=[];
 for(const {x,r,e} of res){
  if(e){S.cacheable=false;if(!S.ctrl.signal.aborted)d.msgs.push({a:'helper',t:'Pomocnik nie zdołał wykonać zadania: '+x.task+'. '+(e.msg||e.message||''),ts:Date.now(),notes:['Zadanie wraca do głównego zespołu']});continue}
  const j=parseJSON(r.text)||{summary:r.text.slice(0,200),title:'Wynik pomocnika',content:r.text};
  const art={id:'A'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),title:String(j.title||'Wynik pomocnika').slice(0,120),type:'szkic',lang:'',content:String(j.content||j.summary||'').slice(0,60000),agent:'helper',ts:Date.now(),draft:true};
  d.arts.unshift(art);
  d.msgs.push({a:'helper',t:'Dla '+(AGM[x.for]?AGM[x.for].name:'zespołu')+' ('+(x.kind||'szkic')+'): '+String(j.summary||'').slice(0,240),ts:Date.now(),via:r.model.name,notes:['Czeka na zatwierdzenie przez PM'],art:{id:art.id,title:art.title}});
  ok.push({x,j,art});
 }
 persist();renderMain();
 if(!ok.length)return;
 try{
  const ap=await R.Router.route('main',approvalPrompt(ok),ropt('approval',false));
  const r=parseJSON(ap.text)||{reply:ap.text},ver=Array.isArray(r.verdicts)?r.verdicts:[];
  let good=0;
  ok.forEach((it,i)=>{const v=ver.find(q=>q&&q.n===i+1);if(v&&v.ok===false){d.arts=d.arts.filter(a=>a!==it.art)}else{it.art.draft=false;good++}});
  apply('pm',r,ap.model.name,['Zatwierdzone: '+good+'/'+ok.length]);
 }catch(e){
  if(!S.ctrl.signal.aborted)d.msgs.push({a:'pm',t:'Nie udało się zatwierdzić szkiców pomocników, zostają oznaczone jako niezatwierdzone. '+(e.msg||e.message||''),ts:Date.now()});
  persist();
 }
}
async function run(text,target,opt={}){
 S.ctrl=new AbortController();setBusy(true);
 const d0=D();
 if(opt.resume)d0.msgs.push({a:'sys',t:'Limit wrócił – uruchamiam zadanie z kolejki.',ts:Date.now()});
 else d0.msgs.push({a:'user',t:text,ts:Date.now()});
 persist();
 const n0=d0.msgs.length,tok0=totTok(),rt=rate(text,target),hard=rt.hard;
 const dn=R.CFG.strongOnlyHard===false?'':'Trudność: '+(hard?'trudne → mocny model':'łatwe → tani model');
 S.pk=guessKind(text);S.cacheable=true;S.queueable=true;
 S.working=target==='team'?'team':target;renderMain();
 let ok=false,hit=null;
 const body=async()=>{
  if(target!=='team'){
   const res=await askCascade('main',agentPrompt(AGM[target],text),ropt('agent:'+target,hard));
   S.working=null;S.queueable=false;apply(target,parseJSON(res.text)||{reply:res.text},res.model.name,nts(res,dn));return;
  }
  const backup=R.available('backup').length>0;
  const res=await askCascade('main',teamPrompt(text,backup),ropt('team',hard));
  S.working=null;S.queueable=false;
  const r=parseJSON(res.text);
  if(!r){apply('pm',{reply:res.text},res.model.name,nts(res,dn));return}
  const pm=r.pm||{reply:r.reply||''};
  apply('pm',pm,res.model.name,nts(res,dn));
  if(KINDS.includes(pm.kind)&&D().kind!==pm.kind){
   D().kind=pm.kind;const on=autoEnable(pm.kind);
   D().msgs.push({a:'sys',t:'PM rozpoznał projekt jako „'+KL[pm.kind]+'”. '+(on.length?'Włączam pasujące modele: '+on.join(', ')+'.':'Pasujące modele są już włączone.'),ts:Date.now()});persist();
  }
  const stages=Array.isArray(pm.stages)?pm.stages.filter(s=>s&&s.title):[];
  if(stages.length>=2){
   S.cacheable=false;
   setStages(stages);const n=stOf().stages.length;
   D().msgs.push({a:'pm',t:'To duże zadanie, więc dzielę je na '+n+' etapy. Każdy rusza osobno ze świeżym kontekstem i zapisanym stanem – to oszczędza limit.',ts:Date.now(),via:res.model.name,notes:stOf().stages.map(s=>s.id+': '+s.title)});
   persist();await runStage();return;
  }
  for(const x of (Array.isArray(r.agents)?r.agents:[]).filter(x=>x&&AGM[x.agent]&&x.agent!=='pm'&&x.agent!=='helper').slice(0,3)){
   S.working=x.agent;renderMain();await wait(450);S.working=null;apply(x.agent,x,res.model.name);
  }
  if(backup&&Array.isArray(r.delegate))await runDelegates(r.delegate);
 };
 try{
  hit=opt.resume?null:cacheFind(text,target);
  if(hit){S.working=null;replayCache(hit)}
  else{await body();ok=true}
 }catch(e){
  S.working=null;S.cacheable=false;
  if(e.code==='no_candidates'&&e.resetAt>0&&S.queueable&&!S.ctrl.signal.aborted)enqueue(text,target,e.resetAt);
  else failMsg(e);
 }finally{
  if(ok&&S.cacheable&&!hit)cacheSave(text,target,n0,tok0);
  S.working=null;S.via=null;setBusy(false);renderMain();
 }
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
R.Notifier.on((t,d)=>{
 if(t==='switch'){
  if(d.pool==='main'&&S.busy&&d.from&&(R.Cool.until(d.from.id)||R.Limiter.check(d.from,800).length)){
   D().msgs.push({a:'sys',t:d.from.name+' nie może już pracować (limit lub przerwa), przejmuje '+d.to.name+' z pełnym stanem projektu.',ts:Date.now()});renderMain();
  }else toast('Przełączono ('+(d.pool==='main'?'zespół':'zapas')+'): '+d.to.name);
 }
 else if(t==='rotate')toast(d.model.name+': limit klucza, przełączam na kolejny klucz (to samo konto)');
 else if(t==='cooldown')toast(d.model.name+': limit, przerwa '+d.seconds+' s');
 else if(t==='error'&&d.bad)toast(d.model.name+': zły klucz lub brak dostępu');
 else if(t==='used'&&S.tab==='models')renderMain();
});
if(R.DEMO){$('demo').hidden=false}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('sheet').classList.contains('open')&&$('keyIn'))toast('Wróciłeś? Kliknij „Wklej klucz ze schowka”.')});
$('proj').addEventListener('click',projSheet);
$('gear').addEventListener('click',settingsSheet);
if(!S.projects.find(p=>p.id===S.cur))S.cur=S.projects[0].id;
renderMain();
setTimeout(()=>{if(puterOK())pullCloud();renderMain()},800);
}
