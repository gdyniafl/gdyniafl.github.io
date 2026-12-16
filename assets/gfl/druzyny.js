/* =====================================================================
   GFL – strona DRUŻYNY: kafelki drużyn w zakładkach lig, profil w oknie
   (statystyki wybranego sezonu + historia ze wszystkich sezonów)
   - przycisk „Obserwuj drużynę” (myteam.js) i link do profilu:
     druzyny.html?liga=elite&druzyna=NAZWA – otwiera okno od razu,
   - przycisk „Grafika na Story” (share.js),
   - strzelcy zespołu prowadzą do profili zawodników (zawodnik.html).
   ===================================================================== */
import * as GFL from './core.js';
import { $, $$, icon, initTabs, openDialog, transition } from './ui.js';
import { isMyTeam, setMyTeam, clearMyTeam, EVENT } from './myteam.js';
import { shareTeam, IMG_ICON } from './share.js';

const { esc, LEAGUE_NAMES: LN } = GFL;
const season = GFL.selectedSeason();
const data = {};            // data[league][TEAM] = statystyki wybranego sezonu
let historyCache = null;

GFL.renderSeasonSwitch($('#season-switch'), season);
$('#season-subtitle').textContent = season.label + ' • kliknij, aby zobaczyć statystyki';

function parseScorers(raw) {
    if (!raw || raw === 'Brak bramek') return [];
    return raw.split(/,\s*/).map(s => s.match(/(.+)\((\d+)\)/)).filter(Boolean)
        .map(m => ({ name: m[1].trim(), goals: parseInt(m[2]) }));
}

/* Tabela -> {NAZWA: stat}; najpierw oficjalna tabela, awaryjnie liczona z meczów */
async function seasonLeagueStats(s, league) {
    const table = {}; let calc = {};
    try { GFL.tableStats(await GFL.load(s, league, 'tabela')).forEach(t => table[t.name] = t); } catch { }
    if (!s.static) { try { calc = GFL.teamStatsFromMatches(await GFL.load(s, league, 'mecze')); } catch { } }
    return { table, calc };
}

async function loadLeague(league) {
    const box = $(`#teams-${league}`);
    data[league] = {};
    const { table, calc } = await seasonLeagueStats(season, league);

    // lista drużyn: z zakładki STATYSTYKI_DRUZYN, a gdy jej brak (sezony 0 i I) – z tabeli
    let teamRows = [];
    if (!season.static) {
        try { teamRows = (await GFL.load(season, league, 'druzyny')).slice(1).filter(c => c.length >= 5 && c[0]); } catch (e) { console.warn(e); }
    }
    const basic = !teamRows.length;
    if (basic) teamRows = Object.values(table).map(t => [t.name]);

    box.innerHTML = teamRows.map(c => {
        const name = c[0], key = GFL.norm(name);
        const t = table[key] ?? calc[key] ?? {};
        const scorers = parseScorers(c[3]);
        const matches = t.m ?? (parseInt(c[1]) || 0);
        const gz = t.m !== undefined ? t.gz : scorers.reduce((a, s) => a + s.goals, 0);
        const bil = t.bil ?? (t.gs !== undefined && gz !== null ? gz - t.gs : undefined);
        let forma = (c[4] ?? '').split(',').map(s => s.trim()).filter(f => ['Z', 'R', 'P'].includes(f));
        if (!forma.length && calc[key]) forma = calc[key].forma.slice(-5);
        data[league][name] = {
            basic, withdrawn: !!t.withdrawn, pos: t.pos, matches, gz, gs: t.gs, bil, w: t.w, r: t.r, p: t.p, pkt: t.pkt,
            cleanSheets: parseInt(c[2]) || calc[key]?.cs || 0,
            avg: (matches && gz !== null) ? (gz / matches).toFixed(2) : '–',
            scorers, forma
        };
        const cls = (t.withdrawn ? ' is-withdrawn' : '') + (isMyTeam(name) ? ' is-mine' : '');
        return `<button type="button" class="team-tile${cls}"
                    data-league="${league}" data-team="${esc(name)}"${t.withdrawn ? ' title="Wycofana w trakcie sezonu"' : ''}>
                    <img class="crest" src="${esc(GFL.logo(name))}" alt="" loading="lazy">
                    <span>${esc(name)}</span>
                </button>`;
    }).join('') || '<p class="empty">Brak danych dla tej ligi w wybranym sezonie.</p>';
}

