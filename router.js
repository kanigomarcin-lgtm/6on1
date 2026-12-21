/* router.js – Router limitów, zespół zapasowy, półautomatyczne klucze API.
   Moduły: Registry (CFG.models), Usage, Limiter, Router, Strategy, Notifier, Keys, Cool. */
const R=(()=>{
const LS='6on1/';
const get=(k,d)=>{try{const v=localStorage.getItem(LS+k);return v?JSON.parse(v):d}catch(e){return d}};
const set=(k,v)=>{try{localStorage.setItem(LS+k,JSON.stringify(v))}catch(e){}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DEMO=!!(window.claude&&window.claude.use)||/[?&]demo\b/.test(location.search);
const puterOK=()=>{try{return !!(window.puter&&puter.auth.isSignedIn())}catch(e){return false}};

/* ---------- Registry + konfiguracja ---------- */
const L=(rpm,rpd,tpm,tpd)=>({rpm,rpd,tpm,tpd});
const PROV={
 puter:{name:'Puter (Claude)',key:false,link:'https://puter.com',hint:'Zaloguj się do darmowego konta Puter.'},
 gemini:{name:'Gemini',key:true,link:'https://aistudio.google.com/apikey',hint:'Klucz zaczyna się od AIza…'},
 groq:{name:'Groq',key:true,link:'https://console.groq.com/keys',hint:'Klucz zaczyna się od gsk_…'},
 openrouter:{name:'OpenRouter',key:true,link:'https://openrouter.ai/keys',hint:'Klucz zaczyna się od sk-or-…'}
};
// Limity: dolne wartości z publicznych zestawień (OpenRouter 2026-06/09, dokumentacja dostawców). Gemini i Groq różnią się per model,
// dlatego oznaczone verified:false – popraw w zakładce Modele › Edytuj, gdy sprawdzisz swoje limity w panelu dostawcy.
const DEFAULT_MODELS=[
 {id:'puter-claude',provider:'puter',name:'Claude Sonnet (Puter)',model:'claude-sonnet-5-5',pool:'main',tier:'strong',priority:1,limits:L(null,null,null,null),reset:'utc',verified:false},
 {id:'gemini-flash',provider:'gemini',name:'Gemini Flash',model:'gemini-flash-latest',pool:'main',tier:'cheap',priority:2,limits:L(5,20,null,null),reset:'pt',verified:false},
 {id:'gemini-lite',provider:'gemini',name:'Gemini Flash-Lite',model:'gemini-3.5-flash-lite',pool:'backup',tier:'cheap',priority:3,limits:L(5,20,null,null),reset:'pt',verified:false},
 {id:'groq-gpt-oss-120b',provider:'groq',name:'Groq GPT-OSS 120B',model:'openai/gpt-oss-120b',pool:'backup',tier:'cheap',priority:4,limits:L(30,1000,null,null),reset:'utc',verified:false},
 {id:'groq-gpt-oss-20b',provider:'groq',name:'Groq GPT-OSS 20B',model:'openai/gpt-oss-20b',pool:'backup',tier:'cheap',priority:5,limits:L(30,1000,null,null),reset:'utc',verified:false},
 {id:'or-free',provider:'openrouter',name:'OpenRouter Free',model:'openrouter/free',pool:'backup',tier:'cheap',priority:6,limits:L(20,50,null,null),reset:'utc',verified:true}
];
const DEMO_LIMITS={'puter-claude':L(null,3,null,null),'gemini-flash':L(null,5,null,null),'gemini-lite':L(null,6,null,null),'groq-gpt-oss-120b':L(null,6,null,null),'groq-gpt-oss-20b':L(null,6,null,null),'or-free':L(null,4,null,null)};
const CFG=(()=>{
 const o=get('cfg2',{});
 const old=get('cfg',{});
 const c={strategy:'max-limit-first',scope:'global',safetyMargin:0.9,outTokens:600,strongOnlyHard:true,manualModel:'',keys:Object.assign({},old.keys||{}),models:[]};
 Object.assign(c,o);c.keys=Object.assign({},old.keys||{},o.keys||{});
 const have=new Map((o.models||[]).map(m=>[m.id,m]));
 c.models=DEFAULT_MODELS.map(d=>{const u=have.get(d.id);return u?Object.assign({},d,u,{limits:Object.assign({},d.limits,u.limits||{})}):JSON.parse(JSON.stringify(d))});
 for(const m of o.models||[])if(!DEFAULT_MODELS.some(d=>d.id===m.id))c.models.push(m);
 for(const m of c.models)if(m.enabled==null)m.enabled=true;
 if(DEMO)for(const m of c.models)if(DEMO_LIMITS[m.id])m.limits=DEMO_LIMITS[m.id];
 return c;
})();
const saveCfg=()=>{if(!DEMO)set('cfg2',CFG)};
const models=pool=>CFG.models.filter(m=>!pool||m.pool===pool);

/* ---------- czas / okna ---------- */
function ptSince(now){
 const f=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 const o={};for(const p of f.formatToParts(new Date(now)))o[p.type]=+p.value;
 return ((o.hour*60+o.minute)*60+o.second)*1000+now%1000;
}
const dayStart=(reset,now)=>reset==='pt'?now-ptSince(now):now-now%864e5;
const fmtTime=t=>new Date(t).toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'});
const fmtLeft=ms=>{const s=Math.ceil(ms/1000);if(s<90)return s+' s';const m=Math.ceil(s/60);if(m<120)return m+' min';return Math.round(m/60)+' h'};

/* ---------- UsageStore ---------- */
const Usage={
 data:DEMO?{}:get('usage2',{}),
 key:id=>CFG.scope+':'+id,
 start(m,w,now){return w==='minute'?Math.floor(now/60000)*60000:dayStart(m.reset,now)},
 next(m,w,now){const s=this.start(m,w,now);return w==='minute'?s+60000:dayStart(m.reset,s+30*36e5)},
 win(m,w,now=Date.now()){
  const d=this.data[this.key(m.id)]||(this.data[this.key(m.id)]={});const s=this.start(m,w,now);
  return d[w]&&d[w].start===s?d[w]:(d[w]={start:s,requests:0,tokens:0});
 },
 save(){if(!DEMO)set('usage2',this.data)},
 reset(){this.data={};this.save();Cool.data={};Cool.save()}
};
const Cool={
 data:DEMO?{}:get('cool2',{}),
 until(id){const u=this.data[id];return u&&u>Date.now()?u:0},
 set(id,ms){this.data[id]=Date.now()+ms;this.save()},
 save(){if(!DEMO)set('cool2',this.data)}
};

/* ---------- Limiter ---------- */
const Limiter={
 eff(v){return v==null?Infinity:v<=0?0:Math.max(1,Math.floor(v*CFG.safetyMargin))},
 check(m,est,now=Date.now()){
  const bl=[];
  for(const w of ['minute','day']){
   const u=Usage.win(m,w,now),rq=w==='minute'?'rpm':'rpd',tk=w==='minute'?'tpm':'tpd',at=Usage.next(m,w,now);
   if(u.requests+1>this.eff(m.limits[rq]))bl.push({limit:rq,at});
   if(u.tokens+est>this.eff(m.limits[tk]))bl.push({limit:tk,at});
  }
  return bl;
 },
 remaining(m,est,now=Date.now()){
  const u=Usage.win(m,'day',now);
  if(m.limits.rpd!=null)return this.eff(m.limits.rpd)-u.requests;
  if(m.limits.tpd!=null)return Math.floor((this.eff(m.limits.tpd)-u.tokens)/Math.max(est,1));
  return Infinity;
 },
 reserve(m,est){ // synchroniczne = atomowe w jednowątkowym JS
  const now=Date.now();
  for(const w of ['minute','day']){const u=Usage.win(m,w,now);u.requests++;u.tokens+=est}
  Usage.save();return{m,est,at:now};
 },
 commit(r,actual){const d=actual-r.est;if(!d)return;for(const w of ['minute','day']){const u=Usage.win(r.m,w,r.at);u.tokens=Math.max(0,u.tokens+d)}Usage.save()},
 release(r){for(const w of ['minute','day']){const u=Usage.win(r.m,w,r.at);u.requests=Math.max(0,u.requests-1);u.tokens=Math.max(0,u.tokens-r.est)}Usage.save()}
};

/* ---------- Stats: licznik tokenów ---------- */
const baseStats=()=>({total:{in:0,out:0,calls:0},kind:{},model:{},rules:0});
const Stats={
 data:DEMO?baseStats():Object.assign(baseStats(),get('tok2',{})),
 add(kind,m,tin,tout){
  const d=this.data,k=d.kind[kind]||(d.kind[kind]={in:0,out:0,calls:0}),x=d.model[m.id]||(d.model[m.id]={in:0,out:0,calls:0});
  for(const o of [d.total,k,x]){o.in+=tin;o.out+=tout;o.calls++}
  this.save();
 },
 rule(){this.data.rules++;this.save()},
 save(){if(!DEMO)set('tok2',this.data)},
 reset(){this.data=baseStats();this.save()}
};

/* ---------- Notifier ---------- */
const Notifier={subs:[],on(f){this.subs.push(f)},emit(type,d){for(const f of this.subs)try{f(type,d)}catch(e){}}};

/* ---------- Strategy ---------- */
let rr=0;
const Strategy={
 'max-limit-first':c=>c.slice().sort((a,b)=>(b.rem-a.rem)||(a.m.priority-b.m.priority)),
 'fill-then-next':c=>c.slice().sort((a,b)=>a.m.priority-b.m.priority),
 'round-robin':c=>{const s=c.slice().sort((a,b)=>a.m.priority-b.m.priority),i=(rr++)%s.length;return s.slice(i).concat(s.slice(0,i))},
 'manual':c=>c.filter(x=>x.m.id===CFG.manualModel)
};
const STRATEGY_NAMES={'max-limit-first':'Największy pozostały limit','fill-then-next':'Wyczerp jeden, potem następny','round-robin':'Po kolei (round-robin)','manual':'Ręczny wybór'};

/* ---------- Keys (półautomat) ---------- */
const PAT=[{p:'openrouter',re:/^sk-or-[A-Za-z0-9_\-]{20,}$/},{p:'groq',re:/^gsk_[A-Za-z0-9]{20,}$/},{p:'gemini',re:/^AIza[0-9A-Za-z_\-]{30,}$/}];
const Keys={
 detect(text){const t=String(text||'').trim().replace(/^["'`]+|["'`]+$/g,'');for(const x of PAT)if(x.re.test(t))return{provider:x.p,key:t};return null},
 has(m){return DEMO||(m.provider==='puter'?puterOK():!!CFG.keys[m.provider])},
 async validate(p,key){
  if(DEMO){await sleep(500);return true}
  const spec={gemini:['https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',{'x-goog-api-key':key}],
   groq:['https://api.groq.com/openai/v1/models',{Authorization:'Bearer '+key}],
   openrouter:['https://openrouter.ai/api/v1/key',{Authorization:'Bearer '+key}]}[p];
  const r=await fetch(spec[0],{headers:spec[1]});
  if(r.ok)return true;
  if(r.status===400||r.status===401||r.status===403)return false;
  throw new Error('Dostawca odpowiedział HTTP '+r.status);
 },
 async add(text){
  const d=this.detect(text);
  if(!d)throw new Error('Nie rozpoznaję tego klucza. Wklej sam klucz (AIza…, gsk_… albo sk-or-…).');
  if(!await this.validate(d.provider,d.key))throw new Error('Dostawca odrzucił ten klucz ('+PROV[d.provider].name+').');
  CFG.keys[d.provider]=d.key;
  for(const m of CFG.models)if(m.provider===d.provider)m.enabled=true;
  saveCfg();return d.provider;
 }
};

/* ---------- Providers ---------- */
const E=(status,msg,extra)=>Object.assign(new Error(msg),{status,msg},extra);
const retryAfter=r=>{const v=r.headers&&r.headers.get&&r.headers.get('retry-after');const n=v&&Number(v);return n>0?n:0};
async function oa(url,m,prompt,signal,json){
 const r=await fetch(url,{method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:'Bearer '+CFG.keys[m.provider]},
  body:JSON.stringify({model:m.model,messages:[{role:'user',content:json&&!/json/i.test(prompt)?prompt+'\nOdpowiedz w formacie JSON.':prompt}],...(json?{response_format:{type:'json_object'}}:{})})});
 if(!r.ok)throw E(r.status,'HTTP '+r.status+' '+(await r.text()).slice(0,160),{retryAfter:retryAfter(r)});
 const j=await r.json();return{text:j.choices?.[0]?.message?.content||'',tokens:j.usage?.total_tokens};
}
const Providers={
 async call(m,prompt,signal){
  if(DEMO)return mock(m,prompt,signal);
  if(m.provider==='puter'){
   if(!puterOK())throw E(401,'niezalogowany do Puter');
   const r=await puter.ai.chat(prompt,{model:m.model});
   if(typeof r==='string')return{text:r};
   const c=r?.message?.content;return{text:Array.isArray(c)?c.map(x=>x.text||'').join(''):String(c??r)};
  }
  if(m.provider==='gemini'){
   const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(m.model)+':generateContent',{method:'POST',signal,
    headers:{'Content-Type':'application/json','x-goog-api-key':CFG.keys.gemini},
    body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}})});
   if(!r.ok){const t=await r.text();const mm=t.match(/"retryDelay":\s*"(\d+)/);throw E(r.status,'HTTP '+r.status+' '+t.slice(0,160),{retryAfter:retryAfter(r)||(mm?+mm[1]:0)})}
   const j=await r.json();return{text:(j.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join(''),tokens:j.usageMetadata?.totalTokenCount};
  }
  if(m.provider==='groq')return oa('https://api.groq.com/openai/v1/chat/completions',m,prompt,signal,true);
  if(m.provider==='openrouter')return oa('https://openrouter.ai/api/v1/chat/completions',m,prompt,signal,false);
  throw E(0,'nieznany dostawca');
 }
};

/* ---------- Router ---------- */
const lastModel={};
function noCandidates(pool,all,blocked){
 const ats=blocked.map(b=>b.at).filter(Boolean);const soon=ats.length?Math.min(...ats):0;
 const nm=pool==='main'?'głównego zespołu':'zespołu zapasowego';
 let msg='Brak modeli z wolnym limitem dla '+nm+'.';
 if(!all.length)msg='W '+(pool==='main'?'głównym zespole':'zespole zapasowym')+' nie ma włączonych modeli.';
 else if(blocked.length&&blocked.every(b=>b.why==='brak klucza'))msg='Brak kluczy dla modeli '+nm+'. Otwórz ⚙ i dodaj klucz.';
 else if(soon)msg+=' Najbliższy reset: '+fmtTime(soon)+' (za '+fmtLeft(soon-Date.now())+').';
 return Object.assign(new Error(msg),{msg,code:'no_candidates',resetAt:soon});
}
async function route(pool,prompt,opt={}){
 const est=Math.ceil(prompt.length/4)+(CFG.outTokens||0);
 const tried=new Set();
 for(;;){
  const now=Date.now(),all=CFG.models.filter(m=>m.pool===pool&&m.enabled),cands=[],blocked=[];
  for(const m of all){
   if(tried.has(m.id))continue;
   if(!Keys.has(m)){blocked.push({m,why:'brak klucza'});continue}
   const cu=Cool.until(m.id);if(cu){blocked.push({m,why:'cooldown',at:cu});continue}
   const bl=Limiter.check(m,est,now);if(bl.length){blocked.push({m,why:bl[0].limit,at:Math.max(...bl.map(b=>b.at))});continue}
   cands.push({m,rem:Limiter.remaining(m,est,now)});
  }
  let pool2=cands;
  if(CFG.strongOnlyHard!==false&&cands.length){ // tani model domyślnie, mocny tylko przy trudnych decyzjach
   const want=opt.hard?'strong':'cheap',pref=cands.filter(c=>(c.m.tier||'cheap')===want);if(pref.length)pool2=pref;
  }
  const ordered=pool2.length?(Strategy[CFG.strategy]||Strategy['max-limit-first'])(pool2):[];
  if(!ordered.length)throw noCandidates(pool,all,blocked);
  const m=ordered[0].m,res=Limiter.reserve(m,est);
  if(lastModel[pool]&&lastModel[pool]!==m.id)Notifier.emit('switch',{pool,from:lastModel[pool],to:m});
  lastModel[pool]=m.id;
  if(opt.onModel)opt.onModel(m);
  try{
   const r=await Providers.call(m,prompt,opt.signal);
   if(!r.text)throw E(0,'pusta odpowiedź');
   const tin=Math.ceil(prompt.length/4),total=r.tokens||(tin+Math.ceil(r.text.length/4));
   Limiter.commit(res,total);Stats.add(opt.kind||'inne',m,tin,Math.max(0,total-tin));Notifier.emit('used',{model:m,kind:opt.kind});
   return{text:r.text,model:m};
  }catch(e){
   if(opt.signal&&opt.signal.aborted){Limiter.release(res);throw e}
   tried.add(m.id);
   const txt=String(e.msg||e.message||'');
   if(e.status===429||/quota|exhaust|rate.?limit|insufficient|credit/i.test(txt)){
    const s=e.retryAfter||60;Cool.set(m.id,s*1000);Notifier.emit('cooldown',{model:m,seconds:s});
   }else{
    Limiter.release(res);const bad=e.status===401||e.status===403;
    Cool.set(m.id,bad?36e5:3e4);Notifier.emit('error',{model:m,text:txt.slice(0,100),bad});
   }
  }
 }
}
const available=pool=>CFG.models.filter(m=>m.pool===pool&&m.enabled&&Keys.has(m)&&!Cool.until(m.id));
function status(m,now=Date.now()){
 if(!m.enabled)return{t:'wyłączony',c:''};
 if(!Keys.has(m))return{t:'brak klucza',c:''};
 const cu=Cool.until(m.id);if(cu)return{t:'przerwa '+fmtLeft(cu-now),c:'bad'};
 const bl=Limiter.check(m,1,now);if(bl.length)return{t:'limit do '+fmtTime(Math.max(...bl.map(b=>b.at))),c:'bad'};
 return{t:'działa',c:'ok'};
}

/* ---------- tryb pokazowy: udawani dostawcy ---------- */
const mockHit={};
async function mock(m,prompt,signal){
 await sleep(600+Math.random()*900);
 if(signal&&signal.aborted)throw Object.assign(new Error('abort'),{name:'AbortError'});
 if(m.id==='groq-gpt-oss-120b'&&!mockHit.a){mockHit.a=1;throw E(429,'HTTP 429 rate limit',{retryAfter:30})}
 let o;
 if(/ZADANIE POMOCNICZE/.test(prompt)){
  const kind=(prompt.match(/rodzaj: ([^)]+)\)/)||[])[1]||'szkic',task=(prompt.match(/ZADANIE POMOCNICZE \(rodzaj: [^)]*\): ([^\n]+)/)||[])[1]||'';
  o={summary:'Gotowy '+kind+': '+task.slice(0,80),title:(kind[0].toUpperCase()+kind.slice(1))+' – '+task.slice(0,40),content:'# '+kind+'\n(Treść udawana w trybie pokazowym)\n- punkt 1 dla: '+task+'\n- punkt 2\n- punkt 3'};
 }else if(/ZATWIERDŹ/.test(prompt)){
  const n=(prompt.match(/POMOCNIK \d+/g)||[]).length;
  o={reply:'Przejrzałem '+n+' wyniki pomocników. Wszystko spójne z planem, zatwierdzam.',verdicts:Array.from({length:n},(_,i)=>({n:i+1,ok:true,note:''})),moves:[],artifact:null};
 }else if(/NOWE POLECENIE OD MARCINA/.test(prompt)){
  const cmd=(prompt.match(/NOWE POLECENIE OD MARCINA: ([^\n]+)/)||[])[1]||'';
  if(/etap|duż|pełn/i.test(cmd))o={pm:{reply:'To duże zadanie – dzielę na etapy.',newTasks:[],state:{goal:cmd.slice(0,120),decisions:['Etapy uruchamiane osobno'],changes:[],next:'Etap E1'},stages:[{title:'Architektura',agent:'arch',task:'Rozpisz moduły'},{title:'Ekrany',agent:'ux',task:'Rozpisz ekrany'},{title:'Testy',agent:'qa',task:'Scenariusze testów'}]},agents:[]};
  else o={pm:{reply:'Cel: „'+cmd.slice(0,80)+'”. Architekt robi plan, UX ekrany, a pomocnicy przygotują szkice i testy równolegle.',newTasks:[{title:'Plan: '+cmd.slice(0,50),agent:'arch'},{title:'Ekrany: '+cmd.slice(0,40),agent:'ux'}],state:{goal:cmd.slice(0,120),decisions:['Zespół zapasowy robi szkice'],changes:[],next:'Przegląd szkiców'}},
   agents:[{agent:'arch',reply:'Proponuję 3 moduły: dane, logika, widok. Szczegóły w planie.',moves:[],newTasks:[],artifact:{title:'Plan architektury',type:'plan',lang:'md',content:'# Plan\n1. Dane\n2. Logika\n3. Widok'}},
    {agent:'ux',reply:'Dwa ekrany: lista i szczegóły. Duże przyciski pod kciuk.',moves:[],newTasks:[],artifact:null}],
   delegate:[{for:'fe',kind:'szkic',task:'szkic ekranu listy'},{for:'qa',kind:'qa',task:'scenariusze testowe dla listy'},{for:'be',kind:'wariant',task:'wariant zapisu danych'}]};
 }else o={reply:'Zrobione (tryb pokazowy).',moves:[],newTasks:[],artifact:null};
 const text=JSON.stringify(o);return{text,tokens:Math.ceil((prompt.length+text.length)/4)};
}

return{CFG,DEMO,PROV,STRATEGY_NAMES,DEFAULT_MODELS,Usage,Limiter,Strategy,Notifier,Keys,Cool,Stats,saveCfg,models,available,status,fmtTime,fmtLeft,
 Router:{route},puterOK};
})();
