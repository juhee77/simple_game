// 오늘의 도전 공용 모듈: 메인 화면(진행 상황)과 games/daily-challenge.html이 함께 쓴다.
// game-common.js 뒤에 불러온다 (todayKey · isGameBlocked · dailyPlays를 쓴다).
//
// 후보는 '혼자서', '짧게', '끝이 분명한' 게임만 넣는다. 각 게임은 끝났을 때 markGameCompleted를 부른다.
//   daily: true  날마다 바뀌는 퍼즐이 있는 게임. 오늘 퍼즐을 끝내야 완료이고, 모아 보기에도 나온다.
//                주소에 ?from=daily가 붙어 오면 오늘 퍼즐을 바로 연다 (game-common.js의 openedFromDaily).
//   없으면       한 판을 끝내면 완료다.
//
// 뽑는 규칙: 종류(머리 쓰기·손 빠르기·가볍게)마다 후보를 섞어 한 바퀴 돌고 다시 섞는다.
// 날짜로만 정하므로 누구에게나 같고, 한 종류가 14개를 넘지 않으면 어느 달이든 모든 후보가 한 번은 나온다.
// 후보를 넣거나 빼면 그날부터 순서가 바뀐다. 이미 찍힌 도장은 그대로 남는다.
const Daily = (() => {
    const KINDS = [
        { id: 'think', label: '머리 쓰기', icon: '🧠' },
        { id: 'quick', label: '손 빠르기', icon: '⚡' },
        { id: 'light', label: '가볍게', icon: '🎈' }
    ];
    const ALL = [
        { slug: 'nonogram', kind: 'think', icon: '🔲', name: '노노그램', goal: '숫자 힌트로 숨은 그림 칠하기', daily: true },
        { slug: 'star-finder', kind: 'think', icon: '⭐', name: '별 자리 찾기', goal: '줄과 구역마다 별 하나씩 놓기', daily: true },
        { slug: 'island-bridges', kind: 'think', icon: '🌉', name: '섬 다리 잇기', goal: '숫자만큼 다리를 놓아 섬 모두 잇기', daily: true },
        { slug: 'lamp-lighter', kind: 'think', icon: '💡', name: '전등 달기', goal: '전등을 달아 모든 칸 밝히기', daily: true },
        { slug: 'tent-camp', kind: 'think', icon: '⛺', name: '텐트 치기', goal: '나무마다 텐트 하나씩 치기', daily: true },
        { slug: 'fence-loop', kind: 'think', icon: '🪵', name: '울타리 고리', goal: '숫자에 맞는 고리 하나 그리기', daily: true },
        { slug: 'alpha-vault', kind: 'think', icon: '🔐', name: '알파벳 금고', goal: '단서에 모두 맞는 카드 4장 찾기', daily: true },
        { slug: 'equation-signal', kind: 'think', icon: '🚦', name: '수식 신호등', goal: '숨은 수식을 8번 안에 맞히기', daily: true },
        { slug: 'sokoban', kind: 'think', icon: '📦', name: '창고지기', goal: '아무 스테이지나 하나 통과하기' },
        { slug: 'minesweeper', kind: 'think', icon: '💣', name: '지뢰찾기', goal: '지뢰를 피해 모든 칸 열기 (이겨야 완료)' },

        { slug: 'pulse-tap', kind: 'quick', icon: '🥁', name: '네온 리듬 배틀', goal: '오늘의 곡 한 번 끝까지 치기', daily: true },
        { slug: 'math', kind: 'quick', icon: '➗', name: '1분 산수', goal: '60초 안에 최대한 많이 계산하기' },
        { slug: 'stroop', kind: 'quick', icon: '🎨', name: '색상 혼란 테스트', goal: '단어 뜻 말고 글자 색 고르기' },
        { slug: 'typing-racer', kind: 'quick', icon: '⌨️', name: '타이핑 레이서', goal: '문장을 정확하고 빠르게 치기' },
        { slug: 'whack', kind: 'quick', icon: '🔨', name: '두더지 잡기', goal: '제한 시간 안에 최대한 많이 잡기' },

        { slug: 'two-letter-guess', kind: 'light', icon: '🟩', name: '두 글자 추리', goal: '오늘의 단어를 6번 안에 맞히기', daily: true },
        { slug: 'color-matcher', kind: 'light', icon: '🎨', name: '네온 색상 감각 대결', goal: '3초 본 색을 외워 똑같이 만들기', daily: true },
        { slug: 'memory', kind: 'light', icon: '🃏', name: '카드 뒤집기', goal: '숨겨진 카드의 짝 모두 찾기' },
        { slug: 'sequence', kind: 'light', icon: '🧠', name: '순서 기억', goal: '빛나는 순서를 그대로 따라 누르기' },
        { slug: 'sliding-puzzle', kind: 'light', icon: '🧩', name: '슬라이딩 퍼즐', goal: '빈칸을 밀어 숫자 정렬하기' }
    ];
    const POOL = ALL.filter((g) => !isGameBlocked(g.slug));   // 저작권 검토로 닫아 둔 게임은 빼고 뽑는다
    const PUZZLES = POOL.filter((g) => g.daily);

    // ── 날짜 ──
    const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
    function shiftDate(key, delta) {
        const [y, m, d] = key.split('-').map(Number);
        return todayKey(new Date(y, m - 1, d + delta));
    }

    // ── 오늘의 3개 ──
    function seededRandom(text) {
        let h = 2166136261;
        for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
        return () => {
            h = (h + 0x6D2B79F5) | 0;
            let t = Math.imul(h ^ (h >>> 15), 1 | h);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function shuffled(kind, lap) {
        const rnd = seededRandom(`daily|${kind}|${lap}`);
        const list = POOL.filter((g) => g.kind === kind);
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    }
    function pick(kind, day) {
        const size = POOL.filter((g) => g.kind === kind).length;
        const lap = Math.floor(day / size);
        const list = shuffled(kind, lap);
        // 바퀴가 바뀌는 날 어제와 같은 게임이 나오지 않게 (맨 끝은 바꾸지 않으므로 앞 바퀴의 마지막은 그대로다)
        if (size > 2 && list[0] === shuffled(kind, lap - 1)[size - 1]) [list[0], list[1]] = [list[1], list[0]];
        return list[day % size];
    }
    const picksOf = (key) => KINDS.map((k) => pick(k.id, dayNumber(key)));

    // ── 끝냈는지 ──
    // 새로 저장하는 기록(dailyPlays)에 없고 예전 표시(daily-play:slug)만 있으면, 이 기능이 생기기 전에 끝낸 것이라 인정한다.
    function resultOf(game, key) {
        const p = dailyPlays()[key]?.[game.slug];
        if (p) return !game.daily || p.puzzle ? { text: p.text || '' } : null;
        return key === todayKey() && gameCompletedToday(game.slug) ? { text: '' } : null;
    }

    // ── 연속 기록 ──
    const STATE_KEY = 'daily-hub-state';   // 처음 만든 때부터 쓰던 키와 모양. saved(지켜 준 날)만 더했다
    const isKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
    function loadState() {
        try {
            const s = JSON.parse(localStorage.getItem(STATE_KEY));
            if (s && typeof s === 'object') {
                return {
                    last: isKey(s.last) ? s.last : null,
                    streak: Number(s.streak) || 0,
                    best: Number(s.best) || 0,
                    history: Array.isArray(s.history) ? s.history.filter(isKey) : [],
                    saved: Array.isArray(s.saved) ? s.saved.filter(isKey) : []
                };
            }
        } catch { /* 접근이 막혀도 화면은 떠야 한다 */ }
        return { last: null, streak: 0, best: 0, history: [], saved: [] };
    }
    function saveState(s) {
        try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch { /* 무시 */ }
    }

    // 딱 하루를 놓쳤고 그 달에 아직 지켜 준 적이 없으면 연속 기록을 이어 준다 (이틀 이상 이어 온 기록부터)
    const canSave = (state, missed) => state.streak >= 2 && !state.saved.some((k) => k.slice(0, 7) === missed.slice(0, 7));

    function stamp(state, key) {
        const gap = state.last ? dayNumber(key) - dayNumber(state.last) : Infinity;
        if (gap <= 0) return false;
        const missed = shiftDate(key, -1);
        if (gap === 1) state.streak += 1;
        else if (gap === 2 && canSave(state, missed)) { state.saved.push(missed); state.streak += 1; }
        else state.streak = 1;
        state.last = key;
        state.best = Math.max(state.best, state.streak);
        if (!state.history.includes(key)) state.history.push(key);
        return true;
    }

    // 3개를 모두 끝낸 날에 도장을 찍는다. 끝내고 이 화면을 안 열었던 날도 기록을 보고 뒤늦게 찍어 준다.
    function sync() {
        const today = todayKey(), state = loadState();
        const days = [...new Set([...Object.keys(dailyPlays()), today])].filter((k) => isKey(k) && k <= today).sort();
        let changed = false;
        for (const key of days) {
            if (state.last && key <= state.last) continue;
            if (picksOf(key).every((g) => resultOf(g, key))) changed = stamp(state, key) || changed;
        }
        if (changed) saveState(state);
        return state;
    }

    // 지금 이어지고 있는 연속 일수. 끊겼으면 0
    function streakOf(state, today) {
        if (!state.last) return { days: 0, rescue: false };
        const gap = dayNumber(today) - dayNumber(state.last);
        if (gap <= 1) return { days: state.streak, rescue: false };
        if (gap === 2 && canSave(state, shiftDate(today, -1))) return { days: state.streak, rescue: true };
        return { days: 0, rescue: false };
    }

    function status() {
        const today = todayKey(), state = sync();
        const picks = picksOf(today).map((game, i) => ({ game, kind: KINDS[i], result: resultOf(game, today) }));
        const puzzles = PUZZLES.map((game) => ({ game, result: resultOf(game, today) }));
        const stamped = state.last === today;
        const { days, rescue } = streakOf(state, today);
        return {
            today, state, picks, puzzles, stamped, streak: days, rescue,
            done: picks.filter((p) => p.result).length,
            savedThisMonth: state.saved.some((k) => k.slice(0, 7) === today.slice(0, 7))
        };
    }

    return { KINDS, POOL, PUZZLES, picksOf, shiftDate, status };
})();
