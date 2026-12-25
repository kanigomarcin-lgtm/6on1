{
const RODZAJE = {winyl: {nazwa: 'Winyl', slowo: 'płyta winylowa'}, cd: {nazwa: 'CD', slowo: 'płyta CD'}, kaseta: {nazwa: 'Kaseta', slowo: 'kaseta audio'}};
const DZIAL = 'plyty';
/* udm=50 otwiera Tryb AI. Strona nie wie, czy się otworzył, dlatego zwykłe wyniki mają osobny przycisk. */
const google = (q, ai) => `https://www.google.com/search?${ai ? 'udm=50&' : ''}hl=pl&q=${encodeURIComponent(q)}`;
const pytanieAI = (f, cena) => google(`Znajdź aktualne oferty sprzedaży: ${f.fraza}, ${RODZAJE[f.rodzaj].slowo}, używana lub nowa. Szukaj w Polsce i w innych krajach Europy, także na zagranicznych stronach.${cena ? ` Najwyższa cena to ${cena} zł.` : ''} Pokaż tabelę: cena, stan, kraj, sprzedawca i bezpośredni link do oferty. Podawaj tylko oferty z linkiem i nie zgaduj cen.`, true);
const pytanieZwykle = f => google(`${f.fraza} ${RODZAJE[f.rodzaj].slowo} sprzedaż`);

/* Serwisy do słuchania. Znaki w kółkach są własne, nie są to logo serwisów. */
const SERWISY = {
  youtube: {nazwa: 'YouTube Music', kolor: '#e3182d', znak: '<path fill="#fff" d="M8 5l12 7-12 7z"/>', adres: q => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`},
  spotify: {nazwa: 'Spotify', kolor: '#128a43', znak: '<path fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" d="M9 18V6l10-2v11"/><circle fill="#fff" cx="6.5" cy="18" r="3"/><circle fill="#fff" cx="16.500" cy="15.500" r="3"/>', adres: q => `https://open.spotify.com/search/${encodeURIComponent(q)}`},
  soundcloud: {nazwa: 'SoundCloud', kolor: '#d94a00', znak: '<path stroke="#fff" stroke-width="2.6" stroke-linecap="round" d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3"/>', adres: q => `https://soundcloud.com/search?q=${encodeURIComponent(q)}`}
};
/* Kafelki: nazwa, podpis, zapytanie i rysunek na polu 100 x 100. */
const powt = (n, f) => Array.from({length: n}, (_, i) => f(i)).join('');
const GATUNKI = [
  ['Rock', 'Gitary i klasyki', 'rock klasyka', '<rect width="100" height="100" fill="#c81e2b"/><path fill="#fff" d="M58 8L24 56h20l-8 36 40-52H54z"/>'],
  ['Polskie klasyki', 'Lata 70., 80. i 90.', 'polskie przeboje lata 80', '<rect width="100" height="100" fill="#f3efe6"/><circle cx="50" cy="50" r="38" fill="#141414"/><g fill="none" stroke="#4a4a4a"><circle cx="50" cy="50" r="32"/><circle cx="50" cy="50" r="26"/><circle cx="50" cy="50" r="20"/></g><path fill="#fff" d="M36 50a14 14 0 0128 0z"/><path fill="#d8213b" d="M36 50a14 14 0 0028 0z"/><circle cx="50" cy="50" r="2.500" fill="#141414"/>'],
  ['Jazz', 'Na spokojny wieczór', 'jazz', '<rect width="100" height="100" fill="#f2b134"/>' + powt(7, i => `<rect x="${8 + i * 12}" y="52" width="11.500" height="40" fill="#fff"/>`) + powt(6, i => i === 2 ? '' : `<rect x="${16 + i * 12}" y="52" width="7" height="24" fill="#1b1b1b"/>`) + '<circle cx="70" cy="28" r="14" fill="#7a2048"/>'],
  ['Disco', 'Do tańca', 'disco lata 80', '<rect width="100" height="100" fill="#5b1a8b"/><path stroke="#fff" stroke-width="1.500" d="M50 0v18"/><circle cx="50" cy="50" r="32" fill="#ff7ad1"/><g fill="none" stroke="#5b1a8b" stroke-width="2"><path d="M18 50h64M22 35h56M22 65h56M50 18v64"/><ellipse cx="50" cy="50" rx="16" ry="32"/></g>'],
  ['Rap', 'Polski i zagraniczny', 'rap', '<rect width="100" height="100" fill="#111"/><g transform="rotate(35 50 50)"><rect x="42" y="42" width="16" height="48" rx="7" fill="#cfd6de"/><circle cx="50" cy="28" r="18" fill="#8f9aa6"/><path stroke="#111" stroke-width="2" d="M33 28h34M36 20h28M36 36h28"/></g>'],
  ['Do snu', 'Cicho i powoli', 'muzyka do snu', '<rect width="100" height="100" fill="#0d2a5e"/><circle cx="54" cy="46" r="26" fill="#ffe9a8"/><circle cx="66" cy="38" r="24" fill="#0d2a5e"/>' + powt(12, i => `<circle cx="${(i * 37 + 9) % 96}" cy="${(i * 53 + 11) % 94}" r="${i % 3 ? 1 : 1.800}" fill="#fff"/>`)]
];

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ik = d => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const IK = {x: 'M6 6l12 12M18 6L6 18'};
const PAMIEC = 'szperacz-auto-lista', SZKIC = 'szperacz-auto-szkic', SERWIS = 'szperacz-auto-serwis', BILET = 'szperacz-bilet';
const czytaj = (k, zero) => { try { return JSON.parse(localStorage.getItem(k)) ?? zero; } catch { return zero; } };
const zapisz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); $('blad').hidden = true; } catch { $('blad').hidden = false; } };

