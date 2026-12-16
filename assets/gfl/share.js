/* =====================================================================
   GFL – GRAFIKI DO UDOSTĘPNIANIA (Instagram Story 1080×1920)
   - sharePlayer(dane)  → grafika z profilu zawodnika
   - shareTeam(dane)    → grafika z profilu drużyny
   - shareRound(dane)   → podsumowanie kolejki (strona główna)
   Grafika rysowana w przeglądarce (canvas) – bez serwera.
   Okno z podglądem: „Udostępnij” (telefon → Instagram, Messenger…)
   albo „Pobierz PNG” (komputer).
   Pliki graficzne: assets/images/share-bg.jpg, share-logo.png, share-mark.png
   ===================================================================== */
import { $, openDialog } from './ui.js';
import * as GFL from './core.js';

const W = 1080, H = 1920, PAD = 80;
const FOOTER_TOP = H - 250;   // treść musi kończyć się nad stopką
const COL = {
    blue: '#44b1ff', gold: '#ffd700', yellow: '#ffc107', green: '#2fbf71', red: '#ff5c6c',
    text: '#f3f4f6', muted: '#9aa0aa', surface: 'rgba(13,14,16,.86)', line: 'rgba(255,255,255,.13)'
};
const DISPLAY = '"Bebas Neue", "Arial Narrow", Impact, sans-serif';
const BODY = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const ASSETS = {
    bg: 'assets/images/share-bg.jpg',
    mark: 'assets/images/share-mark.png'
};

/* ikona do przycisku „Grafika na Story” */
export const IMG_ICON = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm1 2v9.6l4-4 4 4 2.5-2.5L19 16.6V6H5Zm10.5 1.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"/></svg>';

/* ======================= POMOCNICZE ======================= */
const up = s => String(s ?? '').toLocaleUpperCase('pl-PL');
const font = (size, weight = 400, fam = DISPLAY) => `${weight} ${Math.round(size)}px ${fam}`;
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'gfl';

const imgCache = new Map();
function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (!imgCache.has(src)) {
        imgCache.set(src, new Promise(res => {
            const i = new Image();
            // obrazki z innej domeny wymagają CORS, inaczej canvas nie da się zapisać
            if (/^https?:/i.test(src) && !src.startsWith(location.origin)) i.crossOrigin = 'anonymous';
            i.onload = () => res(i);
            i.onerror = () => res(null);
            i.src = src;
        }));
    }
    return imgCache.get(src);
}

function spacing(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; }

function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function box(ctx, x, y, w, h, r, fill, stroke) {
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); }
}

function text(ctx, str, x, y, { size, weight = 400, fam = DISPLAY, color = COL.text, align = 'center', ls = 0, glow } = {}) {
    ctx.save();
    ctx.font = font(size, weight, fam);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    spacing(ctx, ls);
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 60; }
    ctx.fillText(str, x, y);
    ctx.restore();
}

/* największy rozmiar czcionki, przy którym tekst mieści się w maxW */
function fit(ctx, str, maxW, size, min, weight = 400, fam = DISPLAY) {
    for (; size > min; size -= 4) {
        ctx.font = font(size, weight, fam);
        if (ctx.measureText(str).width <= maxW) return size;
    }
    return min;
}

/* przycina tekst z „…”, gdy jest za długi */
function clip(ctx, str, maxW, f) {
    ctx.font = f;
    if (ctx.measureText(str).width <= maxW) return str;
    while (str.length > 1 && ctx.measureText(str + '…').width > maxW) str = str.slice(0, -1);
    return str.trimEnd() + '…';
}

function cover(ctx, img, x, y, w, h) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih), iw, ih);   // dół zdjęcia (murawa) zawsze widoczny
}

