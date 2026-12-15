/* =====================================================================
   GFL – HISTORIA LIGI: mistrzowie, królowie strzelców, rekordy, tabela wszech czasów.
   Dane: archiwum.js (sezony 0, I + GFL_HONOURS) oraz zakładki "SEZON II" z arkuszy.
   Sezon w trakcie (live) nie jest wliczany – tylko zakończone sezony.
   ===================================================================== */
import * as GFL from './core.js';
import { $, $$, icon } from './ui.js';

const { esc, LEAGUE_NAMES: LN, plural } = GFL;
const sign = v => (v > 0 ? '+' : '') + v;
const crest = n => `<img class="crest" src="${esc(GFL.logo(n))}" alt="" width="26" height="26" loading="lazy">`;

try {
    const { GFL_HONOURS: honours = [] } = await GFL.loadArchive();
    const seasons = GFL.C.SEASONS.filter(s => !s.live);
    const seasonLabel = id => GFL.C.SEASONS.find(s => s.id === id)?.label ?? 'SEZON ' + id;

    /* --- 1. wszystkie tabele końcowe (równolegle) --- */
    const rows = (await Promise.all(seasons.map(async s => {
        const out = [];
        for (const lg of await GFL.leaguesFor(s)) {
            try {
                GFL.tableStats(await GFL.load(s, lg, 'tabela')).forEach(t => out.push({ ...t, season: s.id, seasonLabel: s.label, league: lg }));
            } catch (e) { console.warn('Brak tabeli', s.id, lg, e); }
        }
        return out;
    }))).flat();
    const played = rows.filter(r => !r.withdrawn && r.m > 0);

    /* --- 2. MISTRZOWIE --- */
    const order = Object.keys(LN);
    const champ = (sid, lg) => honours.find(x => x.season === sid)?.champions[lg]
        ?? played.find(r => r.season === sid && r.league === lg && r.pos === 1)?.name ?? null;
    const titles = {};
    $('#champions').innerHTML = seasons.map(s => {
        let lgs = [...new Set(rows.filter(r => r.season === s.id).map(r => r.league))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
        if (!lgs.length) lgs = Object.keys(honours.find(h => h.season === s.id)?.champions ?? {});
        const cards = lgs.map(lg => {
            const n = champ(s.id, lg);
            if (!n) return '';
            titles[GFL.norm(n)] = (titles[GFL.norm(n)] ?? 0) + 1;
            return `<article class="card card--hover honour${lg === 'elite' ? ' card--gold' : ''}">
                <img class="crest" src="${esc(GFL.logo(n))}" alt="" width="60" height="60" loading="lazy">
                <span class="eyebrow">${LN[lg]} League</span>
                <span class="name">${esc(n)}</span>
                <svg class="icon trophy" aria-hidden="true"><use href="#i-trophy"/></svg>
            </article>`;
        }).join('');
        return `<section class="reveal mt-4"><h3 class="text-center is-blue">${esc(s.label)}</h3>
            <div class="grid grid--fit grid--hof mt-2">${cards}</div></section>`;
    }).join('');

    /* --- 3. KRÓLOWIE STRZELCÓW --- */
    const kings = honours.flatMap(h => h.kings.map(k => ({ ...k, season: h.season })));
    $('#kings').innerHTML = kings.length ? `<div class="table-card"><div class="table-scroll"><table class="data-table">
        <thead><tr><th>Sezon</th><th>Liga</th><th class="l">Zawodnik</th><th class="l">Drużyna</th><th>Gole</th></tr></thead>
        <tbody>${kings.map(k => `<tr><td>${esc(seasonLabel(k.season))}</td><td>${LN[k.league]}</td>
            <td class="l team">${esc(k.name)}</td><td class="l"><span class="team-cell">${crest(k.team)}<span class="muted">${esc(k.team)}</span></span></td>
            <td class="pts">${k.goals}</td></tr>`).join('')}</tbody></table></div></div>` : '<p class="empty">Brak danych.</p>';

    /* --- 4. REKORDY --- */
    const best = (list, f, dir = 1) => list.reduce((a, r) => (a === null || dir * (f(r) - f(a)) > 0) ? r : a, null);
    const full = played.filter(r => r.gz !== null);
    const where = r => `${esc(r.seasonLabel)} • ${LN[r.league]}`;
    const recs = [];
    const add = (label, r, val, sub) => r && recs.push({ label, name: r.name, val, sub: sub ?? where(r) });
    let r;
    r = best(played, x => x.pkt);   add('Najwięcej punktów w sezonie', r, r && r.pkt + ' pkt');
    r = best(full, x => x.gz);      add('Najwięcej bramek w sezonie', r, r && `${r.gz} ${plural(r.gz, 'gol', 'gole', 'goli')}`);
    r = best(played, x => x.bil);   add('Najlepszy bilans bramek', r, r && sign(r.bil));
    /* pomijamy drużyny z walkowerami 0:0 (np. same porażki bez bramek) */
    const real = full.filter(x => x.m >= 10 && x.gz + x.gs >= x.m && x.w + x.r + x.p >= x.m - 2);
    r = best(real, x => x.gs, -1);  add('Najszczelniejsza obrona', r, r && r.gs + ' straconych');
    const perfect = played.filter(x => x.m >= 10 && x.w === x.m);
    if (perfect.length) recs.push({ label: 'Sezon bez straty punktu', name: perfect.map(x => x.name).join(', '), val: '100%', sub: perfect.map(where).join(' / ') });
    else { r = best(played.filter(x => x.m >= 10), x => x.w / x.m); add('Najwyższy % zwycięstw', r, r && `${Math.round(100 * r.w / r.m)}% (${r.w}/${r.m})`); }
    const k = best(kings, x => x.goals);
    if (k) recs.push({ label: 'Najwięcej goli zawodnika w sezonie', name: k.name, val: `${k.goals} ${plural(k.goals, 'gol', 'gole', 'goli')}`, sub: `${esc(seasonLabel(k.season))} • ${LN[k.league]} • ${esc(k.team)}` });
    const kingCount = {}; kings.forEach(x => kingCount[x.name] = (kingCount[x.name] ?? 0) + 1);
    const multi = Object.entries(kingCount).filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]);
    if (multi.length) recs.push({ label: 'Wielokrotni królowie strzelców', name: multi.map(([n]) => n).join(', '), val: multi[0][1] + '×', sub: `korona w ${multi[0][1]} sezonach` });
    const tMax = Object.entries(titles).sort((a, b) => b[1] - a[1]);
    if (tMax.length && tMax[0][1] > 1) {
        const top = tMax.filter(([, c]) => c === tMax[0][1]).map(([n]) => n);
        recs.push({ label: 'Najwięcej tytułów mistrza', name: top.join(', '), val: `${tMax[0][1]} ${icon('trophy')}`, sub: 'wszystkie ligi' });
    }
    $('#records').innerHTML = recs.map(x => `<article class="card reveal text-center">
        <span class="eyebrow">${x.label}</span>
        <div class="display is-blue" style="font-size:2.4rem;line-height:1.1">${x.val}</div>
        <div class="display" style="font-size:1.35rem">${esc(x.name)}</div>
        <div class="muted" style="font-size:.8rem">${x.sub}</div></article>`).join('');

    /* --- 5. TABELA WSZECH CZASÓW --- */
    const at = {};
    played.forEach(x => {
        const t = at[x.name] ??= { name: x.name, seasons: new Set(), m: 0, w: 0, r: 0, p: 0, gz: 0, gs: 0, bil: 0, pkt: 0, partial: false };
        t.seasons.add(x.season);
        ['m', 'w', 'r', 'p', 'pkt', 'bil'].forEach(k => t[k] += x[k]);
        if (x.gz === null) t.partial = true; else { t.gz += x.gz; t.gs += x.gs; }
    });
    const list = Object.values(at).sort((a, b) => b.pkt - a.pkt || b.bil - a.bil || b.w - a.w);
    $('#alltime').innerHTML = list.map((t, i) => `<tr${i < 3 ? ` class="top${i + 1}"` : ''}>
        <td class="pos">${i + 1}</td>
        <td class="l"><span class="team-cell">${crest(t.name)}<span class="team">${esc(t.name)}</span>${titles[t.name]
            ? `<span class="gold" title="Tytuły mistrza: ${titles[t.name]}">${icon('trophy').repeat(titles[t.name])}</span>` : ''}</span></td>
        <td>${t.seasons.size}</td><td>${t.m}</td><td>${t.w}</td><td>${t.r}</td><td>${t.p}</td>
        <td>${t.gz}:${t.gs}${t.partial ? '*' : ''}</td><td>${sign(t.bil)}</td><td class="pts">${t.pkt}</td></tr>`).join('');
    $('#alltime-note').textContent = `${list.length} drużyn • ${seasons.length} zakończone sezony. ` +
        '* – w Aggressive League (sezon 0) zachował się tylko bilans bramek, więc bramki są niepełne (bilans jest kompletny). ' +
        'Drużyny wycofane w trakcie sezonu nie są wliczane.';
    $('#loading').hidden = true;
} catch (e) {
    console.error(e);
    $('#loading').textContent = 'Błąd ładowania danych historycznych.';
}

/* ---------- podświetlenie aktywnej sekcji w menu „na skróty” ---------- */
const links = $$('.history-nav a');
const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    links.forEach(a => a.setAttribute('aria-current', String(a.hash === '#' + en.target.id)));
}), { rootMargin: '-40% 0px -55% 0px' });
$$('.h-section').forEach(s => io.observe(s));