/** Przyjmuje tylko poprawne wpisy, także z wklejonej kopii. */
const tekst = (v, n) => String(v ?? '').trim().slice(0, n);
/** Kopia z pierwszego dema ma osobno zespół i tytuł, tutaj to jedna fraza. */
const frazaZ = p => tekst(p.fraza || [p.zespol, p.tytul].filter(Boolean).join(' '), 160);
const czysc = a => (Array.isArray(a) ? a : []).filter(p => p && typeof p === 'object' && frazaZ(p)).map(p => ({
  id: tekst(p.id, 40) || crypto.randomUUID(), dzial: tekst(p.dzial, 20) || DZIAL, fraza: frazaZ(p),
  rodzaj: Object.hasOwn(RODZAJE, p.rodzaj) ? p.rodzaj : 'winyl', notatka: tekst(p.notatka, 300), cena: tekst(p.cena, 12), kupione: p.kupione === true}));
let lista = czysc(czytaj(PAMIEC, []));
let rodzaj = 'winyl', serwis = czytaj(SERWIS, 'youtube');
if (!Object.hasOwn(SERWISY, serwis)) serwis = 'youtube';
let arkusz = null;

const formularz = () => ({fraza: $('fraza').value.trim(), rodzaj});
const jestCoSzukac = f => /[\p{L}\p{N}]/u.test(f.fraza);
const naLiscie = f => lista.find(p => taSama(p, f) && !p.kupione);
const taSama = (a, b) => a.rodzaj === b.rodzaj && a.fraza.toLowerCase() === b.fraza.toLowerCase();
const brak = () => { $('fraza').focus(); tost('Najpierw wpisz zespół lub tytuł.'); };

function rysujSzukanie() {
  const f = formularz(), ok = jestCoSzukac(f), ta = naLiscie(f);
  $('nosniki').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === rodzaj));
  $('serwisy').querySelectorAll('a').forEach(a => { a.href = ok ? SERWISY[a.dataset.s].adres(f.fraza) : '#sluchaj'; });
  for (const [id, adres] of [['idz', () => pytanieAI(f, ta?.cena)], ['zwykle', () => pytanieZwykle(f)]]) $(id).href = ok ? adres() : '#kup';
  $('dodajT').textContent = ta ? 'Zmień na liście' : 'Dodaj do listy';
  zapisz(SZKIC, f);
}

