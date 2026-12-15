// 로컬 wrangler dev를 새 임시 DB로 띄워서 API를 처음부터 끝까지 확인한다.
// 실행: npm test   (Cloudflare 계정 없이 돈다)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const ORIGIN = 'https://juhee77.github.io';
const WRANGLER = join(ROOT, 'node_modules', '.bin', 'wrangler');
let dev;
let dir;
let ipSeq = 0;

before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'tree-api-'));
    execFileSync(WRANGLER, ['d1', 'migrations', 'apply', 'advent-tree', '--local', '--persist-to', dir], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, CI: '1' } });
    dev = spawn(WRANGLER, ['dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', dir, '--var', 'ALLOW_DEV:1', '--var', 'ALLOWED_ORIGINS:https://juhee77.github.io,http://localhost:*,http://127.0.0.1:*'], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, CI: '1' } });
    for (let i = 0; i < 120; i++) {
        try { if ((await fetch(`${BASE}/health`)).ok) return; } catch { /* 아직 안 뜸 */ }
        await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error('wrangler dev가 뜨지 않았어요');
});

after(() => {
    dev?.kill();
    rmSync(dir, { recursive: true, force: true });
});

// 요청마다 다른 가짜 IP를 써서 하루 제한에 걸리지 않게 한다 (제한 테스트는 같은 IP를 일부러 쓴다)
async function call(method, path, { body, token, now, ip, origin = ORIGIN } = {}) {
    const headers = { 'X-Dev-Ip': ip || `10.0.0.${++ipSeq}` };
    if (origin) headers.Origin = origin;
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    if (now) headers['X-Dev-Now'] = now;
    const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = res.status === 204 ? null : await res.json();
    return { status: res.status, data, headers: res.headers };
}

const state = (extra = {}) => ({ v: 1, waters: ['2026-12-01'], hung: [{ uid: 'a1', type: 'ball-red', slot: 2, src: 'self' }], tray: [], draws: {}, gifts: [], opened: false, ...extra });
const NOV = '2026-11-20T03:00:00Z';
const XMAS_EVE = '2026-12-24T14:59:00Z';   // 12/24 23:59 KST
const XMAS = '2026-12-24T15:00:00Z';       // 12/25 00:00 KST

async function makeTree(owner = '민수', mode = 'solo', extra = {}) {
    const r = await call('POST', '/trees', { body: { owner, mode, year: 2026, state: state(extra.state), ...(extra.id ? { id: extra.id } : {}) }, now: NOV });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r.data;
}

