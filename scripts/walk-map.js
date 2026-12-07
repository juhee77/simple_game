// ── 걷기 지도 (공용) ──────────────────────────────────────
// 큰 지도 위를 내 캐릭터로 걸어 다니는 화면에 필요한 움직임과 판정만 맡는다 (#167).
// 그림(지도·캐릭터·건물)은 페이지가 그리고, 이 모듈은 그 요소들을 옮기고 판정만 한다.
// 어드벤트 트리 숲 산책(games/advent-tree.html)과 놀이 광장(games/play-plaza.html)이 같이 쓴다.
//
//   const map = WalkMap.create({
//       input: boxEl,              // 손가락·마우스를 받는 요소 (보통 화면 전체 덮개)
//       view: viewEl,              // 보이는 창 (overflow:hidden). 카메라 크기는 이 요소 크기
//       world: worldEl,            // 지도 전체. 카메라만큼 transform으로 옮긴다
//       me: { el, ax, ay },        // 내 캐릭터 요소와 발밑 위치(요소 왼쪽 위에서 몇 px)
//       joy: joyEl,                // 끌기 조이스틱 (자식 하나가 손잡이)
//       steps: stepsEl,            // 발자국을 찍을 곳 (없으면 안 찍는다)
//       mark: markEl,              // 톡한 곳 표시 (지도 안 요소. 톡할 때마다 옮기고 'on' 클래스를 다시 붙인다)
//       w: 1500, h: 1300,          // 지도 크기
//       spawn: { x, y },
//       speed: 230,                // 초당 px
//       solids: [{ x, y, r }, { x, y, w, h }],   // 동그라미(밑동) 또는 네모(건물 벽)
//       spots: [{ x, y, r }],      // 가까이 가면 알려 줄 곳. 가장 가까운 하나만 고른다
//       onNear(i, spot) {},        // 가장 가까운 곳이 바뀔 때 (-1이면 없음)
//       onAct(i, spot) {},         // Enter·Space (가까운 곳이 있을 때)
//       onEscape() {},
//       onMove(me, moving) {},     // 내가 움직일 때마다, 멈출 때 한 번 (같이 걷기에서 위치 보내기)
//       onFrame(dt) {},            // 매 프레임 (따라오는 동물 등). true를 돌려주면 다음 프레임도 돈다
//       tapTarget(target, pt) {},  // 톡한 곳 대신 갈 곳 {x, y}. 없으면 톡한 곳
//       keys: () => true,          // false면 방향키를 받지 않는다 (위에 시트가 떠 있을 때)
//       camY: 0.58,                // 캐릭터를 화면 위에서 몇 % 높이에 둘지
//   });
//   map.start(); map.destroy();
//   map.me / map.cam / map.collide(p, r) / map.walkTo(x, y) / map.place(x, y)
//   map.setSpots(list) / map.setSolids(list) / map.setPeople([{ id, x, y, el, ax, ay }]) / map.person(id)
const WalkMap = (() => {
    const KEY = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', A: 'left', D: 'right', W: 'up', S: 'down' };
    const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 아직 화면을 한 번도 안 눌렀으면(방향키만 썼거나 막 열었을 때) 브라우저가 막으므로 부르지 않는다
    const buzz = (ms) => {
        if (!('vibrate' in navigator) || navigator.userActivation?.hasBeenActive === false) return;
        try { navigator.vibrate(ms); } catch { /* 무시 */ }
    };

    function create(o) {
        const W = o.w;
        const H = o.h;
        const SPEED = o.speed || 230;
        const camY = o.camY ?? 0.58;
        const me = { x: o.spawn?.x ?? W / 2, y: o.spawn?.y ?? H / 2, face: 1, moving: false };
        const cam = { x: 0, y: 0 };
        const people = new Map();   // id → {x, y, tx, ty, face, moving, el, ax, ay}
        let solids = o.solids || [];
        let spots = o.spots || [];
        let input = { joy: null, target: null, keys: new Set() };
        let raf = 0;
        let last = 0;
        let stepAcc = 0;
        let stepN = 0;
        let stuck = 0;
        let near = -1;
        let wasMoving = false;
        let alive = true;
        const offs = [];
        const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
        const vrect = () => o.view.getBoundingClientRect();

        // 부딪힘: 동그라미는 밑동(위아래로 납작한 타원), 네모는 가장 가까운 변으로 밀어낸다. 지도 밖으로는 못 나간다.
        function collide(p, r = 14) {
            for (const s of solids) {
                if (s.w != null) {
                    const x0 = s.x - r, x1 = s.x + s.w + r, y0 = s.y - r * 0.6, y1 = s.y + s.h + r * 0.6;
                    if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) {
                        const m = [p.x - x0, x1 - p.x, p.y - y0, y1 - p.y];
                        const k = m.indexOf(Math.min(...m));
                        if (k === 0) p.x = x0; else if (k === 1) p.x = x1; else if (k === 2) p.y = y0; else p.y = y1;
                    }
                    continue;
                }
                const dx = p.x - s.x;
                const dy = (p.y - s.y) * 1.6;
                const d = Math.hypot(dx, dy);
                const min = s.r + r;
                if (d < min && d > 0.01) { p.x = s.x + (dx / d) * min; p.y = s.y + (dy / d) * min / 1.6; }
            }
            p.x = Math.max(o.pad?.x ?? 30, Math.min(W - (o.pad?.x ?? 30), p.x));
            p.y = Math.max(o.pad?.top ?? 80, Math.min(H - (o.pad?.bottom ?? 20), p.y));
        }

        function footstep() {
            if (!o.steps || reduce()) return;
            const s = document.createElement('i');
            s.style.left = `${(me.x - 4 + (stepN++ % 2 ? 5 : -5)).toFixed(0)}px`;
            s.style.top = `${(me.y - 3).toFixed(0)}px`;
            o.steps.appendChild(s);
            if (o.steps.children.length > 36) o.steps.firstChild.remove();
            setTimeout(() => s.remove(), 4000);
        }

        const put = (el, x, y, ax, ay) => {
            el.style.transform = `translate(${(x - ax).toFixed(1)}px, ${(y - ay).toFixed(1)}px)`;
            el.style.zIndex = String(Math.round(y));
        };

        // 캐릭터·다른 사람·카메라·가까운 곳을 화면에 반영
        function render() {
            if (!alive) return;
            const m = o.me.el;
            put(m, me.x, me.y, o.me.ax, o.me.ay);
            m.classList.toggle('moving', me.moving);
            m.classList.toggle('flip', me.face < 0);
            people.forEach((p) => {
                put(p.el, p.x, p.y, p.ax, p.ay);
                p.el.classList.toggle('moving', p.moving);
                p.el.classList.toggle('flip', p.face < 0);
            });
            const v = vrect();
            cam.x = Math.max(0, Math.min(W - v.width, me.x - v.width / 2));
            cam.y = Math.max(0, Math.min(H - v.height, me.y - v.height * camY));
            if (W < v.width) cam.x = (W - v.width) / 2;
            if (H < v.height) cam.y = (H - v.height) / 2;
            o.world.style.transform = `translate(${(-cam.x).toFixed(1)}px, ${(-cam.y).toFixed(1)}px)`;
            let best = -1;
            let bd = Infinity;
            spots.forEach((s, i) => {
                const d = Math.hypot(s.x - me.x, s.y - me.y);
                if (d < (s.r ?? o.near ?? 125) && d < bd) { bd = d; best = i; }
            });
            if (best !== near) {
                near = best;
                if (best >= 0) buzz(8);
                o.onNear?.(best, spots[best] || null);
            }
        }

        function tick(now) {
            raf = 0;
            if (!alive || document.visibilityState === 'hidden') { last = 0; return; }
            const dt = Math.min(0.05, (now - (last || now)) / 1000);
            last = now;
            let vx = 0;
            let vy = 0;
            const k = input.keys;
            if (k.size) {
                vx = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
                vy = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0);
                input.target = null;
            } else if (input.joy) {
                vx = input.joy.vx;
                vy = input.joy.vy;
            } else if (input.target) {
                const dx = input.target.x - me.x;
                const dy = input.target.y - me.y;
                const d = Math.hypot(dx, dy);
                if (d < 6) input.target = null; else { vx = dx / d; vy = dy / d; }
            }
            const len = Math.hypot(vx, vy);
            const moving = len > 0.05;
            if (moving) {
                const sp = SPEED * Math.min(1, len) / Math.max(len, 1);
                const ox = me.x;
                const oy = me.y;
                me.x += vx * sp * dt;
                me.y += vy * sp * dt;
                collide(me);
                if (Math.abs(vx) > 0.15) me.face = vx > 0 ? 1 : -1;
                stepAcc += Math.hypot(me.x - ox, me.y - oy);
                if (stepAcc > 26) { stepAcc %= 26; footstep(); }
                // 한동안 제자리걸음(무언가에 막힘)이면 목표를 버린다
                if (input.target && dt > 0) {
                    stuck = Math.hypot(me.x - ox, me.y - oy) < SPEED * dt * 0.15 ? stuck + 1 : 0;
                    if (stuck > 12) { input.target = null; stuck = 0; }
                }
            }
            me.moving = moving;
            if (moving || wasMoving) o.onMove?.(me, moving);
            wasMoving = moving;
            // 다른 사람: 받은 좌표로 부드럽게 따라간다. 너무 멀면(다시 들어옴 등) 바로 옮긴다.
            let others = false;
            people.forEach((p) => {
                const dx = p.tx - p.x;
                const dy = p.ty - p.y;
                const d = Math.hypot(dx, dy);
                if (d > 600) { p.x = p.tx; p.y = p.ty; p.moving = false; return; }
                p.moving = d > 2;
                if (!p.moving) return;
                others = true;
                const step = Math.min(d, SPEED * 1.15 * dt);
                p.x += (dx / d) * step;
                p.y += (dy / d) * step;
                if (Math.abs(dx) > 2) p.face = dx > 0 ? 1 : -1;
            });
            const more = o.onFrame?.(dt) === true;
            render();
            if (moving || more || others || input.joy || input.target) raf = requestAnimationFrame(tick);
            else last = 0;
        }
        const kick = () => { if (alive && !raf) { last = 0; raf = requestAnimationFrame(tick); } };

        // ── 입력: 끌면 조이스틱, 톡하면 그 자리까지, 방향키·WASD ──
        let down = null;
        const box = o.input || o.view;
        const ignore = o.ignore || 'button, a, input, textarea, select, label, [data-walk-ignore]';
        on(box, 'pointerdown', (e) => {
            if (e.target.closest(ignore)) return;
            if (down && down.id !== e.pointerId) return;   // 두 번째 손가락은 무시
            down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, target: e.target };
            try { box.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
            o.onTouch?.();
        });
        on(box, 'pointermove', (e) => {
            if (!down || e.pointerId !== down.id) return;
            const dx = e.clientX - down.x;
            const dy = e.clientY - down.y;
            const d = Math.hypot(dx, dy);
            if (!down.moved && d < 10) return;
            down.moved = true;
            // 누른 곳이 가운데, 60px 끌면 최고 속도
            const s = Math.min(1, d / 60);
            input.joy = { vx: (dx / Math.max(d, 1)) * s, vy: (dy / Math.max(d, 1)) * s };
            input.target = null;
            const j = o.joy;
            if (j) {
                const v = vrect();
                j.hidden = false;
                j.style.left = `${down.x - v.left}px`;
                j.style.top = `${down.y - v.top}px`;
                if (j.firstElementChild) j.firstElementChild.style.transform = `translate(${(dx / Math.max(d, 1)) * Math.min(d, 40)}px, ${(dy / Math.max(d, 1)) * Math.min(d, 40)}px)`;
            }
            kick();
        });
        const end = (e) => {
            if (!down || e.pointerId !== down.id) return;
            const g = down;
            down = null;
            input.joy = null;
            if (o.joy) o.joy.hidden = true;
            if (!g.moved && e.type === 'pointerup') {
                const v = vrect();
                const pt = { x: cam.x + (g.x - v.left), y: cam.y + (g.y - v.top) };
                input.target = o.tapTarget?.(g.target, pt) || pt;
                stuck = 0;
                const m = o.mark;
                if (m) {
                    m.style.left = `${Math.round(input.target.x)}px`;
                    m.style.top = `${Math.round(input.target.y)}px`;
                    m.classList.remove('on');
                    void m.offsetWidth;   // 애니메이션 다시 시작
                    m.classList.add('on');
                }
            }
            kick();
        };
        on(box, 'pointerup', end);
        on(box, 'pointercancel', end);
        on(document, 'keydown', (e) => {
            if (!alive || (o.keys && !o.keys())) return;
            if (e.key === 'Escape') { o.onEscape?.(); return; }
            if ((e.key === 'Enter' || e.key === ' ') && near >= 0 && !e.target.closest?.('button, a, input, textarea')) {
                e.preventDefault();
                o.onAct?.(near, spots[near]);
                return;
            }
            if (e.target.closest?.('input, textarea, select')) return;
            const k = KEY[e.key];
            if (k) { e.preventDefault(); input.keys.add(k); kick(); }
        });
        on(document, 'keyup', (e) => { const k = KEY[e.key]; if (k) input.keys.delete(k); });
        on(window, 'blur', () => { input.keys.clear(); });
        on(window, 'resize', () => render());
        on(document, 'visibilitychange', () => {
            if (document.visibilityState === 'hidden') { input = { joy: null, target: null, keys: new Set() }; if (o.joy) o.joy.hidden = true; }
            else kick();
        });

        return {
            me,
            cam,
            collide,
            kick,
            get near() { return near; },
            start() { render(); kick(); },
            /** 그 자리까지 걸어간다 */
            walkTo(x, y) { input.target = { x, y }; stuck = 0; kick(); },
            /** 그 자리로 바로 옮긴다 */
            place(x, y) { me.x = x; me.y = y; collide(me); input.target = null; render(); },
            setSpots(list) { spots = list || []; near = -2; render(); },
            setSolids(list) { solids = list || []; },
            /** 다른 사람 하나의 지금 상태 {x, y, tx, ty, moving, face} (그림을 바꿀 때 읽는다) */
            person: (id) => people.get(id) || null,
            /** 다른 사람 캐릭터. 없어진 id는 요소를 지운다 */
            setPeople(list) {
                const seen = new Set();
                list.forEach((q) => {
                    seen.add(q.id);
                    let p = people.get(q.id);
                    if (!p) {
                        p = { x: q.x, y: q.y, face: 1, moving: false };
                        people.set(q.id, p);
                    }
                    Object.assign(p, { tx: q.x, ty: q.y, el: q.el, ax: q.ax ?? 30, ay: q.ay ?? 80 });
                    if (!p.el.isConnected) o.world.appendChild(p.el);
                });
                people.forEach((p, id) => { if (!seen.has(id)) { p.el.remove(); people.delete(id); } });
                render();
                kick();
            },
            render,
            destroy() {
                alive = false;
                cancelAnimationFrame(raf);
                raf = 0;
                offs.forEach((f) => f());
                offs.length = 0;
            }
        };
    }

    return { create };
})();