function rysujGatunki() {
  $('gdzieGra').textContent = `Otwiera się w ${SERWISY[serwis].nazwa}. Inny serwis wybierzesz na stronie „Słuchaj”.`;
  $('kafle').innerHTML = GATUNKI.map(([n, p, q, r]) => `<a class="szk" href="${esc(SERWISY[serwis].adres(q))}" target="_blank" rel="noopener noreferrer"><svg class="mini" viewBox="0 0 100 100" aria-hidden="true">${r}</svg><span><b>${n}</b><small>${p}</small></span></a>`).join('');
}
function wybierzSerwis(s) { serwis = s; zapisz(SERWIS, s); rysujGatunki(); }

/* Podstrony są w adresie po znaku #, więc działa też przycisk wstecz w telefonie. */
const STRONY = {start: 'Frog Szperacz', haslo: 'Hasło', admin: 'Admin', menu: 'Co chcesz?', sluchaj: 'Słuchaj', kup: 'Kup płytę', szukam: 'Szukam', gatunki: 'Gatunki'};
let strona = 'start', bilet = czytaj(BILET, null);
const BEZ_HASLA = ['start', 'haslo', 'admin'];
const idz = s => location.replace('#' + s);
/* Zapamiętany bilet wpuszcza od razu, a serwer sprawdza go w tle, najwyżej raz na 5 minut. */
let sprawdzono = 0;
async function sprawdzBilet() {
  if (!bilet || Date.now() - sprawdzono < 300000) return;
  sprawdzono = Date.now();
  try { await Serwer('sprawdz', {bilet}); } catch (e) { if (e.kod === 'bilet') { bilet = null; zapisz(BILET, null); if (!BEZ_HASLA.includes(strona)) { idz('haslo'); tost(e.message); } } }
}
function pokazStrone() {
  const h = location.hash.slice(1); strona = Object.hasOwn(STRONY, h) ? h : 'start';
  if (!bilet && !BEZ_HASLA.includes(strona)) return idz('haslo');
  if (bilet && strona === 'haslo') return idz('menu');
  if ($('dlg').open) $('dlg').close();
  document.querySelectorAll('[data-w]').forEach(s => { s.hidden = s.dataset.w !== strona; });
  $('pole').hidden = strona !== 'sluchaj' && strona !== 'kup';
  $('wstecz').href = strona === 'menu' || BEZ_HASLA.includes(strona) ? '#start' : '#menu';
  $('tytulS').textContent = STRONY[strona];
  document.body.classList.toggle('start', strona === 'start');
  scrollTo(0, 0);
  sprawdzBilet();
}

function rysujListe() {
  const karta = p => `<article class="karta${p.kupione ? ' kup' : ''}" data-id="${esc(p.id)}"><div class="gora"><h3>${esc(p.fraza)}</h3>${p.cena ? `<span class="cena">do ${esc(p.cena)} zł</span>` : ''}</div>
    <small>${RODZAJE[p.rodzaj].nazwa}${p.notatka ? ', ' + esc(p.notatka) : ''}</small>
    <div class="akc">${p.kupione ? '<button data-a="kup">Szukam dalej</button>' : `<a class="btn gl" href="${esc(pytanieAI(p, p.cena))}" target="_blank" rel="noopener noreferrer">Kup</a><button data-a="kup">Kupione</button>`}<button data-a="zmien">Zmień</button></div></article>`;
  const szukam = lista.filter(p => !p.kupione), kupione = lista.filter(p => p.kupione);
  $('mSzukam').textContent = szukam.length ? `Szukam (${szukam.length})` : 'Szukam';
  $('lista').innerHTML = (szukam.map(karta).join('') || `<p>${kupione.length ? 'Wszystko z listy jest kupione.' : 'Lista jest pusta. Wpisz płytę na stronie „Kup płytę” i dotknij „Dodaj do listy”.'}</p>`)
    + (kupione.length ? `<h2 class="sek">Kupione (${kupione.length})</h2>` + kupione.map(karta).join('') : '');
}
function zmienListe(nowa) { lista = nowa; zapisz(PAMIEC, lista); rysujListe(); rysujSzukanie(); }

