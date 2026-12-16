/* =====================================================================
   GFL – strona ligi (elite / challenge / aspire): tabela + terminarz
   Liga brana z <body data-league="elite">, sezon z adresu (?sezon=II)
   - strefy w tabeli bieżącego sezonu: awans / baraż / spadek (regulamin pkt 6),
   - przy rozegranych meczach – strzelcy obu drużyn (REJESTR_BRAMEK),
   - przy meczach dziś – „Dziś 18:00” / „Grają teraz” (live.js),
   - boisko jako link do mapy (maps.js).
   ===================================================================== */
import * as GFL from './core.js';
import { $ } from './ui.js';
import { loadRegister, scorersByMatch, scorerLinks, pairKey, injectRoundStyles } from './rounds.js';
import { liveBadge } from './live.js';
import { mapLink } from './maps.js';

const { esc } = GFL;
const league = document.body.dataset.league;
const season = GFL.selectedSeason();

/* ---------- STREFY TABELI (regulamin, pkt 6 – struktura 12 drużyn) ----------
   Pokazywane tylko w bieżącym sezonie. Zmiana zasad = zmiana tylko tutaj. */
const ZONES = {
    elite:     { down: [11, 12] },
    challenge: { up: [1], playoff: [2, 3], down: [11, 12] },
    aspire:    { up: [1], playoff: [2, 3], down: [11, 12] }
};
const ZONE_LABELS = {
    elite:     { down: 'Spadek do Challenge League' },
    challenge: { up: 'Awans do Elite League', playoff: 'Baraż o awans', down: 'Spadek do Aspire League' },
    aspire:    { up: 'Awans do Challenge League', playoff: 'Baraż o awans', down: 'Spadek z ligi' }
};
const zoneOf = pos => {
    const z = ZONES[league];
    if (!z || !season.live) return '';
    return ['up', 'playoff', 'down'].find(k => z[k]?.includes(pos)) ?? '';
};

GFL.renderSeasonSwitch($('#season-switch'), season);
$('#league-subtitle').textContent = (season.static ? 'Tabela końcowa – ' : 'Tabela i terminarz – ') + season.label;

function injectZoneStyles() {
    if (document.getElementById('zones-css')) return;
    document.head.insertAdjacentHTML('beforeend', `<style id="zones-css">
    @layer pages {
      .data-table tr.zone-up td:first-child { box-shadow: inset 4px 0 0 var(--green, #2fbf71); }
      .data-table tr.zone-playoff td:first-child { box-shadow: inset 4px 0 0 var(--yellow, #ffc107); }
      .data-table tr.zone-down td:first-child { box-shadow: inset 4px 0 0 var(--red, #ff5c6c); }
      .zone-legend { display: flex; flex-wrap: wrap; gap: 8px 20px; justify-content: center; margin-top: 14px;
        color: var(--muted, #9aa0aa); font-size: .8rem; }
      .zone-legend span { display: inline-flex; align-items: center; gap: 8px; }
      .zone-legend i { width: 14px; height: 14px; border-radius: 4px; display: inline-block; }
      .zone-legend .up i { background: var(--green, #2fbf71); }
      .zone-legend .playoff i { background: var(--yellow, #ffc107); }
      .zone-legend .down i { background: var(--red, #ff5c6c); }
    }</style>`);
}

