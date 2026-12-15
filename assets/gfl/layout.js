/* =====================================================================
   GFL – wspólny nagłówek, menu i stopka (Web Components)
   Na każdej stronie wystarczy:  <gfl-header></gfl-header> ... <gfl-footer></gfl-footer>
   Menu zmieniasz TYLKO tutaj – wszystkie podstrony zaktualizują się same.
   ===================================================================== */
import { injectSprite, icon, $ } from './ui.js';

export const NAV = [
    { href: 'aktualnosci.html', label: 'Aktualności' },
    { href: 'onas.html', label: 'O nas' },
    { href: 'druzyny.html', label: 'Drużyny' },
    {
        label: 'Rozgrywki', children: [
            { href: 'elite.html', label: 'Elite League' },
            { href: 'challenge.html', label: 'Challenge League' },
            { href: 'aspire.html', label: 'Aspire League' },
            { href: 'historia.html', label: 'Historia ligi' }
            { href: 'zawodnik.html', label: 'Zawodnicy' },
        ]
    },
    { href: 'boiska.html', label: 'Terminarz boisk' },
    { href: 'regulamin.html', label: 'Regulamin' }
];

export const SOCIAL = [
    { href: 'https://www.facebook.com/profile.php?id=61577475248674', label: 'Facebook', icon: 'facebook' },
    { href: 'https://www.instagram.com/gdyniafl/', label: 'Instagram', icon: 'instagram' },
    { href: 'https://www.tiktok.com/@gdyniafl', label: 'TikTok', icon: 'tiktok' }
];
export const EMAIL = 'gdyniafootballleague@gmail.com';

const LOGO = 'assets/images/logo-gfl.png-160x160.png';
const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
const cur = href => href === page ? ' aria-current="page"' : '';

injectSprite();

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

        const mobile = NAV.flatMap(i => i.children ?? [i])
            .map(i => `<a href="${i.href}"${cur(i.href)}>${i.label}</a>`).join('');

        this.innerHTML = `
        <a class="skip-link" href="#main">Przejdź do treści</a>
        <header class="site-header">
          <div class="container site-header__bar">
            <a class="brand" href="index.html" aria-label="Gdynia Football League – strona główna">
              <img src="${LOGO}" alt="" width="52" height="52">
              <span class="brand__name">GFL</span>
            </a>
            <nav aria-label="Główna nawigacja" class="nav-desktop">
              <ul>${desktop}</ul>
            </nav>
            <div class="site-header__actions">
              <a class="btn btn--sm btn--ghost hide-mobile" href="panel.html" target="_blank" rel="noopener">
                ${icon('lock')} Panel kapitana
              </a>
              <a class="btn btn--sm btn--primary" href="zapisy.html"${cur('zapisy.html')}>Zapisy</a>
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
            <a class="btn btn--primary btn--block" href="zapisy.html">${icon('plus')} Zapisz drużynę</a>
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
        const links = [['index.html', 'Strona główna'], ...NAV.flatMap(i => i.children ?? [i]).map(i => [i.href, i.label]), ['zapisy.html', 'Zapisy']];

        const bottom = [
            ['index.html', 'home', 'Start'],
            ['aktualnosci.html', 'news', 'Newsy'],
            ['elite.html', 'table', 'Tabele'],
            ['druzyny.html', 'team', 'Drużyny'],
            ['zapisy.html', 'plus', 'Zapisy']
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
          ${bottom.map(([h, i, l]) => `<a href="${h}"${cur(h)}${h === 'zapisy.html' ? ' class="is-cta"' : ''}>${icon(i)}<span>${l}</span></a>`).join('')}
        </nav>`;
    }
}

customElements.define('gfl-header', GflHeader);
customElements.define('gfl-footer', GflFooter);
