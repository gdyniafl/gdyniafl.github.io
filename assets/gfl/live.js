/* =====================================================================
   GFL – „GRAJĄ TERAZ” / „DZIŚ 18:00” przy meczach
   Liczone wyłącznie z rezerwacji (data i godzina meczu z terminarza) –
   kapitanowie nic nie muszą klikać.
   - mecz trwa od godziny rezerwacji przez MATCH_MINUTES minut → „Grają teraz” (czerwona kropka)
   - ten sam dzień, przed godziną meczu → „Dziś 18:00”
   - po meczu albo gdy wpisano wynik → plakietka znika
   Plakietki odświeżają się same co 30 s (bez przeładowania strony).
   ===================================================================== */

export const MATCH_MINUTES = 60;   // 2 × 25 min + 5 min przerwy + zapas

const pad = n => String(n).padStart(2, '0');
const escAttr = s => String(s ?? '').replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/* „05.04.2027 18:00”, „2027-04-05 18:00”, „5/4/2027 18:00:00” → { date, timed } | null */
export function parseStart(raw) {
    const s = String(raw ?? '').trim();
    let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2}))?/);
    if (m) return { date: new Date(+m[1], m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)), timed: m[4] !== undefined };
    m = s.match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})(?:[ T,]+(\d{1,2}):(\d{2}))?/);
    if (m) return { date: new Date(+m[3], m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0)), timed: m[4] !== undefined };
    return null;
}

/* stan meczu: { kind: 'live' | 'today', text } albo null */
export function liveState(raw, played = false, now = new Date()) {
    if (played) return null;
    const w = parseStart(raw);
    if (!w || isNaN(w.date)) return null;
    const s = w.date;
    const sameDay = s.getFullYear() === now.getFullYear() && s.getMonth() === now.getMonth() && s.getDate() === now.getDate();
    if (w.timed) {
        const end = s.getTime() + MATCH_MINUTES * 60000;
        if (now >= s && now.getTime() < end) return { kind: 'live', text: 'Grają teraz' };
        if (sameDay && now < s) return { kind: 'today', text: `Dziś ${pad(s.getHours())}:${pad(s.getMinutes())}` };
        return null;
    }
    return sameDay ? { kind: 'today', text: 'Dziś' } : null;
}

/* czy mecz trwa teraz (do sortowania) */
export const isLiveNow = (raw, played) => liveState(raw, played)?.kind === 'live';

function paint(el) {
    const st = liveState(el.dataset.live, el.hasAttribute('data-played'));
    el.hidden = !st;
    if (!st) { el.removeAttribute('data-kind'); return; }
    el.dataset.kind = st.kind;
    el.textContent = st.text;
}

/* plakietka do wstawienia w HTML (ukryta, gdy mecz nie jest dziś) */
export function liveBadge(raw, played = false) {
    injectStyles();
    startTicker();
    const st = liveState(raw, played);
    return `<span class="live-badge"${st ? ` data-kind="${st.kind}"` : ' hidden'} data-live="${escAttr(raw)}"${played ? ' data-played' : ''}>${st ? st.text : ''}</span>`;
}

let ticker = 0;
function startTicker() {
    if (ticker) return;
    ticker = setInterval(() => document.querySelectorAll('.live-badge[data-live]').forEach(paint), 30_000);
}

function injectStyles() {
    if (document.getElementById('live-css')) return;
    document.head.insertAdjacentHTML('beforeend', `<style id="live-css">
    @layer components {
      .live-badge { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; border-radius: 999px;
        font: 700 .66rem/1.7 var(--font-body, system-ui, sans-serif); letter-spacing: .08em; text-transform: uppercase;
        white-space: nowrap; vertical-align: middle; }
      .live-badge[data-kind="live"] { background: rgb(255 92 108 / .14); color: #ff5c6c; border: 1px solid rgb(255 92 108 / .5); }
      .live-badge[data-kind="live"]::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: currentColor;
        animation: gfl-live-pulse 1.4s ease-in-out infinite; }
      .live-badge[data-kind="today"] { background: rgb(68 177 255 / .1); color: var(--blue, #44b1ff); border: 1px solid rgb(68 177 255 / .4); }
      @keyframes gfl-live-pulse { 50% { opacity: .25; } }
      @media (prefers-reduced-motion: reduce) { .live-badge[data-kind="live"]::before { animation: none; } }
    }</style>`);
}
