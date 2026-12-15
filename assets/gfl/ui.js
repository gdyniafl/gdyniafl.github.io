/* =====================================================================
   GFL – wspólne elementy interfejsu (ikony, zakładki, okna, animacje)
   ===================================================================== */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- IKONY SVG (jeden zestaw dla całej strony) ---------- */
const ICONS = {
    trophy: '<path d="M7 2h10v2h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 14.9V18h3v2H8v-2h3v-3.1A5 5 0 0 1 7.6 12 5 5 0 0 1 3 7V4h4V2Zm0 4H5v1a3 3 0 0 0 2 2.8V6Zm10 0v3.8A3 3 0 0 0 19 7V6h-2Z"/>',
    crown: '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5L3 7Zm2 13h14v2H5v-2Z"/>',
    ball: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 3.2 2.9 2.1-1.1 3.4h-3.6L9.1 7.3 12 5.2ZM5.1 9.6l2.6-.8 1.1 3.4-2.1 2.9-2-.3a7.9 7.9 0 0 1 .4-5.2Zm3.3 9.2.6-2.6h3.6l.8 2.7a8 8 0 0 1-5-.1Zm7.1-.4-.9-2.8 2.1-2.9 2.6.4a8 8 0 0 1-3.8 5.3ZM16 12.2l1.1-3.4 2.6.8a8 8 0 0 1 .3 3l-1.9-.3L16 12.2Z"/>',
    lock: '<path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z"/>',
    play: '<path d="M8 5v14l11-7L8 5Z"/>',
    pause: '<path d="M6 5h4v14H6V5Zm8 0h4v14h-4V5Z"/>',
    pin: '<path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/>',
    chart: '<path d="M4 20V10h3v10H4Zm6.5 0V4h3v16h-3ZM17 20v-7h3v7h-3Z"/>',
    news: '<path d="M4 4h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2V4Zm3 3v4h7V7H7Zm0 6v2h7v-2H7Zm12-6h2v11a2 2 0 0 1-2 2V7Z"/>',
    table: '<path d="M3 4h18v16H3V4Zm2 4v3h4V8H5Zm6 0v3h8V8h-8Zm-6 5v5h4v-5H5Zm6 0v5h8v-5h-8Z"/>',
    team: '<path d="M9 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm8 0a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM1 20c0-3.3 3.6-6 8-6s8 2.7 8 6v1H1v-1Zm17 1v-1c0-1.9-.8-3.6-2.1-4.9 3.6.2 6.1 2.3 6.1 4.9v1h-4Z"/>',
    plus: '<path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4Z"/>',
    calendar: '<path d="M7 2h2v2h6V2h2v2h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3V2Zm12 8H5v9h14v-9Z"/>',
    home: '<path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3L12 3Z"/>',
    mail: '<path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm9 7.2L4.4 7H4v.6l8 5.5 8-5.5V7h-.4L12 12.2Z"/>',
    coffee: '<path d="M4 8h13v5a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V8Zm13 1h1.5a2.5 2.5 0 0 1 0 5H17v-2h1.5a.5.5 0 0 0 0-1H17V9ZM7 2h2v4H7V2Zm4 1h2v3h-2V3ZM3 20h16v2H3v-2Z"/>',
    facebook: '<path d="M14 8V6.5c0-.8.2-1.3 1.4-1.3H17V2.1A21 21 0 0 0 14.6 2C12.2 2 10.6 3.4 10.6 6v2H8v3.4h2.6V22H14V11.4h2.7l.4-3.4H14Z"/>',
    instagram: '<path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM17.3 5.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z"/>',
    tiktok: '<path d="M16.6 2c.4 2.6 2 4.2 4.4 4.4v3.4a8 8 0 0 1-4.3-1.4v6.4A6.8 6.8 0 1 1 9.9 8v3.5a3.4 3.4 0 1 0 3.3 3.4V2h3.4Z"/>',
    menu: '<path d="M3 6h18v2H3V6Zm0 5h18v2H3v-2Zm0 5h18v2H3v-2Z"/>',
    close: '<path d="m6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4 6.4 5Z"/>',
    arrow: '<path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" stroke-width="2.2"/>',
    right: '<path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4"/>',
    left: '<path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.4"/>',
    down: '<path d="m5 9 7 7 7-7" fill="none" stroke="currentColor" stroke-width="2.4"/>',
    flag: '<path d="M5 2h2v1h12l-2.5 5L19 13H7v9H5V2Z"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z"/>'
};

