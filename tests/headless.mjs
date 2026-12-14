// headless.mjs — drives the real game in headless Chromium over CDP:
// title -> new season -> cast -> hook -> fight -> catch -> shop -> journal
// -> travel -> cup -> day-end, asserting zero console errors.
// Run: node tests/headless.mjs [chrome-binary]
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = process.argv[2]
  || `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const PORT = 9333;
const URL = 'http://127.0.0.1:8931/index.html?seed=20261214';

const chrome = spawn(CHROME, [
  '--headless', '--no-sandbox', '--disable-gpu', '--window-size=1280,720',
  `--remote-debugging-port=${PORT}`, '--autoplay-policy=no-user-gesture-required',
  'about:blank',
], { stdio: 'ignore' });

let passed = 0, failed = 0;
const check = (name, cond, extra = '') => {
  if (cond) { passed++; console.log(`  PASS ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
};

async function cdpSocket() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('chrome debugging port never came up');
}

const wsUrl = await cdpSocket();
const ws = new WebSocket(wsUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});
let msgId = 0;
const pending = new Map();
const consoleErrors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
  } else if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push('exception: ' + (msg.params.exceptionDetails?.exception?.description || 'unknown'));
  } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    consoleErrors.push('log: ' + msg.params.entry.text);
  }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++msgId;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expression) {
  const res = await send('Runtime.evaluate', {
    expression, awaitPromise: true, returnByValue: true,
  });
  const r = res.result?.result;
  if (res.result?.exceptionDetails) {
    throw new Error('evaluate failed: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 400));
  }
  return r?.value;
}
async function waitFor(label, expression, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await evaluate(expression)) return true;
    await sleep(250);
  }
  console.log(`  TIMEOUT waiting for ${label}`);
  return false;
}

try {
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: URL });
  check('page loads, automation API present',
    await waitFor('api', '!!window.__tidebound', 15000));
  check('starts on title', await evaluate('window.__tidebound.phase') === 'title');

  // New season via the real button.
  await evaluate('document.getElementById("btn-new").click()');
  await sleep(600);
  check('new season -> aim + tutorial', await evaluate(
    'window.__tidebound.phase === "aim" && document.getElementById("tutorial").classList.contains("show")'));

  // Install an in-page autopilot: cast, strike on plunge, tension-aware reel.
  await evaluate(`(() => {
    const api = window.__tidebound;
    window.__flow = { phases: new Set(), catches: 0 };
    window.__pilot = setInterval(() => {
      const g = api.game;
      window.__flow.phases.add(api.phase);
      if (api.phase === 'aim') { g.aimFrac = 0.5; api.act(); }
      else if (api.phase === 'power') { if (g.power >= g.sweet.center) api.act(); }
      else if (api.phase === 'plunge') api.act();
      else if (api.phase === 'fight' && g.fight) {
        api.setReeling(g.fight.tension < 0.66);
        if (g.fight.phase === 'calm') g.useSkill('burst');
        if (g.fight.tension > 0.82) g.useSkill('steady');
      } else if (api.phase === 'catch') {
        window.__flow.catches++;
        api.resolveCatch('keep');
        clearInterval(window.__pilot);
      }
    }, 60);
    return true;
  })()`);
  const caught = await waitFor('catch', 'window.__flow && window.__flow.catches >= 1', 90000);
  const phases = await evaluate('[...window.__flow.phases]');
  check('cast->wait->plunge->fight->catch flow', caught
    && ['aim', 'power', 'wait', 'fight', 'catch'].every((p) => phases.includes(p)),
    'phases=' + phases.join(','));
  check('fish in creel + journal', await evaluate(
    'window.__tidebound.state.creel.length >= 1 && Object.keys(window.__tidebound.state.journal).length >= 1'));

  // Panels: shop (sell), journal, travel, cup.
  await evaluate('window.__tidebound.openPanel("shop")');
  await sleep(400);
  check('shop panel renders sell tab', await evaluate(
    'document.getElementById("paneltitle").textContent.includes("Market")'));
  const coinsBefore = await evaluate('window.__tidebound.state.coins');
  await evaluate(`[...document.querySelectorAll('#panelbody button')]
    .find(b => b.textContent.includes('Sell everything'))?.click()`);
  await sleep(300);
  check('sell everything pays coins', await evaluate('window.__tidebound.state.coins') > coinsBefore);
  await evaluate('window.__tidebound.openPanel("journal")');
  await sleep(400);
  check('journal atlas renders cards', await evaluate(
    'document.querySelectorAll(".fishcard").length >= 60'));
  await evaluate('window.__tidebound.openPanel("travel")');
  await sleep(300);
  check('travel shows six waters', await evaluate(
    'document.querySelectorAll("#panelbody .card").length === 6'));
  // Grant license+boat via state, then travel for real.
  await evaluate(`(() => { const s = window.__tidebound.state;
    s.licenses.estuary = true; window.__tidebound.game.travel('estuary'); return true; })()`);
  await sleep(400);
  check('travel to estuary', await evaluate('window.__tidebound.state.locationId') === 'estuary');
  await evaluate('window.__tidebound.closePanel()');
  await evaluate(`(() => { const s = window.__tidebound.state;
    s.coins += 1000; window.__tidebound.game.enterCup(); return true; })()`);
  await sleep(300);
  check('cup heat starts with 6 rivals', await evaluate(
    '!!window.__tidebound.state.cup && window.__tidebound.state.cup.rivals.length === 6'));
  await evaluate('window.__tidebound.openPanel("tourney")');
  await sleep(300);
  check('cup leaderboard renders', await evaluate(
    'document.querySelectorAll("#panelbody table.board tr").length >= 7'));
  await evaluate('window.__tidebound.closePanel()');

  // Day end: push clock to closing time and let the game settle.
  await evaluate(`(() => { const s = window.__tidebound.state;
    s.cup = null; s.clockMin = 21 * 60 + 59; return true; })()`);
  const dayEnded = await waitFor('dayend',
    'document.getElementById("paneltitle").textContent.includes("Ledger")', 20000);
  check('day-end ledger opens', dayEnded);
  check('day advanced', await evaluate('window.__tidebound.state.day') >= 2);
  await evaluate(`[...document.querySelectorAll('#panelbody button')]
    .find(b => b.textContent.includes('Begin Day'))?.click()`);
  await sleep(500);
  check('begin next day -> aim', await evaluate('window.__tidebound.phase') === 'aim');

  // Save/load round-trip through localStorage.
  check('save exists in localStorage', await evaluate(
    '!!localStorage.getItem("tidebound-atlas-save-v1")'));

  check('zero console errors', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 500));
} finally {
  ws.close();
  chrome.kill('SIGKILL');
}
console.log(`\nHEADLESS ${failed === 0 ? 'PASS' : 'FAIL'} — ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
