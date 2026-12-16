/* =====================================================================
   GFL – wspólny nagłówek, menu i stopka (Web Components) + statystyki odwiedzin
   Na każdej stronie wystarczy:  <gfl-header></gfl-header> ... <gfl-footer></gfl-footer>
   Menu zmieniasz TYLKO tutaj – wszystkie podstrony zaktualizują się same.
   ===================================================================== */
import { injectSprite, icon, $ } from './ui.js';

/* ---------- PRZYCISK GŁÓWNY (nagłówek + dolny pasek na telefonie) ----------
   true  → „Zapisy”    (zapisy do sezonu otwarte)
   false → „Terminarz” (w trakcie sezonu – najbliższe mecze wszystkich lig, boiska.html) */
const ZAPISY_OTWARTE = true;

/* ---------- STATYSTYKI ODWIEDZIN (GoatCounter – bez cookies, bez banera zgody) ----------
   1. Załóż darmowe konto na https://www.goatcounter.com (np. kod: gdyniafl).
   2. Wpisz kod poniżej, np. const GOATCOUNTER = 'gdyniafl';
   Pusty tekst = statystyki wyłączone. */
const GOATCOUNTER = '';

/* ---------- MENU GŁÓWNE (komputer) ---------- */
export const NAV = [
    { href: 'aktualnosci.html', label: 'Aktualności' },
    {
        label: 'Rozgrywki', children: [
            { href: 'elite.html', label: 'Elite League' },
            { href: 'challenge.html', label: 'Challenge League' },
            { href: 'aspire.html', label: 'Aspire League' },
            { href: 'boiska.html', label: 'Terminarz boisk' }
        ]
    },
    { href: 'druzyny.html', label: 'Drużyny' },
    { href: 'zawodnik.html', label: 'Zawodnicy' },
    { href: 'historia.html', label: 'Historia' },
    { href: 'regulamin.html', label: 'Regulamin' }
];

/* strony dostępne tylko w menu mobilnym i w stopce */
const EXTRA = [{ href: 'onas.html', label: 'O nas' }];

export const SOCIAL = [
    { href: 'https://www.facebook.com/profile.php?id=61577475248674', label: 'Facebook', icon: 'facebook' },
    { href: 'https://www.instagram.com/gdyniafl/', label: 'Instagram', icon: 'instagram' },
    { href: 'https://www.tiktok.com/@gdyniafl', label: 'TikTok', icon: 'tiktok' }
];
export const EMAIL = 'gdyniafootballleague@gmail.com';

const LOGO = 'assets/images/logo-gfl.png-160x160.png';
const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
const cur = href => href === page ? ' aria-current="page"' : '';
const LEAGUE_PAGES = ['elite.html', 'challenge.html', 'aspire.html'];

/* pełna lista stron (menu mobilne, stopka) – w kolejności menu, z rozwinięciem „Rozgrywek” */
const ALL_PAGES = [...NAV.flatMap(i => i.children ?? [i]), ...EXTRA];

/* ---------- statystyki odwiedzin ---------- */
(function analytics() {
    if (!GOATCOUNTER || !/^[a-z0-9-]+$/i.test(GOATCOUNTER)) return;
    if (/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname) || location.protocol === 'file:') return;
    const load = () => {
        const s = document.createElement('script');
        s.async = true;
        s.src = 'https://gc.zgo.at/count.js';
        s.dataset.goatcounter = `https://${GOATCOUNTER}.goatcounter.com/count`;
        document.head.append(s);
    };
    // strony wczytywane „w tle” (przyspieszanie nawigacji) liczymy dopiero, gdy ktoś je naprawdę otworzy
    if (document.prerendering) document.addEventListener('prerenderingchange', load, { once: true });
    else load();
})();

/* ---------- ikony spoza zestawu ui.js ---------- */
injectSprite();
(() => {
    const sprite = document.getElementById('gfl-sprite');
    if (sprite && !sprite.querySelector('#i-user')) {
        sprite.insertAdjacentHTML('beforeend',
            '<symbol id="i-user" viewBox="0 0 24 24"><path d="M12 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm-9 9c0-4.4 4-7 9-7s9 2.6 9 7v1H3v-1Z"/></symbol>');
    }
})();

