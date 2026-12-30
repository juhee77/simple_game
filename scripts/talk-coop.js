// '말로 협동' 게임 공용 도우미 (깜깜 저택, 쌍둥이 괴물 찾기)
//
// 두 폰은 서로 통신하지 않는다. 네 자리 번호를 씨앗으로 같은 문제를 각자 만들고,
// '짝 확인 그림'으로 번호가 맞았는지 눈으로 본다. 그래서 페이지만 열려 있으면 인터넷이 없어도 된다.
// 화면을 건드리는 것은 모두 함수 안에 있어서 node에서도 그대로 불러 시험할 수 있다.
const Talk = (() => {
    // ── 씨앗이 같으면 언제나 같은 순서로 나오는 난수 ──
    function seeded(text) {
        let h = 2166136261;
        for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
        return () => {
            h = (h + 0x6D2B79F5) | 0;
            let t = Math.imul(h ^ (h >>> 15), 1 | h);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const int = (n, r) => Math.floor(r() * n);
    const pick = (list, r) => list[int(list.length, r)];
    function shuffled(list, r) {
        const a = [...list];
        for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1, r); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }
    const MATES = ['🐳', '🦊', '🐸', '🐼', '🦉', '🐙', '🦒', '🐢', '🦀', '🐝', '🍉', '🍋', '🍄', '🌵', '🎈', '🎺', '🧦', '🔑', '🧲', '🪁'];
    const mateOf = (game, code) => pick(MATES, seeded(`${game}:mate:${code}`));

    // ── 화면 ──
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        if (tag === 'button') node.type = 'button';
        return node;
    }
    // 한 번 누른 손가락이 다음 화면의 버튼까지 누르지 않게 잠깐 막는다
    let readyAt = 0;
    const hold = (ms = 400) => { readyAt = performance.now() + ms; };
    const ready = () => performance.now() >= readyAt;
    const tap = (node, fn) => node.addEventListener('click', () => { if (!ready()) return; hold(); fn(); });

    // 번호 넣는 칸: 숫자 네 자리가 되고 valid를 통과해야 버튼이 켜진다
    function codeBox(input, button, valid, open) {
        const check = () => { input.value = input.value.replace(/\D/g, '').slice(0, 4); button.disabled = !valid(input.value); };
        input.addEventListener('input', check);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && valid(input.value)) { input.blur(); open(input.value); } });
        tap(button, () => { input.blur(); open(input.value); });
        return (value) => { input.value = value; check(); };
    }
    async function sendLink(hash, title, text) {
        const url = `${location.origin}${location.pathname}#${hash}`;
        if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(url); gameAlert('링크를 복사했어요. 같이 할 사람에게 보내 주세요.'); } catch { gameAlert(`같이 할 폰에서 이 페이지를 열어 주세요. ${text}`); }
    }

    // 하는 동안 화면이 꺼지지 않게
    let lock = null, wanted = false;
    async function awake(want = wanted) {
        wanted = want;
        if (!('wakeLock' in navigator)) return;
        try {
            const on = wanted && !document.hidden;
            if (on && !lock) { const got = lock = await navigator.wakeLock.request('screen'); got.addEventListener('release', () => { if (lock === got) lock = null; }); }
            else if (!on && lock) { const old = lock; lock = null; await old.release(); }
        } catch { lock = null; /* 배터리 절약 모드 등 */ }
    }

    // 소리는 첫 터치 뒤에만 켜지므로 누를 때마다 깨운다
    let audio = null;
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => awake());
        document.addEventListener('click', () => {
            try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { /* 소리 없이 진행 */ }
        }, true);
    }
    function beep(freq, at = 0, length = 0.14, volume = 0.14, type = 'sine', slide = 0) {
        if (!audio) return;
        try {
            const t = audio.currentTime + at, osc = audio.createOscillator(), gain = audio.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t);
            if (slide) osc.frequency.linearRampToValueAtTime(slide, t + length);
            gain.gain.setValueAtTime(volume, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + length);
            osc.connect(gain).connect(audio.destination);
            osc.start(t);
            osc.stop(t + length);
        } catch { /* 소리 없이 진행 */ }
    }
    const buzz = (p) => { if ('vibrate' in navigator) { try { navigator.vibrate(p); } catch { /* 무시 */ } } };

    const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    return { seeded, int, pick, shuffled, mateOf, el, hold, ready, tap, codeBox, sendLink, awake, beep, buzz, clock };
})();
if (typeof module !== 'undefined') module.exports = Talk;
