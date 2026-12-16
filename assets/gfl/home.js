/* =====================================================================
   GFL – strona główna
   1) status sezonu + wideo w tle + zapowiedź audio
   2) odliczanie do startu (SEASON_START w config.js)
   3) aktualna kolejka + symulacja szans (gdy sezon trwa)
   4) podsumowanie ostatniej kolejki (gdy sezon trwa – rounds.js)
   5) liderzy strzelców (nazwiska prowadzą do profili zawodników)
   6) Hall of Fame z archiwum.js
   7) „Moja drużyna” (myteam.js)
   ===================================================================== */
import * as GFL from './core.js';
import { $, $$, icon, initTabs, openDialog, countUp, reduceMotion } from './ui.js';
import { renderMyTeam } from './myteam.js';
import { renderRoundSummary } from './rounds.js';

const { esc, plural, LEAGUE_NAMES: LN } = GFL;
const playerLink = name => `<a class="player-link" href="zawodnik.html?n=${encodeURIComponent(name)}">${esc(name)}</a>`;

/* ---------- TEKSTY PRZERWY MIĘDZYSEZONOWEJ (jedyne miejsce do zmiany) ---------- */
const OFFSEASON = {
    status: 'Trwają zapisy do Sezonu III • start: przełom marca i kwietnia 2027',
    date: 'Planowany start rozgrywek: przełom marca i kwietnia 2027.'
};
const HERO_VIDEO = { mp4: 'assets/video/hero.mp4' };   // poster ustawiony w gfl.css (.hero)
const AUDIO = 'assets/zapowiedz.mp3';

const LIVE = GFL.isLive();
const season = GFL.seasons()[0];

/* ---------- 1. STATUS, WIDEO, AUDIO ---------- */
$('#hero-status').textContent = LIVE ? `${season.label} w trakcie` : OFFSEASON.status;
$('#offseason-date').textContent = OFFSEASON.date;
$('#offseason-tile').hidden = LIVE;
$('#live-round').hidden = !LIVE;

(function heroVideo() {
    const hero = $('.hero');
    const saveData = navigator.connection?.saveData;
    if (!hero || saveData || reduceMotion()) return;
    const v = Object.assign(document.createElement('video'), {
        className: 'hero__video', muted: true, loop: true, playsInline: true, autoplay: true, preload: 'metadata'
    });
    v.setAttribute('aria-hidden', 'true');
    v.src = HERO_VIDEO.mp4;
    v.addEventListener('canplay', () => { v.classList.add('is-playing'); v.play().catch(() => {}); }, { once: true });
    v.addEventListener('error', () => v.remove(), { once: true });
    hero.prepend(v);
})();

(function audioButton() {
    const btn = $('#audio-btn');
    const audio = new Audio(AUDIO);
    audio.preload = 'none';
    const ui = (playing, label) => {
        btn.setAttribute('aria-pressed', String(playing));
        btn.innerHTML = `${icon(playing ? 'pause' : 'play')}<span>${label ?? (playing ? 'Pauza' : 'Odsłuchaj zapowiedź')}</span>`;
    };
    btn.addEventListener('click', () => {
        if (audio.paused) audio.play().then(() => ui(true)).catch(() => ui(false, 'Nie udało się odtworzyć'));
        else { audio.pause(); ui(false); }
    });
    audio.addEventListener('ended', () => { audio.currentTime = 0; ui(false); });
})();

/* ---------- 2. ODLICZANIE ---------- */
(function countdown() {
    const el = $('#countdown');
    if (LIVE || !el) return;
    const start = GFL.seasonStart();
    const cell = (v, l) => `<div class="cd-cell"><div class="cd-num">${v}</div><div class="cd-label">${l}</div></div>`;
    const tick = () => {
        const ms = start - Date.now();
        if (ms <= 0) { location.reload(); return; }
        const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
        el.innerHTML = cell(d, plural(d, 'dzień', 'dni', 'dni'))
            + cell(h, plural(h, 'godzina', 'godziny', 'godzin'))
            + cell(String(m).padStart(2, '0'), plural(m, 'minuta', 'minuty', 'minut'));
    };
    tick();
    setInterval(tick, 30_000);
})();

countUp($$('[data-target]'));