/* ---------- dolny pasek: 5 równych kolumn także na najwęższych telefonach (320 px) ---------- */
document.head.insertAdjacentHTML('beforeend', `<style id="layout-css">
    @layer components {
        @media (width < 768px) {
            .bottom-nav { grid-template-columns: repeat(5, minmax(0, 1fr)); }
            .bottom-nav a { min-width: 0; }
            .bottom-nav a span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        }
        @media (width < 360px) { .bottom-nav a { font-size: .62rem; padding-inline: 0; } }
        /* gdy menu komputerowe jest ukryte – przyciski (Zapisy + ☰) dosunięte do prawej krawędzi */
        @media (width < 1100px) { .nav-desktop + .site-header__actions { margin-left: auto; } }
    }</style>`);

/* ---------- liga obserwowanej drużyny (zapis z „Mojej drużyny”, myteam.js) ---------- */
function myLeaguePage() {
    try {
        const lg = JSON.parse(localStorage.getItem('gfl-moja-druzyna'))?.league;
        const href = lg + '.html';
        return LEAGUE_PAGES.includes(href) ? href : 'elite.html';
    } catch { return 'elite.html'; }
}
function refreshLeagueLinks() {
    const href = myLeaguePage();
    document.querySelectorAll('[data-my-league]').forEach(a => { a.href = href; });
}
addEventListener('gfl:myteam', refreshLeagueLinks);                                       // zmiana w tej karcie
addEventListener('storage', e => { if (e.key === 'gfl-moja-druzyna') refreshLeagueLinks(); });  // w innej karcie

const CTA = ZAPISY_OTWARTE
    ? { href: 'zapisy.html', label: 'Zapisy', icon: 'plus' }
    : { href: 'boiska.html', label: 'Terminarz', icon: 'calendar' };
const ctaAttrs = `href="${CTA.href}"${cur(CTA.href)}`;

/* ================= NAGŁÓWEK ================= */
class GflHeader extends HTMLElement {
    connectedCallback() {
        if (this.dataset.ready) return;
        this.dataset.ready = '1';

        const desktop = NAV.map(item => item.children
            ? `<li>
                 <button type="button" class="nav-link nav-drop" popovertarget="nav-more"
                         ${item.children.some(c => c.href === page) ? 'data-active' : ''}>
                   ${item.label} ${icon('down')}
                 </button>
                 <div id="nav-more" class="nav-pop" popover>
                   ${item.children.map(c => `<a href="${c.href}"${cur(c.href)}>${c.label}</a>`).join('')}
                 </div>
               </li>`
            : `<li><a class="nav-link" href="${item.href}"${cur(item.href)}>${item.label}</a></li>`).join('');

        const mobile = ALL_PAGES.map(i => `<a href="${i.href}"${cur(i.href)}>${i.label}</a>`).join('');

        this.innerHTML = `
        <a class="skip-link" href="#main">Przejdź do treści</a>
        <header class="site-header">
          <div class="container site-header__bar">
            <a class="brand" href="index.html" aria-label="Gdynia Football League – strona główna">
              <img src="${LOGO}" alt="" width="52" height="52">
            </a>
            <nav aria-label="Główna nawigacja" class="nav-desktop">
              <ul>${desktop}</ul>
            </nav>
            <div class="site-header__actions">
              <a class="btn btn--sm btn--ghost hide-mobile" href="panel.html" target="_blank" rel="noopener">
                ${icon('lock')} Panel kapitana
              </a>
              <a class="btn btn--sm btn--primary" ${ctaAttrs}>${CTA.label}</a>
              <button type="button" class="icon-btn nav-toggle" popovertarget="nav-mobile" aria-label="Otwórz menu">
                ${icon('menu')}
              </button>
            </div>
          </div>
        </header>
        <div id="nav-mobile" class="nav-sheet" popover>
          <div class="nav-sheet__head">
            <img src="${LOGO}" alt="" width="44" height="44">
            <button type="button" class="icon-btn" popovertarget="nav-mobile" popovertargetaction="hide" aria-label="Zamknij menu">
              ${icon('close')}
            </button>
          </div>
          <nav aria-label="Menu mobilne">
            <a href="index.html"${cur('index.html')}>Strona główna</a>
            ${mobile}
          </nav>
          <div class="nav-sheet__foot">
            ${ZAPISY_OTWARTE ? `<a class="btn btn--primary btn--block" href="zapisy.html">${icon('plus')} Zapisz drużynę</a>` : ''}
            <a class="btn btn--ghost btn--block" href="panel.html" target="_blank" rel="noopener">${icon('lock')} Panel kapitana</a>
          </div>
        </div>`;

        this.#positionDropdown();
    }

