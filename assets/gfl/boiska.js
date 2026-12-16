/* =====================================================================
   GFL – TERMINARZ BOISK: nadchodzące mecze pogrupowane po dniach,
   filtry ligi i obiektu (zapamiętywane w adresie strony),
   „Dziś 18:00” / „Grają teraz” (live.js) i boisko na mapie (maps.js).
   ===================================================================== */
import * as GFL from './core.js';
import { $, $$, transition } from './ui.js';
import { liveBadge, parseStart } from './live.js';
import { mapLink } from './maps.js';

const { esc } = GFL;
const params = new URLSearchParams(location.search);
const state = { liga: params.get('liga') ?? 'ALL', boisko: params.get('boisko') ?? 'ALL' };
let matches = [];

const dayFmt = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });

function parseDate(raw) {
    const d = String(raw).match(/\d+/g);
    if (!d || d.length < 3) return null;
    const dt = d[0].length === 4 ? new Date(+d[0], d[1] - 1, +d[2]) : new Date(+d[2], d[1] - 1, +d[0]);
    dt.setHours(0, 0, 0, 0);
    return isNaN(dt) ? null : dt;
}

function chips(el, values, key, allLabel) {
    el.innerHTML = [['ALL', allLabel], ...values].map(([v, l]) =>
        `<button type="button" class="chip" data-key="${key}" data-value="${esc(v)}" aria-pressed="${state[key] === v}">${esc(l)}</button>`).join('');
}

function render() {
    const list = matches.filter(m =>
        (state.liga === 'ALL' || m.liga.toUpperCase().includes(state.liga)) &&
        (state.boisko === 'ALL' || m.boisko.toUpperCase() === state.boisko.toUpperCase()));
    const groups = Object.groupBy(list, m => m.date.toDateString());
    $('#bookings').innerHTML = Object.values(groups).map(g => `
        <section class="day-group">
            <h2>${esc(dayFmt.format(g[0].date))}</h2>
            ${g.map(m => `<article class="booking">
                <span class="league">${esc(m.liga)} League ${liveBadge(m.termin)}</span>
                <span class="teams"><span>${esc(m.team1)}</span><span class="vs">VS</span><span>${esc(m.team2)}</span></span>
                <span class="where">${esc(m.termin)}<br><b>${mapLink(m.boisko)}</b></span>
            </article>`).join('')}
        </section>`).join('') || '<p class="empty">Brak zaplanowanych spotkań dla wybranych filtrów.</p>';
    $('#count').textContent = list.length ? `${list.length} ${GFL.plural(list.length, 'mecz', 'mecze', 'meczów')}` : '';
}

document.addEventListener('click', e => {
    const b = e.target.closest('.chip[data-key]');
    if (!b) return;
    state[b.dataset.key] = b.dataset.value;
    $$(`.chip[data-key="${b.dataset.key}"]`).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const p = new URLSearchParams();
    if (state.liga !== 'ALL') p.set('liga', state.liga);
    if (state.boisko !== 'ALL') p.set('boisko', state.boisko);
    history.replaceState(null, '', p.size ? '?' + p : location.pathname);
    transition(render);
});

try {
    const rows = await GFL.fetchCSV(GFL.C.LIVE.boiska);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    matches = rows.slice(1).filter(c => c.length >= 5).map(c => ({
        liga: c[0], termin: c[1], boisko: c[2], team1: c[3], team2: c[4], date: parseDate(c[1])
    })).filter(m => m.date && m.date >= today)
        .sort((a, b) => (parseStart(a.termin)?.date ?? a.date) - (parseStart(b.termin)?.date ?? b.date));

    chips($('#f-liga'), [['ELITE', 'Elite'], ['CHALLENGE', 'Challenge'], ['ASPIRE', 'Aspire']], 'liga', 'Wszystkie ligi');
    chips($('#f-boisko'), [...new Set(matches.map(m => m.boisko).filter(Boolean))].sort().map(b => [b, b]), 'boisko', 'Wszystkie obiekty');
    render();
} catch (e) {
    console.error(e);
    $('#bookings').innerHTML = '<p class="error">Błąd połączenia z bazą.</p>';
}
