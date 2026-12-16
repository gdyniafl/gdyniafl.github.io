/* =====================================================================
   GFL – rdzeń danych (dawny gfl.js) – moduł ES, nie trzeba edytować.
   - import/export zamiast zmiennych globalnych,
   - archiwum ładowane dynamicznym import(),
   - każdy plik CSV pobierany tylko raz na wizytę (wspólna pamięć podręczna),
   - limit czasu pobierania (15 s), żeby strona nie „wisiała” bez końca,
   - TRYB TESTOWY SEZONU: dopisz do adresu ?test-sezonu (np. gdyniafl.pl/?test-sezonu),
     a strona do zamknięcia karty zachowuje się tak, jakby sezon już wystartował.
     Wyłączenie: ?test-sezonu=off albo zamknięcie karty.
   - SEZONY ZAMKNIĘTE W PLIKU: { id: 'II', label: 'SEZON II', file: 'sezon-II.js' }
     → pełne dane sezonu (tabele, terminarze, statystyki drużyn, strzelcy) czytane
       z assets/gfl/sezony/sezon-II.js zamiast z arkuszy Google (plik tworzy eksport-sezonu.html).
   ===================================================================== */
import { GFL_CONFIG as C } from './config.js';

export { C };
export const LEAGUES = ['elite', 'challenge', 'aspire'];
export const LEAGUE_NAMES = { elite: 'ELITE', challenge: 'CHALLENGE', aspire: 'ASPIRE', aggressive: 'AGGRESSIVE' };

/* ---------- tryb testowy sezonu (tylko w tej karcie przeglądarki) ---------- */
const TEST_KEY = 'gfl-test-sezonu';
(() => {
    try {
        const p = new URLSearchParams(location.search);
        if (!p.has('test-sezonu')) return;
        if (p.get('test-sezonu') === 'off') sessionStorage.removeItem(TEST_KEY);
        else sessionStorage.setItem(TEST_KEY, '1');
    } catch { }
})();
export const isTestMode = () => { try { return sessionStorage.getItem(TEST_KEY) === '1'; } catch { return false; } };

if (isTestMode()) {
    addEventListener('DOMContentLoaded', () => {
        document.body.insertAdjacentHTML('beforeend',
            `<a href="?test-sezonu=off" style="position:fixed;left:12px;bottom:84px;z-index:99;padding:8px 14px;border-radius:999px;
             background:#ff5c6c;color:#fff;font:700 12px system-ui;text-decoration:none;letter-spacing:.06em;box-shadow:0 8px 24px #0008">
             TRYB TESTOWY SEZONU ✕</a>`);
    });
}

/* Czy bieżący sezon już wystartował */
export const seasonStart = () => new Date(C.SEASON_START + 'T00:00:00');
export const isLive = () => isTestMode() || new Date() >= seasonStart();

/* Sezony do wyboru (przed startem ukrywamy sezon "live") */
export const seasons = () => C.SEASONS.filter(s => !s.live || isLive());

/* Sezon wybrany w adresie (?sezon=II) albo najnowszy dostępny */
export function selectedSeason() {
    const id = new URLSearchParams(location.search).get('sezon');
    const list = seasons();
    return list.find(s => s.id === id) ?? list[0];
}

/* Bezpieczny parser CSV (cudzysłowy, przecinki i entery w polach, CRLF, średniki z Excela) */
export function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/)[0];
    const sep = first.split(';').length > first.split(',').length ? ';' : ',';
    const rows = []; let row = [], col = '', q = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i], n = text[i + 1];
        if (q) {
            if (c === '"' && n === '"') { col += '"'; i++; }
            else if (c === '"') q = false;
            else col += c;
        } else if (c === '"') q = true;
        else if (c === sep) { row.push(col.trim()); col = ''; }
        else if (c === '\n' || c === '\r') {
            if (c === '\r' && n === '\n') i++;
            row.push(col.trim()); rows.push(row); row = []; col = '';
        } else col += c;
    }
    if (col !== '' || row.length) { row.push(col.trim()); rows.push(row); }
    return rows.filter(r => r.some(v => v !== ''));
}