test('상태 확인과 CORS', async () => {
    const ok = await call('GET', '/health');
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN);
    const local = await call('GET', '/health', { origin: 'http://localhost:8765' });
    assert.equal(local.headers.get('access-control-allow-origin'), 'http://localhost:8765');
    const bad = await call('GET', '/health', { origin: 'https://evil.example' });
    assert.equal(bad.status, 403);
    const pre = await fetch(`${BASE}/trees`, { method: 'OPTIONS', headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST' } });
    assert.equal(pre.status, 204);
});

test('트리 만들기·토큰 인증·저장 충돌', async () => {
    const t = await makeTree();
    assert.match(t.id, /^[0-9a-z]{16}$/);
    const wrong = await call('PUT', `/trees/${t.id}`, { token: 'x'.repeat(43), body: { state: state(), rev: 1 } });
    assert.equal(wrong.status, 403);
    const put = await call('PUT', `/trees/${t.id}`, { token: t.token, body: { state: state({ waters: ['2026-12-01', '2026-12-02'] }), rev: 1 } });
    assert.equal(put.status, 200);
    assert.equal(put.data.rev, 2);
    const stale = await call('PUT', `/trees/${t.id}`, { token: t.token, body: { state: state(), rev: 1 } });
    assert.equal(stale.status, 409);
    assert.equal(stale.data.tree.rev, 2);
    assert.deepEqual(stale.data.tree.state.waters, ['2026-12-01', '2026-12-02']);
    // 선물 200개(받을 수 있는 최대)를 바구니에 둔 트리도 저장된다
    const gifts = Array.from({ length: 200 }, (_, i) => ({ uid: `u${String(i).padStart(5, '0')}`, type: 'e.6🐶', src: 'gift', from: '친구이름열자까지다', gid: `g${String(i).padStart(11, '0')}`, sv: 1, hasMsg: true }));
    const full = await call('PUT', `/trees/${t.id}`, { token: t.token, body: { state: state({ tray: gifts, gifts: gifts.map((g) => g.gid) }), rev: 2 } });
    assert.equal(full.status, 200);
    const big = await call('PUT', `/trees/${t.id}`, { token: t.token, body: { state: state({ pad: 'x'.repeat(170000) }), rev: 3 } });
    assert.equal(big.status, 413);
    const dup = await call('POST', '/trees', { body: { id: t.id, owner: '누구', mode: 'solo', year: 2026, state: state() }, now: NOV });
    assert.equal(dup.status, 409);
    const migrated = await makeTree('옮김', 'solo', { id: 'abc123def4' });
    assert.equal(migrated.id, 'abc123def4');
    const badName = await call('POST', '/trees', { body: { owner: '', mode: 'solo', year: 2026, state: state() }, now: NOV });
    assert.equal(badName.status, 400);
});

test('선물: 공개 조회엔 메시지가 없고, 25일(KST) 전에는 주인에게도 잠김', async () => {
    const t = await makeTree();
    const g = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'g-cat', sender: '지은', message: '메리 크리스마스!' } });
    assert.equal(g.status, 201);
    const bad = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'gold-star', sender: '지은' } });
    assert.equal(bad.status, 400);
    const long = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'g-cat', sender: '지은', message: 'x'.repeat(81) } });
    assert.equal(long.status, 400);

    const pub = await call('GET', `/trees/${t.id}`);
    assert.equal(pub.status, 200);
    assert.ok(!JSON.stringify(pub.data).includes('메리'), '공개 조회에 메시지가 있으면 안 된다');
    assert.equal(pub.data.tree, undefined);

    const eve = await call('GET', `/trees/${t.id}/private`, { token: t.token, now: XMAS_EVE });
    assert.equal(eve.data.gifts.length, 1);
    assert.equal(eve.data.gifts[0].hasMessage, true);
    assert.equal(eve.data.gifts[0].message, undefined);
    const xmas = await call('GET', `/trees/${t.id}/private`, { token: t.token, now: XMAS });
    assert.equal(xmas.data.gifts[0].message, '메리 크리스마스!');
    const noTok = await call('GET', `/trees/${t.id}/private`);
    assert.equal(noTok.status, 403);
});

test('선물: 이모지 장식은 이모지 한 글자만 받음', async () => {
    const t = await makeTree();
    const okTypes = ['e.0🎅', 'e.b👍🏽', 'e.5❄️', 'e.a👩\u200d🍳', 'e.3🇰🇷'];
    for (const type of okTypes) {
        const r = await call('POST', `/trees/${t.id}/gifts`, { ip: '10.7.7.7', body: { type, sender: '지은' } });
        assert.equal(r.status, 201, type);
    }
    const badTypes = ['e.0', 'e.c🎅', 'e.0a', 'e.0🎅<b>', 'e.0🎅 ', 'e.0<script>', 'e.0' + '🎅'.repeat(9), 'x.0🎅', 'e.0#'];
    for (const type of badTypes) {
        const r = await call('POST', `/trees/${t.id}/gifts`, { ip: '10.7.7.7', body: { type, sender: '지은' } });
        assert.equal(r.status, 400, type);
    }
    const priv = await call('GET', `/trees/${t.id}/private`, { token: t.token, now: XMAS_EVE });
    assert.deepEqual(priv.data.gifts.map((g) => g.type), okTypes);
});