let tostT;
function tost(t, cofnij) {
  $('tost').innerHTML = `<span>${esc(t)}</span>${cofnij ? '<button>Cofnij</button>' : ''}`; $('tost').hidden = false;
  if (cofnij) $('tost').querySelector('button').onclick = () => { $('tost').hidden = true; cofnij(); };
  clearTimeout(tostT); tostT = setTimeout(() => { $('tost').hidden = true; }, cofnij ? 7000 : 3500);
}
function otworz(tytul, html) {
  $('dlg').innerHTML = `<div class="gora"><h2 id="dlgT">${esc(tytul)}</h2><button class="x" aria-label="Zamknij">${ik(IK.x)}</button></div>${html}`;
  $('dlg').querySelector('.x').onclick = () => $('dlg').close();
  if (!$('dlg').open) $('dlg').showModal();
}
function edytuj(p, szkic) {
  const stara = lista.some(x => x.id === p.id), w = {...p, ...szkic};
  otworz(stara ? 'Zmień płytę' : 'Dodaj do listy', `<form id="ef" autocomplete="off">
    <label for="eF">Płyta</label><input id="eF" maxlength="160" value="${esc(w.fraza)}">
    <label for="eN">Notatka</label><textarea id="eN" rows="2" maxlength="300" placeholder="np. pierwsze wydanie, okładka bez pęknięć">${esc(w.notatka)}</textarea>
    <label for="eC">Najwyższa cena w zł</label><input id="eC" inputmode="decimal" maxlength="12" placeholder="np. 80" value="${esc(w.cena)}">
    <p id="eB" role="alert"></p>
    <div class="akc"><button class="gl">Zapisz</button>${stara ? '<button type="button" id="eU">Usuń</button>' : ''}</div></form>`);
  const pola = () => ({fraza: $('eF').value.trim(), notatka: $('eN').value.trim(), cena: $('eC').value.trim()});
  arkusz = () => ({p, szkic: pola()});
  $('ef').onsubmit = e => {
    e.preventDefault(); const n = pola(), cena = n.cena.replace(/\s|zł/gi, '').replace('.', ',');
    if (!n.fraza) { $('eB').textContent = 'Wpisz zespół lub tytuł.'; return; }
    if (cena && !/^\d{1,6}(,\d{1,2})?$/.test(cena)) { $('eB').textContent = 'Cenę wpisz cyframi, np. 80 albo 79,50.'; return; }
    const nowa = {id: crypto.randomUUID(), dzial: DZIAL, kupione: false, ...p, ...n, cena};
    zmienListe(stara ? lista.map(x => x.id === p.id ? nowa : x) : [nowa, ...lista]);
    $('dlg').close(); tost(stara ? 'Zmienione.' : 'Dodane do listy „Szukam”.');
  };
  if (stara) $('eU').onclick = () => { const i = lista.findIndex(x => x.id === p.id), usunieta = lista[i]; zmienListe(lista.filter(x => x.id !== p.id)); $('dlg').close(); tost('Usunięte z listy.', () => zmienListe(lista.toSpliced(i, 0, usunieta))); };
}
function kopia() {
  arkusz = null;
  otworz('Kopia listy', `<p>Lista jest tylko w tej przeglądarce. Skopiuj tekst i zachowaj go, np. w notatkach. Na innym telefonie wklej go tutaj i dotknij „Wczytaj”.</p>
    <label for="kT">Tekst kopii</label><textarea id="kT" rows="6" spellcheck="false">${esc(JSON.stringify(lista))}</textarea><p id="kB" role="alert"></p>
    <div class="akc"><button class="gl" id="kK">Kopiuj</button><button id="kW">Wczytaj</button></div>`);
  $('kK').onclick = async () => { try { await navigator.clipboard.writeText($('kT').value); $('kB').textContent = 'Skopiowane.'; } catch { $('kT').select(); $('kB').textContent = 'Zaznaczyłem tekst. Skopiuj go ręcznie.'; } };
  $('kW').onclick = () => {
    let a; try { a = czysc(JSON.parse($('kT').value)); } catch { a = []; }
    const nowe = a.filter(p => !lista.some(x => x.id === p.id || taSama(x, p)));
    if (!a.length) { $('kB').textContent = 'To nie jest kopia listy. Wklej cały skopiowany tekst.'; return; }
    zmienListe([...lista, ...nowe]); $('dlg').close(); tost(`Nowe płyty na liście: ${nowe.length}.`);
  };
}