/* Ochrona przed znakami specjalnymi w nazwach */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export const norm = name => {
    const n = String(name ?? '').trim().toUpperCase();
    return C.TEAM_ALIASES[n] ?? n;
};
export const logo = name => C.TEAM_LOGOS[norm(name)] ?? C.TEAM_LOGOS[String(name).trim()] ?? C.DEFAULT_LOGO;

/* Pobieranie z pamięcią podręczną – ten sam CSV nie jest pobierany dwa razy */
const cache = new Map();
export function fetchText(url) {
    if (!cache.has(url)) {
        const job = fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(15000) })
            .then(r => {
                if (!r.ok) throw new Error(r.status + ' ' + url);
                return r.text();
            })
            .then(t => {
                if (/^\s*<(!doctype|html)/i.test(t)) throw new Error('To nie jest CSV: ' + url);
                return t;
            });
        job.catch(() => cache.delete(url));   // błąd = przy następnej próbie pobierz ponownie
        cache.set(url, job);
    }
    return cache.get(url);
}
export const fetchCSV = async url => parseCSV(await fetchText(url));

/* Archiwum sezonów 0 i I + Hall of Fame (assets/gfl/archiwum.js) – ładowane tylko gdy potrzebne */
export const loadArchive = () => import('./archiwum.js');

/* Sezon zamknięty w pliku (assets/gfl/sezony/…) – wczytywany raz */
const fileCache = new Map();
export function loadSeasonFile(season) {
    const f = String(season.file ?? '');
    if (!/^[\w.-]+\.js$/.test(f)) return Promise.reject(new Error('Niepoprawna nazwa pliku sezonu: ' + f));
    if (!fileCache.has(f)) {
        const job = import('./sezony/' + f).then(m => m.default ?? m.SEZON);
        job.catch(() => fileCache.delete(f));
        fileCache.set(f, job);
    }
    return fileCache.get(f);
}

/* Pobiera dane: kind = 'mecze' | 'tabela' | 'druzyny' | 'strzelcy' */
export async function load(season, league, kind) {
    /* Sezony archiwalne zapisane w archiwum.js (tylko tabela końcowa) */
    if (season.static) {
        const { GFL_ARCHIVE } = await loadArchive();
        const t = GFL_ARCHIVE[season.static]?.[league];
        if (kind !== 'tabela' || !t) throw new Error('Brak danych: sezon ' + season.id + ' / ' + kind);
        const v = x => (x === null || x === undefined) ? '' : String(x);
        return [['#', 'DRUŻYNA', 'M', 'W', 'P', 'R', 'GZ', 'GS', 'BIL', 'PKT', 'WYC']]
            .concat(t.map((r, i) => [i + 1, r[0], r[1], r[2], r[3], r[4], v(r[5]), v(r[6]),
                (r[8] !== undefined && r[8] !== null ? r[8] : r[5] - r[6]), r[7],
                r[9] === 'wycofana' ? '1' : ''].map(v)));
    }
    /* Sezon zamknięty w pliku – pełne dane, jak z arkuszy (kopia, żeby nikt nie zmienił oryginału) */
    if (season.file) {
        const d = await loadSeasonFile(season);
        const rows = kind === 'strzelcy' ? d?.strzelcy : d?.[league]?.[kind];
        if (!Array.isArray(rows) || !rows.length) throw new Error('Brak danych: sezon ' + season.id + ' / ' + (league ?? '') + ' / ' + kind);
        return rows.map(r => r.slice());
    }
    if (season.live) {
        return fetchCSV(kind === 'strzelcy' ? C.LIVE.strzelcy : C.LIVE[league][kind]);
    }
    /* Archiwum w zakładkach Arkuszy Google (np. "MECZE SEZON II") */
    if (season.sheets) {
        const url = kind === 'strzelcy' ? season.sheets.strzelcy : season.sheets[league]?.[kind];
        if (!url) throw new Error('Brak linku w config.js: sezon ' + season.id + ' / ' + league + ' / ' + kind);
        return fetchCSV(url);
    }
    throw new Error('Nieznany typ sezonu ' + season.id);
}