/* ---------- 3. AKTUALNA KOLEJKA + SYMULACJA ---------- */
const standings = {};

async function loadMatches() {
    const track = $('#matches');
    const today = new Date();
    const pad = n => String(n).padStart(2, '0');
    const todayStr = `${pad(today.getDate())}.${pad(today.getMonth() + 1)}.${today.getFullYear()}`;
    try {
        const all = await Promise.all(GFL.LEAGUES.map(async lg => ({ lg, rows: await GFL.load(season, lg, 'mecze') })));
        const cards = all.flatMap(({ lg, rows }) => {
            const name = LN[lg];
            standings[name] = GFL.teamStatsFromMatches(rows);
            return rows.slice(1).filter(c => {
                if (c.length < 6 || !c[0] || !c[1]) return false;
                const deadline = new Date(c[4]);
                if (isNaN(deadline)) return false;
                deadline.setHours(23, 59, 59);
                const diff = (deadline - today) / 864e5;
                return diff >= 0 && diff <= 14;
            }).map(c => {
                const when = c[6] || '';
                const live = when.includes(todayStr);
                return `<button type="button" class="card card--hover match-card"
                            data-league="${name}" data-a="${esc(c[0])}" data-b="${esc(c[1])}"
                            aria-label="Symulacja szans: ${esc(c[0])} kontra ${esc(c[1])}">
                    <span class="match-card__tag">${live ? '<span class="live-dot" aria-label="Dziś"></span>' : ''}${name} · KOLEJKA ${esc(c[5])}</span>
                    <span class="match-card__row"><span>${esc(c[0])}</span><span class="match-card__score">${esc(c[2]) || '–'}</span></span>
                    <span class="match-card__row"><span>${esc(c[1])}</span><span class="match-card__score">${esc(c[3]) || '–'}</span></span>
                    <span class="match-card__info">${esc(when)}${c[7] ? ' · ' + esc(c[7]) : ''}</span>
                </button>`;
            });
        });
        track.innerHTML = cards.join('') || '<p class="empty">Brak meczów w najbliższym terminie.</p>';
    } catch (e) {
        console.error(e);
        track.innerHTML = '<p class="error">Błąd ładowania terminarza.</p>';
    }
}

$$('.carousel__btn').forEach(b => b.addEventListener('click', () =>
    $('#matches').scrollBy({ left: +b.dataset.dir * 320, behavior: reduceMotion() ? 'auto' : 'smooth' })));

$('#matches').addEventListener('click', e => {
    const c = e.target.closest('.match-card');
    if (c) showPrediction(c.dataset.league, c.dataset.a, c.dataset.b);
});

function showPrediction(league, a, b) {
    const st = standings[league] ?? {};
    const pa = (st[GFL.norm(a)]?.pkt ?? 0) + 10, pb = (st[GFL.norm(b)]?.pkt ?? 0) + 10;
    const pctA = Math.round(pa / (pa + pb) * 100), pctB = 100 - pctA;
    const verdict = pctA > 60 ? `Zdecydowanym faworytem jest ${a}` : pctB > 60 ? `Zdecydowanym faworytem jest ${b}` : 'Zapowiada się niezwykle wyrównane starcie!';
    const barA = $('#pred-a'), barB = $('#pred-b');
    $('#pred-team-a').textContent = a;
    $('#pred-team-b').textContent = b;
    barA.style.width = barB.style.width = '50%';
    barA.textContent = barB.textContent = $('#pred-verdict').textContent = '';
    openDialog($('#prediction'));
    setTimeout(() => {
        barA.style.width = pctA + '%'; barB.style.width = pctB + '%';
        barA.textContent = pctA + '%'; barB.textContent = pctB + '%';
        $('#pred-verdict').textContent = verdict;
    }, reduceMotion() ? 0 : 350);
}

