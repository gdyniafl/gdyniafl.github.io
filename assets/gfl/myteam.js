/* =====================================================================
   GFL – „MOJA DRUŻYNA” + eksport terminarza do kalendarza (.ics)
   - kibic wybiera drużynę, strona główna pokazuje jej najbliższy mecz,
     miejsce w tabeli, formę i strzelców,
   - wybór zapisywany tylko w tej przeglądarce (localStorage) – bez kont i cookies,
   - przycisk „Dodaj mecze do kalendarza” tworzy plik .ics (Google, Apple, Outlook),
   - najbliższy mecz: „Dziś 18:00” / „Grają teraz” (live.js) i boisko na mapie (maps.js).
   ===================================================================== */
import * as GFL from './core.js';
import { icon } from './ui.js';
import { liveBadge } from './live.js';
import { mapLink } from './maps.js';

const { esc, plural, LEAGUE_NAMES: LN } = GFL;
const KEY = 'gfl-moja-druzyna';
export const EVENT = 'gfl:myteam';

/* ---------- zapamiętana drużyna ---------- */
export function getMyTeam() {
    try {
        const v = JSON.parse(localStorage.getItem(KEY));
        return v && v.name ? v : null;
    } catch { return null; }
}
export function setMyTeam(name, league) {
    try { localStorage.setItem(KEY, JSON.stringify({ name: GFL.norm(name), league })); } catch { }
    dispatchEvent(new CustomEvent(EVENT));
}
export function clearMyTeam() {
    try { localStorage.removeItem(KEY); } catch { }
    dispatchEvent(new CustomEvent(EVENT));
}
export const isMyTeam = name => getMyTeam()?.name === GFL.norm(name);

/* ---------- daty z arkusza: "05.04.2027 18:00", "2027-04-05 18:00", "5/4/2027" ---------- */
export function parseWhen(raw) {
    const s = String(raw ?? '').trim();
    let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2}))?/);
    if (m) return { date: new Date(+m[1], m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)), timed: m[4] !== undefined };
    m = s.match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})(?:[ T,]+(\d{1,2}):(\d{2}))?/);
    if (m) return { date: new Date(+m[3], m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0)), timed: m[4] !== undefined };
    return null;
}

/* Mecze drużyny z zakładki MECZE: GOSPODARZ | GOŚĆ | G1 | G2 | TERMIN GRANICZNY | KOLEJKA | DATA | BOISKO */
export function teamMatches(rows, name) {
    const key = GFL.norm(name);
    return rows.slice(1)
        .filter(c => c.length >= 6 && c[0] && c[1] && (GFL.norm(c[0]) === key || GFL.norm(c[1]) === key))
        .map(c => {
            const booked = c[6] && c[6] !== 'Brak rezerwacji';
            return {
                home: c[0], away: c[1], gh: c[2], ga: c[3],
                played: c[2] !== '' && c[3] !== '',
                isHome: GFL.norm(c[0]) === key,
                round: c[5],
                rawWhen: booked ? c[6] : '',
                when: booked ? parseWhen(c[6]) : null,
                deadline: parseWhen(c[4])?.date ?? null,
                place: c[7] || ''
            };
        });
}

const sortKey = m => m.when?.date?.getTime() ?? m.deadline?.getTime() ?? Infinity;
const byDate = (a, b) => sortKey(a) - sortKey(b) || (parseInt(a.round) || 0) - (parseInt(b.round) || 0);

const fmtTimed = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const fmtDay = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = new Intl.DateTimeFormat('pl-PL', { day: '2-digit', month: '2-digit' });

const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ======================= KALENDARZ (.ics) ======================= */
const pad = n => String(n).padStart(2, '0');
const icsLocal = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const icsDay = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const icsUtc = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, m => '\\' + m);
/* linie max 75 bajtów – polskie znaki mają 2 bajty, więc dzielimy co 37 znaków */
const fold = line => {
    const ch = Array.from(line), out = [];
    for (let i = 0; i < ch.length; i += 37) out.push((i ? ' ' : '') + ch.slice(i, i + 37).join(''));
    return out.join('\r\n');
};

