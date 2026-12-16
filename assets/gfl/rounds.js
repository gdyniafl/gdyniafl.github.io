/* =====================================================================
   GFL – STRZELCY PRZY WYNIKACH + PODSUMOWANIE KOLEJKI
   Dane: REJESTR_BRAMEK (config.js → LIVE.rejestr) – tylko bieżący sezon,
         wiersze z kolumną SEZON równą id sezonu w config.js (np. 'III').
   Używane przez: league.js (terminarz) i home.js (strona główna).
   ===================================================================== */
import * as GFL from './core.js';
import { icon } from './ui.js';
import { shareRound, IMG_ICON } from './share.js';

const { esc, plural, LEAGUE_NAMES: LN } = GFL;

/* klucz meczu: GOSPODARZ|GOŚĆ (po normalizacji nazw) */
export const pairKey = (h, a) => GFL.norm(h) + '|' + GFL.norm(a);

/* ---------- rejestr bramek (pobierany raz na wizytę) ---------- */
let regJob = null;
export async function loadRegister(season) {
    if (!season?.live || !GFL.C.LIVE?.rejestr) return [];
    regJob ??= GFL.fetchCSV(GFL.C.LIVE.rejestr)
        .then(rows => rows.slice(1)
            .filter(c => c[3] && parseInt(c[4]) > 0 && String(c[5] || '').includes('_VS_'))
            .map(c => ({
                team: GFL.norm(c[2]), name: c[3].trim(), goals: parseInt(c[4]),
                id: String(c[5]).trim(), season: String(c[6] || '').trim()
            })))
        .catch(e => { console.warn('Brak rejestru bramek', e); return []; });
    return (await regJob).filter(r => r.season === season.id);
}

const toList = o => Object.entries(o)
    .map(([name, goals]) => ({ name, goals }))
    .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, 'pl'));

/* Map: 'GOSP|GOŚĆ' → { home:[{name,goals}], away:[…] } */
export function scorersByMatch(reg) {
    const raw = new Map();
    for (const r of reg) {
        const [h, a] = r.id.split('_VS_');
        if (!a) continue;
        const side = r.team === GFL.norm(h) ? 'home' : r.team === GFL.norm(a) ? 'away' : null;
        if (!side) continue;
        const k = pairKey(h, a);
        const m = raw.get(k) ?? { home: {}, away: {} };
        m[side][r.name] = (m[side][r.name] ?? 0) + r.goals;
        raw.set(k, m);
    }
    const out = new Map();
    raw.forEach((m, k) => out.set(k, { home: toList(m.home), away: toList(m.away) }));
    return out;
}

/* „Kowalski ×2, Nowak” – nazwiska prowadzą do profili */
export const scorerLinks = list => list.map(s =>
    `<a class="player-link" href="zawodnik.html?n=${encodeURIComponent(s.name)}">${esc(s.name)}</a>${s.goals > 1 ? ` <b>×${s.goals}</b>` : ''}`
).join(', ');

/* ---------- style (wstrzykiwane raz – bez edycji gfl.css) ---------- */
export function injectRoundStyles() {
    if (document.getElementById('rounds-css')) return;
    document.head.insertAdjacentHTML('beforeend', `<style id="rounds-css">
    @layer pages {
      .fx-scorers { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px;
        font-size: .8rem; color: var(--muted); line-height: 1.5; margin-top: -2px; }
      .fx-scorers .h { text-align: right; } .fx-scorers .m { min-width: 90px; }
      .fx-scorers b { color: var(--blue); font-weight: 700; }
      .fx-scorers .player-link { color: var(--text-2); }
      @media (width < 520px) { .fx-scorers .m { min-width: 70px; } }

      .rs-high { display: grid; gap: var(--gap); grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); }
      .rs-high .card { text-align: center; display: grid; align-content: center; gap: 4px; }
      .rs-high .big { font-family: var(--font-display); font-size: 2.6rem; line-height: 1; color: var(--blue); }
      .rs-high .big.gold { color: #ffd700; }
      .rs-high .name { font-family: var(--font-display); font-size: 1.5rem; line-height: 1.05; text-transform: uppercase; }
      .rs-leagues { display: grid; gap: var(--gap); margin-top: var(--gap);
        grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); }
      .rs-row { display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: center; padding: 10px 0;
        border-top: 1px solid var(--line); font-weight: 600; font-size: .92rem; }
      .rs-row:first-of-type { border-top: 0; }
      .rs-row .h { text-align: right; } .rs-row .s { font-family: var(--font-display); font-size: 1.4rem; color: var(--blue); min-width: 64px; text-align: center; }
      .rs-row .w { color: var(--text); } .rs-row .l { color: var(--muted); }
      .rs-sc { grid-column: 1 / -1; font-size: .78rem; color: var(--muted); font-weight: 400; text-align: center; }
      .rs-sc b { color: var(--blue); }
    }</style>`);
}

