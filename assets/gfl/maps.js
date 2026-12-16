/* =====================================================================
   GFL – BOISKA NA MAPIE
   Nazwa boiska (z rezerwacji) staje się linkiem do Google Maps.

   ⚠️ SPRAWDŹ RAZ KAŻDĄ POZYCJĘ: kliknij link na stronie i zobacz, czy mapa
   pokazuje właściwe boisko. Jeśli nie – w Google Maps znajdź boisko,
   „Udostępnij” → „Kopiuj link” i wklej ten link zamiast tekstu wyszukiwania.
   Nazwy (klucze) jak w panelu kapitana; wielkość liter i spacje bez znaczenia.
   ===================================================================== */

export const BOISKA = {
    'SP6': 'Szkoła Podstawowa nr 6, Gdynia',
    'SP9': 'Szkoła Podstawowa nr 9, Gdynia',
    'SP13': 'Szkoła Podstawowa nr 13, Gdynia',
    'SP17': 'Szkoła Podstawowa nr 17, Gdynia',
    'SP20': 'Szkoła Podstawowa nr 20, Gdynia',
    'SP31': 'Szkoła Podstawowa nr 31, Gdynia',
    'SP34': 'Szkoła Podstawowa nr 34, Gdynia',
    'SP35': 'Szkoła Podstawowa nr 35, Gdynia',
    'SP37': 'Szkoła Podstawowa nr 37, Gdynia',
    'SP40': 'Szkoła Podstawowa nr 40, Gdynia',
    'SP42': 'Szkoła Podstawowa nr 42, Gdynia',
    'SP43': 'Szkoła Podstawowa nr 43, Gdynia',
    'SP44': 'Szkoła Podstawowa nr 44, Gdynia',
    'SP46': 'Szkoła Podstawowa nr 46, Gdynia',
    'GSS WOLNOŚCI': 'GSS Wolności, Gdynia',
    'GCS WIELUŃSKA': 'Gdyńskie Centrum Sportu, Wieluńska, Gdynia',
    'BROWINO SOPOT': 'Browino, Sopot',
    'ŚWIĘTOPELKA RUMIA': 'boisko Świętopełka, Rumia',
    'SABATA RUMIA': 'boisko Sabata, Rumia',
    'MOSIR REDA': 'MOSiR Reda',
    'BALON DĄBROWA': 'balon Dąbrowa, Gdynia'
};

const key = s => String(s ?? '').toLocaleUpperCase('pl-PL').replace(/\s+/g, '');
const INDEX = Object.fromEntries(Object.entries(BOISKA).map(([k, v]) => [key(k), v]));
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/* adres do Google Maps dla nazwy boiska (pusta nazwa → null) */
export function mapUrl(name) {
    const n = String(name ?? '').trim();
    if (!n) return null;
    let q = INDEX[key(n)];
    if (!q) {
        const sp = key(n).match(/^SP(\d+)$/);                       // nowe SP spoza listy
        q = sp ? `Szkoła Podstawowa nr ${sp[1]}, Gdynia`
               : /SOPOT|RUMIA|REDA|GDYNIA/i.test(n) ? n : `${n}, Gdynia`;
    }
    return /^https?:\/\//i.test(q) ? q : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
}

/* <a> z ikonką pinezki; bez nazwy → pusty tekst */
export function mapLink(name) {
    const url = mapUrl(name);
    if (!url) return '';
    injectStyles();
    return `<a class="map-link" href="${esc(url)}" target="_blank" rel="noopener" title="Pokaż na mapie">` +
        `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/></svg>` +
        `${esc(name)}<span class="visually-hidden"> (otwiera mapę)</span></a>`;
}

function injectStyles() {
    if (document.getElementById('maps-css')) return;
    document.head.insertAdjacentHTML('beforeend', `<style id="maps-css">
    @layer components {
      .map-link { display: inline-flex; align-items: center; gap: 3px; color: inherit; text-decoration: underline;
        text-decoration-color: rgb(68 177 255 / .5); text-underline-offset: .2em; }
      .map-link:hover { color: var(--blue, #44b1ff); }
      .map-link .icon { width: 1em; height: 1em; fill: var(--blue, #44b1ff); flex: none; }
    }</style>`);
}