    /* Rozwijane „Rozgrywki”: CSS Anchor Positioning, a w starszych przeglądarkach – pozycja liczona w JS */
    #positionDropdown() {
        if (CSS.supports('position-area', 'bottom')) return;
        const pop = $('#nav-more', this), btn = $('.nav-drop', this);
        pop?.addEventListener('beforetoggle', e => {
            if (e.newState !== 'open') return;
            const r = btn.getBoundingClientRect();
            Object.assign(pop.style, { position: 'fixed', inset: 'auto', margin: '0', top: r.bottom + 8 + 'px', left: r.left + 'px' });
        });
    }
}

/* ================= STOPKA + DOLNY PASEK (telefon) ================= */
class GflFooter extends HTMLElement {
    connectedCallback() {
        if (this.dataset.ready) return;
        this.dataset.ready = '1';
        const year = new Date().getFullYear();
        const links = [['index.html', 'Strona główna'], ...ALL_PAGES.map(i => [i.href, i.label]), ['zapisy.html', 'Zapisy']];

        /* dolny pasek: [href, ikona, podpis, aktywny?, link do ligi obserwowanej drużyny?] */
        const bottom = [
            ['index.html', 'home', 'Start', page === 'index.html', false],
            [myLeaguePage(), 'table', 'Tabele', LEAGUE_PAGES.includes(page), true],
            ['druzyny.html', 'team', 'Drużyny', page === 'druzyny.html', false],
            ['zawodnik.html', 'user', 'Zawodnicy', page === 'zawodnik.html', false]
        ];

        this.innerHTML = `
        <footer class="site-footer">
          <div class="container site-footer__grid">
            <section>
              <h2 class="footer-title">Gdynia Football League</h2>
              <p>Największa amatorska liga piłkarska w Gdyni. Tworzymy przestrzeń dla pasjonatów futbolu, łącząc sportową rywalizację z profesjonalną oprawą medialną.</p>
              <p class="muted with-icon">${icon('pin')} Gdynia, Polska</p>
              <a class="btn btn--sm btn--coffee" href="https://buycoffee.to/gfl" target="_blank" rel="noopener">${icon('coffee')} Postaw nam kawę</a>
            </section>
            <nav aria-label="Na skróty">
              <h2 class="footer-title">Na skróty</h2>
              <ul class="footer-links">${links.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join('')}</ul>
            </nav>
            <section>
              <h2 class="footer-title">Śledź nas</h2>
              <ul class="social">
                ${SOCIAL.map(s => `<li><a href="${s.href}" target="_blank" rel="noopener">${icon(s.icon)} ${s.label}</a></li>`).join('')}
              </ul>
              <a class="btn btn--ghost btn--block" href="mailto:${EMAIL}">${icon('mail')} Współpraca / kontakt</a>
            </section>
          </div>
          <p class="copyright container">© ${year} Gdynia Football League. Wszystkie prawa zastrzeżone. · Design &amp; Code: Ezi</p>
        </footer>
        <nav class="bottom-nav" aria-label="Szybka nawigacja">
          ${bottom.map(([h, i, l, on, my]) =>
              `<a href="${h}"${on ? ' aria-current="page"' : ''}${my ? ' data-my-league' : ''}>${icon(i)}<span>${l}</span></a>`).join('')}
          <a class="is-cta" ${ctaAttrs}>${icon(CTA.icon)}<span>${CTA.label}</span></a>
        </nav>`;
    }
}

customElements.define('gfl-header', GflHeader);
customElements.define('gfl-footer', GflFooter);