export function injectSprite() {
    if (document.getElementById('gfl-sprite')) return;
    const symbols = Object.entries(ICONS)
        .map(([id, d]) => `<symbol id="i-${id}" viewBox="0 0 24 24">${d}</symbol>`).join('');
    document.body.insertAdjacentHTML('afterbegin',
        `<svg id="gfl-sprite" xmlns="http://www.w3.org/2000/svg" hidden aria-hidden="true">${symbols}</svg>`);
}

/* icon('trophy') -> <svg> ; label = tekst dla czytników ekranu (opcjonalnie) */
export const icon = (id, label) => label
    ? `<svg class="icon" role="img" aria-label="${label}"><use href="#i-${id}"/></svg>`
    : `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;

/* ---------- PŁYNNE PRZEJŚCIA (View Transitions API) ---------- */
export function transition(update) {
    if (!document.startViewTransition || reduceMotion()) { update(); return; }
    document.startViewTransition(update);
}

/* ---------- ZAKŁADKI (WAI-ARIA tabs, strzałki/Home/End) ----------
   Struktura: [role=tablist] > button[role=tab][aria-controls=ID] + panele [role=tabpanel] */
export function initTabs(tablist, { onChange } = {}) {
    const tabs = $$('[role="tab"]', tablist);
    const select = (tab, focus = false) => transition(() => {
        tabs.forEach(t => {
            const on = t === tab;
            t.setAttribute('aria-selected', String(on));
            t.tabIndex = on ? 0 : -1;
            const panel = document.getElementById(t.getAttribute('aria-controls'));
            if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
        onChange?.(tab);
    });
    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(tab));
        tab.addEventListener('keydown', e => {
            const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
            if (next === undefined) return;
            e.preventDefault();
            select(tabs[(next + tabs.length) % tabs.length], true);
        });
    });
    return { select };
}

/* ---------- OKNA (natywny <dialog>) ---------- */
export function openDialog(dlg) {
    if (!dlg.dataset.ready) {
        dlg.dataset.ready = '1';
        // klik w tło zamyka okno (dla przeglądarek bez closedby="any")
        dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
        dlg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dlg.close()));
    }
    dlg.showModal();
}

/* ---------- BEZPIECZNY HTML z arkusza (aktualności) ----------
   Używa natywnego Sanitizer API, a gdy go brak – prostej listy dozwolonych znaczników. */
const ALLOWED = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'BR', 'P', 'UL', 'OL', 'LI', 'A', 'SPAN', 'H3', 'H4', 'IMG']);
export function setSafeHTML(el, html) {
    if (typeof el.setHTML === 'function') { el.setHTML(html); return; }
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const walk = node => [...node.children].forEach(ch => {
        if (!ALLOWED.has(ch.tagName)) { ch.replaceWith(...ch.childNodes); walk(node); return; }
        [...ch.attributes].forEach(a => {
            const ok = (ch.tagName === 'A' && a.name === 'href' && /^(https?:|mailto:|\/|[\w-]+\.html)/i.test(a.value))
                || (ch.tagName === 'IMG' && ['src', 'alt'].includes(a.name) && !/^javascript:/i.test(a.value));
            if (!ok) ch.removeAttribute(a.name);
        });
        if (ch.tagName === 'A') { ch.target = '_blank'; ch.rel = 'noopener'; }
        walk(ch);
    });
    walk(doc.body.firstChild);
    el.replaceChildren(...doc.body.firstChild.childNodes);
}

/* ---------- Herb, którego brakuje na serwerze -> ukryj (bez onerror w HTML) ---------- */
document.addEventListener('error', e => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.classList.contains('crest')) img.style.visibility = 'hidden';
}, true);

/* ---------- Licznik od 0 do wartości (gdy widoczny) ---------- */
export function countUp(els) {
    if (reduceMotion() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target: el }) => {
        if (!isIntersecting) return;
        io.unobserve(el);
        const end = +el.dataset.target, suffix = el.dataset.suffix ?? '', t0 = performance.now();
        const step = now => {
            const p = Math.min((now - t0) / 1200, 1);
            el.textContent = Math.round(end * (1 - (1 - p) ** 3)) + (p === 1 ? suffix : '');
            if (p < 1) requestAnimationFrame(step);
        };
        el.textContent = '0';
        requestAnimationFrame(step);
    }), { threshold: 0.5 });
    els.forEach(el => io.observe(el));
}
