/* Panel Admin. Bilet admina jest tylko w pamięci strony, więc po odświeżeniu trzeba się zalogować. */
{
let admin = null, swieze = null, osoby = [];
const kiedy = t => {
  if (!t) return 'Jeszcze nie było wejścia';
  const d = new Date(t), dzis = new Date(), g = d.toLocaleTimeString('pl-PL', {hour: '2-digit', minute: '2-digit'});
  return 'Ostatnio: ' + (d.toDateString() === dzis.toDateString() ? `dziś, ${g}` : d.toLocaleDateString('pl-PL', {day: 'numeric', month: 'long'}) + `, ${g}`);
};
window.Panel = function Panel(el, {esc, tost, adres}) {
  const wyslij = async (akcja, dane) => { try { return await Serwer(akcja, {...dane, admin}); } catch (e) { if (e.kod === 'admin') { admin = swieze = null; rysuj(); } tost(e.message); } };
  const wiadomosc = o => `Cześć! Oto Frog Szperacz, aplikacja z muzyką i płytami:\n${adres}\n\nTwoje hasło: ${o.haslo}\nWpisujesz je tylko raz.`;
  const odswiez = async () => { const w = await wyslij('lista'); if (w) osoby = w.osoby; if (admin) rysuj(); };

  if (window.top !== window.self) { el.textContent = 'Panel działa tylko na własnej stronie.'; return; }

  function rysuj() {
    if (!admin) {
      el.innerHTML = `<form class="hform" id="aF"><label for="aH">Hasło admina</label><input id="aH" type="password" autocomplete="current-password"><p class="zle" id="aB" role="alert"></p><button class="gl duzy">Wejdź do panelu</button></form>`;
      el.querySelector('#aF').onsubmit = e => { e.preventDefault(); czekaj(e.target.querySelector('button'), async () => { try { admin = (await Serwer('adminWejdz', {haslo: el.querySelector('#aH').value})).bilet; await odswiez(); } catch (x) { el.querySelector('#aB').textContent = x.message; el.querySelector('#aH').select(); } }); };
      return;
    }
    el.innerHTML = `<form class="hform" id="nF"><label for="nI">Komu dajesz dostęp?</label><input id="nI" maxlength="40" placeholder="Imię" autocomplete="off"><button class="gl duzy">Utwórz hasło</button></form>
      ${swieze ? `<section class="karta swieze" aria-live="polite"><h2>${esc(swieze.imie)}</h2><p class="hasloN">${esc(swieze.haslo)}</p><p class="mute">Hasło widać tylko teraz. Wyślij je od razu.</p>
        <label for="nW">Wiadomość</label><textarea id="nW" rows="7" readonly>${esc(wiadomosc(swieze))}</textarea><div class="akc"><button class="gl" id="nK">Kopiuj wiadomość</button><button id="nG">Gotowe</button></div></section>` : ''}
      <h2 class="sek">Osoby (${osoby.length})</h2>
      ${osoby.map(o => `<article class="karta" data-id="${esc(o.id)}"><div class="gora"><h3>${esc(o.imie)}</h3><span class="stan ${o.aktywna ? 'ok' : ''}">${o.aktywna ? 'Ma dostęp' : 'Bez dostępu'}</span></div><small>${kiedy(o.ostatnio)}</small>
        <div class="akc"><button data-a="haslo">Nowe hasło</button><button data-a="dostep">${o.aktywna ? 'Zablokuj' : 'Odblokuj'}</button></div></article>`).join('')}
      <p><button id="aW">Wyloguj z panelu</button></p><p class="mute">Panel wyloguje się sam po 15 minutach.</p>`;
    el.querySelector('#nF').onsubmit = e => { e.preventDefault(); czekaj(e.target.querySelector('button'), async () => { const w = await wyslij('dodaj', {imie: el.querySelector('#nI').value}); if (w) { swieze = w; await odswiez(); pokazSwieze(); } }); };
    if (swieze) {
      el.querySelector('#nK').onclick = async () => { const t = el.querySelector('#nW'); try { await navigator.clipboard.writeText(t.value); tost('Skopiowane. Wklej w SMS lub WhatsApp.'); } catch { t.focus(); t.select(); tost('Zaznaczyłem tekst. Skopiuj go ręcznie.'); } };
      el.querySelector('#nG').onclick = () => { swieze = null; rysuj(); };
    }
    el.querySelector('#aW').onclick = async () => { await wyslij('adminWyjdz'); admin = swieze = null; rysuj(); };
    el.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => czekaj(b, async () => {
      const id = b.closest('article').dataset.id, o = osoby.find(x => x.id === id);
      if (b.dataset.a === 'haslo') { const w = await wyslij('zmienHaslo', {id}); if (w) { swieze = w; await odswiez(); pokazSwieze(); tost('Stare hasło już nie działa.'); } return; }
      const ustaw = async aktywna => { const w = await wyslij('ustawDostep', {id, aktywna}); if (w) { if (!aktywna && swieze?.id === id) swieze = null; await odswiez(); } return w; };
      if (await ustaw(!o.aktywna)) tost(o.aktywna ? `${o.imie}: dostęp zablokowany.` : `${o.imie}: dostęp włączony.`, () => ustaw(o.aktywna));
    }); });
  }
  const pokazSwieze = () => el.querySelector('.swieze')?.scrollIntoView({block: 'start'});
  rysuj();
};
}
