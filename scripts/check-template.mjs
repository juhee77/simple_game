#!/usr/bin/env node
// 게임 페이지 공통 템플릿 점검 (CLAUDE.md §2, 이슈 #180)
// games/*.html이 머리 부분과 공통 요소를 빠뜨리지 않았는지 본다.
//   node scripts/check-template.mjs          빠진 항목이 있으면 목록을 찍고 실패(1)로 끝남
//   node scripts/check-template.mjs --list   항목별로 빠진 페이지 수만 요약
// BLOCKED_GAMES(잠근 게임)는 메인으로 돌려보내므로 점검하지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const gamesDir = path.join(root, 'games');
const common = fs.readFileSync(path.join(root, 'scripts/game-common.js'), 'utf8');
const blockBody = (common.match(/const BLOCKED_GAMES = \{([\s\S]*?)\n\};/) || [])[1] || '';
const blocked = new Set([...blockBody.matchAll(/^\s*'([a-z0-9-]+)'\s*:/gm)].map(m => m[1]));

// 템플릿에서 빼 주는 페이지 (이유를 꼭 적는다)
const SKIP = {
    'midpoint-mockup': '메인 카드가 없는 목업 (#181에서 지움)',
    'neon-dual': 'air-hockey와 같은 게임 (#181에서 지움)',
};

const CHECKS = [
    ['lang="ko"', h => /<html[^>]*\blang="ko"/.test(h)],
    ['viewport-fit=cover', h => /<meta[^>]+name="viewport"[^>]+viewport-fit=cover/.test(h)],
    ['<title>게임 이름 - 미니게임 천국</title>', h => /<title>[^<]+ - 미니게임 천국<\/title>/.test(h)],
    ['meta description', h => /<meta[^>]+name="description"[^>]+content="[^"]{10,}"/.test(h)],
    ['pretendard.css', h => h.includes('../styles/pretendard.css')],
    ['design-system.css', h => h.includes('../styles/design-system.css')],
    ['game-common.css', h => h.includes('../styles/game-common.css')],
    ['game-common.js', h => h.includes('../scripts/game-common.js')],
    // 모양은 게임마다 달라도 되지만(헤더 아이콘·HUD 등), JS가 아닌 진짜 링크여야 길게 눌러 열기·스크린리더가 된다
    ['← 메인 링크(<a href="../index.html">)', h => /<a\b[^>]*\bhref="\.\.\/index\.html"/.test(h)],
    ['game-rules', h => /<script[^>]+id="game-rules"/.test(h)],
];

const files = fs.readdirSync(gamesDir).filter(f => f.endsWith('.html')).sort();
const missing = new Map(CHECKS.map(([name]) => [name, []]));
let checked = 0;
for (const f of files) {
    const slug = f.replace(/\.html$/, '');
    if (blocked.has(slug) || SKIP[slug]) continue;
    checked++;
    const html = fs.readFileSync(path.join(gamesDir, f), 'utf8');
    for (const [name, ok] of CHECKS) if (!ok(html)) missing.get(name).push(slug);
}

let bad = 0;
for (const [name, list] of missing) {
    bad += list.length;
    if (process.argv.includes('--list')) console.log(`${list.length ? '✗' : '✓'} ${name}: ${list.length}`);
    else if (list.length) console.log(`✗ ${name} (${list.length}): ${list.join(' ')}`);
}
console.log(`게임 페이지 ${checked}개 점검 (잠금 ${blocked.size}개·예외 ${Object.keys(SKIP).length}개 제외) → ${bad ? `빠진 항목 ${bad}개` : '모두 템플릿과 같음'}`);
process.exit(bad ? 1 : 0);
