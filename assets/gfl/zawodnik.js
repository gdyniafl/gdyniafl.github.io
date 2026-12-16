/* =====================================================================
   GFL – PROFILE ZAWODNIKÓW (zawodnik.html)
   - zawodnik.html            → wyszukiwarka + ranking wszech czasów
   - zawodnik.html?n=IMIĘ     → profil zawodnika (+ grafika na Story)
   Źródła danych:
   - RANKING_STRZELCÓW (bieżący + archiwalne z config.js) → sumy, miejsca, sezony
   - GFL_HONOURS (archiwum.js)                             → korony króla strzelców
   - REJESTR_BRAMEK (config.js → LIVE.rejestr)             → mecz po meczu, odznaki
   Sumy zawsze z rankingu (oficjalne), rejestr dokłada tylko szczegóły.
   ===================================================================== */
import * as GFL from './core.js';
import { $, icon } from './ui.js';
import { sharePlayer, IMG_ICON } from './share.js';

const { esc, LEAGUE_NAMES: LN } = GFL;
const root = $('#player');
const KEY = s => String(s ?? '').normalize('NFC').toUpperCase().replace(/\s+/g, ' ').trim();
const href = name => 'zawodnik.html?n=' + encodeURIComponent(name);
const leagueKey = txt => Object.keys(LN).find(k => String(txt).toUpperCase().includes(LN[k])) ?? String(txt).toLowerCase();
const liveSeason = GFL.C.SEASONS.find(s => s.live);
const seasonOrder = id => GFL.C.SEASONS.findIndex(s => s.id === id);   // 0 = najnowszy

/* ---------- RANKING (LIGA | ZAWODNIK | DRUŻYNA | GOLE; liga tylko w pierwszym wierszu grupy) ---------- */
function parseRanking(rows, season) {
    const out = [];
    let league = '';
    rows.slice(1).forEach(c => {
        if (c[0] && c[0] !== '-' && c[0].toUpperCase() !== 'LIGA') league = c[0].toUpperCase();
        const g = parseInt(c[3]);
        if (league && c[1] && c[1] !== '-' && g > 0) {
            out.push({ season, league: leagueKey(league), name: c[1].trim(), key: KEY(c[1]), team: GFL.norm(c[2]), goals: g });
        }
    });
    const byLeague = Object.groupBy(out, p => p.league);
    Object.values(byLeague).forEach(list => {
        list.sort((a, b) => b.goals - a.goals);
        list.forEach((p, i) => {
            p.rank = i && p.goals === list[i - 1].goals ? list[i - 1].rank : i + 1;
            p.of = list.length;
        });
    });
    return out;
}

async function loadRankings() {
    const list = GFL.seasons().filter(s => !s.static);
    const parts = await Promise.all(list.map(async s => {
        try { return parseRanking(await GFL.load(s, null, 'strzelcy'), s); }
        catch (e) { console.warn('Brak rankingu', s.id, e); return []; }
    }));
    return parts.flat();
}

/* ---------- REJESTR BRAMEK (DATA | LIGA | DRUŻYNA | ZAWODNIK | GOLE | ID_MECZU | SEZON) ---------- */
async function loadRegister() {
    const url = GFL.C.LIVE?.rejestr;
    if (!url) return [];
    try {
        return (await GFL.fetchCSV(url)).slice(1)
            .filter(c => c[3] && parseInt(c[4]) > 0)
            .map(c => ({
                date: c[0], league: leagueKey(c[1]), team: GFL.norm(c[2]),
                name: c[3].trim(), key: KEY(c[3]), goals: parseInt(c[4]),
                id: String(c[5] || ''), season: String(c[6] || '').trim()
            }));
    } catch (e) { console.warn('Brak rejestru bramek', e); return []; }
}

const shortDate = raw => (String(raw).match(/\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d{2}-\d{2}/) ?? [''])[0];

