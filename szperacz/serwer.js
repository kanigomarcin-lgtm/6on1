/* Połączenie z serwerem haseł (Apps Script). Hasła i uprawnienia sprawdza serwer, nie ta strona. */
{
const ADRES = 'https://script.google.com/macros/s/AKfycbzDwNPuHs7fFRO4-irMBlgM0THTTKHZoVZIKc8Dwe_ZHca701sx0BWsKAV0O1vb8sVW/exec';
const blad = (kod, tekst) => Object.assign(new Error(tekst), {kod});
window.Serwer = async (akcja, dane = {}) => {
  let w;
  try {
    const r = await fetch(ADRES, {method: 'POST', body: JSON.stringify({...dane, akcja}), credentials: 'omit', signal: AbortSignal.timeout(25000)});
    w = await r.json();
  } catch { throw blad('siec', navigator.onLine ? 'Serwer nie odpowiada. Spróbuj ponownie.' : 'Brak połączenia z internetem.'); }
  if (!w.ok) throw blad(w.kod, w.tekst);
  return w.wynik;
};
/* Na czas odpowiedzi serwera przycisk pokazuje, że coś się dzieje, i nie przyjmuje drugiego dotknięcia. */
window.czekaj = async (przycisk, robota) => {
  if (przycisk.disabled) return;
  const napis = przycisk.textContent;
  przycisk.disabled = true; przycisk.textContent = 'Chwila…';
  try { return await robota(); } finally { przycisk.disabled = false; przycisk.textContent = napis; }
};
}