test('선물: 편지 스티커와 손그림 장식 (스티커·그림은 25일 전에도, 메시지는 잠김)', async () => {
    const t = await makeTree('스티커');
    const art = '3' + 'a5b6c7d8e9' + 'z' + '6' + '0a0b0c';
    const ok = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'a.k3x9', art, sticker: 4, sender: '지은', message: '메리!' }, now: NOV });
    assert.equal(ok.status, 201, JSON.stringify(ok.data));
    const plain = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'g-cat', sender: '현우', message: '' }, now: NOV });
    assert.equal(plain.status, 201);
    const noArt = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'a.k3x9', sender: '지은' }, now: NOV });
    assert.equal(noArt.status, 400, '그림 없는 손그림 장식은 안 됨');
    const badArt = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'a.k3x9', art: 'A<B>', sender: '지은' }, now: NOV });
    assert.equal(badArt.status, 400);
    const bigArt = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'a.k3x9', art: 'a'.repeat(1301), sender: '지은' }, now: NOV });
    assert.equal(bigArt.status, 400);
    const badSticker = await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'g-cat', sticker: 12, sender: '지은' }, now: NOV });
    assert.equal(badSticker.status, 400);

    const before = await call('GET', `/trees/${t.id}/private`, { token: t.token, now: XMAS_EVE });
    const g = before.data.gifts.find((x) => x.type === 'a.k3x9');
    assert.equal(g.sticker, 4);
    assert.equal(g.art, art);
    assert.equal(g.message, undefined, '메시지는 25일 전엔 잠김');
    const p2 = before.data.gifts.find((x) => x.type === 'g-cat');
    assert.equal(p2.sticker, undefined);
    assert.equal(p2.art, undefined);

    // 주인이 단 손그림 장식은 공개 보기에도 그림이 같이 나간다 (다른 장식엔 art가 없다)
    const st = state({ hung: [{ uid: 'd1', type: 'a.k3x9', art, src: 'gift', from: '지은', a: 10, h: 300 }, { uid: 'd2', type: 'ball-red', art, src: 'self', a: 40, h: 400 }] });
    const put = await call('PUT', `/trees/${t.id}`, { token: t.token, body: { state: st, rev: 1 } });
    assert.equal(put.status, 200, JSON.stringify(put.data));
    const pub = await call('GET', `/trees/${t.id}`);
    assert.equal(pub.data.hung[0].art, art);
    assert.equal(pub.data.hung[1].art, undefined);
});

test('선물 하루 제한 (같은 IP 30개)', async () => {
    const t = await makeTree();
    for (let i = 0; i < 30; i++) {
        const r = await call('POST', `/trees/${t.id}/gifts`, { ip: '10.9.9.9', body: { type: 'g-dog', sender: '도배' } });
        assert.equal(r.status, 201);
    }
    const over = await call('POST', `/trees/${t.id}/gifts`, { ip: '10.9.9.9', body: { type: 'g-dog', sender: '도배' } });
    assert.equal(over.status, 429);
});

test('짝꿍: 초대 코드로 연결, 재사용·이미 짝·모드 검사', async () => {
    const a = await makeTree('지은', 'couple');
    const b = await makeTree('현우', 'solo');
    const c = await makeTree('세번째', 'couple');
    const soloCode = await call('POST', `/trees/${b.id}/pair-code`, { token: b.token });
    assert.equal(soloCode.status, 409);
    const code = await call('POST', `/trees/${a.id}/pair-code`, { token: a.token, now: NOV });
    assert.equal(code.status, 200);
    const wrong = await call('POST', `/trees/${b.id}/pair`, { token: b.token, body: { partnerId: a.id, code: 'nope' }, now: NOV });
    assert.equal(wrong.status, 403);
    const ok = await call('POST', `/trees/${b.id}/pair`, { token: b.token, body: { partnerId: a.id, code: code.data.code }, now: NOV });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.partner.id, a.id);
    const pa = await call('GET', `/trees/${a.id}`);
    assert.equal(pa.data.partnerId, b.id);
    assert.equal(pa.data.partnerName, '현우');
    const pb = await call('GET', `/trees/${b.id}`);
    assert.equal(pb.data.mode, 'couple');
    const again = await call('POST', `/trees/${c.id}/pair`, { token: c.token, body: { partnerId: a.id, code: code.data.code }, now: NOV });
    assert.equal(again.status, 409);
    const priv = await call('GET', `/trees/${a.id}/private`, { token: a.token });
    assert.equal(priv.data.partner.id, b.id);
    const modeChange = await call('PUT', `/trees/${a.id}`, { token: a.token, body: { state: state(), rev: 1, mode: 'solo' } });
    assert.equal(modeChange.status, 409);
});

test('짝꿍 코드 만료 (7일)', async () => {
    const a = await makeTree('가', 'couple');
    const b = await makeTree('나', 'couple');
    const code = await call('POST', `/trees/${a.id}/pair-code`, { token: a.token, now: NOV });
    const late = await call('POST', `/trees/${b.id}/pair`, { token: b.token, body: { partnerId: a.id, code: code.data.code }, now: '2026-11-28T03:00:00Z' });
    assert.equal(late.status, 403);
});