const VTIMEZONE = [
    'BEGIN:VTIMEZONE', 'TZID:Europe/Warsaw',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST',
    'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET',
    'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE'
];

export function buildICS({ team, league, season, matches }) {
    const now = icsUtc(new Date());
    const lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gdynia Football League//Terminarz//PL',
        'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
        'X-WR-CALNAME:' + icsText(`GFL – ${team}`), 'X-WR-TIMEZONE:Europe/Warsaw',
        ...VTIMEZONE
    ];
    matches.forEach(m => {
        const title = `${m.home} – ${m.away}`;
        const desc = `${LN[league] ?? ''} League · kolejka ${m.round} · ${season.label}\n` +
            (m.when?.timed ? '' : 'Termin meczu jest jeszcze do ustalenia. To ostatni dzień okna meczowego.\n') +
            'Terminarz i wyniki: https://gdyniafl.pl/' + league + '.html';
        lines.push('BEGIN:VEVENT',
            `UID:gfl-s${slug(season.id)}-${slug(m.home)}-${slug(m.away)}@gdyniafl.pl`,
            'DTSTAMP:' + now);
        if (m.when?.timed) {
            const end = new Date(m.when.date.getTime() + 60 * 60000);
            lines.push('DTSTART;TZID=Europe/Warsaw:' + icsLocal(m.when.date),
                'DTEND;TZID=Europe/Warsaw:' + icsLocal(end),
                'SUMMARY:' + icsText('⚽ ' + title));
            if (m.place) lines.push('LOCATION:' + icsText(m.place));
            lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(title), 'TRIGGER:-PT2H', 'END:VALARM');
        } else {
            const day = m.when?.date ?? m.deadline;
            const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
            lines.push('DTSTART;VALUE=DATE:' + icsDay(day), 'DTEND;VALUE=DATE:' + icsDay(next),
                'SUMMARY:' + icsText('Ostatni dzień na mecz: ' + title), 'TRANSP:TRANSPARENT');
        }
        lines.push('DESCRIPTION:' + icsText(desc), 'URL:https://gdyniafl.pl/' + league + '.html', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadICS(filename, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ======================= DANE SEZONU ======================= */
async function loadSeason(season) {
    const leagues = await GFL.leaguesFor(season);
    return Promise.all(leagues.map(async lg => {
        let table = [], rows = null;
        try { table = GFL.tableStats(await GFL.load(season, lg, 'tabela')); } catch { }
        if (!season.static) { try { rows = await GFL.load(season, lg, 'mecze'); } catch { } }
        const names = new Set(table.filter(t => !t.withdrawn).map(t => t.name));
        rows?.slice(1).forEach(c => {
            if (c.length >= 4 && c[0] && c[1]) { names.add(GFL.norm(c[0])); names.add(GFL.norm(c[1])); }
        });
        return { lg, table, rows, teams: [...names].sort((a, b) => a.localeCompare(b, 'pl')) };
    }));
}

async function loadScorers(season, lg, key) {
    if (season.static) return [];
    try {
        const row = (await GFL.load(season, lg, 'druzyny')).slice(1).find(c => GFL.norm(c[0]) === key);
        if (!row || !row[3] || row[3] === 'Brak bramek') return [];
        return row[3].split(/,\s*/).map(s => s.match(/(.+)\((\d+)\)/)).filter(Boolean)
            .map(m => ({ name: m[1].trim(), goals: parseInt(m[2]) }))
            .sort((a, b) => b.goals - a.goals);
    } catch { return []; }
}

/* ======================= WIDOK NA STRONIE GŁÓWNEJ ======================= */
export function renderMyTeam(root, season) {
    if (!root) return;
    let all = null;        // dane lig (pobierane raz)
    let current = null;    // { name, lg, upcoming } – do eksportu .ics

    const stat = (label, val, cls = '') =>
        `<div class="stat"><span class="eyebrow">${label}</span><span class="value ${cls}">${val}</span></div>`;

    function picker(note = '') {
        const leagues = all.filter(r => r.teams.length);
        if (!leagues.length) {
            root.innerHTML = `<p class="empty">Lista drużyn pojawi się po publikacji terminarza.</p>`;
            return;
        }
        root.innerHTML = `
            <div class="my-team__pick">
              <div>
                <span class="eyebrow">Nowość</span>
                <h2 id="my-team-title">Obserwuj swoją drużynę</h2>
                <p class="muted">${note ? esc(note) + ' ' : ''}Najbliższy mecz, miejsce w tabeli, forma i strzelcy – od razu po wejściu na stronę. Terminarz dodasz jednym kliknięciem do swojego kalendarza.</p>
              </div>
              <form class="my-team__form">
                <label><span class="eyebrow">Liga</span><select name="liga"></select></label>
                <label><span class="eyebrow">Drużyna</span><select name="druzyna" required></select></label>
                <button type="submit" class="btn btn--blue">${icon('star')} Obserwuj</button>
              </form>
            </div>`;
        const form = root.querySelector('form');
        const fill = () => {
            const r = leagues.find(x => x.lg === form.liga.value) ?? leagues[0];
            form.druzyna.replaceChildren(new Option('– wybierz –', ''), ...r.teams.map(t => new Option(t, t)));
        };
        form.liga.replaceChildren(...leagues.map(r => new Option((LN[r.lg] ?? r.lg) + ' League', r.lg)));
        form.liga.addEventListener('change', fill);
        fill();
    }

    async function team(hit, key) {
        const t = hit.table.find(x => x.name === key);
        const total = hit.table.filter(x => !x.withdrawn).length;
        const ms = hit.rows ? teamMatches(hit.rows, key) : [];
        const calc = hit.rows ? GFL.teamStatsFromMatches(hit.rows)[key] : null;
        const forma = (calc?.forma ?? []).slice(-5);
        const upcoming = ms.filter(m => !m.played && (m.when || m.deadline)).sort(byDate);
        const unplanned = ms.filter(m => !m.played && !m.when && !m.deadline);
        const last = ms.filter(m => m.played).sort((a, b) => (parseInt(b.round) || 0) - (parseInt(a.round) || 0))[0];
        const next = upcoming[0] ?? unplanned[0];
        current = { name: key, lg: hit.lg, upcoming };

        const w = t ?? calc ?? { w: 0, r: 0, p: 0, pkt: 0 };
        const profile = new URLSearchParams({ sezon: season.id, liga: hit.lg, druzyna: key });

        let nextHtml;
        if (next) {
            const opp = next.isHome ? next.away : next.home;
            const when = next.when
                ? (next.when.timed ? fmtTimed : fmtDay).format(next.when.date)
                : next.deadline ? `Termin do ustalenia · najpóźniej ${fmtShort.format(next.deadline)}` : 'Termin do ustalenia';
            nextHtml = `
                <span class="eyebrow">Najbliższy mecz · kolejka ${esc(next.round)}</span>
                ${next.rawWhen && season.live ? `<div class="mt-1">${liveBadge(next.rawWhen, next.played)}</div>` : ''}
                <div class="vs">vs ${esc(opp)}</div>
                <div class="muted">${next.isHome ? 'Gospodarz' : 'Gość'} · ${esc(when)}</div>
                ${next.place ? `<div class="mt-1">${mapLink(next.place)}</div>` : ''}`;
        } else {
            nextHtml = `
                <span class="eyebrow">Najbliższy mecz</span>
                <p class="mt-1">${season.live
                    ? 'Wszystkie mecze rozegrane – do zobaczenia w kolejnym sezonie!'
                    : `${esc(season.label)} zakończony. Najbliższy mecz pojawi się tutaj po publikacji terminarza nowego sezonu.`}</p>`;
        }
        if (last) {
            nextHtml += `<p class="note">Ostatnio: ${esc(last.home)} <b>${esc(last.gh)}:${esc(last.ga)}</b> ${esc(last.away)}</p>`;
        }

        root.innerHTML = `
            <div class="my-team__head">
              <img class="crest" src="${esc(GFL.logo(key))}" alt="" width="72" height="72">
              <div>
                <span class="eyebrow">Moja drużyna · ${esc(LN[hit.lg] ?? hit.lg)} League · ${esc(season.label)}</span>
                <h2 id="my-team-title">${esc(key)}</h2>
              </div>
              <div class="cluster actions">
                <a class="btn btn--sm btn--ghost" href="druzyny.html?${profile}">Profil drużyny ${icon('arrow')}</a>
                <button type="button" class="btn btn--sm btn--ghost" data-act="change">Zmień</button>
              </div>
            </div>
            <div class="my-team__grid">
              <div class="my-team__next">${nextHtml}</div>
              <div>
                <div class="my-team__stats">
                  ${stat('Miejsce', t?.pos ? `${t.pos}<small class="muted">/${total}</small>` : '–', 'is-blue')}
                  ${stat('Punkty', w.pkt ?? 0, 'is-gold')}
                  ${stat('W-R-P', `${w.w ?? 0}-${w.r ?? 0}-${w.p ?? 0}`)}
                </div>
                <div class="cluster mt-2" style="justify-content:space-between">
                  <span class="eyebrow">Forma</span>
                  <div class="form">${forma.length
                      ? forma.map(f => `<span class="form-badge f-${f}" title="${{ Z: 'Zwycięstwo', R: 'Remis', P: 'Porażka' }[f]}">${f}</span>`).join('')
                      : '<span class="muted">Brak meczów</span>'}</div>
                </div>
              </div>
              <div>
                <span class="eyebrow">Najlepsi strzelcy</span>
                <ul class="my-team__list" id="my-team-scorers"><li class="muted">Ładowanie…</li></ul>
              </div>
            </div>
            <div class="cluster mt-3">
              ${upcoming.length
                  ? `<button type="button" class="btn btn--primary" data-act="ics">${icon('calendar')} Dodaj ${upcoming.length} ${plural(upcoming.length, 'mecz', 'mecze', 'meczów')} do kalendarza</button>
                     <span class="note" style="margin:0">Plik .ics – działa z Google, Apple i Outlook. Po zmianie terminów pobierz go ponownie.</span>`
                  : `<span class="note" style="margin:0">${icon('calendar')} Terminarz dodasz do kalendarza, gdy pojawią się daty meczów.</span>`}
            </div>`;

        const scorers = await loadScorers(season, hit.lg, key);
        const list = root.querySelector('#my-team-scorers');
        if (!list) return;
        list.innerHTML = scorers.length
            ? scorers.slice(0, 3).map((s, i) => `<li><span>${i === 0 ? icon('crown') + ' ' : ''}<a class="player-link" href="zawodnik.html?n=${encodeURIComponent(s.name)}">${esc(s.name)}</a></span><b class="is-blue">${s.goals}</b></li>`).join('')
            : '<li class="muted">Brak zarejestrowanych strzelców.</li>';
    }

    async function draw() {
        try { all ??= await loadSeason(season); } catch (e) {
            console.error(e);
            root.innerHTML = '<p class="error">Nie udało się wczytać danych ligi.</p>';
            return;
        }
        const mine = getMyTeam();
        if (!mine) { picker(); return; }
        const hit = all.find(r => r.teams.includes(mine.name));
        if (!hit) { picker(`${mine.name} nie występuje w ${season.label}.`); return; }
        team(hit, mine.name);
    }

    root.addEventListener('submit', e => {
        e.preventDefault();
        const f = e.target;
        if (f.druzyna?.value) setMyTeam(f.druzyna.value, f.liga.value);
    });
    root.addEventListener('click', e => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'change') { clearMyTeam(); return; }
        if (b.dataset.act === 'ics' && current?.upcoming.length) {
            downloadICS(`gfl-${slug(current.name)}.ics`,
                buildICS({ team: current.name, league: current.lg, season, matches: current.upcoming }));
        }
    });
    addEventListener(EVENT, draw);
    addEventListener('storage', e => { if (e.key === KEY) draw(); });   // zmiana w innej karcie
    draw();
}
