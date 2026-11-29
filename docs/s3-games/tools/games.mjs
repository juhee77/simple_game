// 게임 27종: 이름은 모두 자체 이름. tags = [순서, 구분, 인원]. draw는 680x530 패널 안 좌표.
const rng = (seed) => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

export const GAMES = [
    {
        slug: 'fork-survival', name: '갈림길 서바이벌', tags: ['1일차 메인', '선택 10번 + 미니게임 4개', '16명'],
        rules: ['10번의 둘 중 하나 선택과 미니게임 4개를 차례로 치르며 승점을 모아요.', '선택 규칙은 그때그때 공개. 고른 사람 수에 따라 결과가 달라져요.', '미니게임: 큐브 세기 → 합 네모 → 잔디 타일 → 기억 홀덤.', '최종 승점 순위로 상위·하위 그룹을 나누고 꼴찌 2명이 탈락해요.'],
        draw(H) {
            const { C } = H;
            const steps = ['선택1', '★1', '★2', '선택2·3', '선택4', '★3', '선택5~8', '선택9', '★4', '선택10'];
            let g = H.t(340, 50, '진행 순서', { s: 20, a: 'middle', c: H.C.muted });
            steps.forEach((s, i) => {
                const col = i % 5, row = Math.floor(i / 5);
                const x = 70 + col * 135, y = 120 + row * 150;
                const star = s.startsWith('★');
                g += H.c(x, y, 42, { f: star ? C.gold : C.line });
                g += H.t(x, y + 6, star ? `미니${s[1]}` : s, { s: star ? 17 : 15, a: 'middle', c: star ? C.bg : C.text, w: 800 });
                if (i < steps.length - 1 && col < 4) g += H.arrow(x + 46, y, x + 88, y, { st: C.muted });
            });
            g += H.arrow(610, 165, 70, 225, { st: C.muted, dash: '6 6' });
            // 갈림길
            g += H.r(120, 380, 180, 110, { rx: 16, f: '#1d4ed8' }) + H.t(210, 425, 'A', { s: 40, a: 'middle', w: 900 }) + H.t(210, 465, '예) 성과금', { s: 16, a: 'middle' });
            g += H.r(380, 380, 180, 110, { rx: 16, f: '#be123c' }) + H.t(470, 425, 'B', { s: 40, a: 'middle', w: 900 }) + H.t(470, 465, '예) 보험금', { s: 16, a: 'middle' });
            g += H.t(340, 445, 'vs', { s: 22, a: 'middle', c: C.muted });
            return g;
        }
    },
    {
        slug: 'cube-count', name: '큐브 더미 세기', tags: ['미니게임 1', '빨리 세기', '2~16명'],
        rules: ['천천히 도는 큐브 더미의 큐브 개수를 세어 입력해요.', '모든 기둥은 바닥까지 차 있어요. 숨은 칸도 계산!', '틀리면 20초 동안 다시 낼 수 없어요.', '정답을 맞힌 순서가 순위(우선권)가 돼요.'],
        draw(H) {
            const { C } = H;
            const hs = [[3, 2, 1, 1], [2, 3, 2, 1], [1, 2, 4, 2], [1, 1, 2, 3]];
            const s = 34;
            const iso = (i, j, k) => [340 + (i - j) * s * 0.87, 330 + (i + j) * s * 0.5 - k * s];
            let g = '';
            for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < hs[i][j]; k++) {
                const [x, y] = iso(i, j, k);
                const dx = s * 0.87, dy = s * 0.5;
                g += H.p(`M${x} ${y}L${x + dx} ${y - dy}L${x} ${y - 2 * dy}L${x - dx} ${y - dy}Z`, { f: '#93c5fd', st: C.bg, sw: 1.5 });
                g += H.p(`M${x - dx} ${y - dy}L${x} ${y}L${x} ${y + s}L${x - dx} ${y - dy + s}Z`, { f: '#3b82f6', st: C.bg, sw: 1.5 });
                g += H.p(`M${x + dx} ${y - dy}L${x} ${y}L${x} ${y + s}L${x + dx} ${y - dy + s}Z`, { f: '#1e40af', st: C.bg, sw: 1.5 });
            }
            g += H.p('M560 120a60 60 0 1 1-30-52', { st: C.muted, sw: 3 }) + H.p('M522 58l10 10-14 4', { st: C.muted, sw: 3 });
            g += H.r(170, 440, 220, 56, { rx: 12, f: C.bg, st: C.gold }) + H.t(280, 478, '? 개', { s: 26, a: 'middle', w: 800 });
            g += H.pill(410, 451, '오답 +20초', { f: '#7f1d1d' });
            return g;
        }
    },
    {
        slug: 'sum-rect', name: '합 네모 찾기', tags: ['미니게임 2', '팀 또는 개인 버저', '16명'],
        rules: ['숫자 판에서 칸 숫자의 합이 목표 수가 되는 직사각형 개수를 세요.', '빈칸은 0. 1칸짜리, 겹친 네모도 따로 세요.', '버저를 누르고 10초 안에 답. 틀린 팀은 같은 문제 재도전 불가.', '먼저 2문제 맞힌 쪽이 승리, 진 쪽은 승점 감점.'],
        draw(H) {
            const { C } = H;
            const b = [[3, 0, 2, 5, 1], [0, 4, 0, 0, 3], [2, 1, 3, 0, 0], [5, 0, 0, 2, 4], [0, 3, 1, 0, 2]];
            const s = 72, x0 = 160, y0 = 60;
            let g = '';
            g += H.r(x0 + 1 * s, y0 + 1 * s, 2 * s, 2 * s, { rx: 4, f: 'rgba(245,184,61,.25)' });
            g += H.r(x0 + 3 * s, y0, 2 * s, s, { rx: 4, f: 'rgba(34,197,94,.25)' });
            g += H.grid(x0, y0, 5, 5, s);
            b.forEach((row, j) => row.forEach((v, i) => { if (v) g += H.t(x0 + i * s + s / 2, y0 + j * s + s / 2 + 10, v, { s: 30, a: 'middle', w: 800 }); }));
            g += H.r(x0 + 1 * s, y0 + 1 * s, 2 * s, 2 * s, { rx: 4, st: C.gold, sw: 4 });
            g += H.r(x0 + 3 * s, y0, 2 * s, s, { rx: 4, st: C.green, sw: 4 });
            g += H.pill(250, 450, '목표 합 = 8', { s: 20, f: C.gold, c: C.bg });
            return g;
        }
    },
    {
        slug: 'park-grass', name: '공원 잔디 타일', tags: ['미니게임 3', '타일 배치', '16명'],
        rules: ['114칸 공원에 각자 고른 잔디 타일(3~13점) 하나를 차례로 깔아요.', '공격(2배/실패 -4) 또는 수비(2칸 잘라내기) 선택.', '짝꿍(맞닿은 변마다 보너스) 또는 견제(9명 이하 성공 시 +5).', '나무(칸 막기) 또는 맨홀(±1)로 남의 자리를 방해해요.'],
        draw(H) {
            const { C } = H;
            const s = 36, x0 = 70, y0 = 40, W = 15, R = 12;
            const holes = new Set(['0,0', '1,0', '0,1', '14,0', '14,11', '13,11', '0,11', '7,5', '8,5']);
            let g = '';
            for (let j = 0; j < R; j++) for (let i = 0; i < W; i++) if (!holes.has(`${i},${j}`)) g += H.r(x0 + i * s + 1, y0 + j * s + 1, s - 2, s - 2, { rx: 3, f: '#1e3a2a' });
            const tiles = [
                { c: '#4ade80', cells: [[2, 2], [3, 2], [4, 2], [4, 3], [4, 4]], n: 7 },
                { c: '#a3e635', cells: [[9, 1], [10, 1], [11, 1], [10, 2]], n: 4 },
                { c: '#34d399', cells: [[6, 7], [7, 7], [8, 7], [6, 8], [7, 8], [8, 8], [7, 9]], n: 11 }
            ];
            tiles.forEach((tl) => {
                tl.cells.forEach(([i, j]) => { g += H.r(x0 + i * s + 1, y0 + j * s + 1, s - 2, s - 2, { rx: 3, f: tl.c }); });
                const [i, j] = tl.cells[0];
                g += H.t(x0 + i * s + s / 2, y0 + j * s + s / 2 + 7, tl.n, { s: 18, a: 'middle', c: C.bg, w: 900 });
            });
            g += H.c(x0 + 12.5 * s, y0 + 6.5 * s, 15, { f: '#166534', st: '#86efac' }) + H.t(x0 + 12.5 * s, y0 + 6.5 * s + 6, '🌳', { s: 18, a: 'middle' });
            g += H.c(x0 + 3.5 * s, y0 + 9.5 * s, 15, { f: '#475569', st: C.gold }) + H.t(x0 + 3.5 * s, y0 + 9.5 * s + 6, '+1', { s: 14, a: 'middle', w: 800 });
            g += H.t(340, 505, '숫자 칸은 잘라낼 수 없고, 타일은 회전만 가능(뒤집기 X)', { s: 16, a: 'middle', c: C.muted });
            return g;
        }
    },
    {
        slug: 'memory-holdem', name: '기억력 홀덤', tags: ['미니게임 4', '1:1 연승전', '2~16명'],
        rules: ['카드 16장을 20초 보여 준 뒤 모두 뒤집어요.', '공용 카드 3장이 열리면, 기억을 믿고 16장 중 2장을 몰래 골라요.', '공용 3장 + 내 2장으로 포커 족보 비교. 무늬로는 비기지 않아요.', '하위권끼리 1:1로 붙어 진 사람이 탈락 후보가 돼요.'],
        draw(H) {
            const { C } = H;
            let g = '';
            const sel = [5, 10];
            for (let k = 0; k < 16; k++) {
                const i = k % 4, j = Math.floor(k / 4);
                const x = 60 + i * 78, y = 40 + j * 100;
                g += H.r(x, y, 64, 88, { rx: 8, f: '#7c3aed', st: sel.includes(k) ? C.gold : '#a78bfa', sw: sel.includes(k) ? 5 : 2 });
                g += H.t(x + 32, y + 52, '?', { s: 26, a: 'middle', c: '#ddd6fe', w: 800 });
            }
            g += H.t(500, 70, '공용 카드', { s: 18, a: 'middle', c: C.muted });
            [['A', '♠'], ['K', '♥'], ['7', '♦']].forEach(([r, s], i) => {
                g += H.card(400 + i * 70, 90, 60, 84, '');
                g += H.t(430 + i * 70, 128, r, { s: 24, a: 'middle', c: s === '♥' || s === '♦' ? '#dc2626' : '#111827', w: 900 });
                g += H.t(430 + i * 70, 158, s, { s: 22, a: 'middle', c: s === '♥' || s === '♦' ? '#dc2626' : '#111827' });
            });
            g += H.t(500, 250, '고른 2장 + 공용 3장', { s: 18, a: 'middle', c: C.muted });
            g += H.pill(415, 270, '최고 족보가 승리', { f: C.gold, c: C.bg });
            g += H.t(500, 380, '20초 기억 → 뒤집기', { s: 18, a: 'middle', c: C.text });
            return g;
        }
    },
    {
        slug: 'scale-13', name: '열셋 저울', tags: ['1일차 감옥', '동시 제출 눈치', '7명'],
        rules: ['각자 0~6 무게 카드 7장과 색 칩 7개(빨2·초2·파2·무지개1).', '매 라운드 카드 1장 + 칩 1개를 몰래 내면, 그 색 받침대에 무게가 올라가요.', '받침대 합이 13 이상이 되게 만든 사람이 위에 있던 큐브를 전부 떠안아요(개수만큼 벌점).', '14라운드 뒤 벌점이 가장 많은 2명이 탈락.'],
        draw(H) {
            const { C } = H;
            const stands = [{ c: C.red, w: [4, 3, 2] }, { c: C.green, w: [6, 5] }, { c: C.blue, w: [1, 0, 3, 2] }];
            let g = '';
            stands.forEach((st, i) => {
                const x = 110 + i * 200;
                g += H.r(x - 60, 330, 120, 18, { rx: 4, f: st.c });
                g += H.r(x - 8, 348, 16, 60, { rx: 2, f: '#475569' });
                st.w.forEach((w, k) => { g += H.r(x - 32, 330 - (k + 1) * 50, 64, 46, { rx: 8, f: '#e2e8f0', st: st.c, sw: 3 }) + H.t(x, 330 - (k + 1) * 50 + 31, w, { s: 24, a: 'middle', c: C.bg, w: 900 }); });
                const sum = st.w.reduce((a, b) => a + b, 0);
                g += H.t(x, 440, `합 ${sum} / 13`, { s: 20, a: 'middle', c: sum >= 10 ? C.gold : C.text, w: 800 });
            });
            g += H.t(340, 495, '0  1  2  3  4  5  6   +   🔴🔴 🟢🟢 🔵🔵 🌈', { s: 20, a: 'middle', c: C.muted });
            return g;
        }
    },
    {
        slug: 'secret-rule-stocks', name: '비밀 규칙 주식장', tags: ['2일차 메인', '추리 + 매매', '12명'],
        rules: ['가상 회사 7곳, 시작 주가 10,000원, 각자 현금 100,000원.', '주가는 숨겨진 규칙대로 움직여요. 규칙은 5·10·15라운드에 조금씩, 20라운드에 전부 공개.', '종목마다 한 번 "비밀" 사용: 2라운드 동안 그 종목 정보가 가려져요.', '24라운드 뒤 총자산 순위. 꼴찌 1명 탈락.'],
        draw(H) {
            const { C } = H;
            const cols = [C.red, C.green, C.blue, C.yellow, C.purple, C.pink, C.cyan];
            let g = H.grid(60, 40, 10, 6, 52, { st: '#222c58', sw: 1 });
            cols.forEach((c, k) => {
                const r = rng(k * 7 + 3);
                let y = 200 + (k - 3) * 6, d = '';
                for (let i = 0; i <= 10; i++) { d += `${i ? 'L' : 'M'}${60 + i * 52} ${Math.max(50, Math.min(340, y)).toFixed(0)}`; y += (r() - 0.5 - (k - 3) * 0.06) * 70; }
                g += H.p(d, { st: c, sw: 3 });
            });
            g += H.r(90, 400, 500, 90, { rx: 12, f: C.bg, st: C.gold });
            g += H.t(340, 437, '🔒 규칙 카드', { s: 18, a: 'middle', c: C.gold, w: 800 });
            g += H.t(340, 470, '□□□의 보유량이 □□ 이상이면 □□% 상승', { s: 18, a: 'middle', c: C.text });
            return g;
        }
    },
    {
        slug: 'popper-wheel', name: '폭죽 회전판', tags: ['2일차 감옥', '눈치 + 크레딧', '6명'],
        rules: ['6칸 회전판 중 2칸에 폭죽이 숨어 있고, 6명이 판을 둘러앉아요.', '크레딧 16으로 공개 확인(1)·몰래 확인(2)·회전(3/4)·몰래 바꾸기(6, 나눠 내기).', '3명이 크레딧을 다 쓰면 끝. 그때 폭죽 칸 앞 2명이 탈락.', '내 크레딧은 나만 알아요.'],
        draw(H) {
            const { C } = H;
            let g = '';
            const cx = 340, cy = 250;
            for (let k = 0; k < 6; k++) {
                const a1 = (k * 60 - 90 - 30) * Math.PI / 180, a2 = (k * 60 - 90 + 30) * Math.PI / 180;
                const R = 150;
                const fire = k === 1 || k === 4;
                g += H.p(`M${cx} ${cy}L${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}A${R} ${R} 0 0 1 ${cx + R * Math.cos(a2)} ${cy + R * Math.sin(a2)}Z`, { f: k % 2 ? '#312e81' : '#1e1b4b', st: C.gold, sw: 2 });
                const am = (k * 60 - 90) * Math.PI / 180;
                g += H.t(cx + 100 * Math.cos(am), cy + 100 * Math.sin(am) + 8, fire ? '🎆' : 'ABCDEF'[k], { s: fire ? 26 : 22, a: 'middle', w: 800 });
                g += H.c(cx + 215 * Math.cos(am), cy + 215 * Math.sin(am), 24, { f: C.line, st: C.muted }) + H.t(cx + 215 * Math.cos(am), cy + 215 * Math.sin(am) + 7, `P${k + 1}`, { s: 16, a: 'middle', w: 800 });
            }
            g += H.c(cx, cy, 26, { f: C.gold }) + H.t(cx, cy + 8, '↻', { s: 26, a: 'middle', c: C.bg, w: 900 });
            return g;
        }
    },
    {
        slug: 'piece-puzzle', name: '조각 퍼즐 대결', tags: ['2일차 유배지', '퍼즐 속도전', '1:1'],
        rules: ['원작 룰이 공개되지 않아 자체 설계가 필요해요.', '제안: 정해진 조각들로 빈 틀을 빈틈없이 채우기.', '두 사람이 같은 퍼즐을 동시에 풀고 먼저 끝낸 쪽이 승리.', '회전 가능, 뒤집기는 난이도에 따라.'],
        draw(H) {
            const { C } = H;
            const s = 44, x0 = 120, y0 = 60;
            const fill = [
                ['#f87171', [[0, 0], [1, 0], [2, 0], [0, 1]]], ['#60a5fa', [[3, 0], [4, 0], [5, 0], [5, 1]]],
                ['#4ade80', [[1, 1], [2, 1], [1, 2], [2, 2]]], ['#facc15', [[3, 1], [4, 1], [3, 2], [3, 3]]],
                ['#c084fc', [[0, 2], [0, 3], [1, 3], [2, 3]]], ['#fb923c', [[4, 2], [5, 2], [4, 3], [5, 3]]]
            ];
            let g = H.r(x0 - 6, y0 - 6, 6 * s + 12, 4 * s + 12, { rx: 8, st: C.muted, sw: 2 });
            fill.forEach(([c, cells], k) => { if (k < 4) cells.forEach(([i, j]) => { g += H.r(x0 + i * s + 2, y0 + j * s + 2, s - 4, s - 4, { rx: 6, f: c }); }); });
            fill.slice(4).forEach(([c, cells], k) => { cells.forEach(([i, j]) => { g += H.r(160 + k * 220 + i * s + 2 - (k ? 4 * s : 0), 330 + (j - 2) * s + 2, s - 4, s - 4, { rx: 6, f: c }); }); });
            g += H.t(340, 490, '남은 조각 2개를 틀에 넣으면 완성', { s: 18, a: 'middle', c: C.muted });
            return g;
        }
    },
    {
        slug: 'spot-change', name: '달라진 곳 찾기', tags: ['2일차 유배지', '관찰력', '1:1'],
        rules: ['원작 세부 룰은 공개되지 않아 자체 설계가 필요해요.', '두 그림에서 달라진 곳을 먼저 찾는 대결.', '제안: 그림마다 다른 곳 5개, 틀리게 누르면 3초 잠금.', '그림은 직접 그린 SVG로 랜덤 변형해 매번 새로 만들어요.'],
        draw(H) {
            const { C } = H;
            const scene = (x, diff) => {
                let g = H.r(x, 60, 280, 280, { rx: 12, f: '#bae6fd' });
                g += H.r(x, 260, 280, 80, { rx: 0, f: '#86efac' });
                g += H.r(x + 60, 170, 110, 90, { rx: 2, f: '#fde68a' }) + H.p(`M${x + 50} 172L${x + 115} 115L${x + 180} 172Z`, { f: diff ? '#2563eb' : '#dc2626' });
                g += H.r(x + 100, 210, 30, 50, { rx: 2, f: '#92400e' });
                g += H.c(x + 230, diff ? 110 : 100, 26, { f: '#facc15' });
                g += H.c(x + 225, 230, diff ? 0 : 22, { f: '#16a34a' });
                g += H.r(x + 72, 185, 22, 22, { rx: 2, f: diff ? '#fde68a' : '#7dd3fc' });
                return g;
            };
            let g = scene(40, false) + scene(360, true);
            [[475, 140], [590, 110], [585, 230], [443, 196]].forEach(([x, y]) => { g += H.c(x, y, 32, { st: C.red, sw: 4 }); });
            g += H.t(340, 420, '오른쪽 그림에서 4곳이 달라요', { s: 20, a: 'middle', c: C.muted });
            return g;
        }
    },
    {
        slug: 'gem-swap', name: '보석 바꿔치기', tags: ['3일차 메인', '카드 교환 추리', '9명'],
        rules: ['13장: 다이아 5·6, 금 4·5, 은 2·3·4, 동 1·1·2·2, 폭탄 -6·-4.', '9명이 1장씩, 손님 칸 3장, 휴지통 1장. 내 카드만 몰래 봐요.', '정순·역순으로 한 번씩 남/손님/휴지통 카드와 맞바꿔요. 폭탄은 사람에게만!', '손님 칸에 있는 보석 종류만 점수. 최종 점수 = 내 점수 × 비밀 짝꿍 점수.'],
        draw(H) {
            const { C } = H;
            let g = '';
            g += H.t(340, 46, '손님 칸', { s: 18, a: 'middle', c: C.muted });
            [['💎', '6'], ['🥇', '4'], ['💎', '5']].forEach(([e, v], i) => { g += H.r(220 + i * 85, 60, 70, 90, { rx: 10, f: '#1e293b', st: C.gold }) + H.t(255 + i * 85, 105, '?', { s: 30, a: 'middle', c: C.gold, w: 900 }); });
            g += H.r(540, 70, 80, 70, { rx: 10, f: '#334155', st: C.muted }) + H.t(580, 112, '🗑️', { s: 26, a: 'middle' });
            for (let k = 0; k < 9; k++) {
                const a = (200 + k * 17.5) * Math.PI / 180;
                const x = 340 + 260 * Math.cos(a) * -1, y = 470 + 250 * Math.sin(a);
                g += H.r(x - 28, y - 38, 56, 76, { rx: 8, f: k === 4 ? '#7f1d1d' : '#312e81', st: k === 4 ? C.red : '#818cf8' });
                g += H.t(x, y + 8, k === 4 ? '-6' : 'P' + (k + 1), { s: k === 4 ? 20 : 16, a: 'middle', w: 800 });
            }
            g += H.arrow(300, 300, 380, 300, { st: C.gold, sw: 3 }) + H.arrow(380, 316, 300, 316, { st: C.gold, sw: 3 });
            return g;
        }
    },
    {
        slug: 'coin-jar-bluff', name: '저금통 의심', tags: ['3일차 감옥', '기억 + 블러핑', '4명'],
        rules: ['저금통 5개, 처음엔 흑돌 1·백돌 1. 안은 보이지 않아요.', '흑/백 동전 1~5개를 넣고 몇 개 넣었는지 말한 뒤 아무에게나 넘겨요.', '받은 사람은 20초 안에 한 색(흑·백 번갈아) 개수를 말해요.', '10초 안에 "의심!" 버저. 틀렸으면 의심한 쪽 +1, 맞았으면 -1. 5점 먼저 → 종료, 꼴찌 탈락.'],
        draw(H) {
            const { C } = H;
            let g = '';
            [[1, 3, 2], [2, 1, 4], [3, 5, 1], [4, 2, 2], [5, 1, 1]].forEach(([n, b, w], i) => {
                const x = 80 + i * 130, y = 160;
                g += H.p(`M${x - 46} ${y}a46 40 0 1 0 92 0a46 40 0 1 0-92 0z`, { f: '#f9a8d4', st: '#be185d', sw: 3 });
                g += H.r(x - 14, y - 44, 28, 6, { rx: 3, f: '#831843' });
                g += H.t(x, y + 8, `#${n}`, { s: 20, a: 'middle', c: '#831843', w: 900 });
                g += H.t(x, y + 80, `흑 ${i === 2 ? '?' : b} · 백 ${i === 2 ? '?' : w}`, { s: 16, a: 'middle', c: C.muted });
            });
            g += H.arrow(210, 300, 470, 300, { st: C.gold, sw: 3 }) + H.t(340, 290, '넘기기', { s: 16, a: 'middle', c: C.gold });
            g += H.c(340, 410, 50, { f: C.red, st: '#fecaca', sw: 4 }) + H.t(340, 418, '의심!', { s: 22, a: 'middle', w: 900 });
            g += H.t(340, 500, '"#3 안에 흑돌 6개"  ← 진짜일까?', { s: 18, a: 'middle', c: C.text });
            return g;
        }
    },
    {
        slug: 'alpha-vault', name: '알파벳 금고', tags: ['3일차 유배지', '단서 추리', '1:1'],
        rules: ['A~Z 카드 26장: 숫자(A=1…Z=26), 색 5종, 모양 5종.', '단서(합, 색 개수, 두 카드의 차·곱, 몇 번째로 큰지…)를 모두 만족하는 카드 4장이 금고 코드.', '먼저 맞힌 사람이 승리. 틀린 코드를 내면 잠깐 잠겨요.', '혼자 하는 연습·오늘의 코드 모드도 가능.'],
        draw(H) {
            const { C } = H;
            const cols = [C.red, C.blue, C.green, C.yellow, C.purple];
            const shapes = ['●', '▲', '■', '★', '◆'];
            let g = '';
            for (let k = 0; k < 26; k++) {
                const i = k % 9, j = Math.floor(k / 9);
                const x = 40 + i * 68, y = 40 + j * 92;
                const pick = [3, 7, 15, 22].includes(k);
                g += H.r(x, y, 58, 80, { rx: 8, f: '#1e293b', st: pick ? C.gold : '#334155', sw: pick ? 4 : 2 });
                g += H.t(x + 29, y + 34, String.fromCharCode(65 + k), { s: 22, a: 'middle', w: 900 });
                g += H.t(x + 29, y + 64, shapes[(k * 3) % 5], { s: 18, a: 'middle', c: cols[(k * 2) % 5] });
            }
            g += H.r(60, 340, 560, 150, { rx: 12, f: C.bg, st: C.line });
            ['단서1  네 카드의 합은 54', '단서2  빨간 카드는 1장', '단서3  가장 큰 수 - 가장 작은 수 = 19'].forEach((s, i) => { g += H.t(84, 380 + i * 40, s, { s: 19, c: C.text, w: 600 }); });
            return g;
        }
    },
    {
        slug: 'fence-loop', name: '울타리 고리', tags: ['3일차 유배지', '논리 퍼즐', '1:1'],
        rules: ['점 사이에 선을 그어 끊기지 않는 고리 하나를 만들어요.', '칸의 숫자 = 그 칸 네 변 중 선이 지나는 변의 개수.', '갈림길·교차 없이 한 바퀴. 모든 숫자가 맞으면 완성.', '같은 퍼즐을 동시에 풀고 먼저 고리를 닫은 사람이 승리.'],
        draw(H) {
            const { C } = H;
            const s = 80, x0 = 140, y0 = 50, N = 5;
            const pts = [[0, 0], [2, 0], [2, 1], [3, 1], [3, 0], [5, 0], [5, 2], [4, 2], [4, 3], [5, 3], [5, 5], [3, 5], [3, 4], [1, 4], [1, 5], [0, 5], [0, 3], [1, 3], [1, 2], [0, 2], [0, 0]];
            const edges = new Set();
            for (let k = 0; k < pts.length - 1; k++) {
                let [x1, y1] = pts[k]; const [x2, y2] = pts[k + 1];
                while (x1 !== x2 || y1 !== y2) {
                    const nx = x1 + Math.sign(x2 - x1), ny = y1 + Math.sign(y2 - y1);
                    edges.add(x1 === nx ? `v${x1},${Math.min(y1, ny)}` : `h${Math.min(x1, nx)},${y1}`);
                    x1 = nx; y1 = ny;
                }
            }
            const count = (i, j) => [`h${i},${j}`, `h${i},${j + 1}`, `v${i},${j}`, `v${i + 1},${j}`].filter((e) => edges.has(e)).length;
            let g = '';
            [[0, 0], [2, 0], [4, 1], [1, 2], [3, 2], [0, 3], [2, 4], [4, 4], [3, 3], [1, 1]].forEach(([i, j]) => { g += H.t(x0 + i * s + s / 2, y0 + j * s + s / 2 + 12, count(i, j), { s: 34, a: 'middle', w: 800 }); });
            g += H.p(pts.map(([x, y], k) => `${k ? 'L' : 'M'}${x0 + x * s} ${y0 + y * s}`).join('') + 'Z', { st: C.gold, sw: 7 });
            for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) g += H.c(x0 + i * s, y0 + j * s, 5, { f: C.text });
            return g;
        }
    },
    {
        slug: 'shape-auction-bingo', name: '도형 경매 빙고', tags: ['4일차 메인', '경매 + 빙고', '8명'],
        rules: ['모두 같은 3×3 빙고판(△·○·☆)과 동전 10개(1×3, 2×3, 3×2, 5, 10 = 30원).', '7라운드: 원하는 도형에 이름표를 공개로 걸고 → 동전으로 몰래 입찰.', '도형별 최고 입찰자가 그 도형을 고른 사람 수만큼 가져가요. 낸 동전은 사라져요.', '끝나면 자동으로 판에 배치. 빙고 줄 → 채운 칸 → 남은 동전 순.'],
        draw(H) {
            const { C } = H;
            const b = ['△', '○', '△', '○', '☆', '○', '☆', '○', '△'];
            const s = 100, x0 = 50, y0 = 60;
            let g = H.grid(x0, y0, 3, 3, s, { st: C.muted, sw: 2 });
            b.forEach((sh, k) => { const i = k % 3, j = Math.floor(k / 3); g += H.t(x0 + i * s + s / 2, y0 + j * s + s / 2 + 18, sh, { s: 50, a: 'middle', c: sh === '☆' ? C.gold : sh === '○' ? C.cyan : C.pink, w: 700 }); });
            g += H.l(x0 + 15, y0 + 15, x0 + 3 * s - 15, y0 + 3 * s - 15, { st: C.green, sw: 6 });
            [1, 1, 1, 2, 2, 2, 3, 3, 5, 10].forEach((v, k) => {
                const x = 420 + (k % 4) * 62, y = 90 + Math.floor(k / 4) * 70;
                g += H.c(x, y, 26, { f: v >= 5 ? '#ca8a04' : '#a16207', st: '#fde68a' }) + H.t(x, y + 7, v, { s: 18, a: 'middle', c: '#fff7ed', w: 900 });
            });
            g += H.t(510, 330, '낙찰가만 공개', { s: 18, a: 'middle', c: C.muted });
            g += H.t(510, 360, '누가 이겼는지는 비밀', { s: 18, a: 'middle', c: C.muted });
            return g;
        }
    },
    {
        slug: 'wall-territory', name: '벽 세우기 땅따먹기', tags: ['4일차 감옥', '추상 전략', '3명 → 1:1'],
        rules: ['7×7 판. 각자 네모 말(직선 1~2칸)과 동그라미 말(1칸 + 꺾어서 1칸).', '말 하나를 움직이고, 멈춘 칸의 한 변에 벽을 세워요(90초).', '모든 말이 벽으로 서로 갈라지면 끝. 내 말이 있는 구역 칸 수가 점수.', '3인전에선 한 번 벽 부수기 가능. 지면 1:1 결정전.'],
        draw(H) {
            const { C } = H;
            const s = 66, x0 = 110, y0 = 30;
            let g = '';
            const zone = (cells, c) => cells.forEach(([i, j]) => { g += H.r(x0 + i * s, y0 + j * s, s, s, { rx: 0, f: c }); });
            zone([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2]], 'rgba(59,130,246,.25)');
            zone([[4, 4], [5, 4], [6, 4], [4, 5], [5, 5], [6, 5], [4, 6], [5, 6], [6, 6], [6, 3]], 'rgba(239,68,68,.25)');
            g += H.grid(x0, y0, 7, 7, s, { st: '#334166', sw: 1.5 });
            const walls = [[3, 0, 3, 2], [2, 2, 3, 2], [0, 3, 2, 3], [2, 2, 2, 3], [4, 4, 4, 7], [4, 4, 6, 4], [6, 3, 6, 4], [6, 3, 7, 3]];
            walls.forEach(([a, b, c, d]) => { g += H.l(x0 + a * s, y0 + b * s, x0 + c * s, y0 + d * s, { st: C.gold, sw: 7 }); });
            g += H.r(x0 + 1 * s + 14, y0 + 1 * s + 14, s - 28, s - 28, { rx: 4, f: C.blue });
            g += H.c(x0 + 0.5 * s, y0 + 2.5 * s, 20, { f: C.blue });
            g += H.r(x0 + 5 * s + 14, y0 + 5 * s + 14, s - 28, s - 28, { rx: 4, f: C.red });
            g += H.c(x0 + 3.5 * s, y0 + 4.5 * s, 20, { f: C.green });
            return g;
        }
    },
    {
        slug: 'fold-symmetry', name: '접으면 똑같이', tags: ['4일차 유배지', '조각 퍼즐', '1:1'],
        rules: ['정해진 조각 3~5개를 모두 이어 붙여 한 도형을 만들어요.', '완성 도형은 한 번 접었을 때 양쪽이 딱 겹치는 대칭이어야 해요.', '목표 그림은 없어요. 대칭선은 스스로 찾기.', '먼저 완성하고 벨을 누른 쪽이 승리.'],
        draw(H) {
            const { C } = H;
            const s = 50, x0 = 190, y0 = 60;
            const pieces = [['#f87171', [[0, 0], [1, 0], [1, 1]]], ['#60a5fa', [[2, 0], [3, 0], [2, 1]]], ['#4ade80', [[1, 2], [2, 2], [1, 3], [2, 3], [0, 2], [3, 2]]]];
            let g = '';
            pieces.forEach(([c, cells]) => cells.forEach(([i, j]) => { g += H.r(x0 + i * s + 2, y0 + j * s + 2, s - 4, s - 4, { rx: 6, f: c }); }));
            g += H.l(x0 + 2 * s, y0 - 30, x0 + 2 * s, y0 + 4 * s + 30, { st: C.gold, sw: 4, dash: '10 8' });
            g += H.t(x0 + 2 * s, y0 + 4 * s + 60, '접는 선', { s: 18, a: 'middle', c: C.gold });
            g += H.t(340, 470, '조각을 돌려서 붙여 좌우가 똑같은 도형 완성', { s: 18, a: 'middle', c: C.muted });
            return g;
        }
    },
    {
        slug: 'magic-square-7', name: '7×7 마방진', tags: ['4·5일차 유배지 도전', '혼자 1시간', '1명'],
        rules: ['7×7 판에 1~49 숫자 타일을 한 번씩 놓아요.', '가로·세로·대각선 모든 줄의 합이 175가 되면 성공.', '1은 정해진 칸에 미리 놓여 있어요.', '제한 시간 1시간. 성공하면 큰 보상(우리 버전: 기록·배지).'],
        draw(H) {
            const { C } = H;
            const s = 62, x0 = 120, y0 = 30, n = 7;
            let g = H.grid(x0, y0, 7, 7, s, { st: C.muted, sw: 1.5 });
            // 시암 방법으로 만든 7차 마방진 일부만 보여 준다
            const m = Array.from({ length: n }, () => Array(n).fill(0));
            let i = 0, j = 3;
            for (let k = 1; k <= 49; k++) { m[i][j] = k; const ni = (i - 1 + n) % n, nj = (j + 1) % n; if (m[ni][nj]) i = (i + 1) % n; else { i = ni; j = nj; } }
            m.forEach((row, r) => row.forEach((v, c) => { const show = (r * 7 + c) % 3 === 0 || v === 1; if (show) g += H.t(x0 + c * s + s / 2, y0 + r * s + s / 2 + 9, v, { s: 24, a: 'middle', c: v === 1 ? C.gold : C.text, w: 800 }); }));
            g += H.t(340, 500, '모든 줄의 합 = 175', { s: 20, a: 'middle', c: C.gold, w: 800 });
            return g;
        }
    },
    {
        slug: 'word-thermometer', name: '단어 온도계', tags: ['5일차 메인', '의미 유사도 단어 추리', '6명'],
        rules: ['출제자는 숨은 단어를 정하고, 힌트 단어를 최대 10개 내요.', '힌트마다 숨은 단어와의 "의미 거리(%)"가 공개돼요. 95% 이상이 나오면 힌트 끝.', '나머지가 5분 안에 정답을 적어요. 맞히면 맞힌 사람 +1, 못 맞히면 출제자 +1~3.', '2라운드는 점수 2배. 구현은 미리 계산한 단어 벡터로.'],
        draw(H) {
            const { C } = H;
            let g = H.r(170, 40, 340, 64, { rx: 14, f: C.bg, st: C.gold }) + H.t(340, 82, '숨은 단어  ? ? ?', { s: 24, a: 'middle', c: C.gold, w: 800 });
            [['나무', 31], ['바다', 46], ['파도', 72], ['모래', 81], ['해변', 96]].forEach(([w, p], k) => {
                const y = 150 + k * 66;
                g += H.t(110, y + 26, w, { s: 22, a: 'end', w: 800 });
                g += H.r(130, y, 420, 36, { rx: 18, f: '#1e293b' });
                g += H.r(130, y, 420 * p / 100, 36, { rx: 18, f: p >= 95 ? C.red : p >= 70 ? C.orange : C.blue });
                g += H.t(570, y + 26, `${p}%`, { s: 20, w: 800, c: p >= 95 ? C.red : C.text });
            });
            return g;
        }
    },
    {
        slug: 'equation-tower', name: '수식 블록 탑', tags: ['5일차 감옥', '최소 이동 경매', '3명'],
        rules: ['양면 블록(앞: 숫자, 뒤: 기호+숫자)이 탑 3개로 쌓여 있어요.', '목표 수와 층수가 나오면, 몇 번 만에 만들 수 있는지 버저로 선언(더 적게 부를 수 있음).', '이동 = 한 탑 위에서 블록 묶음을 들어 다른 자리에 놓기(뒤집기 가능).', '성공 +1(가로채면 +2), 실패 -1(-2). 7점 먼저 → 종료, 꼴찌 탈락.'],
        draw(H) {
            const { C } = H;
            const towers = [['7', '×3', '+4'], ['5', '-2'], ['9', '÷3', '+1', '×2']];
            let g = H.pill(230, 30, '목표 25 · 3층', { s: 22, f: C.gold, c: C.bg });
            towers.forEach((t, i) => {
                const x = 120 + i * 220;
                g += H.r(x - 80, 440, 160, 12, { rx: 4, f: '#475569' });
                t.forEach((b, k) => { const y = 440 - (k + 1) * 64; const top = k === t.length - 1; g += H.r(x - 64, y, 128, 58, { rx: 8, f: top ? '#fde68a' : '#e2e8f0', st: C.bg }) + H.t(x, y + 39, b, { s: 28, a: 'middle', c: C.bg, w: 900 }); });
            });
            g += H.t(340, 500, '위에서 아래로 읽어요: 맨 위는 숫자 블록', { s: 18, a: 'middle', c: C.muted });
            return g;
        }
    },
    {
        slug: 'flash-flags', name: '국기 순간 기억', tags: ['5일차 유배지', '순간 기억', '1:1~6명'],
        rules: ['국기 10개가 1초씩 지나가요.', '보기 25개 중 본 국기 5개를 골라요(비슷한 색 배열 함정!).', '맞힌 개수가 점수, 3라운드 합산. 동점이면 연장.', '혼자 연습·친구 대결 모두 가능.'],
        draw(H) {
            const { C } = H;
            const pats = [['#dc2626', '#fff', '#2563eb'], ['#16a34a', '#fff', '#dc2626'], ['#111', '#facc15', '#dc2626'], ['#2563eb', '#fff', '#2563eb'], ['#dc2626', '#fff', '#dc2626'], ['#f97316', '#fff', '#16a34a'], ['#0ea5e9', '#facc15', '#0ea5e9'], ['#7c3aed', '#fff', '#16a34a'], ['#dc2626', '#facc15', '#16a34a'], ['#1e3a8a', '#dc2626', '#fff']];
            let g = '';
            for (let k = 0; k < 25; k++) {
                const i = k % 5, j = Math.floor(k / 5);
                const x = 60 + i * 116, y = 30 + j * 92;
                const p = pats[(k * 7) % pats.length];
                const vert = k % 2;
                for (let b = 0; b < 3; b++) g += vert ? H.r(x + b * 30, y, 30, 60, { rx: 0, f: p[b] }) : H.r(x, y + b * 20, 90, 20, { rx: 0, f: p[b] });
                g += H.r(x, y, 90, 60, { rx: 3, st: [3, 8, 12, 19, 21].includes(k) ? C.gold : '#334155', sw: [3, 8, 12, 19, 21].includes(k) ? 5 : 1.5 });
            }
            return g;
        }
    },
    {
        slug: 'limit-cards', name: '한계 숫자 카드', tags: ['6일차 메인', '베팅 + 히트/스테이', '5명'],
        rules: ['카드 35장: 7×1, 6×2, 5×3, 4×4, 3×5, 2×6, 1×7, -1×7. 칩 30개.', '매 라운드 8면 주사위(5~12)로 한계 숫자를 정해요.', '3장(2장 비공개, 1장 공개) → 베팅 → 히트/스테이 → 베팅.', '한계를 넘지 않고 가장 가까운 사람이 판돈. 칩 0이면 탈락, 마지막 1명 승리.'],
        draw(H) {
            const { C } = H;
            let g = H.p('M340 40L410 110L340 180L270 110Z', { f: '#7c3aed', st: '#c4b5fd', sw: 3 }) + H.t(340, 122, '9', { s: 40, a: 'middle', w: 900 }) + H.t(340, 210, '한계 숫자', { s: 18, a: 'middle', c: C.muted });
            [['?', 1], ['?', 1], ['4', 0], ['3', 0], ['-1', 0]].forEach(([v, hid], i) => {
                g += hid ? H.r(130 + i * 90, 250, 74, 104, { rx: 8, f: '#1d4ed8', st: '#93c5fd' }) + H.t(167 + i * 90, 312, '?', { s: 30, a: 'middle', w: 900 }) : H.card(130 + i * 90, 250, 74, 104, v, { s: 34 });
            });
            g += H.t(340, 400, '합 8 ≤ 9  →  스테이?', { s: 22, a: 'middle', c: C.gold, w: 800 });
            for (let k = 0; k < 6; k++) g += H.p(`M${210 + k * 50} 460a22 8 0 1 0 44 0a22 8 0 1 0-44 0z`, { f: '#dc2626', st: '#fecaca' });
            return g;
        }
    },
    {
        slug: 'gradient-boxes', name: '그라데이션 상자', tags: ['6일차 감옥', '1:1 숫자 눈치', '3명'],
        rules: ['상자 7개(검·은·회·흰·회·은·검)에 0~9 큐브를 하나씩 몰래 넣어요.', '합 30 이하, 왼쪽→오른쪽으로 오름차순.', '상자 하나씩 내고(색만 보임) 큰 숫자가 1점. 7라운드 승부.', '이긴 사람이 다음 사람과 대결, 2연승하면 우승.'],
        draw(H) {
            const { C } = H;
            const cols = ['#111827', '#9ca3af', '#6b7280', '#f8fafc', '#6b7280', '#9ca3af', '#111827'];
            const nums = [0, 1, 2, 3, 5, 9, 9];
            let g = '';
            cols.forEach((c, i) => {
                const x = 50 + i * 84;
                g += H.r(x, 120, 70, 110, { rx: 10, f: c, st: '#475569' });
                g += H.r(x + 15, 260, 40, 40, { rx: 6, f: C.gold }) + H.t(x + 35, 288, nums[i], { s: 22, a: 'middle', c: C.bg, w: 900 });
            });
            g += H.t(340, 350, '합 29 ≤ 30 · 오름차순 ✔', { s: 20, a: 'middle', c: C.green, w: 800 });
            g += H.r(160, 400, 120, 80, { rx: 10, f: '#9ca3af' }) + H.t(220, 450, '?', { s: 30, a: 'middle', c: C.bg, w: 900 });
            g += H.t(340, 450, 'vs', { s: 24, a: 'middle', c: C.muted });
            g += H.r(400, 400, 120, 80, { rx: 10, f: '#111827', st: '#475569' }) + H.t(460, 450, '?', { s: 30, a: 'middle', w: 900 });
            return g;
        }
    },
    {
        slug: 'bid-gomoku', name: '입찰 오목', tags: ['6일차 유배지 결정전', '입찰 + 오목', '1:1'],
        rules: ['13×13 판. 선택자가 한 줄로 이어진 빈칸 3개를 골라요.', '두 사람이 칸마다 몰래 점수를 걸고, 더 많이 건 쪽이 그 칸에 돌을 놓아요.', '매 라운드 10점 + 안 쓴 점수의 절반 이월. 건 점수는 사라짐.', '정확히 5목(6목은 X)을 먼저 만들면 승리.'],
        draw(H) {
            const { C } = H;
            const s = 36, x0 = 110, y0 = 30, n = 13;
            let g = H.r(x0 - 18, y0 - 18, 12 * s + 36, 12 * s + 36, { rx: 8, f: '#c08a4a' });
            for (let k = 0; k < n; k++) { g += H.l(x0, y0 + k * s, x0 + 12 * s, y0 + k * s, { st: '#5b3a1a', sw: 1.2 }) + H.l(x0 + k * s, y0, x0 + k * s, y0 + 12 * s, { st: '#5b3a1a', sw: 1.2 }); }
            [[5, 5, 1], [6, 6, 1], [7, 7, 1], [6, 5, 0], [5, 7, 0], [8, 6, 0], [4, 8, 0]].forEach(([i, j, b]) => { g += H.c(x0 + i * s, y0 + j * s, 15, { f: b ? '#111' : '#f8fafc', st: '#000', sw: 1 }); });
            [[8, 8], [9, 9], [4, 4]].forEach(([i, j]) => { g += H.c(x0 + i * s, y0 + j * s, 15, { st: C.red, sw: 4 }); });
            g += H.pill(470, 470, '4 · 3 · 3 vs 2 · 5 · 3', { s: 16, f: C.bg, c: C.gold, w: 190 });
            return g;
        }
    },
    {
        slug: 'animal-card-janggi', name: '동물 카드 장기', tags: ['7일차 결승 1', '카드 순서 전략', '1:1'],
        rules: ['5×6 판, 각자 왕 말 1 + 작은 말 3.', '동물 카드 5장(쥐·원숭이·기린·코끼리·말)의 사용 순서를 몰래 정해 뒤집어 둬요.', '차례마다 다음 카드를 공개하고 그 움직임대로 말 하나를 이동. 겹치면 잡기.', '상대 왕을 잡거나 내 왕이 상대 왕의 시작 칸에 가면 승리. 3판 2선승.'],
        draw(H) {
            const { C } = H;
            const s = 62, x0 = 40, y0 = 40;
            let g = H.grid(x0, y0, 5, 6, s, { st: C.muted, sw: 1.5 });
            const pc = (i, j, big, c) => H.c(x0 + i * s + s / 2, y0 + j * s + s / 2, big ? 24 : 16, { f: c, st: '#fff', sw: 2 }) + (big ? H.t(x0 + i * s + s / 2, y0 + j * s + s / 2 + 7, '왕', { s: 16, a: 'middle', w: 900 }) : '');
            g += pc(2, 5, 1, C.blue) + pc(1, 4, 0, C.blue) + pc(2, 4, 0, C.blue) + pc(3, 4, 0, C.blue);
            g += pc(2, 0, 1, C.red) + pc(1, 1, 0, C.red) + pc(2, 1, 0, C.red) + pc(3, 1, 0, C.red);
            [['🐭', '상하좌우 1'], ['🐵', '8방향 1'], ['🦒', '직선 2'], ['🐘', '대각선 1~2'], ['🐴', '2칸+꺾어 1']].forEach(([e, d], k) => {
                const y = 40 + k * 92;
                g += H.r(400, y, 250, 80, { rx: 12, f: k === 0 ? '#1d4ed8' : '#1e293b', st: k === 0 ? '#93c5fd' : '#334155' });
                g += H.t(436, y + 52, e, { s: 30, a: 'middle' }) + H.t(470, y + 48, d, { s: 18, w: 700 });
            });
            return g;
        }
    },
    {
        slug: 'color-pair-link', name: '색 짝 잇기', tags: ['7일차 결승 2', '배치 + 불가능 선언', '1:1'],
        rules: ['10×10 판에 14색 말(색마다 2개)을 번갈아 놓아요(한 번에 다른 색 2개).', '같은 색 두 말은 6칸 이상 경로로 이어질 수 있어야 하고, 경로끼리 겹치면 안 돼요.', '상대 배치 후 "불가능!" 선언 → 상대가 5분 안에 모든 경로를 증명해야 해요.', '증명 성공/실패로 1점. 3점 먼저 승리.'],
        draw(H) {
            const { C } = H;
            const s = 48, x0 = 100, y0 = 25;
            let g = H.grid(x0, y0, 10, 10, s, { st: '#2b3870', sw: 1 });
            const path = (cells, c) => { let d = ''; cells.forEach(([i, j], k) => { d += `${k ? 'L' : 'M'}${x0 + i * s + s / 2} ${y0 + j * s + s / 2}`; }); g += H.p(d, { st: c, sw: 10 }); [cells[0], cells[cells.length - 1]].forEach(([i, j]) => { g += H.c(x0 + i * s + s / 2, y0 + j * s + s / 2, 17, { f: c, st: '#fff', sw: 2 }); }); };
            path([[1, 1], [1, 2], [1, 3], [2, 3], [3, 3], [4, 3], [4, 2]], C.red);
            path([[6, 1], [7, 1], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5]], C.blue);
            path([[2, 6], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [6, 6]], C.green);
            g += H.c(x0 + 5.5 * s, y0 + 4.5 * s, 17, { f: C.yellow, st: '#fff', sw: 2 }) + H.c(x0 + 7.5 * s, y0 + 8.5 * s, 17, { f: C.purple, st: '#fff', sw: 2 });
            return g;
        }
    },
    {
        slug: 'equation-signal', name: '수식 신호등', tags: ['7일차 결승 3', '수식 추리', '1:1'],
        rules: ['각자 9칸짜리 참인 수식을 몰래 정해요(0~9, + − × ÷ = ^).', '서로 상대 수식을 추측해 9칸을 채우면 칸마다 신호가 켜져요.', '초록 = 자리까지 맞음, 노랑 = 있지만 다른 자리, 빨강 = 없음.', '모든 칸을 초록으로 먼저 만든 사람이 승리.'],
        draw(H) {
            const { C } = H;
            const ans = [...'123+4=127'];
            const judge = (gs) => {
                const res = Array(9).fill('r');
                const left = {};
                ans.forEach((ch, i) => { if (gs[i] === ch) res[i] = 'g'; else left[ch] = (left[ch] || 0) + 1; });
                gs.forEach((ch, i) => { if (res[i] !== 'g' && left[ch] > 0) { res[i] = 'y'; left[ch] -= 1; } });
                return [...gs, res.join('')];
            };
            const rows = ['45+67=112', '127-4=123', '123+4=127'].map((x) => judge([...x]));
            const col = { g: C.green, y: C.yellow, r: '#b91c1c' };
            let g = '';
            rows.forEach((r, j) => {
                for (let i = 0; i < 9; i++) {
                    const x = 52 + i * 66, y = 70 + j * 120;
                    g += H.r(x, y, 58, 74, { rx: 10, f: col[r[9][i]] }) + H.t(x + 29, y + 50, r[i], { s: 32, a: 'middle', w: 900 });
                }
            });
            g += H.t(340, 470, '세 번째 추측에서 전부 초록!', { s: 20, a: 'middle', c: C.green, w: 800 });
            return g;
        }
    }
];