/* Ligi dostępne w danym sezonie (Aggressive tylko tam, gdzie jest w archiwum) */
export async function leaguesFor(season) {
    if (season.file) {
        const d = await loadSeasonFile(season);
        return LEAGUES.filter(lg => d?.[lg]);
    }
    if (!season.static) return LEAGUES;
    const { GFL_ARCHIVE } = await loadArchive();
    return Object.keys(GFL_ARCHIVE[season.static] ?? {});
}

/* Tabela ligi -> [{pos,name,m,w,r,p,gz,gs,bil,pkt,withdrawn}] (gz/gs = null, gdy znany tylko bilans) */
export function tableStats(rows) {
    const n = v => parseInt(v) || 0;
    return rows.slice(1).filter(c => c.length >= 10 && c[1]).map(c => ({
        pos: n(c[0]) || null, name: norm(c[1]), m: n(c[2]), w: n(c[3]), p: n(c[4]), r: n(c[5]),
        gz: c[6] === '' ? null : n(c[6]), gs: c[7] === '' ? null : n(c[7]),
        bil: c[6] === '' ? n(c[8]) : n(c[6]) - n(c[7]), pkt: n(c[9]),
        withdrawn: c[10] === '1'
    }));
}

/* Statystyki drużyn wyliczone z meczów: {NAZWA: {m,w,r,p,gz,gs,pkt,cs,forma[]}} */
export function teamStatsFromMatches(rows) {
    const t = {};
    const get = n => t[n] ??= { name: n, m: 0, w: 0, r: 0, p: 0, gz: 0, gs: 0, pkt: 0, cs: 0, forma: [] };
    rows.slice(1)
        .filter(c => c.length >= 4 && c[0] && c[1])
        .sort((a, b) => (parseInt(a[5]) || 0) - (parseInt(b[5]) || 0))
        .forEach(c => {
            const A = get(norm(c[0])), B = get(norm(c[1]));
            const sh = parseInt(c[2]), sa = parseInt(c[3]);
            if (isNaN(sh) || isNaN(sa)) return;
            const add = (T, f, a) => {
                T.m++; T.gz += f; T.gs += a;
                if (a === 0) T.cs++;
                if (f > a) { T.w++; T.pkt += 3; T.forma.push('Z'); }
                else if (f < a) { T.p++; T.forma.push('P'); }
                else { T.r++; T.pkt += 1; T.forma.push('R'); }
            };
            add(A, sh, sa); add(B, sa, sh);
        });
    return t;
}

/* Przyciski wyboru sezonu (zwykłe linki ?sezon=… – działają też bez JS po odświeżeniu) */
export function renderSeasonSwitch(el, current) {
    if (!el) return;
    const list = seasons();
    if (list.length < 2) { el.hidden = true; return; }
    el.innerHTML = list.map(s => {
        const p = new URLSearchParams(location.search);
        p.set('sezon', s.id);
        p.delete('test-sezonu');
        const on = s === current;
        return `<a class="chip" href="?${p}"${on ? ' aria-current="page"' : ''}>${esc(s.label)}</a>`;
    }).join('');
}

/* Polska odmiana: plural(5, 'gol', 'gole', 'goli') -> 'goli' */
export function plural(n, one, few, many) {
    const d = n % 10, dd = n % 100;
    if (n === 1) return one;
    return (d >= 2 && d <= 4 && !(dd >= 12 && dd <= 14)) ? few : many;
}