/* ======================= PODSUMOWANIE KOLEJKI ======================= */
export async function buildRoundSummary(season) {
    const [reg, leagues] = await Promise.all([
        loadRegister(season),
        Promise.all(GFL.LEAGUES.map(async lg => {
            try { return { lg, rows: await GFL.load(season, lg, 'mecze') }; } catch { return { lg, rows: [] }; }
        }))
    ]);
    const byMatch = scorersByMatch(reg);
    const blocks = [];
    for (const { lg, rows } of leagues) {
        const played = rows.slice(1).filter(c => c.length >= 6 && c[0] && c[1] && c[2] !== '' && c[3] !== '' && !isNaN(parseInt(c[2])));
        if (!played.length) continue;
        const round = Math.max(...played.map(c => parseInt(c[5]) || 0));
        const matches = played.filter(c => (parseInt(c[5]) || 0) === round).map(c => ({
            home: c[0], away: c[1], gh: parseInt(c[2]), ga: parseInt(c[3]),
            sc: byMatch.get(pairKey(c[0], c[1])) ?? { home: [], away: [] }
        }));
        blocks.push({ lg, round, matches });
    }
    if (!blocks.length) return null;

    const perf = [];
    blocks.forEach(b => b.matches.forEach(m => {
        m.sc.home.forEach(s => perf.push({ ...s, team: m.home, lg: b.lg }));
        m.sc.away.forEach(s => perf.push({ ...s, team: m.away, lg: b.lg }));
    }));
    const maxGoals = Math.max(0, ...perf.map(p => p.goals));
    const all = blocks.flatMap(b => b.matches.map(m => ({ ...m, lg: b.lg })));
    const highest = all.reduce((x, m) => !x || m.gh + m.ga > x.gh + x.ga ? m : x, null);
    const biggest = all.reduce((x, m) => !x || Math.abs(m.gh - m.ga) > Math.abs(x.gh - x.ga) ? m : x, null);
    const rounds = [...new Set(blocks.map(b => b.round))];

    return {
        blocks,
        label: rounds.length === 1 ? `Kolejka ${rounds[0]}` : 'Ostatnia kolejka',
        matches: all.length,
        goals: all.reduce((a, m) => a + m.gh + m.ga, 0),
        top: maxGoals ? perf.filter(p => p.goals === maxGoals).slice(0, 3) : [],
        hatTricks: perf.filter(p => p.goals >= 3).sort((a, b) => b.goals - a.goals),
        highest, biggest: biggest && biggest.gh !== biggest.ga ? biggest : null,
        hasScorers: perf.length > 0
    };
}

const resultRow = m => {
    const hw = m.gh > m.ga ? 'w' : m.gh < m.ga ? 'l' : '';
    const aw = m.ga > m.gh ? 'w' : m.ga < m.gh ? 'l' : '';
    const sc = [...m.sc.home, ...m.sc.away];
    return `<div class="rs-row">
        <span class="h ${hw}">${esc(m.home)}</span><span class="s">${m.gh}:${m.ga}</span><span class="${aw}">${esc(m.away)}</span>
        ${sc.length ? `<span class="rs-sc">${scorerLinks(sc)}</span>` : ''}
    </div>`;
};

export async function renderRoundSummary(section, season) {
    const box = section.querySelector('#round-box');
    injectRoundStyles();
    let s;
    try { s = await buildRoundSummary(season); } catch (e) { console.error(e); return; }
    if (!s) { section.hidden = true; return; }   // brak rozegranych meczów – sekcja ukryta
    section.hidden = false;

    const top = s.top[0];
    const card = (label, big, sub, gold) => `<div class="card"><span class="eyebrow">${label}</span>${big}${sub ? `<span class="muted" style="font-size:.85rem">${sub}</span>` : ''}</div>`;
    const matchTxt = m => `${esc(m.home)} ${m.gh}:${m.ga} ${esc(m.away)}`;

    box.innerHTML = `
      <div class="section-head"><h2>Podsumowanie kolejki</h2>
        <p>${esc(s.label)} · ${s.matches} ${plural(s.matches, 'mecz', 'mecze', 'meczów')} · ${s.goals} ${plural(s.goals, 'gol', 'gole', 'goli')}</p></div>
      <div class="rs-high">
        ${top ? card('Strzelec kolejki',
            `<span class="name">${s.top.map(p => `<a class="player-link" href="zawodnik.html?n=${encodeURIComponent(p.name)}">${esc(p.name)}</a>`).join('<br>')}</span><span class="big gold">${top.goals} ${plural(top.goals, 'gol', 'gole', 'goli')}</span>`,
            s.top.length === 1 ? esc(top.team) : '') : ''}
        ${card('Hat-tricki', `<span class="big">${s.hatTricks.length}</span>`,
            s.hatTricks.length ? s.hatTricks.slice(0, 3).map(p => `${esc(p.name)} (${p.goals})`).join(', ') : (s.hasScorers ? 'tym razem bez' : 'strzelcy po zatwierdzeniu raportów'))}
        ${s.highest ? card('Najwięcej goli w meczu', `<span class="big">${s.highest.gh + s.highest.ga}</span>`, matchTxt(s.highest)) : ''}
        ${s.biggest ? card('Najwyższe zwycięstwo', `<span class="big">${s.biggest.gh}:${s.biggest.ga}</span>`, matchTxt(s.biggest)) : ''}
      </div>
      <div class="rs-leagues">
        ${s.blocks.map(b => `<article class="card">
            <h3 class="card-title text-center">${LN[b.lg]} · kolejka ${b.round}</h3>
            <div class="mt-1">${b.matches.map(resultRow).join('')}</div>
            <p class="text-center mt-1"><a class="btn btn--sm btn--ghost" href="${b.lg}.html">Pełny terminarz ${icon('arrow')}</a></p>
        </article>`).join('')}
      </div>
      <p class="text-center mt-3"><button type="button" class="btn btn--blue" id="round-share">${IMG_ICON} Grafika na Story</button></p>`;

    box.querySelector('#round-share').addEventListener('click', () => shareRound({ ...s, season: season.label }));
}
