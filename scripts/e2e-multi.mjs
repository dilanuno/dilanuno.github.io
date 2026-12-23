import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = resolve('screenshots');
mkdirSync(SHOTS, { recursive: true });

const results = [];
const errors = [];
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

async function joinAs(context, label, name, code, avatarIndex) {
  const page = await context.newPage();
  watch(page, label);
  await page.goto(`${BASE}/?oda=${code}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#player-name', { timeout: 15000 });
  await page.fill('#player-name', name);
  await page.locator('.avatar-choice').nth(avatarIndex).click();
  await page.locator('.accent-choice').nth(avatarIndex).click();
  await page.locator('.setup-panel button[type="submit"]').click();
  await page.waitForSelector('.lobby-invite', { timeout: 30000 });
  return page;
}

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
    room.log = [{ id: room.nextLogId++, text: config.logText || 'Çok oyunculu test senaryosu.', kind: 'system' }];
    session.broadcastState();
  }, cfg);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  console.log('1) Four players join');
  const hostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' });
  const host = await hostCtx.newPage();
  watch(host, 'host');
  await host.goto(BASE, { waitUntil: 'domcontentloaded' });
  await host.fill('#player-name', 'Dilan');
  await host.locator('.setup-panel button[type="submit"]').click();
  await host.waitForSelector('.lobby-invite', { timeout: 30000 });
  const code = (await host.locator('.room-code').innerText()).replace(/\s+/g, '');

  const g1Ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'tr-TR' });
  const g2Ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, locale: 'tr-TR' });
  const g3Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'tr-TR' });
  const g1 = await joinAs(g1Ctx, 'Ayşe', 'Ayşe', code, 1);
  const g2 = await joinAs(g2Ctx, 'Mehmet', 'Mehmet', code, 2);
  const g3 = await joinAs(g3Ctx, 'Zeynep', 'Zeynep', code, 3);
  await host.waitForFunction(() => document.querySelectorAll('.player-slot--filled').length === 4, null, { timeout: 15000 });
  check('Host lobby shows 4 players', (await host.locator('.player-slot--filled').count()) === 4);
  check('Fifth seat is shown as empty', (await host.locator('.player-slot--empty').count()) === 0);
  await host.waitForTimeout(400);
  await shot(host, '20-lobby-4p.png', true);

  console.log('2) Start 4 player game');
  await host.getByRole('button', { name: /Oyunu Başlat/ }).click();
  await host.waitForSelector('.game-board', { timeout: 15000 });
  for (const [label, page] of [['g1', g1], ['g2', g2], ['g3', g3]]) {
    await page.waitForSelector('.game-board', { timeout: 15000 });
    await page.waitForTimeout(200);
    check(`${label} received the game`, true);
  }
  await host.waitForTimeout(900);
  check('Host sees 3 opponent panels', (await host.locator('.opponent-panel').count()) === 3);
  check('Guest sees 3 opponent panels', (await g1.locator('.opponent-panel').count()) === 3);
  check('Each player got at least 7 cards', (await host.locator('.hand-card').count()) >= 7 && (await g1.locator('.hand-card').count()) >= 7 && (await g2.locator('.hand-card').count()) >= 7 && (await g3.locator('.hand-card').count()) >= 7);
  await shot(host, '21-game-4p-host.png');
  await host.waitForTimeout(200);
  await shot(g1, '22-game-4p-guest.png');
  await shot(g3, '23-game-4p-mobile.png');
  const hostLayout = await host.evaluate(() => ({ scrollH: document.documentElement.scrollHeight, innerH: innerHeight, opp: document.querySelector('.opponents').getBoundingClientRect().toJSON(), gameLog: getComputedStyle(document.querySelector('.game-log')).display }));
  check('4 player table fits host viewport', hostLayout.scrollH <= hostLayout.innerH + 1, JSON.stringify(hostLayout));
  const g3Overflow = await g3.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check('Mobile 4 player view has no horizontal overflow', g3Overflow <= 1, `${g3Overflow}px`);

  console.log('3) Hogwarts targeting among three opponents');
  await setScenario(host, {
    color: 'red',
    top: { id: 'top', type: 'number', color: 'red', value: '5' },
    hands: [
      [{ id: 'h', type: 'hogwarts', color: null }, { id: 'p0b', type: 'number', color: 'red', value: '2' }],
      [{ id: 'p1a', type: 'number', color: 'red', value: '1' }, { id: 'p1b', type: 'number', color: 'blue', value: '2' }, { id: 'p1c', type: 'number', color: 'green', value: '3' }],
      [{ id: 'p2a', type: 'number', color: 'red', value: '4' }, { id: 'p2b', type: 'number', color: 'red', value: '6' }],
      [{ id: 'p3a', type: 'number', color: 'red', value: '7' }, { id: 'p3b', type: 'number', color: 'red', value: '8' }, { id: 'p3c', type: 'number', color: 'red', value: '9' }, { id: 'p3d', type: 'number', color: 'yellow', value: '1' }],
    ],
    deck: Array.from({ length: 20 }, (_, i) => ({ id: `d${i}`, type: 'number', color: 'red', value: String(i % 10) })),
    logText: 'Dilan Hogwarts kartını oynamak üzere.',
  });
  await host.waitForTimeout(350);
  await host.locator('.hand-card[aria-label^="Hogwarts Kartı"]').click();
  await host.waitForSelector('.play-modal');
  check('Three target options are offered', (await host.locator('.target-option').count()) === 3);
  check('Confirm is disabled before a target is picked', await host.getByRole('button', { name: /Elleri Değiştir/ }).isDisabled());
  await host.locator('.target-option', { hasText: 'Zeynep' }).click();
  await host.locator('.play-modal .color-option--red').click();
  await host.waitForTimeout(150);
  await shot(host, '24-hogwarts-targets.png');
  await host.getByRole('button', { name: /Elleri Değiştir/ }).click();
  await host.waitForSelector('.fx-swap', { timeout: 5000 });
  await g3.waitForSelector('.fx-swap', { timeout: 5000 });
  await host.waitForTimeout(1000);
  await shot(host, '25-hogwarts-4p-flight.png');
  await host.waitForSelector('.fx-swap', { state: 'detached', timeout: 7000 });
  await host.waitForTimeout(350);
  const swap = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      hands: room.players.map((p) => p.hand.map((c) => c.id)),
      currentIndex: room.currentIndex,
    };
  });
  check('Host received Zeynep\'s 4 cards', JSON.stringify(swap.hands[0]) === JSON.stringify(['p3a', 'p3b', 'p3c', 'p3d']), swap.hands[0].join(','));
  check('Zeynep received host\'s card', JSON.stringify(swap.hands[3]) === JSON.stringify(['p0b']), swap.hands[3].join(','));
  check('Other hands untouched', JSON.stringify(swap.hands[1]) === JSON.stringify(['p1a', 'p1b', 'p1c']) && JSON.stringify(swap.hands[2]) === JSON.stringify(['p2a', 'p2b']));
  check('Turn goes to the next player after host (Ayşe)', swap.currentIndex === 1, String(swap.currentIndex));
  await g3.waitForFunction(() => document.querySelectorAll('.hand-card').length === 1, null, { timeout: 4000 });
  check('Zeynep UI shows her new single card', (await g3.locator('.hand-card').count()) === 1);
  await shot(host, '26-game-4p-after-swap.png');
  await shot(g3, '26b-zeynep-mobile-after-swap.png');

  console.log('3b) Dobby card recolors only the actor\'s own hand in a 4-player game');
  await setScenario(host, {
    color: 'red',
    top: { id: 'topD', type: 'number', color: 'red', value: '5' },
    current: 0,
    hands: [
      [
        { id: 'dob', type: 'dobby', color: null },
        { id: 'h0r', type: 'number', color: 'red', value: '9' },
        { id: 'h0b', type: 'number', color: 'blue', value: '2' },
      ],
      [{ id: 'a1', type: 'number', color: 'red', value: '1' }, { id: 'a2', type: 'number', color: 'blue', value: '2' }],
      [{ id: 'm1', type: 'number', color: 'yellow', value: '3' }, { id: 'm2', type: 'number', color: 'green', value: '4' }, { id: 'm3', type: 'wild', color: null }],
      [{ id: 'z1', type: 'number', color: 'blue', value: '5' }, { id: 'z2', type: 'number', color: 'red', value: '6' }, { id: 'z3', type: 'number', color: 'green', value: '7' }, { id: 'z4', type: 'wild4', color: null }],
    ],
    deck: Array.from({ length: 20 }, (_, i) => ({ id: `dd${i}`, type: 'number', color: 'green', value: String(i % 10) })),
    logText: 'Dobby çok oyunculu test.',
  });
  await host.waitForTimeout(350);
  await host.locator('.hand-card[aria-label^="Dobby Kartı"]').click();
  await host.waitForSelector('.play-modal');
  check('Dobby asks for no opponent target in a 4-player game either', (await host.locator('.target-option').count()) === 0);
  check('Dobby confirm is disabled until a color is chosen', await host.getByRole('button', { name: /Parmak Şıklat/ }).isDisabled());
  await host.locator('.play-modal .color-option--green').click();
  await host.waitForTimeout(150);
  await shot(host, '24b-dobby-modal.png');
  await host.getByRole('button', { name: /Parmak Şıklat/ }).click();
  await host.waitForSelector('.fx-dobby', { timeout: 5000 });
  await host.waitForTimeout(1050);
  await shot(host, '24c-dobby-4p-flight.png');
  await host.waitForSelector('.fx-dobby', { state: 'detached', timeout: 8000 });
  await host.waitForTimeout(350);
  const dobby4 = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      ids: room.players.map((p) => p.hand.map((c) => c.id)),
      colors: room.players.map((p) => p.hand.map((c) => c.color)),
      active: room.activeColor,
      top: room.discard[room.discard.length - 1].id,
      currentIndex: room.currentIndex,
    };
  });
  check(
    'Only the actor\'s remaining colored cards are recolored',
    JSON.stringify(dobby4.colors[0]) === JSON.stringify(['green', 'green']) &&
      JSON.stringify(dobby4.ids[0]) === JSON.stringify(['h0r', 'h0b']) &&
      JSON.stringify(dobby4.colors[2]) === JSON.stringify(['yellow', 'green', null]) &&
      JSON.stringify(dobby4.colors[3]) === JSON.stringify(['blue', 'red', 'green', null]),
    JSON.stringify(dobby4.colors),
  );
  check('All opponent hands stay untouched', JSON.stringify(dobby4.colors[1]) === JSON.stringify(['red', 'blue']));
  check('Dobby keeps active color red and passes the turn to Ayşe', dobby4.active === 'red' && dobby4.top === 'dob' && dobby4.currentIndex === 1);
  await g1.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  check('Ayşe (next player) sees her turn begin normally with a red card', await g1.locator('.turn-timer.is-mine').isVisible());
  await shot(host, '24d-dobby-4p-after.png');

  console.log('4) Guest action travels to host (Ayşe plays red 9)');
  await setScenario(host, {
    color: 'red',
    current: 1,
    top: { id: 'top2', type: 'number', color: 'red', value: '5' },
    hands: [
      [{ id: 'p0a', type: 'number', color: 'red', value: '2' }],
      [{ id: 'p1play', type: 'number', color: 'red', value: '9' }, { id: 'p1x', type: 'number', color: 'blue', value: '4' }],
      [{ id: 'p2a', type: 'number', color: 'red', value: '6' }],
      [{ id: 'p3a', type: 'number', color: 'red', value: '7' }],
    ],
    deck: Array.from({ length: 20 }, (_, i) => ({ id: `e${i}`, type: 'number', color: 'red', value: String(i % 10) })),
    logText: 'Sıra Ayşe\'de.',
  });
  await g1.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  check('Ayşe sees that it is her turn', await g1.locator('.turn-timer.is-mine').isVisible());
  await g1.locator('.hand-card[aria-label^="Kırmızı 9"]').click();
  await host.waitForFunction(() => window.__dilanRoom.room.discard[window.__dilanRoom.room.discard.length - 1].id === 'p1play', null, { timeout: 5000 });
  const afterGuestPlay = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return { top: room.discard[room.discard.length - 1].id, currentIndex: room.currentIndex, active: room.activeColor, p1: room.players[1].hand.map((c) => c.id), p2: room.players[2].hand.map((c) => c.id) };
  });
  check('Host received and applied Ayşe\'s move', afterGuestPlay.top === 'p1play' && afterGuestPlay.currentIndex === 2, JSON.stringify(afterGuestPlay));
  check('Turn passed to Mehmet', afterGuestPlay.currentIndex === 2);
  await g2.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  check('Mehmet sees his turn begin', await g2.locator('.turn-timer.is-mine').isVisible());
  await host.waitForTimeout(300);

  console.log('5) Guest refresh → automatic rejoin');
  const beforeReload = await host.evaluate(() => window.__dilanRoom.room.players[2].hand.map((c) => c.id));
  await g2.reload({ waitUntil: 'domcontentloaded' });
  await g2.waitForSelector('.game-board', { timeout: 25000 });
  await g2.waitForTimeout(700);
  const afterReload = await host.evaluate(() => {
    const p = window.__dilanRoom.room.players[2];
    return { connected: p.connected, hand: p.hand.map((c) => c.id), name: p.name };
  });
  check('Refreshed guest returns straight into the game', (await g2.locator('.game-board').count()) === 1);
  check('Rejoined guest kept the same hand', JSON.stringify(beforeReload) === JSON.stringify(afterReload.hand) && afterReload.connected === true, JSON.stringify(afterReload));
  check('Roster still has 4 players', (await host.evaluate(() => window.__dilanRoom.room.players.length)) === 4);
  await shot(g2, '27-rejoined-guest.png');

  console.log('6) Guest leaves mid-game');
  await g2.getByRole('button', { name: /^Çık$/ }).click();
  await g2.waitForSelector('.modal');
  await g2.getByRole('button', { name: /Odadan Ayrıl/ }).click();
  await g2.waitForSelector('.home', { timeout: 8000 });
  await host.waitForFunction(() => window.__dilanRoom.room.players.length === 3, null, { timeout: 5000 });
  check('Host roster shrinks to 3 after guest leaves', (await host.evaluate(() => window.__dilanRoom.room.players.length)) === 3);
  check('Remaining game keeps running', (await host.evaluate(() => window.__dilanRoom.room.phase)) === 'playing');
  await host.waitForTimeout(400);
  check('Host now shows 2 opponent panels', (await host.locator('.opponent-panel').count()) === 2);
  await shot(host, '28-after-guest-left.png');

  console.log('7) Host leaves → all guests return home');
  await host.getByRole('button', { name: /^Çık$/ }).click();
  await host.getByRole('button', { name: /Odayı Kapat ve Ayrıl/ }).click();
  await host.waitForSelector('.home', { timeout: 8000 });
  await g1.waitForSelector('.home', { timeout: 12000 });
  await g3.waitForSelector('.home', { timeout: 12000 });
  check('All guests are returned home when host closes the room', (await g1.locator('.home').count()) === 1 && (await g3.locator('.home').count()) === 1);

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} checks passed`);
  if (errors.length) {
    console.log('\nBROWSER ERRORS:');
    errors.forEach((e) => console.log('  ' + e));
  }
  if (failed.length || errors.length) process.exitCode = 1;
} catch (error) {
  console.error('\nMULTI E2E FATAL:', error);
  errors.forEach((e) => console.error('  ' + e));
  process.exitCode = 2;
} finally {
  await browser.close();
}
