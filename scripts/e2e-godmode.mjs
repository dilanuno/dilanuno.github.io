// Hidden "Mancho" mode: person-specific secret controls (host and guest variants).
// The opponent must never see a toggle, a panel, a special log line or a weird timer.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = resolve('screenshots');
mkdirSync(SHOTS, { recursive: true });

const results = [];
const errors = [];
const FORBIDDEN = /god|hile|dondur|hızlandır|sınırsız/i;

const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`);
};
const watch = (page, label) => {
  page.on('pageerror', (e) => errors.push(`[${label}] pageerror: ${e.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[${label}] console.error: ${msg.text()}`);
  });
};
const shot = async (page, name, fullPage = false) => {
  await page.screenshot({ path: resolve(SHOTS, name), fullPage });
  console.log(`  📸 ${name}`);
};

async function setScenario(page, cfg) {
  await page.evaluate((config) => {
    const { room, session } = window.__dilanRoom;
    const now = Date.now();
    room.phase = 'playing';
    room.direction = 1;
    room.currentIndex = config.current || 0;
    room.activeColor = config.color || 'red';
    room.discard = [config.top];
    room.deck = config.deck || [];
    room.players.forEach((player, index) => {
      player.hand = (config.hands && config.hands[index]) || [];
      player.connected = true;
    });
    room.chest = { opened: false, openedBy: null, openedByName: null };
    room.reveal = null;
    room.winnerId = null;
    room.turnMs = 15000;
    room.turnDeadline = now + 15000;
    room.log = [{ id: room.nextLogId++, text: config.logText || 'Test senaryosu.', kind: 'system' }];
    session.broadcastState();
  }, cfg);
}

async function setDeadline(page, ms) {
  await page.evaluate((remaining) => {
    const { room, session } = window.__dilanRoom;
    room.turnDeadline = Date.now() + remaining;
    session.broadcastState();
  }, ms);
}

async function readTimer(page) {
  return page.evaluate(() => {
    const bar = document.querySelector('.turn-timer__bar');
    const secs = document.querySelector('.turn-timer__secs');
    return {
      value: bar ? Number(bar.getAttribute('aria-valuenow')) : null,
      secs: secs ? secs.textContent : null,
      mine: Boolean(document.querySelector('.turn-timer.is-mine')),
      frozen: Boolean(document.querySelector('.turn-timer--frozen')),
    };
  });
}

async function startTimerProbe(page, key) {
  await page.evaluate((k) => {
    window.__probes = window.__probes || {};
    if (window.__probes[k]) clearInterval(window.__probes[k].timer);
    const probe = { min: Infinity, sawExpired: false, timer: 0 };
    probe.timer = setInterval(() => {
      const bar = document.querySelector('.turn-timer__bar');
      const secs = document.querySelector('.turn-timer__secs');
      if (bar) {
        const v = Number(bar.getAttribute('aria-valuenow'));
        if (Number.isFinite(v)) probe.min = Math.min(probe.min, v);
      }
      if (secs && (secs.textContent || '').includes('Süre doldu')) probe.sawExpired = true;
    }, 40);
    window.__probes[k] = probe;
  }, key);
}

async function stopTimerProbe(page, key) {
  return page.evaluate((k) => {
    const probe = window.__probes[k];
    clearInterval(probe.timer);
    return { min: probe.min, sawExpired: probe.sawExpired };
  }, key);
}

// Everything an opponent can actually observe on their own page. Used to prove
// that a secret swap changes literally nothing visible for them.
async function readOpponentView(page) {
  return page.evaluate(() => {
    const bar = document.querySelector('.turn-timer__bar');
    const deckChip = [...document.querySelectorAll('.status-chip')].find((el) => (el.textContent || '').includes('Deste:'));
    return {
      log: [...document.querySelectorAll('.game-log .log-list__item')].map((el) => el.textContent || ''),
      hand: [...document.querySelectorAll('.hand-card')].map((el) => el.getAttribute('aria-label')),
      opponents: [...document.querySelectorAll('.opponent-count')].map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim()),
      deck: deckChip ? (deckChip.textContent || '').replace(/\s+/g, ' ').trim() : '',
      mine: Boolean(document.querySelector('.turn-timer.is-mine')),
      frozen: Boolean(document.querySelector('.turn-timer--frozen')),
      timer: bar ? Number(bar.getAttribute('aria-valuenow')) : null,
      godNodes: document.querySelectorAll('[class*="god-"]').length,
    };
  });
}

async function createRoom(context, label, name, houseIndex = 0) {
  const page = await context.newPage();
  watch(page, label);
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.home', { timeout: 15000 });
  await page.fill('#player-name', name);
  if (houseIndex > 0) await page.locator('.house-option').nth(houseIndex).click();
  await page.locator('.setup-panel button[type="submit"]').click();
  await page.waitForSelector('.lobby-invite', { timeout: 30000 });
  const code = (await page.locator('.room-code').innerText()).replace(/\s+/g, '');
  return { page, code };
}

async function joinRoom(context, label, name, code, houseIndex = 0) {
  const page = await context.newPage();
  watch(page, label);
  await page.goto(`${BASE}/?oda=${code}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#player-name', { timeout: 15000 });
  await page.fill('#player-name', name);
  if (houseIndex > 0) await page.locator('.house-option').nth(houseIndex).click();
  await page.locator('.setup-panel button[type="submit"]').click();
  await page.waitForSelector('.lobby-invite', { timeout: 30000 });
  return page;
}