test('이어하기 코드: 주인만 만들고, 다른 기기에서 넣으면 열쇠를 받음 (한 번만·10분·새 코드면 예전 코드 무효)', async () => {
    const a = await makeTree('폰주인');
    const noAuth = await call('POST', `/trees/${a.id}/handoff`, { now: NOV });
    assert.equal(noAuth.status, 403);
    const old = await call('POST', `/trees/${a.id}/handoff`, { token: a.token, now: NOV });
    assert.equal(old.status, 201);
    const made = await call('POST', `/trees/${a.id}/handoff`, { token: a.token, now: NOV });
    assert.equal(made.status, 201);
    assert.match(made.data.code, /^[A-Z2-9]{6}$/);
    const stale = await call('POST', '/handoff', { body: { code: old.data.code }, now: NOV });
    assert.equal(stale.status, 404, '새 코드를 만들면 예전 코드는 못 씀');
    const bad = await call('POST', '/handoff', { body: { code: '12' }, now: NOV });
    assert.equal(bad.status, 400);
    // 소문자·띄어쓰기를 섞어 넣어도 받는다
    const typed = `${made.data.code.slice(0, 3).toLowerCase()} ${made.data.code.slice(3)}`;
    const got = await call('POST', '/handoff', { body: { code: typed }, now: NOV });
    assert.equal(got.status, 200, JSON.stringify(got.data));
    assert.equal(got.data.id, a.id);
    assert.equal(got.data.token, a.token);
    assert.equal(got.data.owner, '폰주인');
    const priv = await call('GET', `/trees/${a.id}/private`, { token: got.data.token });
    assert.equal(priv.status, 200);
    const twice = await call('POST', '/handoff', { body: { code: made.data.code }, now: NOV });
    assert.equal(twice.status, 404, '한 번 쓴 코드는 끝');
    const later = await call('POST', `/trees/${a.id}/handoff`, { token: a.token, now: NOV });
    const late = await call('POST', '/handoff', { body: { code: later.data.code }, now: '2026-11-20T03:10:01Z' });
    assert.equal(late.status, 404, '10분이 지나면 못 씀');
});

test('이어하기 코드 넣기 하루 제한 (같은 IP 30번)', async () => {
    let last;
    for (let i = 0; i < 31; i++) last = await call('POST', '/handoff', { body: { code: 'ZZZZZZ' }, ip: '10.9.9.9', now: NOV });
    assert.equal(last.status, 429);
});

test('짝꿍 옮기기(legacy): 서로 짝으로 적혀 있어야만 연결', async () => {
    const a = await makeTree('옛A', 'couple', { id: 'legacya001', state: { couple: { id: 'legacyb001' } } });
    const b = await makeTree('옛B', 'couple', { id: 'legacyb001', state: { couple: { id: 'legacya001' } } });
    const x = await makeTree('남', 'couple', { id: 'legacyx001', state: { couple: { id: 'someoneelse' } } });
    const deny = await call('POST', `/trees/${x.id}/pair`, { token: x.token, body: { partnerId: a.id, legacy: true } });
    assert.equal(deny.status, 403);
    const ok = await call('POST', `/trees/${b.id}/pair`, { token: b.token, body: { partnerId: a.id, legacy: true } });
    assert.equal(ok.status, 200);
    const again = await call('POST', `/trees/${a.id}/pair`, { token: a.token, body: { partnerId: b.id, legacy: true } });
    assert.equal(again.status, 200, '이미 짝이면 다시 불러도 괜찮다');
});