function contain(ctx, img, cx, cy, size) {
    const s = Math.min(size / img.naturalWidth, size / img.naturalHeight);
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

const initials = s => up(s).split(/\s+/).filter(w => /[A-ZĄĆĘŁŃÓŚŹŻ0-9]/.test(w[0] ?? '')).slice(0, 2).map(w => w[0]).join('') || 'GFL';

/* ======================= ELEMENTY GRAFIKI ======================= */
function base(ctx, a, right) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (a.bg) cover(ctx, a.bg, 0, 0, W, H);

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,.9)');
    g.addColorStop(.4, 'rgba(0,0,0,.66)');
    g.addColorStop(.75, 'rgba(0,0,0,.58)');
    g.addColorStop(1, 'rgba(0,0,0,.94)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const r = ctx.createRadialGradient(W / 2, 640, 0, W / 2, 640, 720);
    r.addColorStop(0, 'rgba(68,177,255,.26)');
    r.addColorStop(1, 'rgba(68,177,255,0)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, W, H);

    /* nagłówek: znak GFL + nazwa ligi */
    let x = PAD;
    if (a.mark) {
        const h = 92, w = a.mark.naturalWidth * h / a.mark.naturalHeight;
        ctx.drawImage(a.mark, x, 74, w, h);
        x += w + 26;
    }
    text(ctx, 'GDYNIA FOOTBALL LEAGUE', x, 140, { size: 46, align: 'left', ls: 3 });
    if (right) text(ctx, up(right), W - PAD, 140, { size: 46, color: COL.blue, align: 'right', ls: 2 });

    /* stopka: adres strony */
    ctx.save();
    ctx.font = font(64);
    spacing(ctx, 3);
    const tw = ctx.measureText('GDYNIAFL.PL').width;
    ctx.restore();
    const pw = tw + 120, ph = 106, px = (W - pw) / 2, py = H - 220;
    ctx.save();
    ctx.shadowColor = 'rgba(255,193,7,.55)';
    ctx.shadowBlur = 50;
    box(ctx, px, py, pw, ph, ph / 2, COL.yellow);
    ctx.restore();
    text(ctx, 'GDYNIAFL.PL', W / 2, py + 77, { size: 64, color: '#000', ls: 3 });
    text(ctx, '@GDYNIAFL  ·  LINK W BIO', W / 2, H - 56, { size: 28, weight: 700, fam: BODY, color: COL.muted, ls: 4 });
}

function crest(ctx, img, cx, cy, r, name) {
    ctx.save();
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.7);
    g.addColorStop(0, 'rgba(68,177,255,.32)');
    g.addColorStop(1, 'rgba(68,177,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r * 1.7, cy - r * 1.7, r * 3.4, r * 3.4);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(13,14,16,.92)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(68,177,255,.6)';
    ctx.stroke();
    ctx.restore();
    if (img) contain(ctx, img, cx, cy, r * 1.42);
    else text(ctx, initials(name), cx, cy + r * 0.32, { size: r * 0.9 });
}

/* nazwisko / nazwa drużyny – jedna linia, a gdy za długie: dwie */
function bigName(ctx, name, y) {
    const t = up(name), maxW = W - 2 * PAD;
    let s = fit(ctx, t, maxW, 150, 100);
    ctx.font = font(s);
    if (ctx.measureText(t).width <= maxW) {
        text(ctx, t, W / 2, y + s * 0.8, { size: s });
        return y + s * 0.95;
    }
    const words = t.split(' ');
    const mid = Math.max(1, Math.ceil(words.length / 2));
    const l1 = words.slice(0, mid).join(' '), l2 = words.slice(mid).join(' ');
    s = Math.min(fit(ctx, l1, maxW, 124, 64), l2 ? fit(ctx, l2, maxW, 124, 64) : 124);
    text(ctx, clip(ctx, l1, maxW, font(s)), W / 2, y + s * 0.8, { size: s });
    if (l2) text(ctx, clip(ctx, l2, maxW, font(s)), W / 2, y + s * 1.72, { size: s });
    return y + s * (l2 ? 1.86 : 0.95);
}

/* duża liczba z podpisem (gole / miejsce) */
function hero(ctx, value, label, y, color = COL.blue) {
    const s = fit(ctx, String(value), W - 2 * PAD, 300, 160);
    text(ctx, String(value), W / 2, y + 250, { size: s, color, glow: color === COL.blue ? 'rgba(68,177,255,.7)' : 'rgba(255,215,0,.55)' });
    text(ctx, up(label), W / 2, y + 306, { size: 30, weight: 700, fam: BODY, color: COL.muted, ls: 6 });
    return y + 346;
}

function stats(ctx, items, y, h = 160) {
    const gap = 24, w = (W - 2 * PAD - gap * (items.length - 1)) / items.length;
    items.forEach((it, i) => {
        const x = PAD + i * (w + gap);
        box(ctx, x, y, w, h, 28, COL.surface, COL.line);
        text(ctx, up(it.label), x + w / 2, y + 48, { size: 23, weight: 700, fam: BODY, color: COL.muted, ls: 3 });
        const v = String(it.value);
        const vs = fit(ctx, v, w - 36, 92, 40);
        text(ctx, v, x + w / 2, y + h - 30, { size: vs, color: it.color || COL.text });
    });
    return y + h;
}

function pills(ctx, list, y, maxRows = 2) {
    if (!list.length) return y;
    const h = 64, gap = 16, fs = 27, f = font(fs, 700, BODY);
    ctx.font = f;
    const rows = [[]];
    let rw = 0;
    for (const p of list) {
        const t = clip(ctx, p.text, W - 2 * PAD - 56, f);
        const w = ctx.measureText(t).width + 56;
        if (rw + w > W - 2 * PAD && rows.at(-1).length) {
            if (rows.length === maxRows) break;
            rows.push([]);
            rw = 0;
        }
        rows.at(-1).push({ ...p, t, w });
        rw += w + gap;
    }
    rows.forEach((row, ri) => {
        const total = row.reduce((a, p) => a + p.w, 0) + gap * (row.length - 1);
        let x = (W - total) / 2;
        const yy = y + ri * (h + gap);
        row.forEach(p => {
            const c = { gold: COL.gold, blue: COL.blue, green: COL.green }[p.cls] || COL.text;
            box(ctx, x, yy, p.w, h, h / 2, 'rgba(13,14,16,.88)', p.cls ? c + '88' : COL.line);
            text(ctx, p.t, x + p.w / 2, yy + 42, { size: fs, weight: 700, fam: BODY, color: c });
            x += p.w + gap;
        });
    });
    return y + rows.length * (h + gap) - gap;
}

function formRow(ctx, forma, y) {
    text(ctx, 'FORMA', W / 2, y + 26, { size: 24, weight: 700, fam: BODY, color: COL.muted, ls: 6 });
    const r = 36, gap = 20, n = forma.length;
    const total = n * 2 * r + (n - 1) * gap;
    let x = (W - total) / 2 + r;
    const cy = y + 86;
    forma.forEach(f => {
        ctx.beginPath();
        ctx.arc(x, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = { Z: COL.green, R: COL.yellow, P: COL.red }[f] || COL.muted;
        ctx.fill();
        text(ctx, f, x, cy + 13, { size: 36, weight: 800, fam: BODY, color: f === 'R' ? '#000' : '#fff' });
        x += 2 * r + gap;
    });
    return cy + r;
}

/* karta z listą (sezony / strzelcy) – tyle wierszy, ile się zmieści nad stopką */
function listCard(ctx, title, rows, y) {
    const rh = 70, head = 78;
    const n = Math.max(0, Math.min(rows.length, Math.floor((FOOTER_TOP - y - head - 16) / rh)));
    if (!n) return y;
    const h = head + n * rh + 14;
    box(ctx, PAD, y, W - 2 * PAD, h, 32, COL.surface, COL.line);
    text(ctx, up(title), PAD + 36, y + 56, { size: 40, color: COL.blue, align: 'left', ls: 1 });
    rows.slice(0, n).forEach((r, i) => {
        const yy = y + head + i * rh;
        ctx.fillStyle = COL.line;
        ctx.fillRect(PAD + 30, yy, W - 2 * PAD - 60, 2);
        const leftMax = r.mid ? W / 2 + 10 - PAD - 36 : W - 2 * PAD - 220;
        const lf = font(30, 600, BODY);
        text(ctx, clip(ctx, r.left, leftMax, lf), PAD + 36, yy + 47, { size: 30, weight: 600, fam: BODY, align: 'left', color: r.color || COL.text });
        if (r.mid) text(ctx, r.mid, W / 2 + 140, yy + 47, { size: 26, weight: 700, fam: BODY, color: COL.muted, ls: 2 });
        text(ctx, r.right, W - PAD - 36, yy + 52, { size: 54, color: r.color || COL.yellow, align: 'right' });
    });
    return y + h;
}

/* ======================= SZABLONY ======================= */
export function drawPlayer(ctx, a, p) {
    base(ctx, a, 'Profil zawodnika');
    crest(ctx, a.crest, W / 2, 340, 118, p.team);
    text(ctx, up(p.team), W / 2, 530, { size: 30, weight: 700, fam: BODY, color: COL.muted, ls: 5 });
    let y = bigName(ctx, p.name, 560);
    y = hero(ctx, p.total, GFL.plural(p.total, 'gol', 'gole', 'goli') + ' w GFL', y - 8);
    const best = Math.max(0, ...p.seasons.map(s => s.goals));
    y = stats(ctx, [
        { label: 'Sezony', value: p.seasons.length },
        { label: 'Korony', value: p.crowns, color: p.crowns ? COL.yellow : COL.text },
        { label: 'Rekord sezonu', value: best, color: COL.blue }
    ], y) + 32;
    if (p.badges.length) y = pills(ctx, p.badges, y) + 32;
    listCard(ctx, 'Sezon po sezonie', p.seasons.map(s => ({
        left: up(s.label), mid: up(s.league), right: String(s.goals),
        color: s.rank === 1 ? COL.gold : undefined
    })), y);
}

export function drawTeam(ctx, a, t) {
    const d = t.d;
    base(ctx, a, t.season);
    crest(ctx, a.crest, W / 2, 350, 132, t.name);
    text(ctx, up(t.league + ' League'), W / 2, 556, { size: 30, weight: 700, fam: BODY, color: COL.muted, ls: 5 });
    let y = bigName(ctx, t.name, 586);
    y = d.pos
        ? hero(ctx, d.pos, 'Miejsce w tabeli', y - 8, d.pos === 1 ? COL.gold : COL.blue)
        : hero(ctx, d.pkt ?? 0, 'Punkty', y - 8);
    const goals = d.gz === null
        ? (d.bil > 0 ? '+' : '') + (d.bil ?? 0)
        : `${d.gz ?? 0}:${d.gs ?? '–'}`;
    y = stats(ctx, [
        { label: 'Punkty', value: d.pkt ?? 0, color: COL.yellow },
        { label: 'W-R-P', value: `${d.w ?? 0}-${d.r ?? 0}-${d.p ?? 0}` },
        { label: d.gz === null ? 'Bilans' : 'Bramki', value: goals }
    ], y) + 32;
    if (d.forma?.length) y = formRow(ctx, d.forma.slice(-5), y) + 32;
    const scorers = (d.scorers ?? []).slice().sort((x, z) => z.goals - x.goals);
    listCard(ctx, 'Najlepsi strzelcy', scorers.map((s, i) => ({
        left: s.name, right: String(s.goals), color: i === 0 ? COL.gold : undefined
    })), y);
}

/* podsumowanie kolejki: s = wynik buildRoundSummary() z rounds.js + season */
export function drawRound(ctx, a, s) {
    base(ctx, a, s.season);
    text(ctx, 'PODSUMOWANIE', W / 2, 290, { size: 36, weight: 700, fam: BODY, color: COL.muted, ls: 10 });
    text(ctx, up(s.label), W / 2, 430, { size: fit(ctx, up(s.label), W - 2 * PAD, 170, 100), glow: 'rgba(68,177,255,.6)' });
    let y = stats(ctx, [
        { label: 'Mecze', value: s.matches },
        { label: 'Gole', value: s.goals, color: COL.blue },
        { label: 'Hat-tricki', value: s.hatTricks.length, color: s.hatTricks.length ? COL.yellow : COL.text }
    ], 480, 150) + 28;

    /* strzelec kolejki */
    const top = s.top[0];
    if (top) {
        const h = 170;
        box(ctx, PAD, y, W - 2 * PAD, h, 30, 'rgba(255,215,0,.07)', 'rgba(255,215,0,.45)');
        text(ctx, 'STRZELEC KOLEJKI', PAD + 36, y + 50, { size: 24, weight: 700, fam: BODY, color: COL.gold, align: 'left', ls: 4 });
        const names = s.top.map(p => up(p.name)).join(' / ');
        const ns = fit(ctx, names, W - 2 * PAD - 290, 66, 40);
        text(ctx, clip(ctx, names, W - 2 * PAD - 290, font(ns)), PAD + 36, y + 112, { size: ns, align: 'left' });
        if (s.top.length === 1) text(ctx, clip(ctx, up(top.team), W - 2 * PAD - 290, font(24, 700, BODY)), PAD + 36, y + 148, { size: 24, weight: 700, fam: BODY, color: COL.muted, align: 'left', ls: 2 });
        text(ctx, String(top.goals), W - PAD - 110, y + 128, { size: 130, color: COL.gold, glow: 'rgba(255,215,0,.5)' });
        text(ctx, up(GFL.plural(top.goals, 'gol', 'gole', 'goli')), W - PAD - 110, y + 156, { size: 22, weight: 700, fam: BODY, color: COL.muted, ls: 3 });
        y += h + 28;
    }

    /* wyniki – tyle, ile zmieści się nad stopką */
    const rh = 58, lh = 58, half = W / 2, nameW = half - PAD - 96;
    for (const b of s.blocks) {
        if (y + lh + rh > FOOTER_TOP) break;
        text(ctx, `${up(b.lg)} LEAGUE · KOLEJKA ${b.round}`, half, y + 40, { size: 38, color: COL.blue, ls: 2 });
        y += lh;
        for (const m of b.matches) {
            if (y + rh > FOOTER_TOP) break;
            box(ctx, PAD, y + 4, W - 2 * PAD, rh - 8, 16, 'rgba(13,14,16,.82)', COL.line);
            const f = font(28, 700, BODY);
            const hw = m.gh > m.ga, aw = m.ga > m.gh;
            text(ctx, clip(ctx, up(m.home), nameW, f), half - 84, y + 39, { size: 28, weight: 700, fam: BODY, align: 'right', color: hw ? COL.text : COL.muted });
            text(ctx, `${m.gh}:${m.ga}`, half, y + 42, { size: 44, color: COL.yellow });
            text(ctx, clip(ctx, up(m.away), nameW, f), half + 84, y + 39, { size: 28, weight: 700, fam: BODY, align: 'left', color: aw ? COL.text : COL.muted });
            y += rh;
        }
        y += 14;
    }
}

/* ======================= OKNO Z PODGLĄDEM ======================= */
let dlg = null, current = null;

function ensureDialog() {
    if (dlg) return dlg;
    if (!document.getElementById('share-css')) {
        document.head.insertAdjacentHTML('beforeend', `<style id="share-css">
            .share-preview { display: grid; place-items: center; min-height: 220px; }
            .share-preview img { width: auto; max-width: 100%; max-height: min(62dvh, 640px); border-radius: 18px;
                border: 1px solid var(--line); box-shadow: 0 20px 60px -20px #000; }
        </style>`);
    }
    document.body.insertAdjacentHTML('beforeend', `
        <dialog class="dialog dialog--sm" id="share-dialog" aria-labelledby="share-title" closedby="any">
          <div class="dialog__head">
            <h2 id="share-title">Grafika na Story</h2>
            <button type="button" class="icon-btn" data-close aria-label="Zamknij"><svg class="icon" aria-hidden="true"><use href="#i-close"/></svg></button>
          </div>
          <div class="dialog__body">
            <div class="share-preview" aria-live="polite"></div>
            <div class="cluster center mt-3" data-actions hidden>
              <button type="button" class="btn btn--primary" data-act="share">Udostępnij</button>
              <button type="button" class="btn btn--ghost" data-act="download">Pobierz PNG</button>
            </div>
            <p class="note text-center">Format 1080×1920 – gotowy na Instagram Story. Oznacz nas: @gdyniafl</p>
          </div>
        </dialog>`);
    dlg = document.getElementById('share-dialog');

    dlg.addEventListener('click', async e => {
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (!act || !current) return;
        if (act === 'download') { download(); return; }
        try {
            await navigator.share({ files: [current.file], title: current.title });
        } catch (err) {
            if (err?.name !== 'AbortError') download();   // anulowanie przez użytkownika to nie błąd
        }
    });
    dlg.addEventListener('close', () => {
        if (current?.url) URL.revokeObjectURL(current.url);
        current = null;
    });
    return dlg;
}

function download() {
    const a = Object.assign(document.createElement('a'), { href: current.url, download: current.file.name });
    document.body.append(a);
    a.click();
    a.remove();
}

async function openShare({ filename, title, images = {}, draw }) {
    const d = ensureDialog();
    const preview = $('.share-preview', d), actions = $('[data-actions]', d);
    preview.innerHTML = '<p class="loading">Tworzenie grafiki</p>';
    actions.hidden = true;
    openDialog(d);

    try {
        await Promise.all([
            document.fonts?.load(font(100)),
            document.fonts?.load(font(30, 700, BODY))
        ].filter(Boolean)).catch(() => { });

        const all = { ...ASSETS, ...images };
        const keys = Object.keys(all);
        const loaded = await Promise.all(keys.map(k => loadImg(all[k])));
        const a = Object.fromEntries(keys.map((k, i) => [k, loaded[i]]));

        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        draw(canvas.getContext('2d'), a);

        const blob = await new Promise((res, rej) =>
            canvas.toBlob(b => b ? res(b) : rej(new Error('Nie udało się zapisać obrazu')), 'image/png'));
        const file = new File([blob], filename, { type: 'image/png' });
        if (current?.url) URL.revokeObjectURL(current.url);
        current = { file, title, url: URL.createObjectURL(blob) };

        const img = new Image();
        img.alt = 'Podgląd grafiki: ' + title;
        img.src = current.url;
        preview.replaceChildren(img);

        const canShare = !!navigator.canShare?.({ files: [file] });
        $('[data-act="share"]', d).hidden = !canShare;
        actions.hidden = false;
    } catch (e) {
        console.error(e);
        preview.innerHTML = '<p class="error">Nie udało się utworzyć grafiki.</p>';
    }
}

/* ======================= API ======================= */
/* p = { name, team, total, crowns, badges:[{text, cls}], seasons:[{label, league, goals, rank}] } */
export function sharePlayer(p) {
    return openShare({
        filename: `gfl-${slug(p.name)}.png`,
        title: `${p.name} – Gdynia Football League`,
        images: { crest: GFL.logo(p.team) },
        draw: (ctx, a) => drawPlayer(ctx, a, p)
    });
}

/* t = { name, league, season, d: statystyki z druzyny.js } */
export function shareTeam(t) {
    return openShare({
        filename: `gfl-${slug(t.name)}.png`,
        title: `${t.name} – Gdynia Football League`,
        images: { crest: GFL.logo(t.name) },
        draw: (ctx, a) => drawTeam(ctx, a, t)
    });
}

/* s = wynik buildRoundSummary() z rounds.js + { season } */
export function shareRound(s) {
    return openShare({
        filename: `gfl-${slug(s.label)}.png`,
        title: `${s.label} – Gdynia Football League`,
        draw: (ctx, a) => drawRound(ctx, a, s)
    });
}