async function startGame(host, ...guests) {
  await host.getByRole('button', { name: /Oyunu Başlat/ }).click();
  await host.waitForSelector('.game-board', { timeout: 15000 });
  for (const guest of guests) {
    await guest.waitForSelector('.game-board', { timeout: 15000 });
  }
  await host.waitForTimeout(800);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  // =========================================================================
  // A) Mancho is the host, Dilan is the guest
  // =========================================================================
  console.log('A1) Host Mancho: secret controls are only in his own browser');
  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' });
  const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'tr-TR' });
  const { page: host, code } = await createRoom(hostCtx, 'host-Mancho', 'Mancho', 0);
  const guest = await joinRoom(guestCtx, 'guest-Dilan', 'Dilan', code, 1);
  await host.waitForFunction(() => document.querySelectorAll('.player-slot--filled').length === 2, null, { timeout: 15000 });
  await startGame(host, guest);

  check('Host Mancho sees the secret ✦ toggle', (await host.locator('.god-toggle').count()) === 1);
  check('Secret panel stays closed until Mancho opens it', (await host.locator('.god-panel').count()) === 0);
  check(
    'Opponent Dilan has no secret toggle, dock, panel, deck or time buttons',
    (await guest.locator('.god-toggle, .god-dock, .god-panel, .god-deck-card, .god-time-btn, [class*="god-"]').count()) === 0,
  );
  const flagsA = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return room.players.map((p) => ({ name: p.name, god: p.god === true }));
  });
  check('Only the exact Mancho player is flagged god in the host room', flagsA[0].god === true && flagsA[1].god === false, JSON.stringify(flagsA));
  const guestTextA = await guest.locator('body').innerText();
  check('Opponent Dilan sees no god-mode wording anywhere on screen', !FORBIDDEN.test(guestTextA), (guestTextA.match(FORBIDDEN) || [''])[0]);
  await shot(host, '30-god-host-toggle.png');

  console.log('A2) Chosen draw from the middle of the deck looks like a normal draw');
  await setScenario(host, {
    color: 'red',
    current: 0,
    top: { id: 'topA', type: 'number', color: 'red', value: '5' },
    hands: [
      [{ id: 'm-blue', type: 'number', color: 'blue', value: '1' }],
      [
        { id: 'd-red', type: 'number', color: 'red', value: '9' },
        { id: 'd-red2', type: 'number', color: 'red', value: '8' },
      ],
    ],
    deck: [
      { id: 'dk-green', type: 'number', color: 'green', value: '4' },
      { id: 'dk-hogwarts', type: 'hogwarts', color: null },
      { id: 'dk-wild4', type: 'wild4', color: null },
      { id: 'dk-top', type: 'number', color: 'blue', value: '6' },
    ],
    logText: 'Mancho oyuncusunun sırası.',
  });
  await host.waitForTimeout(450);
  await host.locator('.god-toggle').click();
  await host.waitForSelector('.god-panel', { timeout: 3000 });
  const deckIds = await host.locator('.god-deck-card').evaluateAll((els) => els.map((el) => el.getAttribute('data-card-id')));
  check(
    'Secret panel lists every deck card sorted for picking (numbers first, then Joker, then specials)',
    deckIds.join(',') === 'dk-green,dk-top,dk-wild4,dk-hogwarts',
    deckIds.join(','),
  );
  const panelOrnaments = await host.locator('.god-panel .card-house-ornament').count();
  check('Secret deck cards use the house-ornament card faces', panelOrnaments > 0, `${panelOrnaments}`);
  await host.waitForTimeout(200);
  await shot(host, '31-god-panel-host.png');
  await host.locator('.god-deck-card[data-card-id="dk-hogwarts"]').click();
  await host.waitForFunction(
    () => {
      const r = window.__dilanRoom.room;
      return r.players[r.currentIndex].id === r.players[1].id && r.players[0].hand.some((c) => c.id === 'dk-hogwarts');
    },
    null,
    { timeout: 4000 },
  );
  const drawA = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      mancho: r.players[0].hand.map((c) => c.id),
      dilan: r.players[1].hand.map((c) => c.id),
      deck: r.deck.map((c) => c.id),
      discard: r.discard.map((c) => c.id),
      currentIndex: r.currentIndex,
      lastMove: { type: r.lastMove?.type, label: r.lastMove?.label, mancho: r.lastMove?.playerId === r.players[0].id },
      log: r.log.map((l) => l.text),
    };
  });
  check(
    'Chosen draw takes exactly the picked Hogwarts card from the middle of the deck',
    drawA.mancho.join(',') === 'm-blue,dk-hogwarts' && drawA.deck.join(',') === 'dk-green,dk-wild4,dk-top' && drawA.discard.join(',') === 'topA',
    JSON.stringify(drawA),
  );
  check('Turn passes normally to Dilan after the chosen draw', drawA.currentIndex === 1 && drawA.dilan.join(',') === 'd-red,d-red2', JSON.stringify(drawA));
  check(
    'Chosen draw is logged exactly like a normal single draw',
    drawA.lastMove.type === 'draw' && drawA.lastMove.label === '1 kart' && drawA.lastMove.mancho && drawA.log.includes('Mancho desteden 1 kart çekti ve pas geçti.') && !/god|hile|özel/i.test(drawA.log.join(' ')),
    drawA.log.join(' | '),
  );
  await guest.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  const guestLogA = (await guest.locator('.game-log .log-list__item').allInnerTexts()).join(' | ');
  const guestTextA2 = await guest.locator('body').innerText();
  check(
    'Opponent log shows the same ordinary draw message and nothing about powers',
    guestLogA.includes('Mancho desteden 1 kart çekti ve pas geçti.') && !FORBIDDEN.test(guestTextA2) && (await guest.locator('.god-panel').count()) === 0,
    guestLogA,
  );
  check('Secret panel closes after a card is picked', (await host.locator('.god-panel').count()) === 0);

  console.log('A2b) Deck picker is sorted and grouped for easy picking (in both tabs)');
  await setScenario(host, {
    color: 'red',
    current: 0,
    top: { id: 'topSort', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'hm-voldemort', type: 'voldemort', color: null },
        { id: 'hm-blue2', type: 'number', color: 'blue', value: '2' },
        { id: 'hm-red7', type: 'number', color: 'red', value: '7' },
        { id: 'hm-skip-green', type: 'skip', color: 'green' },
        { id: 'hm-wild', type: 'wild', color: null },
        { id: 'hm-red1', type: 'number', color: 'red', value: '1' },
      ],
      [{ id: 'hd-red', type: 'number', color: 'red', value: '9' }],
    ],
    deck: [
      { id: 's-blue5', type: 'number', color: 'blue', value: '5' },
      { id: 's-red5', type: 'number', color: 'red', value: '5' },
      { id: 's-yellow5', type: 'number', color: 'yellow', value: '5' },
      { id: 's-green5', type: 'number', color: 'green', value: '5' },
      { id: 's-red0', type: 'number', color: 'red', value: '0' },
      { id: 's-blue9', type: 'number', color: 'blue', value: '9' },
      { id: 's-rev-yellow', type: 'reverse', color: 'yellow' },
      { id: 's-skip-blue', type: 'skip', color: 'blue' },
      { id: 's-rev-red', type: 'reverse', color: 'red' },
      { id: 's-skip-red', type: 'skip', color: 'red' },
      { id: 's-draw2-green', type: 'draw2', color: 'green' },
      { id: 's-draw2-red', type: 'draw2', color: 'red' },
      { id: 's-wild4', type: 'wild4', color: null },
      { id: 's-voldemort', type: 'voldemort', color: null },
      { id: 's-wild', type: 'wild', color: null },
      { id: 's-dobby', type: 'dobby', color: null },
      { id: 's-key', type: 'key', color: null },
      { id: 's-hogwarts', type: 'hogwarts', color: null },
    ],
    logText: 'Mancho oyuncusunun sırası.',
  });
  await host.waitForTimeout(400);
  if ((await host.locator('.god-panel').count()) === 0) {
    await host.locator('.god-toggle').click();
    await host.waitForSelector('.god-panel', { timeout: 3000 });
  }
  await host.getByRole('tab', { name: 'Desteden Çek' }).click();
  await host.waitForSelector('.god-deck-grid:not(.god-deck-grid--swap)', { timeout: 3000 });
  const readPicker = () =>
    host.evaluate(() => ({
      deck: [...document.querySelectorAll('.god-deck-grid .god-deck-card')].map((el) => el.getAttribute('data-card-id')),
      headings: [...document.querySelectorAll('.god-deck-grid .god-deck-heading')].map((el) => ({
        group: el.getAttribute('data-group'),
        title: el.querySelector('span')?.textContent ?? '',
        count: Number(el.querySelector('em')?.textContent ?? 0),
      })),
    }));
  const expectedSorted = [
    // numbers: 0, then all 5s side by side (red, yellow, green, blue), then 9
    's-red0',
    's-red5',
    's-yellow5',
    's-green5',
    's-blue5',
    's-blue9',
    // every Skip together, then every Reverse, then every +2
    's-skip-red',
    's-skip-blue',
    's-rev-red',
    's-rev-yellow',
    's-draw2-red',
    's-draw2-green',
    // Jokers side by side, then the special cards grouped by kind
    's-wild',
    's-wild4',
    's-key',
    's-hogwarts',
    's-dobby',
    's-voldemort',
  ];
  const expectedHeadings = [
    { group: 'numbers', title: 'Sayılar', count: 6 },
    { group: 'actions', title: 'Aksiyonlar', count: 6 },
    { group: 'wilds', title: 'Jokerler', count: 2 },
    { group: 'specials', title: 'Özel Kartlar', count: 4 },
  ];
  const drawPicker = await readPicker();
  check(
    'Draw tab sorts numbers 0→9, then all Skips, all Reverses, all +2s, Jokers and specials side by side',
    drawPicker.deck.join(',') === expectedSorted.join(','),
    drawPicker.deck.join(','),
  );
  check(
    'Draw tab shows grouped section headings with counts (Sayılar, Aksiyonlar, Jokerler, Özel Kartlar)',
    JSON.stringify(drawPicker.headings) === JSON.stringify(expectedHeadings),
    JSON.stringify(drawPicker.headings),
  );
  const skipLabels = await host.locator('.god-deck-grid .god-deck-card[data-card-id="s-skip-red"], .god-deck-grid .god-deck-card[data-card-id="s-skip-blue"]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  check('Skip cards sit right next to each other', skipLabels.join(',') === 'Kırmızı Atla,Mavi Atla', skipLabels.join(','));
  await shot(host, '31b-god-draw-sorted.png');
  await host.getByRole('tab', { name: 'Kart Değiştir' }).click();
  await host.waitForSelector('.god-hand-row', { timeout: 3000 });
  const swapPicker = await readPicker();
  const swapHandOrder = await host.locator('.god-hand-row .god-hand-card').evaluateAll((els) => els.map((el) => el.getAttribute('data-hand-card-id')));
  check(
    'Swap tab uses the exact same sorted, grouped deck list',
    swapPicker.deck.join(',') === expectedSorted.join(',') && JSON.stringify(swapPicker.headings) === JSON.stringify(expectedHeadings),
    JSON.stringify({ deck: swapPicker.deck, headings: swapPicker.headings }),
  );
  check(
    "Swap tab's hand row is sorted the same way (numbers in order, then actions, Jokers, specials)",
    swapHandOrder.join(',') === 'hm-red1,hm-blue2,hm-red7,hm-skip-green,hm-wild,hm-voldemort',
    swapHandOrder.join(','),
  );
  await shot(host, '31c-god-swap-sorted.png');
  await host.locator('.god-toggle').click();
  await host.waitForSelector('.god-panel', { state: 'detached', timeout: 3000 });

  console.log('A3) A stuck Mancho waits for his pick instead of auto-drawing');
  await setScenario(host, {
    color: 'red',
    current: 1,
    top: { id: 'topA2', type: 'number', color: 'red', value: '5' },
    hands: [
      [{ id: 'm-blue', type: 'number', color: 'blue', value: '1' }],
      [
        { id: 'd-red', type: 'number', color: 'red', value: '9' },
        { id: 'd-red2', type: 'number', color: 'red', value: '8' },
      ],
    ],
    deck: [
      { id: 'dk-green', type: 'number', color: 'green', value: '4' },
      { id: 'dk-hogwarts', type: 'hogwarts', color: null },
      { id: 'dk-top', type: 'number', color: 'blue', value: '6' },
    ],
    logText: 'Sıra Dilan oyuncusunda.',
  });
  await guest.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  await guest.waitForTimeout(250);
  await guest.locator('.hand-card[aria-label^="Kırmızı 9"]').click();
  await host.waitForFunction(
    () => {
      const r = window.__dilanRoom.room;
      return r.discard[r.discard.length - 1].id === 'd-red';
    },
    null,
    { timeout: 5000 },
  );
  await host.waitForTimeout(400);
  const paused = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      currentIndex: r.currentIndex,
      mancho: r.players[0].hand.map((c) => c.id),
      deck: r.deck.map((c) => c.id),
      deadlineIn: (r.turnDeadline ?? 0) - Date.now(),
      log: r.log.map((l) => l.text),
    };
  });
  check(
    'A stuck Mancho is paused (no automatic draw) and gets a fresh turn timer',
    paused.currentIndex === 0 && paused.mancho.join(',') === 'm-blue' && paused.deck.length === 3 && paused.deadlineIn > 11000 && paused.deadlineIn <= 15000,
    JSON.stringify(paused),
  );
  const guestTimerPaused = await readTimer(guest);
  check(
    'Opponent simply sees Mancho thinking with a normal 15s timer',
    guestTimerPaused.mine === false && guestTimerPaused.value !== null && guestTimerPaused.value > 11000 && guestTimerPaused.value <= 15000 && !guestTimerPaused.frozen,
    JSON.stringify(guestTimerPaused),
  );
  await host.locator('.god-toggle').click();
  await host.waitForSelector('.god-panel', { timeout: 3000 });
  await host.locator('.god-deck-card[data-card-id="dk-hogwarts"]').click();
  await host.waitForFunction(
    () => {
      const r = window.__dilanRoom.room;
      return r.currentIndex === 1 && r.players[0].hand.some((c) => c.id === 'dk-hogwarts');
    },
    null,
    { timeout: 4000 },
  );
  const afterPausedDraw = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      mancho: r.players[0].hand.map((c) => c.id),
      deck: r.deck.map((c) => c.id),
      currentIndex: r.currentIndex,
      lastMove: { type: r.lastMove?.type, label: r.lastMove?.label },
      log: r.log.map((l) => l.text),
    };
  });
  check(
    'Mancho then picks the wanted card from the paused turn and play continues',
    afterPausedDraw.mancho.join(',') === 'm-blue,dk-hogwarts' &&
      afterPausedDraw.deck.join(',') === 'dk-green,dk-top' &&
      afterPausedDraw.currentIndex === 1 &&
      afterPausedDraw.lastMove.type === 'draw' &&
      afterPausedDraw.lastMove.label === '1 kart',
    JSON.stringify(afterPausedDraw),
  );
  const guestLogA2 = (await guest.locator('.game-log .log-list__item').allInnerTexts()).join(' | ');
  check('Again the opponent only reads an ordinary single-draw log line', guestLogA2.includes('Mancho desteden 1 kart çekti ve pas geçti.') && !/god|hile|özel/i.test(guestLogA2), guestLogA2);

  console.log('A4) Freezing time only for Mancho; the opponent timer keeps looking normal');
  await setScenario(host, {
    color: 'red',
    current: 0,
    top: { id: 'topF', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'm-red9', type: 'number', color: 'red', value: '9' },
        { id: 'm-blue', type: 'number', color: 'blue', value: '2' },
      ],
      [
        { id: 'd-red', type: 'number', color: 'red', value: '2' },
        { id: 'd-blue', type: 'number', color: 'blue', value: '3' },
      ],
    ],
    deck: Array.from({ length: 12 }, (_, i) => ({ id: `fd${i}`, type: 'number', color: 'blue', value: String(i % 10) })),
    logText: 'Zaman denemesi.',
  });
  await setDeadline(host, 4000);
  await host.waitForTimeout(250);
  await startTimerProbe(guest, 'freeze');
  await host.locator('.god-toggle').click();
  await host.waitForSelector('.god-panel', { timeout: 3000 });
  await host.locator('.god-time-freeze').click();
  await host.waitForTimeout(350);
  const frozenHost = {
    frozenClass: await host.locator('.turn-timer--frozen').count(),
    activeBtn: await host.locator('.god-time-freeze.is-active').count(),
    secs: await host.locator('.turn-timer__secs').innerText(),
  };
  check(
    "Freeze turns Mancho's own timer into a stopped frozen timer",
    frozenHost.frozenClass === 1 && frozenHost.activeBtn === 1 && /sn$/.test(frozenHost.secs) && !/Süre doldu/.test(frozenHost.secs),
    JSON.stringify(frozenHost),
  );
  check('Opponent page has no frozen styling or secret controls', (await guest.locator('.turn-timer--frozen, [class*="god-"]').count()) === 0);
  await host.waitForTimeout(3900);
  const frozenAfter = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      currentIndex: r.currentIndex,
      phase: r.phase,
      mancho: r.players[0].hand.map((c) => c.id),
      top: r.discard[r.discard.length - 1].id,
    };
  });
  check(
    'Engine time is frozen: the original 4s deadline passes with no timeout, no move and no draw',
    frozenAfter.phase === 'playing' && frozenAfter.currentIndex === 0 && frozenAfter.mancho.join(',') === 'm-red9,m-blue' && frozenAfter.top === 'topF',
    JSON.stringify(frozenAfter),
  );
  const guestMidFreeze = await readTimer(guest);
  check(
    'Opponent timer keeps counting down normally while Mancho is frozen',
    guestMidFreeze.value !== null && guestMidFreeze.value > 1000 && guestMidFreeze.value <= 15000 && !guestMidFreeze.frozen && !guestMidFreeze.mine,
    JSON.stringify(guestMidFreeze),
  );
  await shot(host, '32-god-frozen-host.png');
  await guest.waitForFunction(
    () => {
      const bar = document.querySelector('.turn-timer__bar');
      return bar ? Number(bar.getAttribute('aria-valuenow')) > 13500 : false;
    },
    null,
    { timeout: 17000, polling: 50 },
  );
  const probe = await stopTimerProbe(guest, 'freeze');
  const guestAfterWrap = await readTimer(guest);
  const stillFrozen = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return { currentIndex: r.currentIndex, phase: r.phase, mancho: r.players[0].hand.map((c) => c.id) };
  });
  check(
    'Opponent countdown silently wraps back to ~15s without ever showing "Süre doldu"',
    !probe.sawExpired && probe.min > 100 && guestAfterWrap.value !== null && guestAfterWrap.value > 13000,
    `min=${Math.round(probe.min)}ms sawExpired=${probe.sawExpired} afterWrap=${guestAfterWrap.value}`,
  );
  check(
    'After the silent wrap Mancho is still frozen on the very same turn',
    stillFrozen.phase === 'playing' && stillFrozen.currentIndex === 0 && stillFrozen.mancho.join(',') === 'm-red9,m-blue',
    JSON.stringify(stillFrozen),
  );

  console.log('A5) Unfreeze + fast-forward auto move before the opponent deadline');
  await host.locator('.god-time-freeze').click();
  await host.waitForTimeout(280);
  const unfrozen = {
    frozenClass: await host.locator('.turn-timer--frozen').count(),
    activeBtn: await host.locator('.god-time-freeze.is-active').count(),
    deadlineIn: await host.evaluate(() => (window.__dilanRoom.room.turnDeadline ?? 0) - Date.now()),
  };
  check(
    'Unfreezing restores the remaining turn time in the engine',
    unfrozen.frozenClass === 0 && unfrozen.activeBtn === 0 && unfrozen.deadlineIn > 2500 && unfrozen.deadlineIn <= 4100,
    JSON.stringify(unfrozen),
  );
  await host.waitForTimeout(150);
  const guestNormalAgain = await readTimer(guest);
  check(
    'Opponent timer shows the normal remaining countdown after unfreeze',
    guestNormalAgain.mine === false && guestNormalAgain.value !== null && guestNormalAgain.value > 2000 && guestNormalAgain.value <= 4200 && !guestNormalAgain.frozen,
    JSON.stringify(guestNormalAgain),
  );
  await host.locator('.god-time-speed').click();
  await host.waitForTimeout(100);
  const speed2 = {
    label: (await host.locator('.god-time-speed').innerText()).replace(/\s+/g, ''),
    active: await host.locator('.god-time-speed.is-active').count(),
  };
  check("Speed-up shows ×2 only in Mancho's panel", speed2.label.includes('×2') && speed2.active === 1, JSON.stringify(speed2));
  await host.locator('.god-time-speed').click();
  await host.waitForTimeout(60);
  const speed3 = {
    label: (await host.locator('.god-time-speed').innerText()).replace(/\s+/g, ''),
    guest: await readTimer(guest),
    hostSecs: await host.locator('.turn-timer__secs').innerText(),
    guestHasSecret: await guest.locator('[class*="god-"]').count(),
  };
  const fastStarted = Date.now();
  await host
    .waitForFunction(
      () => {
        const r = window.__dilanRoom.room;
        return r.discard[r.discard.length - 1].id === 'm-red9' && r.currentIndex === 1;
      },
      null,
      { timeout: 2800, polling: 40 },
    )
    .catch(() => undefined);
  const fastElapsed = Date.now() - fastStarted;
  const afterFast = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      top: r.discard[r.discard.length - 1].id,
      currentIndex: r.currentIndex,
      phase: r.phase,
      mancho: r.players[0].hand.map((c) => c.id),
      autoMancho: r.lastMove?.playerId === r.players[0].id && (r.lastMove?.type === 'play' || r.lastMove?.type === 'autoPlay'),
      log: r.log.map((l) => l.text),
    };
  });
  check("Speed-up is shown as ×3 in Mancho's own controls only", speed3.label.includes('×3') && speed3.guestHasSecret === 0, JSON.stringify({ speed3 }));
  check(
    "At ×3 the automatic move fires long before the opponent's normal deadline",
    afterFast.top === 'm-red9' && afterFast.currentIndex === 1 && afterFast.phase === 'playing' && afterFast.mancho.join(',') === 'm-blue' && afterFast.autoMancho,
    JSON.stringify({ fastElapsed, guestShown: speed3.guest.value, afterFast }),
  );
  check(
    'Automatic move fired earlier than the remaining time shown to the opponent',
    speed3.guest.value !== null && fastElapsed < speed3.guest.value - 200,
    `elapsed=${fastElapsed}ms guestShown=${speed3.guest.value}ms`,
  );
  const guestLogFast = (await guest.locator('.game-log .log-list__item').allInnerTexts()).join(' | ');
  const guestTextFast = await guest.locator('body').innerText();
  check(
    'Opponent log and DOM stay completely ordinary during fast time',
    guestLogFast.includes('Mancho Kırmızı 9 oynadı.') && !FORBIDDEN.test(guestTextFast) && (await guest.locator('[class*="god-"]').count()) === 0,
    guestLogFast,
  );
  await host.waitForTimeout(250);
  const resetAfter = {
    label: (await host.locator('.god-time-speed').innerText()).replace(/\s+/g, ''),
    active: await host.locator('.god-time-speed.is-active').count(),
    enabled: await host.locator('.god-time-speed').isEnabled(),
  };
  check('Time control resets automatically once the turn ends', resetAfter.label.includes('×1') && resetAfter.active === 0 && resetAfter.enabled === false, JSON.stringify(resetAfter));
  await shot(host, '33-god-after-fast.png');

  console.log("A6) Hand↔deck swap during the opponent's turn: no turn needed and no visible trace");
  await setScenario(host, {
    color: 'red',
    current: 1, // Dilan (guest) is playing, Mancho is not allowed to draw right now
    top: { id: 'topS', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'm-blue', type: 'number', color: 'blue', value: '1' },
        { id: 'm-red', type: 'number', color: 'red', value: '9' },
        { id: 'm-green', type: 'number', color: 'green', value: '3' },
      ],
      [
        { id: 'd-red', type: 'number', color: 'red', value: '2' },
        { id: 'd-blue', type: 'number', color: 'blue', value: '4' },
      ],
    ],
    deck: [
      { id: 'ds-green', type: 'number', color: 'green', value: '4' },
      { id: 'ds-hogwarts', type: 'hogwarts', color: null },
      { id: 'ds-voldemort', type: 'voldemort', color: null },
      { id: 'ds-top', type: 'number', color: 'blue', value: '6' },
    ],
    logText: 'Sıra Dilan oyuncusunda.',
  });
  await guest.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  await host.waitForTimeout(350);
  if ((await host.locator('.god-panel').count()) === 0) {
    await host.locator('.god-toggle').click();
    await host.waitForSelector('.god-panel', { timeout: 3000 });
  }
  await host.getByRole('tab', { name: 'Desteden Çek' }).click();
  await host.waitForSelector('.god-deck-grid:not(.god-deck-grid--swap)', { timeout: 3000 });
  const drawLocked = {
    disabled: await host.locator('.god-deck-grid .god-deck-card').first().isDisabled(),
    hint: await host.locator('.god-panel .god-hint').first().innerText(),
  };
  check(
    "Draw mode still waits for Mancho's turn (deck cards locked with a neutral hint)",
    drawLocked.disabled && drawLocked.hint.includes('sıranı bekle'),
    JSON.stringify(drawLocked),
  );
  await host.getByRole('tab', { name: 'Kart Değiştir' }).click();
  await host.waitForSelector('.god-hand-row', { timeout: 3000 });
  const beforeSwapRoom = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      currentIndex: r.currentIndex,
      turnDeadline: r.turnDeadline,
      log: r.log.map((l) => l.text),
      lastMoveId: r.lastMove?.id ?? null,
      discard: r.discard.map((c) => c.id),
      manchoHand: r.players[0].hand.map((c) => c.id),
      deck: r.deck.map((c) => c.id),
    };
  });
  const beforeOppView = await readOpponentView(guest);
  const swapModeUi = {
    hand: await host.locator('.god-hand-card').count(),
    deck: await host.locator('.god-deck-grid--swap .god-deck-card').count(),
    handCardsEnabled: await host.locator('.god-hand-card').first().isEnabled(),
  };
  check(
    "Swap mode lists Mancho's hand and the deck and is unlocked even though it is Dilan's turn",
    swapModeUi.hand === 3 && swapModeUi.deck === 4 && swapModeUi.handCardsEnabled,
    JSON.stringify(swapModeUi),
  );
  await host.locator('.god-hand-card[data-hand-card-id="m-blue"]').click();
  await host.waitForTimeout(120);
  const pickState = {
    pressed: await host.locator('.god-hand-card[data-hand-card-id="m-blue"]').getAttribute('aria-pressed'),
    status: await host.locator('.god-swap-status').innerText(),
  };
  check(
    'Selecting a hand card highlights it and asks for a deck card',
    pickState.pressed === 'true' && pickState.status.includes('desteden'),
    JSON.stringify(pickState),
  );
  await shot(host, '37-god-swap-picked.png');
  await host.locator('.god-deck-grid--swap .god-deck-card[data-card-id="ds-voldemort"]').click();
  await host.waitForFunction(
    () => {
      const r = window.__dilanRoom.room;
      return r.players[0].hand.some((c) => c.id === 'ds-voldemort') && r.deck.some((c) => c.id === 'm-blue');
    },
    null,
    { timeout: 4000 },
  );
  await host.waitForTimeout(450);
  const afterSwapRoom = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      phase: r.phase,
      currentIndex: r.currentIndex,
      turnDeadline: r.turnDeadline,
      log: r.log.map((l) => l.text),
      lastMoveId: r.lastMove?.id ?? null,
      discard: r.discard.map((c) => c.id),
      manchoHand: r.players[0].hand.map((c) => c.id),
      manchoCount: r.players[0].hand.length,
      deck: r.deck.map((c) => c.id),
    };
  });
  const afterOppView = await readOpponentView(guest);
  check(
    "Swap trades Mancho's hand card with the chosen deck card in place (counts never change)",
    afterSwapRoom.manchoHand.join(',') === 'ds-voldemort,m-red,m-green' &&
      afterSwapRoom.deck.join(',') === 'ds-green,ds-hogwarts,m-blue,ds-top' &&
      afterSwapRoom.manchoCount === 3 &&
      afterSwapRoom.deck.length === 4,
    JSON.stringify(afterSwapRoom),
  );
  check(
    'Swap needs no turn: Dilan is still playing and deadline, discard, log and last move are frozen',
    afterSwapRoom.phase === 'playing' &&
      afterSwapRoom.currentIndex === 1 &&
      afterSwapRoom.turnDeadline === beforeSwapRoom.turnDeadline &&
      afterSwapRoom.lastMoveId === beforeSwapRoom.lastMoveId &&
      afterSwapRoom.discard.join(',') === 'topS' &&
      afterSwapRoom.log.join('|') === beforeSwapRoom.log.join('|'),
    JSON.stringify({ before: beforeSwapRoom, after: afterSwapRoom }),
  );
  check(
    "Opponent's visible view is identical (log, hand, opponent counts, deck counter, turn, timer ownership, zero god DOM)",
    JSON.stringify(afterOppView.log) === JSON.stringify(beforeOppView.log) &&
      JSON.stringify(afterOppView.hand) === JSON.stringify(beforeOppView.hand) &&
      JSON.stringify(afterOppView.opponents) === JSON.stringify(beforeOppView.opponents) &&
      afterOppView.deck === beforeOppView.deck &&
      afterOppView.deck.includes('Deste: 4') &&
      afterOppView.mine === true &&
      afterOppView.frozen === false &&
      afterOppView.godNodes === 0 &&
      (afterOppView.timer ?? 0) > 0,
    JSON.stringify({ beforeOppView, afterOppView }),
  );
  const swapPanelAfter = {
    open: await host.locator('.god-panel').count(),
    handIds: await host.locator('.god-hand-row .god-hand-card').evaluateAll((els) => els.map((el) => el.getAttribute('data-hand-card-id'))),
    deckOld: await host.locator('.god-deck-grid--swap .god-deck-card[data-card-id="m-blue"]').count(),
    deckChosen: await host.locator('.god-deck-grid--swap .god-deck-card[data-card-id="ds-voldemort"]').count(),
  };
  check(
    "Mancho's panel stays open in swap mode and reflects the new hand and deck instantly",
    swapPanelAfter.open === 1 &&
      swapPanelAfter.handIds.includes('ds-voldemort') &&
      !swapPanelAfter.handIds.includes('m-blue') &&
      swapPanelAfter.deckOld === 1 &&
      swapPanelAfter.deckChosen === 0,
    JSON.stringify(swapPanelAfter),
  );

  console.log('A6b) Picking the deck card first works too');
  await host.locator('.god-deck-grid--swap .god-deck-card[data-card-id="ds-hogwarts"]').click();
  await host.waitForTimeout(120);
  const deckFirst = {
    pressed: await host.locator('.god-deck-grid--swap .god-deck-card[data-card-id="ds-hogwarts"]').getAttribute('aria-pressed'),
    status: await host.locator('.god-swap-status').innerText(),
  };
  check('A deck card can be picked first and then asks for a hand card', deckFirst.pressed === 'true' && deckFirst.status.includes('elinden'), JSON.stringify(deckFirst));
  await host.locator('.god-hand-card[data-hand-card-id="m-green"]').click();
  await host.waitForFunction(
    () => {
      const r = window.__dilanRoom.room;
      return r.players[0].hand.some((c) => c.id === 'ds-hogwarts') && r.deck.some((c) => c.id === 'm-green');
    },
    null,
    { timeout: 4000 },
  );
  await host.waitForTimeout(300);
  const reverseSwap = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      manchoHand: r.players[0].hand.map((c) => c.id),
      deck: r.deck.map((c) => c.id),
      currentIndex: r.currentIndex,
      turnDeadline: r.turnDeadline,
      log: r.log.map((l) => l.text),
    };
  });
  const reverseOppView = await readOpponentView(guest);
  check(
    'Deck-first swap also lands instantly, still without touching the turn, log or opponent view',
    reverseSwap.manchoHand.join(',') === 'ds-voldemort,m-red,ds-hogwarts' &&
      reverseSwap.deck.join(',') === 'ds-green,m-green,m-blue,ds-top' &&
      reverseSwap.currentIndex === 1 &&
      reverseSwap.log.join('|') === beforeSwapRoom.log.join('|') &&
      reverseSwap.turnDeadline === beforeSwapRoom.turnDeadline &&
      JSON.stringify(reverseOppView.log) === JSON.stringify(beforeOppView.log) &&
      JSON.stringify(reverseOppView.opponents) === JSON.stringify(beforeOppView.opponents) &&
      reverseOppView.deck === beforeOppView.deck &&
      reverseOppView.godNodes === 0,
    JSON.stringify({ reverseSwap, reverseOppView }),
  );
  await shot(host, '37b-god-swap-done.png');

  console.log('A7) Swapping during a frozen turn keeps the ice, the turn and the timer untouched');
  await setScenario(host, {
    color: 'red',
    current: 0,
    top: { id: 'topF2', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'mf-red9', type: 'number', color: 'red', value: '9' },
        { id: 'mf-blue', type: 'number', color: 'blue', value: '2' },
      ],
      [
        { id: 'df-red', type: 'number', color: 'red', value: '2' },
        { id: 'df-blue', type: 'number', color: 'blue', value: '3' },
      ],
    ],
    deck: [
      { id: 'fd-green', type: 'number', color: 'green', value: '4' },
      { id: 'fd-hogwarts', type: 'hogwarts', color: null },
      { id: 'fd-top', type: 'number', color: 'blue', value: '6' },
    ],
    logText: 'Zaman denemesi.',
  });
  await setDeadline(host, 1500);
  await host.waitForTimeout(200);
  await host.locator('.god-time-freeze').click();
  await host.waitForTimeout(250);
  check(
    'Freeze is active before the frozen swap',
    (await host.locator('.turn-timer--frozen').count()) === 1 && (await host.locator('.god-time-freeze.is-active').count()) === 1,
  );
  await host.locator('.god-hand-card[data-hand-card-id="mf-blue"]').click();
  await host.locator('.god-deck-grid--swap .god-deck-card[data-card-id="fd-hogwarts"]').click();
  await host.waitForFunction(
    () => {
      const r = window.__dilanRoom.room;
      return r.players[0].hand.some((c) => c.id === 'fd-hogwarts') && r.deck.some((c) => c.id === 'mf-blue');
    },
    null,
    { timeout: 4000 },
  );
  await host.waitForTimeout(2200); // way past the original 1.5s deadline
  const frozenSwap = await host.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      phase: r.phase,
      currentIndex: r.currentIndex,
      mancho: r.players[0].hand.map((c) => c.id),
      deck: r.deck.map((c) => c.id),
      log: r.log.map((l) => l.text),
    };
  });
  const frozenSwapUi = {
    hostFrozen: await host.locator('.turn-timer--frozen').count(),
    freezeBtn: await host.locator('.god-time-freeze.is-active').count(),
    guestFrozen: await guest.locator('.turn-timer--frozen').count(),
    guestSecret: await guest.locator('[class*="god-"]').count(),
    guestTimer: await readTimer(guest),
  };
  check(
    'A swap during a frozen turn keeps the ice, the turn and the timer exactly as they were',
    frozenSwap.phase === 'playing' &&
      frozenSwap.currentIndex === 0 &&
      frozenSwap.mancho.join(',') === 'mf-red9,fd-hogwarts' &&
      frozenSwap.deck.join(',') === 'fd-green,mf-blue,fd-top' &&
      frozenSwap.log.length === 1 &&
      frozenSwapUi.hostFrozen === 1 &&
      frozenSwapUi.freezeBtn === 1 &&
      frozenSwapUi.guestFrozen === 0 &&
      frozenSwapUi.guestSecret === 0 &&
      (frozenSwapUi.guestTimer.value ?? 0) > 0,
    JSON.stringify({ frozenSwap, frozenSwapUi }),
  );
  await host.locator('.god-time-freeze').click();
  await host.waitForTimeout(200);

  // =========================================================================
  // B) Mancho is the guest, Dilan is the host
  // =========================================================================
  console.log('B1) Guest Mancho: his own browser gets the secret controls, the host sees nothing');
  const hostCtxB = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' });
  const guestCtxB = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'tr-TR' });
  const { page: hostB, code: codeB } = await createRoom(hostCtxB, 'host-Dilan-B', 'Dilan', 0);
  const mancho = await joinRoom(guestCtxB, 'guest-Mancho-B', 'Mancho', codeB, 1);
  await hostB.waitForFunction(() => document.querySelectorAll('.player-slot--filled').length === 2, null, { timeout: 15000 });
  await startGame(hostB, mancho);

  check('Guest Mancho gets the secret ✦ toggle in his own browser', (await mancho.locator('.god-toggle').count()) === 1);
  check('Host Dilan sees no secret toggle, dock, panel or god styling at all', (await hostB.locator('[class*="god-"]').count()) === 0);
  const flagsB = await hostB.evaluate(() => {
    const room = window.__dilanRoom.room;
    return room.players.map((p) => ({ name: p.name, god: p.god === true }));
  });
  check('Host room flags only the guest Mancho as god', flagsB[0].god === false && flagsB[1].god === true, JSON.stringify(flagsB));
  const hostTextB = await hostB.locator('body').innerText();
  check('Host Dilan sees no god-mode wording on screen', !FORBIDDEN.test(hostTextB), (hostTextB.match(FORBIDDEN) || [''])[0]);

  console.log('B2) Guest Mancho pulls a chosen Voldemort card from the middle of the deck');
  await setScenario(hostB, {
    color: 'red',
    current: 1,
    top: { id: 'topB', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'hp-red', type: 'number', color: 'red', value: '9' },
        { id: 'hp-blue', type: 'number', color: 'blue', value: '4' },
      ],
      [{ id: 'gm-blue', type: 'number', color: 'blue', value: '1' }],
    ],
    deck: [
      { id: 'gd-green', type: 'number', color: 'green', value: '4' },
      { id: 'gd-hogwarts', type: 'hogwarts', color: null },
      { id: 'gd-voldemort', type: 'voldemort', color: null },
      { id: 'gd-top', type: 'number', color: 'blue', value: '6' },
    ],
    logText: 'Sıra Mancho oyuncusunda.',
  });
  await mancho.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  await mancho.waitForTimeout(300);
  await mancho.locator('.god-toggle').click();
  await mancho.waitForSelector('.god-panel', { timeout: 3000 });
  const deckIdsB = await mancho.locator('.god-deck-card').evaluateAll((els) => els.map((el) => el.getAttribute('data-card-id')));
  check(
    'Guest Mancho sees the whole deck sorted (numbers, Hogwarts, Voldemort at the end)',
    deckIdsB.join(',') === 'gd-green,gd-top,gd-hogwarts,gd-voldemort',
    deckIdsB.join(','),
  );
  await mancho.waitForTimeout(200);
  await shot(mancho, '34-god-panel-guest.png');
  await mancho.locator('.god-deck-card[data-card-id="gd-voldemort"]').click();
  await hostB.waitForFunction(
    () => {
      const r = window.__dilanRoom.room;
      return r.currentIndex === 0 && r.players[1].hand.some((c) => c.id === 'gd-voldemort');
    },
    null,
    { timeout: 5000 },
  );
  const drawB = await hostB.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      dilan: r.players[0].hand.map((c) => c.id),
      mancho: r.players[1].hand.map((c) => c.id),
      deck: r.deck.map((c) => c.id),
      top: r.discard[r.discard.length - 1].id,
      currentIndex: r.currentIndex,
      lastMove: { type: r.lastMove?.type, label: r.lastMove?.label },
      log: r.log.map((l) => l.text),
    };
  });
  check(
    'Host engine gives the guest-chosen Voldemort card to Mancho and passes the turn normally',
    drawB.mancho.join(',') === 'gm-blue,gd-voldemort' &&
      drawB.deck.join(',') === 'gd-green,gd-hogwarts,gd-top' &&
      drawB.top === 'topB' &&
      drawB.currentIndex === 0 &&
      drawB.lastMove.type === 'draw' &&
      drawB.lastMove.label === '1 kart' &&
      drawB.log.includes('Mancho desteden 1 kart çekti ve pas geçti.') &&
      drawB.dilan.join(',') === 'hp-red,hp-blue',
    JSON.stringify(drawB),
  );
  await hostB.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  const hostLogB = (await hostB.locator('.game-log .log-list__item').allInnerTexts()).join(' | ');
  check(
    'Host Dilan only reads the ordinary single-draw log line',
    hostLogB.includes('Mancho desteden 1 kart çekti ve pas geçti.') && !/god|hile|özel/i.test(hostLogB) && (await hostB.locator('[class*="god-"]').count()) === 0,
    hostLogB,
  );
  check('Guest Mancho panel closes after choosing', (await mancho.locator('.god-panel').count()) === 0);

  console.log('B3) Guest Mancho freezes time, then fast-forwards the host engine');
  await setScenario(hostB, {
    color: 'red',
    current: 1,
    top: { id: 'topB2', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'hp-red', type: 'number', color: 'red', value: '2' },
        { id: 'hp-blue', type: 'number', color: 'blue', value: '5' },
      ],
      [
        { id: 'gm-red9', type: 'number', color: 'red', value: '9' },
        { id: 'gm-blue', type: 'number', color: 'blue', value: '4' },
      ],
    ],
    deck: Array.from({ length: 10 }, (_, i) => ({ id: `gd${i}`, type: 'number', color: 'blue', value: String(i % 10) })),
    logText: 'Sıra Mancho oyuncusunda.',
  });
  await setDeadline(hostB, 4000);
  await mancho.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  await mancho.waitForTimeout(250);
  await startTimerProbe(hostB, 'freezeB');
  await mancho.locator('.god-toggle').click();
  await mancho.waitForSelector('.god-panel', { timeout: 3000 });
  await mancho.locator('.god-time-freeze').click();
  await mancho.waitForTimeout(350);
  check(
    'Guest Mancho sees his own frozen timer state',
    (await mancho.locator('.turn-timer--frozen').count()) === 1 && (await mancho.locator('.god-time-freeze.is-active').count()) === 1,
  );
  check('Host Dilan timer has no frozen styling and no secret controls', (await hostB.locator('.turn-timer--frozen, [class*="god-"]').count()) === 0);
  await hostB.waitForTimeout(3900);
  const frozenB = await hostB.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      phase: r.phase,
      currentIndex: r.currentIndex,
      mancho: r.players[1].hand.map((c) => c.id),
      top: r.discard[r.discard.length - 1].id,
    };
  });
  const hostMidFreeze = await readTimer(hostB);
  check(
    "Guest Mancho's freeze silently stops the host engine timeout (host timer still looks normal)",
    frozenB.phase === 'playing' &&
      frozenB.currentIndex === 1 &&
      frozenB.mancho.join(',') === 'gm-red9,gm-blue' &&
      frozenB.top === 'topB2' &&
      hostMidFreeze.mine === false &&
      hostMidFreeze.value !== null &&
      hostMidFreeze.value > 500 &&
      !hostMidFreeze.frozen,
    JSON.stringify({ frozenB, hostMidFreeze }),
  );
  await shot(hostB, '35-god-guest-frozen-host-view.png');
  await mancho.locator('.god-time-freeze').click();
  await mancho.waitForTimeout(280);
  const unfrozenB = await hostB.evaluate(() => (window.__dilanRoom.room.turnDeadline ?? 0) - Date.now());
  check('Unfreezing from the guest restores the remaining turn time', unfrozenB > 2400 && unfrozenB <= 4100, `${unfrozenB}ms`);
  await mancho.waitForTimeout(150);
  await mancho.locator('.god-time-speed').click();
  await mancho.waitForTimeout(80);
  const speedB = {
    label: (await mancho.locator('.god-time-speed').innerText()).replace(/\s+/g, ''),
    hostTimer: await readTimer(hostB),
    hostSecret: await hostB.locator('[class*="god-"]').count(),
  };
  const fastBStart = Date.now();
  await hostB
    .waitForFunction(
      () => {
        const r = window.__dilanRoom.room;
        return r.discard[r.discard.length - 1].id === 'gm-red9' && r.currentIndex === 0;
      },
      null,
      { timeout: 3500, polling: 40 },
    )
    .catch(() => undefined);
  const fastBElapsed = Date.now() - fastBStart;
  const afterFastB = await hostB.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      top: r.discard[r.discard.length - 1].id,
      currentIndex: r.currentIndex,
      phase: r.phase,
      mancho: r.players[1].hand.map((c) => c.id),
      log: r.log.map((l) => l.text),
    };
  });
  check(
    "Guest Mancho's ×2 speed-up fires the automatic move before the host's normal timer ends",
    speedB.label.includes('×2') &&
      speedB.hostSecret === 0 &&
      speedB.hostTimer.value !== null &&
      fastBElapsed < speedB.hostTimer.value - 100 &&
      afterFastB.top === 'gm-red9' &&
      afterFastB.currentIndex === 0 &&
      afterFastB.phase === 'playing' &&
      afterFastB.mancho.join(',') === 'gm-blue',
    `elapsed=${fastBElapsed}ms hostShown=${speedB.hostTimer.value}ms ${JSON.stringify({ speedB, afterFastB })}`,
  );
  const hostTextB2 = await hostB.locator('body').innerText();
  check(
    'Host Dilan never gets any secret class or wording, even mid fast-forward',
    !FORBIDDEN.test(hostTextB2) && (await hostB.locator('[class*="god-"]').count()) === 0,
    (hostTextB2.match(FORBIDDEN) || [''])[0],
  );
  const manchoReset = (await mancho.locator('.god-time-speed').innerText()).replace(/\s+/g, '');
  check(
    'Guest Mancho time control resets after the turn and locks outside his turn',
    manchoReset.includes('×1') && !(await mancho.locator('.god-time-btn').first().isEnabled()),
    manchoReset,
  );
  await shot(mancho, '36-god-guest-after.png');

  console.log("B4) Guest Mancho swaps hand↔deck cards during the host's turn, invisibly");
  await setScenario(hostB, {
    color: 'red',
    current: 0, // host Dilan's turn: guest Mancho swaps without waiting
    top: { id: 'topB4', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'hb-red', type: 'number', color: 'red', value: '9' },
        { id: 'hb-blue', type: 'number', color: 'blue', value: '4' },
      ],
      [
        { id: 'gb-blue', type: 'number', color: 'blue', value: '1' },
        { id: 'gb-green', type: 'number', color: 'green', value: '2' },
      ],
    ],
    deck: [
      { id: 'gb-deck-green', type: 'number', color: 'green', value: '4' },
      { id: 'gb-deck-hogwarts', type: 'hogwarts', color: null },
      { id: 'gb-deck-voldemort', type: 'voldemort', color: null },
      { id: 'gb-deck-top', type: 'number', color: 'blue', value: '6' },
    ],
    logText: 'Sıra Dilan oyuncusunda.',
  });
  await hostB.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  await hostB.waitForTimeout(350);
  if ((await mancho.locator('.god-panel').count()) === 0) {
    await mancho.locator('.god-toggle').click();
    await mancho.waitForSelector('.god-panel', { timeout: 3000 });
  }
  await mancho.getByRole('tab', { name: 'Kart Değiştir' }).click();
  await mancho.waitForSelector('.god-hand-row', { timeout: 3000 });
  const beforeB4 = await hostB.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      currentIndex: r.currentIndex,
      turnDeadline: r.turnDeadline,
      log: r.log.map((l) => l.text),
      lastMoveId: r.lastMove?.id ?? null,
      deck: r.deck.map((c) => c.id),
      mancho: r.players[1].hand.map((c) => c.id),
      discard: r.discard.map((c) => c.id),
    };
  });
  const beforeB4View = await readOpponentView(hostB);
  const guestSwapUi = {
    hand: await mancho.locator('.god-hand-card').count(),
    deck: await mancho.locator('.god-deck-grid--swap .god-deck-card').count(),
    hostSecret: await hostB.locator('[class*="god-"]').count(),
  };
  check(
    "Guest Mancho can open swap mode during Dilan's turn while Dilan has zero secret DOM",
    guestSwapUi.hand === 2 && guestSwapUi.deck === 4 && guestSwapUi.hostSecret === 0,
    JSON.stringify(guestSwapUi),
  );
  await mancho.locator('.god-hand-card[data-hand-card-id="gb-blue"]').click();
  await mancho.locator('.god-deck-grid--swap .god-deck-card[data-card-id="gb-deck-voldemort"]').click();
  await hostB.waitForFunction(
    () => {
      const r = window.__dilanRoom.room;
      return r.players[1].hand.some((c) => c.id === 'gb-deck-voldemort') && r.deck.some((c) => c.id === 'gb-blue');
    },
    null,
    { timeout: 5000 },
  );
  await hostB.waitForTimeout(450);
  const afterB4 = await hostB.evaluate(() => {
    const r = window.__dilanRoom.room;
    return {
      phase: r.phase,
      currentIndex: r.currentIndex,
      turnDeadline: r.turnDeadline,
      log: r.log.map((l) => l.text),
      lastMoveId: r.lastMove?.id ?? null,
      deck: r.deck.map((c) => c.id),
      mancho: r.players[1].hand.map((c) => c.id),
      discard: r.discard.map((c) => c.id),
    };
  });
  const afterB4View = await readOpponentView(hostB);
  check(
    'Guest-chosen swap reaches the host engine: exact card exchange, same hand/deck sizes',
    afterB4.mancho.join(',') === 'gb-deck-voldemort,gb-green' &&
      afterB4.deck.join(',') === 'gb-deck-green,gb-deck-hogwarts,gb-blue,gb-deck-top' &&
      afterB4.mancho.length === 2 &&
      afterB4.deck.length === 4,
    JSON.stringify(afterB4),
  );
  check(
    'Host turn, deadline, discard, log and last move are untouched by the guest swap',
    afterB4.phase === 'playing' &&
      afterB4.currentIndex === 0 &&
      afterB4.turnDeadline === beforeB4.turnDeadline &&
      afterB4.lastMoveId === beforeB4.lastMoveId &&
      afterB4.discard.join(',') === 'topB4' &&
      afterB4.log.join('|') === beforeB4.log.join('|'),
    JSON.stringify({ beforeB4, afterB4 }),
  );
  check(
    "Host Dilan's visible view is identical before and after the guest swap",
    JSON.stringify(afterB4View.log) === JSON.stringify(beforeB4View.log) &&
      JSON.stringify(afterB4View.hand) === JSON.stringify(beforeB4View.hand) &&
      JSON.stringify(afterB4View.opponents) === JSON.stringify(beforeB4View.opponents) &&
      afterB4View.deck === beforeB4View.deck &&
      afterB4View.deck.includes('Deste: 4') &&
      afterB4View.mine === true &&
      afterB4View.frozen === false &&
      afterB4View.godNodes === 0 &&
      (afterB4View.timer ?? 0) > 0,
    JSON.stringify({ beforeB4View, afterB4View }),
  );
  const guestPanelB4 = {
    open: await mancho.locator('.god-panel').count(),
    hand: await mancho.locator('.god-hand-row .god-hand-card').evaluateAll((els) => els.map((el) => el.getAttribute('data-hand-card-id'))),
    deckOld: await mancho.locator('.god-deck-grid--swap .god-deck-card[data-card-id="gb-blue"]').count(),
    deckChosen: await mancho.locator('.god-deck-grid--swap .god-deck-card[data-card-id="gb-deck-voldemort"]').count(),
  };
  check(
    "Guest Mancho's panel stays open and shows the updated hand and deck",
    guestPanelB4.open === 1 &&
      guestPanelB4.hand.includes('gb-deck-voldemort') &&
      !guestPanelB4.hand.includes('gb-blue') &&
      guestPanelB4.deckOld === 1 &&
      guestPanelB4.deckChosen === 0,
    JSON.stringify(guestPanelB4),
  );
  await mancho.waitForTimeout(200);
  await shot(mancho, '38-god-guest-swap.png');

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} checks passed`);
  if (errors.length) {
    console.log('\nBROWSER ERRORS:');
    errors.forEach((e) => console.log('  ' + e));
  }
  if (failed.length || errors.length) {
    console.log('\nFAILED CHECKS:');
    failed.forEach((f) => console.log(`  - ${f.name} ${f.detail}`));
    process.exitCode = 1;
  }
} catch (error) {
  console.error('\nGODMODE E2E FATAL:', error);
  errors.forEach((e) => console.error('  ' + e));
  process.exitCode = 2;
} finally {
  await browser.close();
}