/* ======================= WYSZUKIWARKA ======================= */
async function renderSearch() {
    $('#player-title').textContent = 'Zawodnicy';
    $('#player-sub').textContent = 'Wyszukaj zawodnika • ranking strzelców wszech czasów';
    const ranking = await loadRankings();
    const { GFL_HONOURS: H = [] } = await GFL.loadArchive();

    const all = {};
    const add = (name, team, goals, seasonIdx) => {
        const p = all[KEY(name)] ??= { name, goals: 0, team, last: 99, crowns: 0 };
        p.goals += goals;
        if (seasonIdx < p.last) { p.last = seasonIdx; p.team = team; }
    };
    ranking.forEach(r => add(r.name, r.team, r.goals, seasonOrder(r.season.id)));
    const covered = new Set(ranking.map(r => r.season.id));
    H.forEach(h => h.kings.forEach(k => {
        if (!covered.has(h.season)) add(k.name, GFL.norm(k.team), k.goals, seasonOrder(h.season));
        if (all[KEY(k.name)]) all[KEY(k.name)].crowns++;
    }));
    const list = Object.values(all).sort((a, b) => b.goals - a.goals);

    root.innerHTML = `
        <label class="player-search">
          <span class="visually-hidden">Szukaj zawodnika</span>
          <input type="search" id="q" placeholder="Wpisz imię, nazwisko lub drużynę…" autocomplete="off">
        </label>
        <p class="note text-center" id="q-count"></p>
        <div class="table-card mt-2"><div class="table-scroll"><table class="data-table">
          <thead><tr><th>#</th><th class="l">Zawodnik</th><th class="l">Drużyna</th><th>Gole</th></tr></thead>
          <tbody id="q-list"></tbody>
        </table></div></div>
        <p class="note">Suma goli ze wszystkich sezonów. Sezony 0 i I – tylko królowie strzelców (pełne rankingi się nie zachowały).</p>`;

    const draw = q => {
        const k = KEY(q);
        const hit = list.map((p, i) => ({ ...p, pos: i + 1 }))
            .filter(p => !k || KEY(p.name).includes(k) || p.team.includes(k));
        $('#q-list').innerHTML = hit.slice(0, k ? 100 : 50).map(p => `
            <tr${p.pos <= 3 ? ` class="top${p.pos}"` : ''}>
              <td class="pos">${p.pos}</td>
              <td class="l"><a class="player-link" href="${href(p.name)}">${p.crowns ? icon('crown', 'Król strzelców') + ' ' : ''}${esc(p.name)}</a></td>
              <td class="l"><span class="team-cell"><img class="crest" src="${esc(GFL.logo(p.team))}" alt="" width="26" height="26" loading="lazy"><span class="muted">${esc(p.team)}</span></span></td>
              <td class="pts">${p.goals}</td>
            </tr>`).join('') || '<tr><td colspan="4" class="empty">Nie znaleziono zawodnika.</td></tr>';
        $('#q-count').textContent = k ? `Znaleziono: ${hit.length}` : `Top 50 z ${list.length} strzelców`;
    };
    $('#q').addEventListener('input', e => draw(e.target.value));
    draw('');
}

