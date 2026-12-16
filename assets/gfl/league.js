/* =====================================================================
   GFL – strona ligi (elite / challenge / aspire): tabela + terminarz
   Liga brana z <body data-league="elite">, sezon z adresu (?sezon=II)
   Nowe: przy rozegranych meczach bieżącego sezonu – strzelcy obu drużyn
         (z REJESTR_BRAMEK, nazwiska prowadzą do profili zawodników).
   ===================================================================== */
import * as GFL from './core.js';
import { $ } from './ui.js';
import { loadRegister, scorersByMatch, scorerLinks, pairKey, injectRoundStyles } from './rounds.js';

const { esc } = GFL;
const league = document.body.dataset.league;
const season = GFL.selectedSeason();

GFL.renderSeasonSwitch($('#season-switch'), season);
$('#league-subtitle').textContent = (season.static ? 'Tabela końcowa – ' : 'Tabela i terminarz – ') + season.label;

/* ---------- 1. TABELA ---------- */
(async () => {
    const body = $('#table-data');
    try {
        const rows = (await GFL.load(season, league, 'tabela')).slice(1).filter(c => c.length >= 8 && c[1]);
        body.innerHTML = rows.map(c => {
            const team = `<span class="team-cell"><img class="crest" src="${esc(GFL.logo(c[1]))}" alt="" width="26" height="26" loading="lazy"><span class="team">${esc(c[1])}</span></span>`;
            if (c[10] === '1') {
                return `<tr class="withdrawn"><td class="pos">${esc(c[0])}</td><td class="l">${team}</td>
                    <td colspan="6" class="is-red" style="font-size:.78rem;letter-spacing:.08em">WYCOFANA W TRAKCIE SEZONU</td></tr>`;
            }
            const goals = c[6] === '' ? 'bil. ' + (parseInt(c[8]) > 0 ? '+' : '') + esc(c[8]) : `${esc(c[6])}:${esc(c[7])}`;
            return `<tr><td class="pos">${esc(c[0])}</td><td class="l">${team}</td>
                <td>${esc(c[2])}</td><td>${esc(c[3])}</td><td>${esc(c[5])}</td><td>${esc(c[4])}</td>
                <td>${goals}</td><td class="pts">${esc(c[9])}</td></tr>`;
        }).join('') || '<tr><td colspan="8" class="empty">Brak drużyn w tabeli.</td></tr>';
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

        // otwórz kolejkę z najbliższymi nierozegranymi meczami (a gdy wszystko rozegrane – ostatnią)
        const nextRound = keys.find(k => rounds[k].some(c => !done(c))) ?? keys.at(-1);

        box.innerHTML = keys.map(r => {
            const played = rounds[r].filter(done).length;
            const fixtures = rounds[r].map(c => {
                const score = done(c) ? `${esc(c[2])} : ${esc(c[3])}` : 'vs';
                const when = (c[6] && c[6] !== 'Brak rezerwacji') ? `${esc(c[6])}${c[7] ? ' · ' + esc(c[7]) : ''}` : 'Termin do ustalenia';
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
