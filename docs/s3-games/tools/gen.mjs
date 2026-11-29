// 시즌3 모티브 게임 27종의 룰 설명 그림(자체 제작 SVG)을 만든다.
// 사용: node docs/s3-games/tools/gen.mjs docs/s3-games/img
import { writeFileSync, mkdirSync } from 'node:fs';
import { GAMES } from './games.mjs';

const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });

const C = { bg: '#0f1630', panel: '#161f45', line: '#2b3870', text: '#e8ecff', muted: '#9aa6d1', gold: '#f5b83d', red: '#ef4444', green: '#22c55e', blue: '#3b82f6', yellow: '#eab308', purple: '#a78bfa', pink: '#f472b6', cyan: '#22d3ee', orange: '#fb923c', white: '#f8fafc' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const H = {
    C,
    t: (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s || 18}" fill="${o.c || C.text}" text-anchor="${o.a || 'start'}" font-weight="${o.w || 600}"${o.extra || ''}>${esc(s)}</text>`,
    r: (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx ?? 6}" fill="${o.f || 'none'}" stroke="${o.st || 'none'}" stroke-width="${o.sw || 2}"${o.extra || ''}/>`,
    c: (x, y, r, o = {}) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${o.f || 'none'}" stroke="${o.st || 'none'}" stroke-width="${o.sw || 2}"/>`,
    l: (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.st || C.line}" stroke-width="${o.sw || 2}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''} stroke-linecap="round"/>`,
    p: (d, o = {}) => `<path d="${d}" fill="${o.f || 'none'}" stroke="${o.st || 'none'}" stroke-width="${o.sw || 2}" stroke-linejoin="round" stroke-linecap="round"/>`,
    grid(x, y, cols, rows, s, o = {}) {
        let g = '';
        for (let i = 0; i <= cols; i++) g += H.l(x + i * s, y, x + i * s, y + rows * s, { st: o.st || C.line, sw: o.sw || 1.5 });
        for (let j = 0; j <= rows; j++) g += H.l(x, y + j * s, x + cols * s, y + j * s, { st: o.st || C.line, sw: o.sw || 1.5 });
        return g;
    },
    arrow(x1, y1, x2, y2, o = {}) {
        const a = Math.atan2(y2 - y1, x2 - x1);
        const k = 10;
        const p1 = [x2 - k * Math.cos(a - 0.45), y2 - k * Math.sin(a - 0.45)];
        const p2 = [x2 - k * Math.cos(a + 0.45), y2 - k * Math.sin(a + 0.45)];
        return H.l(x1, y1, x2, y2, o) + H.p(`M${p1}L${x2} ${y2}L${p2}`, { st: o.st || C.line, sw: o.sw || 2 });
    },
    pill(x, y, s, o = {}) {
        const w = o.w || s.length * (o.s || 15) * 0.95 + 22;
        return H.r(x, y, w, (o.s || 15) + 14, { rx: 999, f: o.f || C.line }) + H.t(x + w / 2, y + (o.s || 15) + 3, s, { s: o.s || 15, a: 'middle', c: o.c || C.text, w: 700 });
    },
    card(x, y, w, h, label, o = {}) {
        return H.r(x, y, w, h, { rx: 8, f: o.f || C.white, st: o.st || 'none', sw: o.sw || 3 }) + (label !== '' ? H.t(x + w / 2, y + h / 2 + (o.s || 20) * 0.35, label, { s: o.s || 20, a: 'middle', c: o.c || '#1e293b', w: 800 }) : '');
    }
};

function wrap(s, n) {
    const out = [];
    let line = '';
    for (const word of s.split(' ')) {
        if ((line + ' ' + word).trim().length > n && line) { out.push(line); line = word; } else line = (line + ' ' + word).trim();
    }
    if (line) out.push(line);
    return out;
}

function card(g, i) {
    const n = String(i + 1).padStart(2, '0');
    let side = H.t(740, 152, '핵심 룰', { s: 20, c: C.gold, w: 800 });
    let y = 190;
    g.rules.forEach((rule) => {
        const lines = wrap(rule, 20);
        side += H.c(748, y - 6, 4, { f: C.gold });
        lines.forEach((ln, k) => { side += H.t(762, y + k * 26, ln, { s: 17.5, c: C.text, w: 500 }); });
        y += lines.length * 26 + 14;
    });
    const tags = g.tags.map((t) => t).join('  ·  ');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" font-family="Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif">
<rect width="1200" height="675" fill="${C.bg}"/>
<rect x="0" y="0" width="1200" height="6" fill="${C.gold}"/>
${H.r(32, 30, 58, 58, { rx: 14, f: C.gold })}${H.t(61, 69, n, { s: 26, a: 'middle', c: C.bg, w: 900 })}
${H.t(108, 62, g.name, { s: 32, w: 900 })}
${H.t(108, 88, tags, { s: 16, c: C.muted, w: 600 })}
${H.r(32, 112, 680, 530, { rx: 18, f: C.panel })}
<g transform="translate(32 112)">${g.draw(H)}</g>
${side}
${H.t(1168, 655, '룰 설명용 자체 제작 그림 · simple_game', { s: 13, c: '#5b6694', a: 'end', w: 500 })}
</svg>`;
}

GAMES.forEach((g, i) => {
    const svg = card(g, i);
    writeFileSync(`${OUT}/${String(i + 1).padStart(2, '0')}-${g.slug}.svg`, svg);
});
console.log(`${GAMES.length} svg`);
