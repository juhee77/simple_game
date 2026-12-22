// 모임 명단 — 이름을 한 번만 적고 사다리·팀 나누기·순서 정하기 같은 도구에서 같이 쓴다 (#208)
//
// 이름을 받는 도구가 저마다 명단을 따로 받고 있어서, 도구를 옮길 때마다 같은 이름을 다시 적어야 했다.
// 명단은 이 기기의 localStorage에만 두고 서버로 보내지 않는다.
//
//   Roster.attach({ input: textarea })            줄바꿈·쉼표로 받는 입력칸에 붙이기
//   Roster.attach({ mount, get, set })            이름을 태그로 들고 있는 도구에 붙이기
//   handle.remember()                             도구를 실제로 돌렸을 때: 최근 명단으로 기억
//   handle.changed()                              get/set을 쓰는 도구가 명단을 바꿨을 때
//
// game-common.js 뒤에 불러와야 한다 (gameAlert와 모달 스타일을 같이 쓴다).

const Roster = (() => {
    const KEY = 'roster:v1';
    const MAX_PEOPLE = 100;
    const MAX_NAME = 40;
    const MAX_GROUPS = 12;
    const MAX_RECENT = 3;

    // 공백으로는 나누지 않는다. "김 주희"가 두 명이 되기 때문이다.
    function parse(text) {
        return String(text ?? '').split(/[,，\n\r\t]+/).map((s) => s.trim()).filter(Boolean);
    }

    function clean(list) {
        if (!Array.isArray(list)) return [];
        return list.filter((v) => typeof v === 'string').map((v) => v.trim().slice(0, MAX_NAME)).filter(Boolean).slice(0, MAX_PEOPLE);
    }

    const keyOf = (people) => [...people].sort().join('\n');
    const same = (a, b) => keyOf(a) === keyOf(b);

    // ── 저장소 ──
    function read() {
        let raw = null;
        try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* 깨진 저장본은 무시 */ }
        const groups = (Array.isArray(raw?.groups) ? raw.groups : [])
            .map((g) => ({ name: typeof g?.name === 'string' ? g.name.trim() : '', people: clean(g?.people) }))
            .filter((g) => g.name && g.people.length);
        const recent = (Array.isArray(raw?.recent) ? raw.recent : []).map(clean).filter((p) => p.length);
        return { groups, recent };
    }

    function write(data) {
        try {
            localStorage.setItem(KEY, JSON.stringify(data));
            return true;
        } catch {
            return false;   // 시크릿 모드 등. 명단을 못 외울 뿐 도구는 그대로 쓸 수 있다
        }
    }

    function remember(people) {
        const list = clean(people);
        if (list.length < 2) return;
        const data = read();
        data.recent = [list, ...data.recent.filter((r) => !same(r, list))].slice(0, MAX_RECENT);
        write(data);
    }

    // 같은 이름이 있으면 바꿔 쓴다
    function saveGroup(name, people) {
        const data = read();
        const list = clean(people);
        const i = data.groups.findIndex((g) => g.name === name);
        if (i < 0 && data.groups.length >= MAX_GROUPS) return 'full';
        if (i < 0) data.groups.push({ name, people: list });
        else data.groups[i] = { name, people: list };
        return write(data) ? 'ok' : 'fail';
    }

    function forget(source) {
        const data = read();
        if (source.group) data.groups = data.groups.filter((g) => g.name !== source.group);
        // 명단을 지우면 같은 사람들로 남아 있던 최근 기록도 같이 지운다. 안 그러면 지워도 다시 나타난다.
        data.recent = data.recent.filter((r) => !same(r, source.people));
        write(data);
    }

    // 고를 수 있는 명단들. 저장한 명단과 사람이 똑같은 최근 기록은 겹치므로 뺀다.
    function sources() {
        const { groups, recent } = read();
        const list = groups.map((g) => ({ group: g.name, label: g.name, people: g.people }));
        recent.forEach((people) => {
            if (groups.some((g) => same(g.people, people))) return;
            const rest = people.length - 1;
            list.push({ group: null, label: `🕘 ${people[0]} 외 ${rest}명`, people });
        });
        const last = recent[0];
        const start = last ? list.findIndex((s) => same(s.people, last)) : 0;
        return { list, start: Math.max(0, start) };
    }

    // ── 화면 ──
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;   // 이름은 HTML로 해석하지 않는다
        if (tag === 'button') node.type = 'button';
        return node;
    }

    function injectStyles() {
        injectRulesStyles();   // 도움말·알림과 같은 모달 모양
        if (document.getElementById('roster-styles')) return;
        const style = document.createElement('style');
        style.id = 'roster-styles';
        style.textContent = `
.roster-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 0}
.roster-row button{min-height:40px;padding:0 14px;border-radius:999px;font:inherit;font-size:.9rem;font-weight:700;cursor:pointer}
.roster-open{background:var(--accent-soft,#eef0ff);color:var(--accent-ink,#3730a3);border:1px solid transparent}
.roster-clear{background:none;color:var(--text-2,#4b5565);border:1px solid var(--line,#e3e7ef)}
.roster-row button:focus-visible,.roster-box button:focus-visible{outline:3px solid var(--focus,#a5b4fc);outline-offset:2px}
.roster-box h3{margin:16px 0 8px;font-size:.92rem;font-weight:700;color:var(--text-2,#4b5565)}
.roster-chips{display:flex;flex-wrap:wrap;gap:8px}
.roster-chips button{min-height:40px;padding:6px 14px;border-radius:12px;border:1px solid var(--line,#e3e7ef);
 background:var(--surface-2,#f5f7fb);color:var(--text,#141a2a);font:inherit;font-size:.95rem;font-weight:600;cursor:pointer;
 max-width:100%;overflow-wrap:anywhere;text-align:left}
.roster-chips button[aria-pressed=true]{background:var(--accent-soft,#eef0ff);border-color:var(--accent,#4f46e5);color:var(--accent-ink,#3730a3)}
.roster-people button[aria-pressed=false]{opacity:.6;text-decoration:line-through}
.roster-note{margin:12px 0 0;font-size:.85rem;line-height:1.55;color:var(--muted,#5f6b7a)}
.roster-save{display:flex;gap:8px}
.roster-save input{flex:1;min-width:0;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--line,#e3e7ef);
 background:var(--surface-2,#f5f7fb);color:var(--text,#141a2a);font:inherit;font-size:16px}
.roster-save button{min-height:44px;padding:0 16px;border-radius:12px;border:1px solid var(--line,#e3e7ef);
 background:var(--surface,#fff);color:var(--text,#141a2a);font:inherit;font-weight:700;cursor:pointer}
.roster-foot{display:flex;justify-content:space-between;gap:8px;margin-top:8px}
.roster-foot button{min-height:40px;padding:0 8px;border:none;background:none;color:var(--text-2,#4b5565);font:inherit;font-size:.9rem;font-weight:600;cursor:pointer}
.roster-box .rules-close:disabled{opacity:.45;cursor:default}
`;
        document.head.appendChild(style);
    }

    function openSheet({ get, set, canSave, note, onDone }) {
        injectStyles();
        const opener = document.activeElement;
        const overlay = el('div', 'rules-overlay');
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', '모임 명단');
        const box = el('div', 'rules-box roster-box');
        overlay.appendChild(box);

        let { list, start: picked } = sources();
        let on = new Set();
        let armed = false;   // 지우기는 두 번 눌러야 한다
        const pick = (i) => {
            picked = i;
            on = new Set((list[i]?.people || []).map((_, k) => k));
            armed = false;
        };
        pick(picked);

        const close = () => {
            document.removeEventListener('keydown', onKey);
            overlay.remove();
            if (opener && opener.isConnected) opener.focus({ preventScroll: true });
        };
        const onKey = (e) => {
            // 알림 창이 위에 떠 있으면 그쪽이 먼저 닫힌다
            if (e.key === 'Escape' && document.body.lastElementChild === overlay) close();
        };

        const render = () => {
            const keepScroll = box.scrollTop;
            box.textContent = '';
            box.appendChild(el('h2', 'rules-heading', '📋 모임 명단'));
            const source = list[picked];

            if (!source) {
                box.appendChild(el('p', 'roster-note', '아직 저장한 명단이 없어요. 이름을 적고 한 번 쓰면 자동으로 기억해서, 다른 도구에서 바로 불러올 수 있어요.'));
            } else {
                const tabs = el('div', 'roster-chips');
                list.forEach((s, i) => {
                    const b = el('button', '', s.group ? `${s.label} (${s.people.length})` : s.label);
                    b.setAttribute('aria-pressed', String(i === picked));
                    b.onclick = () => { pick(i); render(); };
                    tabs.appendChild(b);
                });
                box.appendChild(tabs);

                box.appendChild(el('h3', '', '오늘 빠진 사람은 눌러서 빼세요'));
                const people = el('div', 'roster-chips roster-people');
                source.people.forEach((name, i) => {
                    const b = el('button', '', name);
                    b.setAttribute('aria-pressed', String(on.has(i)));
                    b.onclick = () => {
                        if (on.has(i)) on.delete(i); else on.add(i);
                        b.setAttribute('aria-pressed', String(on.has(i)));
                        syncApply();
                    };
                    people.appendChild(b);
                });
                box.appendChild(people);
                if (note) box.appendChild(el('p', 'roster-note', note));

                const apply = el('button', 'rules-close roster-apply');
                const syncApply = () => {
                    apply.textContent = on.size ? `${on.size}명 넣기` : '넣을 사람을 골라 주세요';
                    apply.disabled = !on.size;
                };
                syncApply();
                apply.onclick = () => {
                    const chosen = source.people.filter((_, i) => on.has(i));
                    if (canSave) remember(get());   // 바꾸기 전에 적어 둔 이름도 최근 명단에 남긴다
                    remember(chosen);
                    close();
                    set(chosen);
                    onDone();
                };
                box.appendChild(apply);
            }

            const now = canSave ? clean(get()) : [];
            if (now.length >= 2) {
                box.appendChild(el('h3', '', `지금 적은 ${now.length}명을 이름 붙여 저장`));
                const row = el('div', 'roster-save');
                const input = el('input');
                input.type = 'text';
                input.maxLength = 12;
                input.placeholder = '예: 회사, 동아리';
                input.setAttribute('aria-label', '명단 이름');
                input.enterKeyHint = 'done';
                const save = el('button', '', '저장');
                save.onclick = () => {
                    const name = input.value.trim();
                    if (!name) { input.focus(); return; }
                    const replaced = list.some((s) => s.group === name);
                    const result = saveGroup(name, now);
                    if (result === 'full') { gameAlert(`명단은 ${MAX_GROUPS}개까지 저장할 수 있어요. 안 쓰는 명단을 먼저 지워 주세요.`); return; }
                    if (result === 'fail') { gameAlert('이 브라우저에서는 저장할 수 없어요. 시크릿 모드라면 일반 창에서 열어 주세요.'); return; }
                    list = sources().list;
                    pick(list.findIndex((s) => s.group === name));
                    render();
                    gameAlert(replaced ? `'${name}' 명단을 새 이름들로 바꿨어요.` : `'${name}' 명단을 저장했어요.`);
                };
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save.click(); }
                });
                row.append(input, save);
                box.appendChild(row);
            }

            box.appendChild(el('p', 'roster-note', '명단은 이 기기에만 저장되고 어디에도 보내지 않아요.'));
            const foot = el('div', 'roster-foot');
            const del = el('button', '', armed ? '한 번 더 누르면 지워요' : '이 명단 지우기');
            del.hidden = !source;
            del.onclick = () => {
                if (!armed) { armed = true; render(); box.querySelector('.roster-foot button').focus(); return; }
                forget(source);
                ({ list } = sources());
                pick(0);
                render();
            };
            const done = el('button', '', '닫기');
            done.onclick = close;
            foot.append(del, done);
            box.appendChild(foot);
            box.scrollTop = keepScroll;
        };

        render();
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(overlay);
        (box.querySelector('.roster-apply') || box.querySelector('input') || box.querySelector('.roster-foot button:last-child')).focus();
    }

    // ── 도구에 붙이기 ──
    // input    이름을 줄바꿈·쉼표로 받는 입력칸. 이것만 주면 get/set은 알아서 한다
    // mount    버튼 줄을 넣을 자리 (없으면 입력칸 바로 아래)
    // draft    적던 이름을 새로고침해도 남길지. 도구가 스스로 저장하면 false
    // canSave  이름이 아닌 것(메뉴 등)도 받는 도구는 false: 적힌 것을 명단으로 저장하지 않는다
    // canClear '비우기' 버튼을 보일지. 도구에 비우기가 따로 있으면 false
    // note     불러오기 전에 알려 줄 말
    function attach({ input, mount, get, set, draft = true, canSave = true, canClear = canSave, note = '' }) {
        injectStyles();
        const readNames = get || (() => parse(input.value));
        const setNames = set || ((names) => {
            input.value = names.join('\n');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        const slug = location.pathname.split('/').pop().replace(/\.html$/, '');
        const draftKey = `roster:draft:${slug}`;

        const row = el('div', 'roster-row');
        const open = el('button', 'roster-open', '📋 명단 불러오기');
        const clear = el('button', 'roster-clear', '비우기');
        row.append(open, clear);
        if (mount) mount.appendChild(row);
        else input.insertAdjacentElement('afterend', row);

        const changed = () => {
            const names = readNames();
            clear.hidden = !canClear || !names.length;
            if (!draft) return;
            try {
                if (names.length) localStorage.setItem(draftKey, JSON.stringify(clean(names)));
                else localStorage.removeItem(draftKey);
            } catch { /* 저장 실패는 무시 */ }
        };

        open.onclick = () => openSheet({ get: readNames, set: setNames, canSave, note, onDone: changed });
        clear.onclick = () => {
            remember(readNames());   // 실수로 비워도 '명단 불러오기'에서 되찾을 수 있게
            setNames([]);
            changed();
        };
        if (input) input.addEventListener('input', changed);

        if (draft && !readNames().length) {
            let saved = [];
            try { saved = clean(JSON.parse(localStorage.getItem(draftKey) || 'null')); } catch { /* 깨진 저장본은 무시 */ }
            if (saved.length) setNames(saved);
        }
        changed();

        return { changed, remember: () => remember(readNames()) };
    }

    // 결과를 단톡방에 붙여 넣을 수 있게 복사한다. 클립보드 API가 없는 인앱 브라우저에서는 옛 방식으로 한다.
    async function copyText(text) {
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            const area = el('textarea');
            area.value = text;
            area.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px';
            document.body.appendChild(area);
            area.select();
            let ok = false;
            try { ok = document.execCommand('copy'); } catch { /* 아래에서 안내 */ }
            area.remove();
            if (!ok) return gameAlert('복사하지 못했어요. 화면을 캡처해 주세요.');
        }
        return gameAlert('결과를 복사했어요. 단톡방에 붙여 넣어 보세요! 📋');
    }

    return { parse, attach, copyText };
})();