function start(stan) {
  const s = stan.szkic || czytaj(SZKIC, {});
  $('fraza').value = tekst(s.fraza, 160); if (Object.hasOwn(RODZAJE, s.rodzaj)) rodzaj = s.rodzaj;
  $('nosniki').insertAdjacentHTML('beforeend', Object.entries(RODZAJE).map(([k, r]) => `<button type="button" data-r="${k}">${r.nazwa}</button>`).join(''));
  $('nosniki').onclick = e => { const b = e.target.closest('button'); if (b) { rodzaj = b.dataset.r; rysujSzukanie(); } };
  $('fraza').oninput = rysujSzukanie;
  $('serwisy').innerHTML = Object.entries(SERWISY).map(([k, s]) => `<a class="szk" data-s="${k}" target="_blank" rel="noopener noreferrer"><i style="--k:${s.kolor}"><svg viewBox="0 0 24 24" aria-hidden="true">${s.znak}</svg></i><span><b>${s.nazwa}</b><small>Otwórz i słuchaj</small></span></a>`).join('');
  $('serwisy').onclick = e => { const a = e.target.closest('a'); if (!a) return; wybierzSerwis(a.dataset.s); if (!jestCoSzukac(formularz())) { e.preventDefault(); brak(); } };
  $('idz').onclick = $('zwykle').onclick = e => { if (!jestCoSzukac(formularz())) { e.preventDefault(); brak(); } };
  /* Enter otwiera ostatnio używany serwis albo oferty, zależnie od strony. */
  $('pole').onsubmit = e => { e.preventDefault(); (strona === 'kup' ? $('idz') : $('serwisy').querySelector(`[data-s=${serwis}]`)).click(); };
  $('dodaj').onclick = () => { const f = formularz(); if (jestCoSzukac(f)) edytuj(naLiscie(f) || f); else brak(); };
  $('kopia').onclick = kopia;
  $('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };
  $('dlg').onclose = () => { arkusz = null; };
  $('lista').onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const p = lista.find(x => x.id === b.closest('article').dataset.id);
    if (b.dataset.a === 'zmien') edytuj(p);
    if (b.dataset.a === 'kup') { zmienListe(lista.map(x => x === p ? {...p, kupione: !p.kupione} : x)); tost(p.kupione ? 'Wróciła na listę „Szukam”.' : 'Odhaczone jako kupione.'); }
  };
  rysujSzukanie(); rysujListe(); rysujGatunki();
  $('hP').onchange = e => { $('hH').type = e.target.checked ? 'text' : 'password'; };
  $('hF').onsubmit = e => {
    e.preventDefault(); $('hB').textContent = '';
    czekaj(e.target.querySelector('button'), async () => {
      try { bilet = (await Serwer('wejdz', {haslo: $('hH').value})).bilet; sprawdzono = Date.now(); zapisz(BILET, bilet); $('hH').value = ''; idz('menu'); }
      catch (x) { $('hB').textContent = x.message; $('hH').select(); }
    });
  };
  $('wyjdz').onclick = async () => { const b = bilet; bilet = null; zapisz(BILET, null); idz('haslo'); try { await Serwer('wyjdz', {bilet: b}); } catch { /* ten telefon i tak zapomniał bilet */ } };
  addEventListener('visibilitychange', () => { if (!document.hidden) sprawdzBilet(); });
  Panel($('panel'), {esc, tost, adres: 'https://kanigomarcin-lgtm.github.io/6on1/szperacz/'});
  addEventListener('hashchange', pokazStrone); pokazStrone();
  if (stan.arkusz) edytuj(stan.arkusz.p, stan.arkusz.szkic);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({szkic: formularz(), arkusz: arkusz && arkusz()}));
if (hot?.ready) hot.ready(d => start(d || {})); else start(hot?.data || {});
}