test('숲: 만들기·합류·12그루 제한·나가기', async () => {
    const host = await makeTree('숲장', 'forest');
    const f = await call('POST', '/forests', { token: host.token, body: { treeId: host.id, name: '우리 동네 숲', year: 2026 }, now: NOV });
    assert.equal(f.status, 201);
    assert.match(f.data.code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    const members = [];
    for (let i = 0; i < 11; i++) {
        const t = await makeTree(`멤버${i}`, 'solo');
        const j = await call('POST', `/forests/${f.data.id}/members`, { token: t.token, body: { treeId: t.id } });
        assert.equal(j.status, 200, JSON.stringify(j.data));
        members.push(t);
    }
    const thirteenth = await makeTree('늦은', 'solo');
    const full = await call('POST', `/forests/${f.data.id}/members`, { token: thirteenth.token, body: { treeId: thirteenth.id } });
    assert.equal(full.status, 409);
    assert.match(full.data.detail, /12그루/);
    const view = await call('GET', `/forests/${f.data.id}`);
    assert.equal(view.data.members.length, 12);
    assert.equal(view.data.count, 12);
    assert.equal(view.data.forest.name, '우리 동네 숲');
    assert.equal(view.data.forest.code, f.data.code);
    const again = await call('POST', `/forests/${f.data.id}/members`, { token: members[1].token, body: { treeId: members[1].id } });
    assert.equal(again.status, 200, '이미 멤버면 다시 들어와도 괜찮다');

    const left = await call('DELETE', `/forests/${f.data.id}/members/${members[0].id}`, { token: members[0].token });
    assert.equal(left.status, 204);
    const leftAgain = await call('DELETE', `/forests/${f.data.id}/members/${members[0].id}`, { token: members[0].token });
    assert.equal(leftAgain.status, 409);
    const nowJoin = await call('POST', `/forests/${f.data.id}/members`, { token: thirteenth.token, body: { treeId: thirteenth.id } });
    assert.equal(nowJoin.status, 200);

    // 링크 방식 숲 옮기기: 같은 숲 ID로 만들고, 이미 있으면 409 → 합류
    const m1 = await makeTree('옮1', 'forest');
    const m2 = await makeTree('옮2', 'forest');
    const mf = await call('POST', '/forests', { token: m1.token, body: { treeId: m1.id, id: 'oldforest01', name: '옛 숲', year: 2026 }, now: NOV });
    assert.equal(mf.status, 201);
    const mf2 = await call('POST', '/forests', { token: m2.token, body: { treeId: m2.id, id: 'oldforest01', name: '옛 숲', year: 2026 }, now: NOV });
    assert.equal(mf2.status, 409);
    const mj = await call('POST', '/forests/oldforest01/members', { token: m2.token, body: { treeId: m2.id } });
    assert.equal(mj.status, 200);
});

test('한 트리로 여러 숲(5개까지) + 짝꿍, 한 숲만 나가기', async () => {
    const me = await makeTree('여러숲', 'solo');
    const ids = [];
    for (let i = 0; i < 3; i++) {
        const f = await call('POST', '/forests', { token: me.token, body: { treeId: me.id, name: `내 숲${i}`, year: 2026 }, now: NOV });
        assert.equal(f.status, 201, JSON.stringify(f.data));
        ids.push(f.data.id);
    }
    for (let i = 0; i < 2; i++) {
        const other = await makeTree(`남${i}`, 'solo');
        const f = await call('POST', '/forests', { token: other.token, body: { treeId: other.id, name: `남의 숲${i}`, year: 2026 }, now: NOV });
        const j = await call('POST', `/forests/${f.data.id}/members`, { token: me.token, body: { treeId: me.id } });
        assert.equal(j.status, 200, JSON.stringify(j.data));
        ids.push(f.data.id);
    }
    const sixth = await call('POST', '/forests', { token: me.token, body: { treeId: me.id, name: '여섯째', year: 2026 }, now: NOV });
    assert.equal(sixth.status, 409);
    assert.match(sixth.data.detail, /5개/);
    const other = await makeTree('남9', 'solo');
    const of = await call('POST', '/forests', { token: other.token, body: { treeId: other.id, name: '꽉 참 확인', year: 2026 }, now: NOV });
    const sixthJoin = await call('POST', `/forests/${of.data.id}/members`, { token: me.token, body: { treeId: me.id } });
    assert.equal(sixthJoin.status, 409);

    // 숲에 있는 트리도 짝을 맺는다
    const partner = await makeTree('짝', 'couple');
    const code = await call('POST', `/trees/${partner.id}/pair-code`, { token: partner.token, now: NOV });
    const pair = await call('POST', `/trees/${me.id}/pair`, { token: me.token, body: { partnerId: partner.id, code: code.data.code }, now: NOV });
    assert.equal(pair.status, 200, JSON.stringify(pair.data));
    // 짝꿍 트리도 숲에 들어간다
    const pj = await call('POST', `/forests/${ids[0]}/members`, { token: partner.token, body: { treeId: partner.id } });
    assert.equal(pj.status, 200);

    const priv = await call('GET', `/trees/${me.id}/private`, { token: me.token });
    assert.deepEqual(priv.data.forests.map((f) => f.id), ids, '들어간 순서대로');
    assert.equal(priv.data.forests[0].count, 2);
    assert.ok(priv.data.forests.every((f) => /^[A-Z2-9]{6}$/.test(f.code)));
    assert.equal(priv.data.partner.id, partner.id);

    const left = await call('DELETE', `/forests/${ids[1]}/members/${me.id}`, { token: me.token });
    assert.equal(left.status, 204);
    const after = await call('GET', `/trees/${me.id}/private`, { token: me.token });
    assert.deepEqual(after.data.forests.map((f) => f.id), [ids[0], ...ids.slice(2)]);
    assert.equal(after.data.partner.id, partner.id, '숲을 나와도 짝꿍은 그대로');
    const notMine = await call('DELETE', `/forests/${ids[0]}/members/${me.id}`, { token: partner.token });
    assert.equal(notMine.status, 403, '남의 트리는 내보낼 수 없다');
});

test('숲 참여 ID: 찾기·정리해서 받기·없는 ID·하루 30번', async () => {
    const host = await makeTree('아이디', 'forest');
    const f = await call('POST', '/forests', { token: host.token, body: { treeId: host.id, name: '회사 송년', year: 2026 }, now: NOV });
    const code = f.data.code;
    const messy = `${code.slice(0, 3).toLowerCase()}-${code.slice(3)} `;
    const found = await call('GET', `/forests/code/${encodeURIComponent(messy)}`);
    assert.equal(found.status, 200, JSON.stringify(found.data));
    assert.equal(found.data.forest.id, f.data.id);
    assert.equal(found.data.count, 1);
    assert.equal(found.data.members[0].owner, '아이디');
    const bad = await call('GET', '/forests/code/ABC');
    assert.equal(bad.status, 400);
    const none = await call('GET', '/forests/code/ZZZZZZ');
    assert.equal(none.status, 404);

    // 같은 IP는 하루 30번까지
    const ip = '10.9.9.9';
    for (let i = 0; i < 30; i++) assert.notEqual((await call('GET', '/forests/code/ZZZZZZ', { ip, now: NOV })).status, 429);
    assert.equal((await call('GET', `/forests/code/${code}`, { ip, now: NOV })).status, 429);
    assert.equal((await call('GET', `/forests/code/${code}`, { ip, now: '2026-11-21T03:00:00Z' })).status, 200, '다음 날은 다시 된다');

    // 참여 ID는 숲마다 다르다
    const codes = new Set([code]);
    for (let i = 0; i < 4; i++) {
        const f2 = await call('POST', '/forests', { token: host.token, body: { treeId: host.id, name: '회사 송년', year: 2026 }, now: NOV });
        assert.equal(f2.status, 201, '이름은 겹쳐도 된다');
        codes.add(f2.data.code);
    }
    assert.equal(codes.size, 5);
});

test('발자국: 하루 한 번만 세고, 공개 보기엔 오늘 수만, 주인에겐 목록', async () => {
    const t = await makeTree('발자국');
    const D1 = '2026-12-03T03:00:00Z';
    const D2 = '2026-12-04T03:00:00Z';
    const a = await call('POST', `/trees/${t.id}/visits`, { body: { nick: '지은', vid: 'abcd1234ef' }, now: D1 });
    assert.equal(a.status, 201);
    assert.equal(a.data.visitsToday, 1);
    const again = await call('POST', `/trees/${t.id}/visits`, { body: { nick: '지은이', vid: 'abcd1234ef' }, now: D1 });
    assert.equal(again.status, 200, '같은 날 같은 사람은 다시 세지 않는다');
    assert.equal(again.data.visitsToday, 1);
    await call('POST', `/trees/${t.id}/visits`, { body: { vid: 'zzzz9999aa' }, now: D1 });
    await call('POST', `/trees/${t.id}/visits`, { body: { nick: '지은', vid: 'abcd1234ef' }, now: D2 });
    const bad = await call('POST', `/trees/${t.id}/visits`, { body: { nick: '열한글자가넘는긴이름이에요' }, now: D2 });
    assert.equal(bad.status, 400);
    const pub = await call('GET', `/trees/${t.id}`, { now: D1 });
    assert.equal(pub.data.visitsToday, 2);
    assert.equal(pub.data.visits, undefined, '공개 보기엔 이름 목록이 없다');
    const priv = await call('GET', `/trees/${t.id}/private`, { token: t.token, now: D2 });
    assert.deepEqual(priv.data.visits, [['2026-12-03', '지은이'], ['2026-12-03', ''], ['2026-12-04', '지은']]);
    const none = await call('POST', '/trees/zzzzzzzzzz/visits', { body: {} });
    assert.equal(none.status, 404);
});

test('정리: 2월이 되면 지난 시즌 데이터 삭제', async () => {
    const t = await makeTree('지난해');
    await call('POST', `/trees/${t.id}/gifts`, { body: { type: 'g-cat', sender: '지은', message: 'hi' } });
    const jan = await call('POST', '/__cleanup', { now: '2027-01-20T03:00:00Z' });
    assert.equal(jan.data.lastYear, 2025);
    assert.equal((await call('GET', `/trees/${t.id}`)).status, 200, '1월에는 아직 남아 있다');
    const feb = await call('POST', '/__cleanup', { now: '2027-02-02T03:00:00Z' });
    assert.equal(feb.data.lastYear, 2026);
    assert.equal((await call('GET', `/trees/${t.id}`)).status, 404);
});

test('공개 보기: 3D 장식 위치(a·h·z·r)와 예전 칸 번호를 함께 통과, 잘못된 값은 거름', async () => {
    const hung = [
        { uid: 'a1', type: 'ball-red', slot: 2, src: 'self' },
        { uid: 'a2', type: 'bell', a: 123, h: 456, z: 2, r: -15, src: 'self' },
        { uid: 'a3', type: 'g-cat', a: 10, h: 900, z: 1, r: 0, src: 'gift', from: '민지민지민지민지민지민지' },
        { uid: 'a4', type: 'candy', a: 360, h: 100, src: 'self' },
        { uid: 'a5', type: 'candy', a: 10, h: 1001, src: 'self' },
        { uid: 'a6', type: 'candy', a: 10, h: 500, z: 5, r: 90, src: 'self' },
        { uid: 'a7', type: 'candy', slot: 30, src: 'self' }
    ];
    const t = await makeTree('지우', 'solo', { state: { hung, face: 200, theme: 'pink' } });
    const v = await call('GET', `/trees/${t.id}`);
    assert.equal(v.status, 200);
    assert.equal(v.data.face, 200);
    assert.equal(v.data.theme, 'pink');
    const t2 = await makeTree('지우2', 'solo', { state: { theme: '<script>' } });
    assert.equal((await call('GET', `/trees/${t2.id}`)).data.theme, 'green');
    assert.deepEqual(v.data.hung, [
        { slot: 2, type: 'ball-red', src: 'self' },
        { a: 123, h: 456, z: 2, r: -15, type: 'bell', src: 'self' },
        { a: 10, h: 900, type: 'g-cat', src: 'gift', from: '민지민지민지민지민지' },
        { a: 10, h: 500, type: 'candy', src: 'self' }
    ]);
    assert.ok(v.data.hung.every((o) => !('uid' in o)));
});

test('공개 보기: 동물 친구 종류만 내보내고, 모르는 값·안 고른 트리는 고양이', async () => {
    const dog = await makeTree('멍멍', 'solo', { state: { pet: { k: 'dog', secret: 'x' } } });
    assert.equal((await call('GET', `/trees/${dog.id}`)).data.pet, 'dog');
    const bad = await makeTree('이상', 'solo', { state: { pet: { k: '<img>' } } });
    assert.equal((await call('GET', `/trees/${bad.id}`)).data.pet, 'cat');
    const none = await makeTree('없음', 'solo', { state: {} });
    assert.equal((await call('GET', `/trees/${none.id}`)).data.pet, 'cat');
});

test('없는 주소·잘못된 아이디', async () => {
    assert.equal((await call('GET', '/nope')).status, 404);
    assert.equal((await call('GET', '/trees/BAD!')).status, 400);
    assert.equal((await call('GET', '/trees/zzzzzzzzzz')).status, 404);
});