/* ---------- 1. TABELA ---------- */
(async () => {
    const body = $('#table-data');
    try {
        const rows = (await GFL.load(season, league, 'tabela')).slice(1).filter(c => c.length >= 8 && c[1]);
        const used = new Set();
        body.innerHTML = rows.map(c => {
            const team = `<span class="team-cell"><img class="crest" src="${esc(GFL.logo(c[1]))}" alt="" width="26" height="26" loading="lazy"><span class="team">${esc(c[1])}</span></span>`;
            if (c[10] === '1') {
                return `<tr class="withdrawn"><td class="pos">${esc(c[0])}</td><td class="l">${team}</td>
                    <td colspan="6" class="is-red" style="font-size:.78rem;letter-spacing:.08em">WYCOFANA W TRAKCIE SEZONU</td></tr>`;
            }
            const zone = zoneOf(parseInt(c[0]));
            if (zone) used.add(zone);
            const goals = c[6] === '' ? 'bil. ' + (parseInt(c[8]) > 0 ? '+' : '') + esc(c[8]) : `${esc(c[6])}:${esc(c[7])}`;
            return `<tr${zone ? ` class="zone-${zone}" title="${esc(ZONE_LABELS[league][zone])}"` : ''}><td class="pos">${esc(c[0])}</td><td class="l">${team}</td>
                <td>${esc(c[2])}</td><td>${esc(c[3])}</td><td>${esc(c[5])}</td><td>${esc(c[4])}</td>
                <td>${goals}</td><td class="pts">${esc(c[9])}</td></tr>`;
        }).join('') || '<tr><td colspan="8" class="empty">Brak drużyn w tabeli.</td></tr>';

        /* legenda pod tabelą – tylko strefy, które faktycznie występują */
        document.getElementById('zone-legend')?.remove();
        if (used.size) {
            injectZoneStyles();
            const legend = ['up', 'playoff', 'down'].filter(k => used.has(k))
                .map(k => `<span class="${k}"><i aria-hidden="true"></i>${esc(ZONE_LABELS[league][k])}</span>`).join('');
            body.closest('.table-card').insertAdjacentHTML('afterend', `<div class="zone-legend" id="zone-legend">${legend}</div>`);
        }
    } catch (e) {
        console.error(e);
        body.innerHTML = '<tr><td colspan="8" class="empty">Brak danych tabeli dla tego sezonu.</td></tr>';
    }
})();

/* ---------- 2. TERMINARZ (natywny akordeon <details name>) ---------- */
(async () => {
    const box = $('#schedule');
    if (season.static) {
        box.innerHTML = '<p class="empty">Terminarz tego sezonu nie jest dostępny w archiwum – zachowała się tylko tabela końcowa.</p>';
        return;
    }
    try {
        const [rows, reg] = await Promise.all([GFL.load(season, league, 'mecze'), loadRegister(season)]);
        const scorers = scorersByMatch(reg);
        if (scorers.size) injectRoundStyles();

        const rounds = Object.groupBy(rows.slice(1).filter(c => c.length >= 6 && c[0]), c => c[5]);
        const keys = Object.keys(rounds).sort((a, b) => parseInt(a) - parseInt(b));
        const done = c => c[2] !== '' && c[3] !== '';
        const booked = c => c[6] && c[6] !== 'Brak rezerwacji';

        // otwórz kolejkę z najbliższymi nierozegranymi meczami (a gdy wszystko rozegrane – ostatnią)
        const nextRound = keys.find(k => rounds[k].some(c => !done(c))) ?? keys.at(-1);

        box.innerHTML = keys.map(r => {
            const played = rounds[r].filter(done).length;
            const fixtures = rounds[r].map(c => {
                const score = done(c) ? `${esc(c[2])} : ${esc(c[3])}` : 'vs';
                const when = booked(c)
                    ? `${esc(c[6])}${c[7] ? ' · ' + mapLink(c[7]) : ''}${season.live ? ' ' + liveBadge(c[6], done(c)) : ''}`
                    : 'Termin do ustalenia';
                const sc = done(c) ? scorers.get(pairKey(c[0], c[1])) : null;
                const scHtml = sc && (sc.home.length || sc.away.length)
                    ? `<div class="fx-scorers"><span class="h">${scorerLinks(sc.home)}</span><span class="m"></span><span>${scorerLinks(sc.away)}</span></div>`
                    : '';
                return `<div class="fixture"><span class="home">${esc(c[0])}</span>
                    <span class="score">${score}<span class="when">${when}</span></span>
                    <span class="away">${esc(c[1])}</span>${scHtml}</div>`;
            }).join('');
            return `<details name="kolejki"${r === nextRound ? ' open' : ''}>
                <summary>Kolejka ${esc(r)} <span class="round-count">${played}/${rounds[r].length}</span></summary>
                <div class="body body--flush">${fixtures}</div>
            </details>`;
        }).join('') || '<p class="empty">Brak terminarza.</p>';
    } catch (e) {
        console.error(e);
        box.innerHTML = '<p class="empty">Brak terminarza dla tego sezonu.</p>';
    }
})();
