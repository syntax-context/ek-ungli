// shots.mjs: the pictures in the ek-ungli guide, taken from the built page with a demo model open, so they show the tool as it is.
// usage (make-help.sh runs it): node shots.mjs <site url> <demo.json> <drawings sheet url> <img dir>. Needs a Node with WebSocket (22+).
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const [url, demoPath, sheetUrl, img] = process.argv.slice(2);
const DEMO = readFileSync(demoPath, 'utf8');
const prof = mkdtempSync(tmpdir() + '/ek-ungli-shots-'), port = 9450, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let ws, id = 0; const wait = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; wait.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
try {
  let ver; for (let k = 0; k < 50 && !ver; k++) { await sleep(200); try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch {} }
  ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w.rej(new Error(d.error.message)) : w.res(d.result); } };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => send(m, p, s);
  await S('Page.enable'); await S('Runtime.enable'); await S('DOM.enable');
  const js = async (e) => (await S('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.value;
  const load = async (u) => { await S('Page.navigate', { url: u }); await sleep(2200); };
  const size = (w, h, mobile, dpr = 2) => S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
  const shot = async (name, sel, pad = 0) => {
    const clip = sel ? await js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.max(0, r.x - ${pad}), y: Math.max(0, r.y + scrollY - ${pad}), width: r.width + ${2 * pad}, height: r.height + ${2 * pad}, scale: 1 }; })()`) : undefined;
    const r = await S('Page.captureScreenshot', { format: 'png', ...(clip ? { clip, captureBeyondViewport: true } : {}) });
    writeFileSync(`${img}/${name}.png`, Buffer.from(r.data, 'base64'));
  };

  await size(1440, 900, false);
  await load(url + '?a=' + Date.now());
  await js(`localStorage.setItem('ek-ungli-seen', '1'); localStorage.setItem('ek-ungli-models', JSON.stringify([${DEMO}]))`);
  await load(url + '?b=' + Date.now());
  await shot('screen-desktop');
  await js(`[...document.querySelectorAll('#parts .chip')].find((c) => c.firstChild.textContent === 'sorts').querySelector('.info').click()`); await sleep(400);
  await shot('question', '#box');
  await js(`document.querySelector('#box .close').click(); [...document.querySelectorAll('#keys button')].find((b) => b.textContent === 'Key items').click()`); await sleep(500);
  await shot('sheet', '#box');
  await js(`document.querySelector('#box .close').click()`); await sleep(1500);
  await shot('keys', '#keys');
  await js(`(() => { const a = document.querySelector('#tester textarea'); a.value = 'The design review has moved to the seminar room on the second floor.'; [...document.querySelectorAll('#tester button')][0].click(); })()`); await sleep(300);
  await shot('test-it', '#tester');
  await js(`[...document.querySelectorAll('#exportSheet button')].find((b) => b.textContent === 'Share').click()`); await sleep(900);
  await shot('share', '#box');
  await js(`document.querySelector('#box .close').click()`);

  await load(url + 'run.html?c=' + Date.now());
  const file = prof + '/model.nsmnum.json';
  const d = JSON.parse(DEMO);
  writeFileSync(file, JSON.stringify({ format: 'NSMnum model', name: d.name, about: d.about, blocks: d.slots, answers: d.kinds, head: d.model.head, measured: d.model.measured }));
  const { result } = await S('Runtime.evaluate', { expression: "document.getElementById('file')" });
  await S('DOM.setFileInputFiles', { objectId: result.objectId, files: [file] }); await sleep(800);
  await js(`document.getElementById('tabMany').click(); document.getElementById('lines').value = 'Submit the poster by Friday night.\\tdeadline\\nThe class will meet in the library today.\\tvenue change\\nThank you all for coming.\\tnone\\nThe jury is now in hall B.\\tvenue change\\nPlease bring your sketchbooks tomorrow.'; document.getElementById('runAll').click()`); await sleep(300);
  await shot('runner', 'main.run', 0);

  await size(390, 844, true, 3); await S('Emulation.setTouchEmulationEnabled', { enabled: true });
  await load(url + '?p=' + Date.now());
  await js(`document.querySelector('#slots').scrollIntoView({ block: 'start' })`); await sleep(400);
  await shot('phone');

  await size(1200, 900, false);
  await load(sheetUrl);
  await shot('drawings', 'main');
} catch (e) { console.error(String(e)); process.exitCode = 1; }
chrome.kill(); await sleep(300); rmSync(prof, { recursive: true, force: true });