const stat = (label, val, cls = '') =>
    `<div class="stat"><span class="eyebrow">${label}</span><span class="value ${cls}">${val}</span></div>`;

function seasonView(d) {
    if (d.withdrawn) {
        return `<div class="empty"><h3 class="is-red">Wycofana w trakcie sezonu</h3>
            <p class="mt-1">Drużyna zrezygnowała z rozgrywek, a jej mecze zostały anulowane.</p></div>`;
    }
    const hasMatches = d.gs !== undefined;
    const onlyBil = d.gz === null;
    const bilBox = () => stat('Bilans bramek', (d.bil > 0 ? '+' : '') + d.bil, d.bil >= 0 ? 'is-green' : 'is-red');
    const tiles = [
        stat('Rozegrane', d.matches),
        onlyBil ? bilBox() : stat('Bramki zdobyte', d.gz, 'is-blue'),
        onlyBil ? stat('Punkty', d.pkt, 'is-gold') : (hasMatches ? stat('Bramki stracone', d.gs, 'is-red') : stat('Gole / mecz', d.avg)),
        d.basic ? stat('Miejsce', d.pos ?? '–', 'is-gold') : stat('Czyste konta', d.cleanSheets)
    ];
    if (hasMatches && !onlyBil) tiles.push(stat('Bilans W-R-P', `${d.w}-${d.r}-${d.p}`), bilBox(), stat('Gole / mecz', d.avg), stat('Punkty', d.pkt, 'is-gold'));
    else if (onlyBil) tiles.push(stat('Bilans W-R-P', `${d.w}-${d.r}-${d.p}`));

    let h = `<div class="grid" style="--min:140px">${tiles.join('')}</div>`;
    if (d.basic) return h + '<p class="note">Sezon archiwalny – dostępne są tylko statystyki z tabeli końcowej (bez strzelców i formy).</p>';

    h += `<div class="card mt-2 cluster" style="justify-content:space-between;padding:14px 18px">
            <span class="eyebrow">Forma (ostatnie 5 meczów)</span>
            <div class="form">${d.forma.length
                ? d.forma.map(f => `<span class="form-badge f-${f}" title="${{ Z: 'Zwycięstwo', R: 'Remis', P: 'Porażka' }[f]}">${f}</span>`).join('')
                : '<span class="muted">Brak danych</span>'}</div>
          </div>
          <h3 class="card-title mt-3">Strzelcy zespołu</h3>`;
    h += d.scorers.length
        ? `<table class="data-table mt-1"><tbody>${d.scorers.map((s, i) =>
            `<tr><td class="pos">${i + 1}</td><td class="l"><a class="player-link" href="zawodnik.html?n=${encodeURIComponent(s.name)}">${esc(s.name)}</a></td><td class="is-blue" style="text-align:right">${s.goals} ${icon('ball')}</td></tr>`).join('')}</tbody></table>`
        : '<p class="muted mt-1">Brak zarejestrowanych strzelców.</p>';
    return h;
}

/* Dane wszystkich lig ze wszystkich sezonów */
async function loadHistory() {
    if (historyCache) return historyCache;
    const jobs = [];
    for (const s of GFL.seasons()) for (const lg of await GFL.leaguesFor(s)) jobs.push((async () => {
        const { table, calc } = await seasonLeagueStats(s, lg);
        let list = Object.values(table);
        if (!list.length) {
            list = Object.values(calc).sort((a, b) => b.pkt - a.pkt || (b.gz - b.gs) - (a.gz - a.gs) || b.gz - a.gz)
                .map((t, i) => ({ ...t, pos: i + 1 }));
        }
        return list.map(t => ({ season: s.label, league: LN[lg], ...t, bil: t.bil ?? t.gz - t.gs }));
    })());
    return (historyCache = (await Promise.all(jobs)).flat());
}

