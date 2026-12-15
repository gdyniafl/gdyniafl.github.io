/* =====================================================================
   GFL – AKTUALNOŚCI: kafelki z arkusza + pełna treść w oknie.
   Każdy wpis ma własny link (np. aktualnosci.html#zapisy-do-sezonu-iii),
   który można wysłać na Messengerze – otworzy się od razu właściwy news.
   ===================================================================== */
import * as GFL from './core.js';
import { $, openDialog, setSafeHTML } from './ui.js';

const { esc } = GFL;
const box = $('#news');
const dlg = $('#news-dialog');
let news = [];

const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const strip = html => html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>?/g, '').replace(/\s+/g, ' ').trim();

try {
    const rows = await GFL.fetchCSV(GFL.C.LIVE.aktualnosci);
    const seen = new Set();
    news = rows.slice(1).filter(c => c.length >= 3 && c[1]).reverse().map(([date, title, desc]) => {
        let id = slug(title) || 'news';
        while (seen.has(id)) id += '-1';
        seen.add(id);
        return { id, date, title, desc };
    });

    box.innerHTML = news.map((n, i) => {
        const short = strip(n.desc);
        return `<article class="card card--hover news-card reveal${i === 0 ? ' news-card--featured' : ''}">
            <time>${esc(n.date)}</time>
            <h2>${esc(n.title)}</h2>
            <p>${esc(short.length > (i ? 140 : 280) ? short.slice(0, i ? 140 : 280) + '…' : short)}</p>
            <a class="more" href="#${n.id}" data-id="${n.id}">Czytaj więcej →</a>
        </article>`;
    }).join('') || '<p class="empty">Brak aktualności.</p>';

    openFromHash();
} catch (e) {
    console.error(e);
    box.innerHTML = '<p class="error">Błąd połączenia z bazą danych GFL.</p>';
}

function open(id) {
    const n = news.find(x => x.id === id);
    if (!n) return;
    $('#news-date').textContent = n.date;
    $('#news-title').textContent = n.title;
    setSafeHTML($('#news-body'), n.desc);
    if (!dlg.open) openDialog(dlg);
}
function openFromHash() { if (location.hash.length > 1) open(decodeURIComponent(location.hash.slice(1))); }

box.addEventListener('click', e => {
    const a = e.target.closest('a[data-id]');
    if (!a) return;
    e.preventDefault();
    history.pushState(null, '', '#' + a.dataset.id);
    open(a.dataset.id);
});
addEventListener('popstate', () => location.hash.length > 1 ? openFromHash() : dlg.close());
dlg.addEventListener('close', () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); });

$('#news-share')?.addEventListener('click', async () => {
    const url = location.href;
    if (navigator.share) { navigator.share({ title: $('#news-title').textContent, url }).catch(() => {}); return; }
    await navigator.clipboard?.writeText(url);
    $('#news-share').textContent = 'Skopiowano link ✓';
    setTimeout(() => { $('#news-share').textContent = 'Udostępnij'; }, 2000);
});