/* ======================= PROFIL ======================= */
async function renderProfile(wanted) {
    const k = KEY(wanted);
    const [ranking, register, { GFL_HONOURS: H = [] }] = await Promise.all([loadRankings(), loadRegister(), GFL.loadArchive()]);

    const seasons = ranking.filter(r => r.key === k);
    const covered = new Set(ranking.map(r => r.season.id));
    const kings = H.flatMap(h => h.kings.filter(x => KEY(x.name) === k).map(x => ({ ...x, season: h.season })));
    kings.forEach(x => {
        if (!covered.has(x.season)) {
            const s = GFL.C.SEASONS.find(z => z.id === x.season) ?? { id: x.season, label: 'SEZON ' + x.season };
            seasons.push({ season: s, league: x.league, name: x.name, team: GFL.norm(x.team), goals: x.goals, rank: 1, of: null, archive: true });
        }
    });
    const reg = register.filter(r => r.key === k);

    if (!seasons.length && !reg.length) {
        $('#player-title').textContent = 'Zawodnicy';
        $('#player-sub').textContent = 'Nie znaleziono zawodnika';
        root.innerHTML = `<div class="empty"><h2>Nie znaleziono zawodnika</h2>
            <p class="mt-1">„${esc(wanted)}” nie ma w rankingach strzelców GFL.</p>
            <a class="btn btn--ghost mt-3" href="zawodnik.html">Wyszukaj zawodnika</a></div>`;
        return;
    }

    seasons.sort((a, b) => seasonOrder(a.season.id) - seasonOrder(b.season.id));
    const name = seasons[0]?.name ?? reg[0].name;
    const team = seasons[0]?.team ?? reg[0].team;
    const total = seasons.reduce((a, s) => a + s.goals, 0);
    document.title = `${name} | Gdynia Football League`;
    $('#player-title').textContent = name;
    $('#player-sub').textContent = `Zawodnik • ${team}`;

    /* --- mecz po meczu (bieżący sezon z rejestru) --- */
    const liveId = liveSeason?.id;
    const regLive = reg.filter(r => r.season === liveId);
    const games = [];
    let streak = 0;
    if (regLive.length && liveSeason) {
        const byGame = Object.values(Object.groupBy(regLive, r => r.id + '|' + r.team))
            .map(g => ({ ...g[0], goals: g.reduce((a, x) => a + x.goals, 0) }));
        const leagues = [...new Set(byGame.map(g => g.league))];
        const meczeAll = Object.fromEntries(await Promise.all(leagues.map(async lg => {
            try { return [lg, await GFL.load(liveSeason, lg, 'mecze')]; } catch { return [lg, []]; }
        })));
        byGame.forEach(g => {
            const [h, a] = g.id.split('_VS_').map(GFL.norm);
            const row = (meczeAll[g.league] ?? []).find(c => GFL.norm(c[0]) === h && GFL.norm(c[1]) === a);
            const home = g.team === h;
            games.push({
                ...g, opp: home ? a : h, home,
                score: row && row[2] !== '' ? (home ? `${row[2]}:${row[3]}` : `${row[3]}:${row[2]}`) : '',
                round: row ? parseInt(row[5]) || 0 : 0
            });
        });
        games.sort((a, b) => a.round - b.round || shortDate(a.date).localeCompare(shortDate(b.date)));

        /* najdłuższa seria meczów z golem – po rozegranych meczach drużyny */
        const lg = games[0].league;
        const scored = new Set(games.map(g => g.id.split('_VS_').map(GFL.norm).join('|')));
        const teamGames = (meczeAll[lg] ?? []).slice(1)
            .filter(c => c[2] !== '' && c[3] !== '' && (GFL.norm(c[0]) === team || GFL.norm(c[1]) === team))
            .sort((a, b) => (parseInt(a[5]) || 0) - (parseInt(b[5]) || 0));
        let cur = 0;
        teamGames.forEach(c => {
            cur = scored.has(GFL.norm(c[0]) + '|' + GFL.norm(c[1])) ? cur + 1 : 0;
            streak = Math.max(streak, cur);
        });
    }

    /* --- odznaki --- */
    const hat = games.filter(g => g.goals >= 3).length;
    const best = Math.max(0, ...games.map(g => g.goals));
    const teamTop = seasons.filter(s => !s.archive && !ranking.some(o =>
        o.season.id === s.season.id && o.team === s.team && o.goals > s.goals));
    const badges = [
        kings.length && [icon('crown'), kings.length > 1 ? `Król strzelców ×${kings.length}` : 'Król strzelców', 'gold'],
        hat && [icon('ball'), hat > 1 ? `Hat-trick ×${hat}` : 'Hat-trick', 'blue'],
        best >= 4 && [icon('ball'), `${best} gole w jednym meczu`, 'blue'],
        streak >= 3 && [icon('flag'), `Seria: gol w ${streak} meczach z rzędu`, 'green'],
        teamTop.length && [icon('star'), teamTop.length > 1 ? `Najlepszy strzelec drużyny ×${teamTop.length}` : 'Najlepszy strzelec drużyny', ''],
        seasons.some(s => s.goals >= 20) && [icon('trophy'), '20+ goli w sezonie', 'gold'],
        total >= 50 && [icon('trophy'), `Klub ${total >= 100 ? 100 : 50}`, 'gold'],
        seasons.length >= 3 && [icon('team'), `Weteran – ${seasons.length} sezony`, '']
    ].filter(Boolean);

    const stat = (label, val, cls = '') =>
        `<div class="stat"><span class="eyebrow">${label}</span><span class="value ${cls}">${val}</span></div>`;

    root.innerHTML = `
      <div class="player-head">
        <img class="crest" src="${esc(GFL.logo(team))}" alt="" width="84" height="84">
        <div>
          <span class="eyebrow">${esc(team)}</span>
          <h2>${esc(name)}</h2>
        </div>
        <div class="cluster player-head__actions">
          <button type="button" class="btn btn--sm btn--blue" id="share-img">${IMG_ICON} Grafika na Story</button>
          <button type="button" class="btn btn--sm btn--ghost" id="share">${icon('arrow')} Udostępnij link</button>
          <a class="btn btn--sm btn--ghost" href="zawodnik.html">Wszyscy zawodnicy</a>
        </div>
      </div>

      <div class="grid mt-3" style="--min:140px">
        ${stat('Gole łącznie', total, 'is-blue')}
        ${stat('Sezony', seasons.length)}
        ${stat('Korony', kings.length, 'is-gold')}
        ${games.length ? stat('Mecze z golem', games.length) : ''}
        ${games.length ? stat('Najwięcej w meczu', best, 'is-green') : ''}
      </div>

      ${badges.length ? `<div class="badges mt-3">${badges.map(([i, t, c]) => `<span class="badge${c ? ' badge--' + c : ''}">${i} ${esc(t)}</span>`).join('')}</div>` : ''}

      <h3 class="card-title mt-4">Sezon po sezonie</h3>
      <div class="table-card mt-1"><div class="table-scroll"><table class="data-table">
        <thead><tr><th>Sezon</th><th>Liga</th><th class="l">Drużyna</th><th>Gole</th><th>Miejsce</th></tr></thead>
        <tbody>${seasons.map(s => `
          <tr${s.rank === 1 ? ' class="top1"' : ''}>
            <td>${esc(s.season.label)}</td><td>${esc(LN[s.league] ?? s.league)}</td>
            <td class="l"><span class="team-cell"><img class="crest" src="${esc(GFL.logo(s.team))}" alt="" width="26" height="26" loading="lazy">${esc(s.team)}</span></td>
            <td class="pts">${s.goals}</td>
            <td>${s.rank === 1 ? icon('crown', 'Król strzelców') + ' ' : ''}${s.of ? `${s.rank}<span class="muted">/${s.of}</span>` : s.rank}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>
      ${seasons.some(s => s.archive) ? '<p class="note">Sezony 0 i I: zachowały się tylko dane królów strzelców.</p>' : ''}

      <h3 class="card-title mt-4">Mecz po meczu${liveSeason ? ' – ' + esc(liveSeason.label) : ''}</h3>
      ${games.length ? `
      <div class="table-card mt-1"><div class="table-scroll"><table class="data-table">
        <thead><tr><th>Kol.</th><th class="l">Rywal</th><th>Wynik</th><th>Gole</th></tr></thead>
        <tbody>${games.map(g => `
          <tr>
            <td>${g.round || '–'}</td>
            <td class="l"><span class="team-cell"><img class="crest" src="${esc(GFL.logo(g.opp))}" alt="" width="26" height="26" loading="lazy">${g.home ? '' : '@ '}${esc(g.opp)}</span></td>
            <td>${esc(g.score) || '<span class="muted">–</span>'}</td>
            <td class="pts">${g.goals >= 3 ? icon('ball') + ' ' : ''}${g.goals}</td>
          </tr>`).join('')}</tbody>
      </table></div></div>`
      : `<p class="muted mt-1">${GFL.isLive()
          ? 'Brak goli w bieżącym sezonie.'
          : 'Szczegóły mecz po meczu pojawią się od startu Sezonu III.'}</p>`}`;

    /* grafika na Instagram Story */
    $('#share-img').addEventListener('click', () => sharePlayer({
        name, team, total,
        crowns: kings.length,
        badges: badges.map(([, t, c]) => ({ text: t, cls: c })),
        seasons: seasons.map(s => ({ label: s.season.label, league: LN[s.league] ?? s.league, goals: s.goals, rank: s.rank }))
    }));

    /* link do profilu */
    $('#share').addEventListener('click', async e => {
        const btn = e.currentTarget;
        const url = location.href;
        if (navigator.share) { navigator.share({ title: `${name} – Gdynia Football League`, url }).catch(() => { }); return; }
        await navigator.clipboard?.writeText(url);
        btn.textContent = 'Skopiowano link ✓';
    });
}

/* ======================= START ======================= */
const wanted = new URLSearchParams(location.search).get('n');
try {
    await (wanted ? renderProfile(wanted) : renderSearch());
} catch (e) {
    console.error(e);
    root.innerHTML = '<p class="error">Błąd ładowania danych zawodników.</p>';
}