async function historyView(team) {
    const rows = (await loadHistory()).filter(r => r.name === GFL.norm(team) && (r.m > 0 || r.withdrawn));
    if (!rows.length) return '<p class="empty">Brak danych historycznych dla tej drużyny.</p>';
    const partial = rows.some(r => r.gz === null);
    const sum = rows.reduce((a, r) => {
        ['m', 'w', 'r', 'p', 'pkt', 'bil'].forEach(k => a[k] += r[k]);
        if (r.gz !== null) { a.gz += r.gz; a.gs += r.gs; }
        return a;
    }, { m: 0, w: 0, r: 0, p: 0, gz: 0, gs: 0, pkt: 0, bil: 0 });
    const sign = v => (v > 0 ? '+' : '') + v;
    const goals = r => r.gz === null ? 'bil. ' + sign(r.bil) : `${r.gz}:${r.gs}`;
    const tr = (r, g = goals(r)) => r.withdrawn
        ? `<tr class="withdrawn"><td>${esc(r.season)}</td><td>${esc(r.league)}</td><td colspan="5" class="is-red">WYCOFANA W TRAKCIE SEZONU</td></tr>`
        : `<tr><td>${esc(r.season)}</td><td>${esc(r.league)}</td><td>${r.pos ?? '–'}</td><td>${r.m}</td><td>${r.w}-${r.r}-${r.p}</td><td>${g}</td><td class="pts">${r.pkt}</td></tr>`;
    return `<div class="table-card"><div class="table-scroll"><table class="data-table">
        <thead><tr><th>Sezon</th><th>Liga</th><th>Miejsce</th><th>M</th><th>W-R-P</th><th>Bramki</th><th>Pkt</th></tr></thead>
        <tbody>${rows.map(r => tr(r)).join('')}</tbody>
        <tfoot>${tr({ season: 'ŁĄCZNIE', league: rows.length + ' sez.', pos: '–', ...sum }, partial ? 'bil. ' + sign(sum.bil) : `${sum.gz}:${sum.gs}`)}</tfoot>
    </table></div></div>
    ${partial ? '<p class="note">Aggressive League (sezon 0): zachował się tylko bilans bramek, dlatego łącznie podany jest bilans.</p>' : ''}`;
}

/* ---------- „MOJA DRUŻYNA”: gwiazdka na kafelkach + przyciski w oknie ---------- */
function markMine() {
    $$('.team-tile[data-team]').forEach(t => t.classList.toggle('is-mine', isMyTeam(t.dataset.team)));
}
addEventListener(EVENT, markMine);

function favButton(league, team) {
    let box = $('#team-actions');
    if (!box) {
        box = document.createElement('div');
        box.id = 'team-actions';
        box.className = 'cluster';
        box.style.marginBottom = '16px';
        $('#team-tabs').before(box);
    }
    const d = data[league]?.[team];
    const paint = () => {
        const on = isMyTeam(team);
        box.innerHTML = `
            <button type="button" class="btn btn--sm ${on ? 'btn--blue' : 'btn--ghost'}" data-fav aria-pressed="${on}">
              ${icon('star')} ${on ? 'Moja drużyna' : 'Obserwuj drużynę'}
            </button>
            ${d && !d.withdrawn ? `<button type="button" class="btn btn--sm btn--ghost" data-img>${IMG_ICON} Grafika na Story</button>` : ''}
            <button type="button" class="btn btn--sm btn--ghost" data-share>${icon('arrow')} Udostępnij link</button>
            ${on ? '<span class="note" style="margin:0">Najbliższy mecz zobaczysz na stronie głównej.</span>' : ''}`;
    };
    paint();
    box.onclick = async e => {
        if (e.target.closest('[data-fav]')) {
            isMyTeam(team) ? clearMyTeam() : setMyTeam(team, league);
            paint();
        } else if (e.target.closest('[data-img]')) {
            shareTeam({ name: team, league: LN[league] ?? league, season: season.label, d });
        } else if (e.target.closest('[data-share]')) {
            const url = location.href;
            if (navigator.share) { navigator.share({ title: team + ' – Gdynia Football League', url }).catch(() => { }); return; }
            await navigator.clipboard?.writeText(url);
            const b = e.target.closest('[data-share]');
            b.textContent = 'Skopiowano link ✓';
            setTimeout(paint, 2000);
        }
    };
}

