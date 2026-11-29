import { spawn } from 'node:child_process';
import { readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const DIR = resolve(process.argv[2]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prof = mkdtempSync(join(tmpdir(), 'rs-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=9351', `--user-data-dir=${prof}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = await (await fetch('http://127.0.0.1:9351/json/new?about:blank', { method: 'PUT' })).json(); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const w = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && w.has(m.id)) { w.get(m.id)(m); w.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const id = ++seq; w.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 675, deviceScaleFactor: 1, mobile: false });
for (const f of readdirSync(DIR).filter((f) => f.endsWith('.svg')).sort()) {
    await send('Page.navigate', { url: 'file://' + join(DIR, f) });
    await sleep(500);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(DIR, f.replace('.svg', '.png')), Buffer.from(r.result.data, 'base64'));
}
ws.close(); chrome.kill(); console.log('done');