/* ---------- 5. STRZELCY ---------- */
async function loadScorers() {
    const box = $('#scorers');
    $('#scorers-season').textContent = season.label + (LIVE ? '' : ' • klasyfikacja końcowa');
    try {
        const rows = await GFL.load(season, null, 'strzelcy');
        const players = [];
        let league = '';
        rows.slice(1).forEach(c => {
            if (c[0] && c[0] !== '-' && c[0].toUpperCase() !== 'LIGA') league = c[0].toUpperCase();
            if (league && c[1] && c[1] !== '-' && parseInt(c[3]) > 0) players.push({ league, name: c[1], team: c[2], goals: parseInt(c[3]) });
        });
        box.innerHTML = ['ELITE', 'CHALLENGE', 'ASPIRE'].map(lg => {
            const top = players.filter(p => p.league.includes(lg)).sort((x, y) => y.goals - x.goals).slice(0, 3);
            return `<article class="card reveal">
                <h3 class="card-title text-center">${lg} League</h3>
                <div class="mt-2">
                ${top.map((p, i) => `
                    <div class="scorer${i === 0 ? ' is-leader' : ''}">
                        <div>
                            <div class="scorer__name">${i === 0 ? icon('crown', 'Lider') : ''}${playerLink(p.name)}</div>
                            <div class="scorer__team">${esc(p.team)}</div>
                        </div>
                        <div class="scorer__goals" aria-label="${p.goals} ${plural(p.goals, 'gol', 'gole', 'goli')}">${p.goals}</div>
                    </div>`).join('') || '<p class="empty">Czekamy na pierwsze bramki…</p>'}
                </div>
            </article>`;
        }).join('');
        // przycisk POD siatką (nie w niej) – inaczej siatka tworzy pustą 4. kolumnę i karty uciekają w lewo
        if (!$('#all-players')) {
            box.insertAdjacentHTML('afterend',
                `<p class="text-center mt-3" id="all-players"><a class="btn btn--ghost btn--sm" href="zawodnik.html">Wszyscy zawodnicy ${icon('arrow')}</a></p>`);
        }
    } catch (e) {
        console.error(e);
        box.innerHTML = '<p class="error">Błąd połączenia z rankingiem.</p>';
    }
}

/* ---------- 6. HALL OF FAME ---------- */
async function loadHallOfFame() {
    const root = $('#hof');
    try {
        const { GFL_HONOURS: H } = await GFL.loadArchive();
        const label = id => GFL.C.SEASONS.find(s => s.id === id)?.label ?? 'SEZON ' + id;
        const id = s => String(s).replace(/\W/g, '') || 'x';
        const tabs = H.map((h, i) => `<button type="button" role="tab" id="hof-tab-${id(h.season)}" aria-controls="hof-p-${id(h.season)}"
            aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(label(h.season))}</button>`).join('');
        const panels = H.map((h, i) => {
            const champs = Object.keys(h.champions).map(lg => `
                <article class="card card--hover honour${lg === 'elite' ? ' card--gold' : ''}">
                    <img class="crest" src="${esc(GFL.logo(h.champions[lg]))}" alt="" width="60" height="60" loading="lazy">
                    <span class="eyebrow">Mistrz ${LN[lg]}</span>
                    <span class="name">${esc(h.champions[lg])}</span>
                    <svg class="icon trophy" aria-hidden="true"><use href="#i-trophy"/></svg>
                </article>`).join('');
            const kings = h.kings.map(k => `
                <article class="card card--hover honour">
                    <span class="eyebrow">Król strzelców ${LN[k.league]}</span>
                    <span class="name">${playerLink(k.name)}</span>
                    <span class="team">${esc(k.team)}</span>
                    <span class="goals">${icon('ball')} ${k.goals} ${plural(k.goals, 'gol', 'gole', 'goli')}</span>
                </article>`).join('');
            return `<div role="tabpanel" id="hof-p-${id(h.season)}" aria-labelledby="hof-tab-${id(h.season)}" tabindex="0"${i ? ' hidden' : ''}>
                <div class="grid grid--fit grid--hof">${champs}${kings}</div></div>`;
        }).join('');
        root.innerHTML = `<div class="tabs tabs--gold" role="tablist" aria-label="Wybór sezonu">${tabs}</div>${panels}`;
        initTabs($('[role="tablist"]', root));
    } catch (e) {
        console.error(e);
        root.innerHTML = '<p class="error">Brak danych Hall of Fame.</p>';
    }
}

/* ---------- 7. MOJA DRUŻYNA ---------- */
renderMyTeam($('#my-team'), season);

if (LIVE) {
    loadMatches();
    const rs = $('#round-summary');
    if (rs) renderRoundSummary(rs, season);
}
loadScorers();
loadHallOfFame();