/* adres strony = link do profilu (można wysłać znajomym) */
function setUrl(params) {
    const p = new URLSearchParams(location.search);
    Object.entries(params).forEach(([k, v]) => v === null ? p.delete(k) : p.set(k, v));
    history.replaceState(null, '', p.size ? '?' + p : location.pathname);
}

/* ---------- PROFIL DRUŻYNY (okno) ---------- */
function openTeam(league, team) {
    const d = data[league]?.[team];
    if (!d) return;
    $('#team-name').textContent = team;
    $('#team-crest').src = GFL.logo(team);
    setUrl({ liga: league, druzyna: team });
    favButton(league, team);
    $('#team-tabs').innerHTML = `
        <button type="button" role="tab" id="tt-season" aria-controls="team-view" aria-selected="true" tabindex="0">${esc(season.label)}</button>
        <button type="button" role="tab" id="tt-history" aria-controls="team-view" aria-selected="false" tabindex="-1">Historia</button>`;
    const view = $('#team-view');
    view.innerHTML = seasonView(d);
    initTabs($('#team-tabs'), {
        onChange: async tab => {
            view.hidden = false;
            if (tab.id === 'tt-season') { view.innerHTML = seasonView(d); return; }
            view.innerHTML = '<p class="loading">Ładowanie historii</p>';
            const html = await historyView(team);
            transition(() => { view.innerHTML = html; });
        }
    });
    openDialog($('#team-dialog'));
}

$('#team-dialog').addEventListener('close', () => setUrl({ druzyna: null }));

/* ---------- ZAKŁADKI LIG (budowane dynamicznie – Aggressive tylko w sezonie 0) ---------- */
const leagues = await GFL.leaguesFor(season);
const params = new URLSearchParams(location.search);
const wanted = params.get('liga');
const first = leagues.includes(wanted) ? wanted : leagues[0];
$('#league-tabs').innerHTML = leagues.map(lg => `
    <button type="button" role="tab" id="tab-${lg}" aria-controls="panel-${lg}"
            aria-selected="${lg === first}" tabindex="${lg === first ? 0 : -1}">${LN[lg]} League</button>`).join('');
$('#league-panels').innerHTML = leagues.map(lg => `
    <div role="tabpanel" id="panel-${lg}" aria-labelledby="tab-${lg}"${lg === first ? '' : ' hidden'}>
        <div class="grid" style="--min:170px" id="teams-${lg}"><p class="loading">Ładowanie drużyn</p></div>
    </div>`).join('');
initTabs($('#league-tabs'), {
    onChange: tab => setUrl({ liga: tab.id.replace('tab-', '') })
});

$('#league-panels').addEventListener('click', e => {
    const b = e.target.closest('.team-tile[data-team]');
    if (b) openTeam(b.dataset.league, b.dataset.team);
});

await Promise.all(leagues.map(loadLeague));

/* link z parametrem ?druzyna=… (np. z „Mojej drużyny” na stronie głównej) – otwórz profil */
const wantedTeam = params.get('druzyna');
if (wantedTeam) {
    const key = GFL.norm(wantedTeam);
    const lg = [first, ...leagues].find(l => Object.keys(data[l] ?? {}).some(n => GFL.norm(n) === key));
    if (lg) openTeam(lg, Object.keys(data[lg]).find(n => GFL.norm(n) === key));
}
