import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = resolve('screenshots');
mkdirSync(SHOTS, { recursive: true });

const results = [];
const errors = [];

function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  if (!condition) console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  else console.log(`  ✓ ${name}`);
}

function watch(page, label) {
  page.on('pageerror', (error) => errors.push(`[${label}] pageerror: ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[${label}] console.error: ${msg.text()}`);
  });
}

const shot = async (page, name, fullPage = false) => {
  await page.screenshot({ path: resolve(SHOTS, name), fullPage });
  console.log(`  📸 ${name}`);
};

async function setScenario(page, cfg) {
  await page.evaluate((config) => {
    const dbg = window.__dilanRoom;
    if (!dbg) throw new Error('Host debug handle missing');
    const { room, session } = dbg;
    const now = Date.now();
    room.phase = config.phase || 'playing';
    room.direction = config.direction || 1;
    room.currentIndex = config.current || 0;
    room.activeColor = config.color || 'red';
    room.discard = [config.top];
    room.deck = config.deck || [];
    room.players.forEach((player, index) => {
      player.hand = (config.hands && config.hands[index]) || [];
      player.connected = true;
    });
    room.chest = config.chest || { opened: false, openedBy: null, openedByName: null };
    room.reveal = null;
    room.winnerId = null;
    room.turnMs = config.turnMs || 15000;
    room.turnDeadline = now + (config.turnDelay ?? 15000);
    room.log = [
      {
        id: room.nextLogId++,
        text: config.logText || 'Test senaryosu hazırlandı.',
        kind: 'system',
      },
    ];
    session.broadcastState();
  }, cfg);
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

let hostContext;
let guestContext;

try {
  console.log('1) Home screen');
  hostContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'tr-TR' });
  const host = await hostContext.newPage();
  watch(host, 'host');
  await host.goto(BASE, { waitUntil: 'domcontentloaded' });
  await host.waitForSelector('.home', { timeout: 15000 });
  await host.waitForTimeout(1800);
  check('Home hero visible', await host.locator('.hero__title').isVisible());
  check('Sample card backs show DİLAN', (await host.locator('.showcase-card--back .card-back__name').innerText()) === 'DİLAN');
  const houseOptions = host.locator('.house-option');
  const houseNames = (await houseOptions.allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
  check(
    'Home offers the four Hogwarts houses with crests instead of emoji/colour pickers',
    (await houseOptions.count()) === 4 &&
      (await host.locator('.house-option .house-crest').count()) === 4 &&
      houseNames.join('|').includes('Gryffindor') &&
      houseNames.join('|').includes('Slytherin') &&
      houseNames.join('|').includes('Hufflepuff') &&
      houseNames.join('|').includes('Ravenclaw') &&
      (await host.locator('.avatar-choice, .accent-choice, .avatar-picker, .accent-picker').count()) === 0,
    houseNames.join(' | '),
  );
  check('Gryffindor is the default active house', (await houseOptions.nth(0).getAttribute('class')).includes('is-active') && (await houseOptions.nth(0).getAttribute('aria-pressed')) === 'true');
  await houseOptions.nth(2).click();
  await host.waitForTimeout(250);
  check(
    'Clicking a house selects it and lights it up',
    (await houseOptions.nth(2).getAttribute('aria-pressed')) === 'true' &&
      (await host.locator('.house-option--hufflepuff .house-option__crest .house-crest').count()) === 1,
  );
  await shot(host, '01c-house-picker.png');
  await houseOptions.nth(0).click();
  await host.waitForTimeout(200);
  check('Switching back to Gryffindor works', (await houseOptions.nth(0).getAttribute('aria-pressed')) === 'true');
  await shot(host, '01-home-top.png');
  await shot(host, '01-home-full.png', true);

  console.log('2) Create room + guest joins');
  await host.fill('#player-name', 'Dilan');
  await host.locator('.setup-panel button[type="submit"]').click();
  await host.waitForSelector('.lobby-invite', { timeout: 30000 });
  await host.waitForTimeout(500);
  const code = (await host.locator('.room-code').innerText()).replace(/\s+/g, '');
  check('Room code has 6 characters', /^[A-Z0-9]{6}$/.test(code), code);
  const hostProfile = await host.evaluate(() => {
    const p = window.__dilanRoom.room.players[0];
    return { avatar: p.avatar, accent: p.accent };
  });
  check('Host profile stores the chosen house id and its accent', hostProfile.avatar === 'gryffindor' && hostProfile.accent === '#f6c667', JSON.stringify(hostProfile));
  await shot(host, '02-lobby-host.png', true);

  guestContext = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'tr-TR' });
  const guest = await guestContext.newPage();
  watch(guest, 'guest');
  await guest.goto(`${BASE}/?oda=${code}`, { waitUntil: 'domcontentloaded' });
  await guest.waitForSelector('.home', { timeout: 15000 });
  await guest.waitForTimeout(700);
  check('Invite code prefilled', (await guest.inputValue('#room-code')) === code);
  await guest.fill('#player-name', 'Ayşe');
  await guest.locator('.house-option').nth(2).click(); // Hufflepuff
  await guest.waitForTimeout(200);
  await shot(guest, '02b-join-form.png');
  await guest.locator('.setup-panel button[type="submit"]').click();
  await guest.waitForSelector('.lobby-invite', { timeout: 30000 });
  await host.waitForFunction(() => document.querySelectorAll('.player-slot--filled').length === 2, null, {
    timeout: 15000,
  });
  check('Host sees 2 players in lobby', (await host.locator('.player-slot--filled').count()) === 2);
  const guestProfile = await host.evaluate(() => {
    const p = window.__dilanRoom.room.players[1];
    return { avatar: p.avatar, accent: p.accent, god: 'god' in p };
  });
  check('Guest joined with the Hufflepuff house and is not marked as god', guestProfile.avatar === 'hufflepuff' && guestProfile.accent === '#ffd166' && guestProfile.god === false, JSON.stringify(guestProfile));
  await guest.waitForTimeout(400);
  await shot(guest, '03-lobby-guest.png', true);

  console.log('3) Start game');
  await host.getByRole('button', { name: /Oyunu Başlat/ }).click();
  await host.waitForSelector('.game-board', { timeout: 15000 });
  await guest.waitForSelector('.game-board', { timeout: 15000 });
  await host.waitForTimeout(900);
  check('Host hand has at least 7 cards', (await host.locator('.hand-card').count()) >= 7);
  check('Guest hand has at least 7 cards', (await guest.locator('.hand-card').count()) >= 7);
  check('Turn timer visible', (await host.locator('.turn-timer__bar').count()) === 1);
  const backNames = await host.locator('.card-back__name').allInnerTexts();
  check('Every closed card back says DİLAN', backNames.length > 0 && backNames.every((t) => t === 'DİLAN'), `${backNames.length} backs`);
  check('Chest widget is on screen', await host.locator('.chest-widget').isVisible());
  const startVoldemort = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      inHands: room.players.flatMap((p) => p.hand.map((c) => c.type)).includes('voldemort'),
      inDeck: room.deck.filter((c) => c.type === 'voldemort').length,
    };
  });
  check(
    'Voldemort card is only in the deck at round start (never in a starting hand)',
    startVoldemort.inHands === false && startVoldemort.inDeck === 1,
    JSON.stringify(startVoldemort),
  );
  await shot(host, '04-game-host-start.png');
  await shot(guest, '05-game-guest-start.png');

  console.log('4) Key card → chest, wand, 10 second reveal');
  await setScenario(host, {
    color: 'red',
    top: { id: 'top', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'k1', type: 'key', color: null },
        { id: 'r9', type: 'number', color: 'red', value: '9' },
        { id: 'b2', type: 'number', color: 'blue', value: '2' },
      ],
      [
        { id: 'a1', type: 'number', color: 'red', value: '1' },
        { id: 'a2', type: 'number', color: 'blue', value: '2' },
        { id: 'a3', type: 'number', color: 'green', value: '3' },
        { id: 'a4', type: 'number', color: 'yellow', value: '4' },
      ],
    ],
    deck: Array.from({ length: 12 }, (_, i) => ({ id: `dk${i}`, type: 'number', color: 'blue', value: String(i % 10) })),
    logText: 'Dilan\'ın sırası. Anahtar Kartı elinde!',
  });
  await host.waitForTimeout(350);
  const houseOrnaments = {
    red: await host.locator('.hand-card .card-face__inner--gryffindor .card-house-ornament--tr').count(),
    blue: await host.locator('.hand-card .card-face__inner--ravenclaw .card-house-ornament--tr').count(),
    patterns: await host.locator('.hand-card .card-house-pattern').count(),
  };
  check(
    'Coloured UNO cards carry their Hogwarts house ornaments (red=Gryffindor, blue=Ravenclaw)',
    houseOrnaments.red === 1 && houseOrnaments.blue === 1 && houseOrnaments.patterns >= 2,
    JSON.stringify(houseOrnaments),
  );
  const emblemDetail = await host.evaluate(() => {
    const card = document.querySelector('.hand-card .uno-card.card-color-red');
    const inner = card?.querySelector('.card-face__inner--gryffindor');
    const emblem = card?.querySelector('.card-house-ornament--tr');
    if (!card || !inner || !emblem) return null;
    const cr = card.getBoundingClientRect();
    const er = emblem.getBoundingClientRect();
    return {
      ratioW: Number((er.width / cr.width).toFixed(3)),
      ratioH: Number((er.height / cr.height).toFixed(3)),
      crests: card.querySelectorAll('.house-emblem__crest .house-crest').length,
      emblems: card.querySelectorAll('.card-house-ornament .house-emblem').length,
      stars: card.querySelectorAll('.house-emblem__star').length,
      rays: card.querySelectorAll('.house-emblem__rays line').length,
      scrolls: card.querySelectorAll('.house-emblem__flourish path').length,
      ribbons: card.querySelectorAll('.house-emblem__ribbon').length,
      gem: card.querySelectorAll('.house-emblem__gem').length,
      frames: inner.querySelectorAll('.card-house-frame rect').length,
      patternShapes: inner.querySelectorAll('.card-house-pattern defs pattern > *').length,
      glint: inner.querySelectorAll('.card-house-glint').length,
      animated: getComputedStyle(card.querySelector('.house-emblem')).animationName,
    };
  });
  check(
    'House medallions are large, detailed and animated (shield, halo, rays, scrolls, ribbon, stars, filigree frame, engraved pattern, glint)',
    emblemDetail &&
      emblemDetail.ratioW >= 0.24 &&
      emblemDetail.ratioH >= 0.18 &&
      emblemDetail.crests === 2 &&
      emblemDetail.emblems === 2 &&
      emblemDetail.stars === 8 &&
      emblemDetail.rays === 28 &&
      emblemDetail.scrolls === 16 &&
      emblemDetail.ribbons === 2 &&
      emblemDetail.gem === 2 &&
      emblemDetail.frames === 2 &&
      emblemDetail.patternShapes >= 5 &&
      emblemDetail.glint === 1 &&
      emblemDetail.animated === 'cardEmblemSway',
    JSON.stringify(emblemDetail),
  );
  await shot(host, '06a-house-ornaments.png');
  const keyCard = host.locator('.hand-card[aria-label^="Anahtar Kartı"]');
  check('Key card is visible in hand', (await keyCard.count()) === 1);
  await keyCard.click();
  await host.waitForSelector('.play-modal', { timeout: 5000 });
  await host.locator('.play-modal .color-option--blue').click();
  await host.waitForTimeout(200);
  await shot(host, '06-key-modal.png');
  await host.getByRole('button', { name: /Sandığı Aç ve Oyna/ }).click();
  await host.waitForSelector('.fx-key', { timeout: 5000 });
  await guest.waitForSelector('.fx-key', { timeout: 5000 });
  await host.waitForTimeout(900);
  await shot(host, '07-key-overlay.png');
  await guest.waitForTimeout(150);
  await shot(guest, '07b-key-overlay-guest.png');
  await host.waitForSelector('.fx-key', { state: 'detached', timeout: 7000 });
  await host.waitForSelector('.reveal-banner', { timeout: 3000 });
  await host.waitForTimeout(500);
  const revealedCount = await host.locator('.opponent-panel.is-revealed .revealed-card').count();
  check('Key player sees all 8 opponent cards', revealedCount === 8, `${revealedCount} revealed`);
  check('Reveal banner is visible', await host.locator('.reveal-banner').isVisible());
  check('Chest widget is open and watching', (await host.locator('.chest-widget.is-open.is-watching').count()) === 1);
  check('Guest does not see opponent hand face-up', (await guest.locator('.opponent-panel.is-revealed').count()) === 0);
  check('Guest is warned that cards are being viewed', (await guest.locator('.reveal-note').count()) === 1);
  await shot(host, '08-key-reveal.png');
  await shot(guest, '09-key-guest-shield.png');
  check('Key gave +4 cards to the opponent', (await host.locator('.opponent-count').first().innerText()).replace(/\s+/g, ' ').startsWith('8'));

  console.log('   waiting for the 10 second reveal to expire…');
  await host.waitForFunction(() => !document.querySelector('.reveal-banner'), null, { timeout: 13000 });
  check('Reveal banner hides after expiry', (await host.locator('.reveal-banner').count()) === 0);
  check('Opponent cards are hidden again after 10s', (await host.locator('.opponent-panel.is-revealed').count()) === 0);

  console.log('5) Hogwarts card → flying swap');
  await setScenario(host, {
    color: 'red',
    top: { id: 'top2', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'h1', type: 'hogwarts', color: null },
        { id: 'p0a', type: 'number', color: 'red', value: '2' },
        { id: 'p0b', type: 'number', color: 'red', value: '3' },
      ],
      [
        { id: 'p1a', type: 'number', color: 'red', value: '1' },
        { id: 'p1b', type: 'number', color: 'red', value: '8' },
        { id: 'p1c', type: 'number', color: 'red', value: '9' },
        { id: 'p1d', type: 'number', color: 'red', value: '7' },
      ],
    ],
    deck: Array.from({ length: 10 }, (_, i) => ({ id: `hd${i}`, type: 'number', color: 'red', value: String(i % 10) })),
    logText: 'Hogwarts kartı test için hazır.',
  });
  await host.waitForTimeout(350);
  await host.locator('.hand-card[aria-label^="Hogwarts Kartı"]').click();
  await host.waitForSelector('.play-modal', { timeout: 5000 });
  await host.locator('.play-modal .color-option--red').click();
  await host.waitForTimeout(200);
  await shot(host, '10-hogwarts-modal.png');
  await host.getByRole('button', { name: /Elleri Değiştir/ }).click();
  await host.waitForSelector('.fx-swap', { timeout: 5000 });
  await guest.waitForSelector('.fx-swap', { timeout: 5000 });
  await host.waitForTimeout(1000);
  const flightCount = await host.locator('.fx-flight').count();
  check('Flying cards are rendered', flightCount >= 4, `${flightCount} flights`);
  await shot(host, '11-hogwarts-flight.png');
  await host.waitForTimeout(600);
  await shot(host, '11b-hogwarts-flight.png');
  await host.waitForSelector('.fx-swap', { state: 'detached', timeout: 7000 });
  await host.waitForTimeout(300);
  const afterSwap = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      p0: room.players[0].hand.map((c) => c.id),
      p1: room.players[1].hand.map((c) => c.id),
      currentIndex: room.currentIndex,
      activeColor: room.activeColor,
    };
  });
  check('Host received all opponent cards', JSON.stringify(afterSwap.p0) === JSON.stringify(['p1a', 'p1b', 'p1c', 'p1d']), afterSwap.p0.join(','));
  check('Opponent received host cards', JSON.stringify(afterSwap.p1) === JSON.stringify(['p0a', 'p0b']), afterSwap.p1.join(','));
  check('Turn passed to the next player', afterSwap.currentIndex === 1);
  check('Host hand UI now shows 4 cards', (await host.locator('.hand-card').count()) === 4);
  await shot(host, '12-after-hogwarts.png');

  console.log('5b) Dobby card → finger snap, apparition and own-hand recolour');
  await setScenario(host, {
    color: 'red',
    top: { id: 'topD', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'dobby1', type: 'dobby', color: null },
        { id: 'd0r', type: 'number', color: 'red', value: '8' },
        { id: 'd0b', type: 'number', color: 'blue', value: '2' },
      ],
      [
        { id: 'd1a', type: 'number', color: 'red', value: '1' },
        { id: 'd1b', type: 'number', color: 'blue', value: '2' },
        { id: 'd1c', type: 'number', color: 'yellow', value: '3' },
        { id: 'd1w', type: 'wild', color: null },
      ],
    ],
    deck: Array.from({ length: 10 }, (_, i) => ({ id: `dd${i}`, type: 'number', color: 'blue', value: String(i % 10) })),
    logText: 'Dobby kartı test için hazır.',
  });
  await host.waitForTimeout(350);
  await host.locator('.hand-card[aria-label^="Dobby Kartı"]').click();
  await host.waitForSelector('.play-modal', { timeout: 5000 });
  const dobbyModalText = (await host.locator('.play-modal').innerText()).toLocaleLowerCase('tr-TR');
  check(
    'Dobby modal explains that it recolors your own hand and keeps the active color',
    dobbyModalText.includes('elindeki kartların yeni rengi') &&
      dobbyModalText.includes('aktif renk') &&
      dobbyModalText.includes('kırmızı') &&
      dobbyModalText.includes('olarak kalır'),
    dobbyModalText.slice(0, 180),
  );
  check('Dobby modal asks for no opponent target', (await host.locator('.play-modal .target-option').count()) === 0);
  await host.locator('.play-modal .color-option--green').click();
  await host.waitForTimeout(180);
  await shot(host, '12b-dobby-modal.png');
  await host.getByRole('button', { name: /Parmak Şıklat/ }).click();
  await host.waitForSelector('.fx-dobby', { timeout: 5000 });
  await guest.waitForSelector('.fx-dobby', { timeout: 5000 });
  await host.waitForTimeout(800);
  check('Dobby snap overlay is visible', await host.locator('.fx-dobby').isVisible());
  check('Finger snap text appears', (await host.locator('.fx-dobby__snap-word').innerText()) === 'ŞAK!');
  await shot(host, '12c-dobby-snap.png');
  await host.waitForTimeout(850);
  const dobbyDuringHost = await host.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.hand-card .uno-card'));
    return {
      colors: cards.map((el) => Array.from(el.classList).find((c) => c.startsWith('card-color-')) || ''),
      recoloredClass: !!document.querySelector('.hand-cards--recolored'),
    };
  });
  const dobbyDuringGuest = await guest.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.hand-card .uno-card'));
    return {
      colors: cards.map((el) => Array.from(el.classList).find((c) => c.startsWith('card-color-')) || ''),
      recoloredClass: !!document.querySelector('.hand-cards--recolored'),
    };
  });
  check(
    'Actor hand is recolored to the chosen color in the UI',
    dobbyDuringHost.colors.length === 2 && dobbyDuringHost.colors.every((c) => c === 'card-color-green'),
    dobbyDuringHost.colors.join(','),
  );
  check('Actor hand plays the recolor animation', dobbyDuringHost.recoloredClass);
  check(
    'Opponent hand stays unchanged and plays no recolor animation',
    dobbyDuringGuest.colors.filter((c) => c === 'card-color-green').length === 0 &&
      dobbyDuringGuest.colors.filter((c) => c === 'card-color-wild').length === 1 &&
      !dobbyDuringGuest.recoloredClass,
    JSON.stringify(dobbyDuringGuest),
  );
  await shot(host, '12d-dobby-apparition.png');
  await shot(guest, '12d2-dobby-guest-view.png');
  await host.waitForSelector('.fx-dobby', { state: 'detached', timeout: 8000 });
  await host.waitForTimeout(250);
  const afterDobby = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      p0: room.players[0].hand.map((c) => c.id),
      p0Colors: room.players[0].hand.map((c) => c.color),
      p1: room.players[1].hand.map((c) => c.id),
      p1Colors: room.players[1].hand.map((c) => c.color),
      activeColor: room.activeColor,
      top: room.discard[room.discard.length - 1].id,
      currentIndex: room.currentIndex,
      logText: room.log.map((l) => l.text).join(' | '),
    };
  });
  check(
    'Dobby recolors only the actor\'s own colored cards and leaves the opponent hand untouched',
    JSON.stringify(afterDobby.p0Colors) === JSON.stringify(['green', 'green']) &&
      JSON.stringify(afterDobby.p0) === JSON.stringify(['d0r', 'd0b']) &&
      JSON.stringify(afterDobby.p1Colors) === JSON.stringify(['red', 'blue', 'yellow', null]) &&
      JSON.stringify(afterDobby.p1) === JSON.stringify(['d1a', 'd1b', 'd1c', 'd1w']),
    JSON.stringify(afterDobby),
  );
  check('Dobby does not change the active color', afterDobby.activeColor === 'red' && afterDobby.top === 'dobby1');
  check('Turn passes to the opponent after Dobby', afterDobby.currentIndex === 1, JSON.stringify(afterDobby));
  check(
    'Dobby effect is announced in the game log',
    afterDobby.logText.includes('elindeki 2 renkli kart Yeşil renge dönüştü'),
    afterDobby.logText,
  );
  await shot(host, '12e-dobby-after.png');
  await shot(guest, '12f-dobby-guest-after.png');

  console.log('6) Automatic single-card draw and pass (with card flight animations)');
  await setScenario(host, {
    color: 'red',
    top: { id: 'top3', type: 'number', color: 'red', value: '6' },
    hands: [
      [
        { id: 'q0a', type: 'number', color: 'red', value: '9' },
        { id: 'q0b', type: 'number', color: 'red', value: '8' },
      ],
      [
        { id: 'q1a', type: 'number', color: 'yellow', value: '2' },
        { id: 'q1b', type: 'number', color: 'green', value: '3' },
      ],
    ],
    // draw order is pop(): blue 4 is drawn by Ayşe, who has nothing playable on red 9.
    // Only ONE card may be drawn, then the turn passes back to Dilan.
    deck: [
      { id: 'q-extra', type: 'number', color: 'blue', value: '4' },
      { id: 'q-extra2', type: 'number', color: 'yellow', value: '7' },
      { id: 'q-top', type: 'number', color: 'blue', value: '4' },
    ],
    logText: 'Tek kart çekme testi.',
  });
  await host.waitForTimeout(350);
  let sawPlayFlight = false;
  let sawDrawFlight = false;
  const playFlightSeen = host
    .waitForSelector('.table-flight--play', { timeout: 1800 })
    .then(() => {
      sawPlayFlight = true;
    })
    .catch(() => undefined);
  const drawFlightSeen = host
    .waitForSelector('.table-flight--draw', { timeout: 1800 })
    .then(() => {
      sawDrawFlight = true;
    })
    .catch(() => undefined);
  await host.locator('.hand-card[aria-label^="Kırmızı 9"]').click();
  await host.waitForTimeout(170);
  await shot(host, '13a-card-flights.png');
  await Promise.all([playFlightSeen, drawFlightSeen]);
  check('Played card flies from the player to the discard pile', sawPlayFlight);
  check('Drawn card flies from the deck to the player', sawDrawFlight);
  await host.waitForTimeout(700);
  const afterSingleDraw = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      p0: room.players[0].hand.map((c) => c.id),
      p1: room.players[1].hand.map((c) => c.id),
      deck: room.deck.map((c) => c.id),
      currentIndex: room.currentIndex,
      top: room.discard[room.discard.length - 1].id,
      logText: room.log.map((l) => l.text).join(' | '),
    };
  });
  check(
    'Opponent auto-drew exactly one card',
    JSON.stringify(afterSingleDraw.p1) === JSON.stringify(['q1a', 'q1b', 'q-top']),
    afterSingleDraw.p1.join(','),
  );
  check(
    'Deck lost only that single card',
    JSON.stringify(afterSingleDraw.deck) === JSON.stringify(['q-extra', 'q-extra2']),
    afterSingleDraw.deck.join(','),
  );
  check(
    'Turn passed back to Dilan after the single draw',
    afterSingleDraw.currentIndex === 0 && afterSingleDraw.top === 'q0a',
    JSON.stringify(afterSingleDraw),
  );
  check(
    'Single automatic draw is logged with the pass',
    afterSingleDraw.logText.includes('desteden 1 kart çekti ve sıra Dilan oyuncusuna geçti'),
    afterSingleDraw.logText,
  );
  check('Dilan can move again right away', await host.locator('.turn-timer.is-mine').isVisible());
  await shot(host, '13-auto-draw.png');

  console.log('6b) Two-player continuation: one automatic draw, then pass even if the card matches');
  await setScenario(host, {
    color: 'red',
    top: { id: 'topSkip', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 's-red', type: 'skip', color: 'red' },
        { id: 's-blue1', type: 'number', color: 'blue', value: '1' },
      ],
      [
        { id: 's-p1a', type: 'number', color: 'red', value: '1' },
        { id: 's-p1b', type: 'number', color: 'blue', value: '2' },
      ],
    ],
    // draw order is pop(): red 3. It matches the Skip's red color, but it must NOT be
    // played automatically: after the single draw the turn has to pass to Ayşe.
    deck: [
      { id: 's-extra', type: 'number', color: 'blue', value: '8' },
      { id: 's-green6', type: 'number', color: 'green', value: '6' },
      { id: 's-red3', type: 'number', color: 'red', value: '3' },
    ],
    logText: 'İki kişilik ek turda tek kart çekme testi.',
  });
  await host.waitForTimeout(350);
  await host.locator('.hand-card[aria-label^="Kırmızı Atla"]').click();
  await host.waitForTimeout(800);
  const afterSkip = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      p0: room.players[0].hand.map((c) => c.id),
      deck: room.deck.map((c) => c.id),
      currentIndex: room.currentIndex,
      top: room.discard[room.discard.length - 1].id,
      logText: room.log.map((l) => l.text).join(' | '),
    };
  });
  check(
    'Continuing player auto-drew exactly one card',
    JSON.stringify(afterSkip.p0) === JSON.stringify(['s-blue1', 's-red3']),
    afterSkip.p0.join(','),
  );
  check(
    'Matching drawn card is not played and the turn passes to Ayşe',
    afterSkip.currentIndex === 1 && afterSkip.top === 's-red',
    JSON.stringify(afterSkip),
  );
  check(
    'The rest of the deck is untouched',
    JSON.stringify(afterSkip.deck) === JSON.stringify(['s-extra', 's-green6']),
    afterSkip.deck.join(','),
  );
  check(
    'Pass after the automatic draw is logged',
    afterSkip.logText.includes('desteden 1 kart çekti ve sıra Ayşe oyuncusuna geçti'),
    afterSkip.logText,
  );
  await guest.waitForFunction(() => document.querySelector('.turn-timer.is-mine') !== null, null, { timeout: 4000 });
  check(
    'Host no longer has the turn, guest does',
    (await host.locator('.turn-timer.is-mine').count()) === 0 && (await guest.locator('.turn-timer.is-mine').isVisible()),
  );
  await shot(host, '13b-after-single-autodraw.png');

  console.log('7) 15 second timeout → automatic move');
  await setScenario(host, {
    color: 'red',
    top: { id: 'top4', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 't-red8', type: 'number', color: 'red', value: '8' },
        { id: 't-hog', type: 'hogwarts', color: null },
        { id: 't-wild', type: 'wild', color: null },
      ],
      [
        { id: 't-p1a', type: 'number', color: 'red', value: '2' },
        { id: 't-p1b', type: 'number', color: 'blue', value: '3' },
      ],
    ],
    deck: Array.from({ length: 8 }, (_, i) => ({ id: `td${i}`, type: 'number', color: 'red', value: String(i % 10) })),
    turnDelay: 450,
    logText: 'Süre testi: 15 saniyelik barın dolması bekleniyor.',
  });
  await host.waitForTimeout(250);
  await shot(host, '14a-before-timeout.png');
  await host.waitForTimeout(1300);
  const afterTimeout = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      top: room.discard[room.discard.length - 1].id,
      p0: room.players[0].hand.map((c) => c.id),
      currentIndex: room.currentIndex,
      auto: room.lastMove?.auto,
      phase: room.phase,
    };
  });
  check('Timeout auto-played the plain red 8', afterTimeout.top === 't-red8', JSON.stringify(afterTimeout));
  check('Turn moved on automatically', afterTimeout.currentIndex === 1 && afterTimeout.auto === true);
  const hostTextAfterTimeout = await host.locator('.toast-stack').innerText();
  check('Timeout is explained to players', hostTextAfterTimeout.includes('Süre doldu'), hostTextAfterTimeout);
  await shot(host, '14-timeout-auto.png');

  console.log('8) Win screen + rematch');
  await setScenario(host, {
    color: 'red',
    top: { id: 'top5', type: 'number', color: 'red', value: '5' },
    hands: [
      [{ id: 'win-card', type: 'number', color: 'red', value: '9' }],
      [
        { id: 'w-p1a', type: 'number', color: 'red', value: '1' },
        { id: 'w-p1b', type: 'number', color: 'blue', value: '3' },
      ],
    ],
    deck: Array.from({ length: 8 }, (_, i) => ({ id: `wd${i}`, type: 'number', color: 'red', value: String(i % 10) })),
    logText: 'Son kart testi.',
  });
  await host.waitForTimeout(350);
  await host.locator('.hand-card[aria-label^="Kırmızı 9"]').click();
  await host.waitForSelector('.win-card', { timeout: 5000 });
  await host.waitForTimeout(900);
  const winText = await host.locator('.win-card').innerText();
  check('Win overlay announces the winner', winText.includes('Dilan kazandı'), winText.slice(0, 80));
  check('Guest also sees the win overlay', (await guest.locator('.win-card').count()) === 1);
  await shot(host, '15-win.png');
  await host.getByRole('button', { name: /Yeni El Başlat/ }).click();
  await host.waitForSelector('.win-card', { state: 'detached', timeout: 6000 });
  await host.waitForTimeout(700);
  const rematch = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      round: room.round,
      phase: room.phase,
      score: room.players[0].score,
      chest: room.chest.opened,
      currentIndex: room.currentIndex,
    };
  });
  check('Rematch starts round 2 and keeps score', rematch.round === 2 && rematch.phase === 'playing' && rematch.score === 1, JSON.stringify(rematch));
  check('Chest closes for the new round', rematch.chest === false);
  await shot(host, '16-round2.png');

  console.log('8b) Voldemort card → Avada Kedavra, dust and instant win');
  await setScenario(host, {
    color: 'red',
    top: { id: 'topV', type: 'number', color: 'red', value: '5' },
    hands: [
      [
        { id: 'voldemort1', type: 'voldemort', color: null },
        { id: 'v0r', type: 'number', color: 'red', value: '9' },
        { id: 'v0b', type: 'number', color: 'blue', value: '2' },
      ],
      [
        { id: 'v1a', type: 'number', color: 'red', value: '1' },
        { id: 'v1b', type: 'number', color: 'blue', value: '2' },
        { id: 'v1c', type: 'number', color: 'yellow', value: '3' },
      ],
    ],
    deck: Array.from({ length: 10 }, (_, i) => ({ id: `vd${i}`, type: 'number', color: 'blue', value: String(i % 10) })),
    logText: 'Voldemort kartı test için hazır.',
  });
  await host.waitForTimeout(350);
  await host.locator('.hand-card[aria-label^="Voldemort Kartı"]').click();
  await host.waitForSelector('.fx-avada', { timeout: 5000 });
  await guest.waitForSelector('.fx-avada', { timeout: 5000 });
  check('Voldemort is played immediately without a color or target modal', (await host.locator('.play-modal').count()) === 0);
  await host.waitForTimeout(650);
  check('Avada Kedavra overlay title is shown', (await host.locator('.fx-avada__title h2').innerText()) === 'Avada Kedavra!');
  check(
    'Opponent cards appear as targets to be destroyed one by one',
    (await host.locator('.fx-avada__token').count()) === 3 && (await host.locator('.fx-avada__bolt').count()) === 3,
    `${await host.locator('.fx-avada__token').count()} tokens`,
  );
  check('Result overlay waits until the spell animation finishes', (await host.locator('.win-card').count()) === 0);
  await shot(host, '15a-avada-cast.png');
  await host.waitForTimeout(1150);
  check('Dust particles are flying as the cards disintegrate', (await host.locator('.fx-avada__dust span').count()) >= 20);
  await shot(host, '15b-avada-dust.png');
  await guest.waitForSelector('.fx-avada', { state: 'detached', timeout: 10000 });
  await host.waitForSelector('.fx-avada', { state: 'detached', timeout: 10000 });
  await host.waitForSelector('.win-card', { timeout: 4000 });
  await guest.waitForSelector('.win-card', { timeout: 4000 });
  await host.waitForTimeout(600);
  const avadaState = await host.evaluate(() => {
    const room = window.__dilanRoom.room;
    return {
      phase: room.phase,
      winnerIndex: room.players.findIndex((p) => p.id === room.winnerId),
      p0: room.players[0].hand.map((c) => c.id),
      p1Count: room.players[1].hand.length,
      p0Score: room.players[0].score,
      top: room.discard[room.discard.length - 1].id,
      logText: room.log.map((l) => l.text).join(' | '),
    };
  });
  check(
    'Voldemort player wins instantly, keeps their other cards and destroys the opponent hand',
    avadaState.phase === 'finished' &&
      avadaState.winnerIndex === 0 &&
      JSON.stringify(avadaState.p0) === JSON.stringify(['v0r', 'v0b']) &&
      avadaState.p1Count === 0 &&
      avadaState.top === 'voldemort1',
    JSON.stringify(avadaState),
  );
  check('Winner score increases after Avada Kedavra', avadaState.p0Score === 2);
  check(
    'Avada Kedavra is announced in the game log',
    avadaState.logText.includes('Avada Kedavra') && avadaState.logText.includes('toz olup uçtu'),
    avadaState.logText,
  );
  check('Win overlay announces the winner after the spell', (await host.locator('.win-card').innerText()).includes('Dilan kazandı'));
  await shot(host, '15c-avada-win.png');

  console.log('9) Mobile layout');
  if (await guest.locator('.win-card').count()) {
    await guest.getByRole('button', { name: /Masayı Gör/ }).click();
    await guest.waitForSelector('.win-card', { state: 'detached', timeout: 3000 }).catch(() => undefined);
    await guest.waitForTimeout(300);
  }
  await guest.setViewportSize({ width: 390, height: 844 });
  await guest.waitForTimeout(800);
  await shot(guest, '17-game-mobile-guest.png');
  await shot(guest, '17b-game-mobile-guest-full.png', true);
  const mobileOverflow = await guest.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('Mobile game has no horizontal page overflow', mobileOverflow <= 1, `${mobileOverflow}px`);

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'tr-TR' });
  const mobilePage = await mobileContext.newPage();
  watch(mobilePage, 'mobile-home');
  await mobilePage.goto(BASE, { waitUntil: 'domcontentloaded' });
  await mobilePage.waitForSelector('.home', { timeout: 15000 });
  await mobilePage.waitForTimeout(1500);
  await shot(mobilePage, '18-home-mobile.png', true);
  const mobileHomeOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('Mobile home has no horizontal page overflow', mobileHomeOverflow <= 1, `${mobileHomeOverflow}px`);
  await mobileContext.close();

  console.log('10) Host closes room → guest returns home');
  if (await host.locator('.win-card').count()) {
    // The Avada Kedavra result screen covers the top bar; leave through its own button.
    await host.getByRole('button', { name: /Odadan Ayrıl/ }).click();
  } else {
    await host.getByRole('button', { name: /^Çık$/ }).click();
    await host.waitForSelector('.modal', { timeout: 3000 });
    await host.getByRole('button', { name: /Odayı Kapat ve Ayrıl/ }).click();
  }
  await host.waitForSelector('.home', { timeout: 8000 });
  await guest.waitForSelector('.home', { timeout: 12000 });
  const guestHomeText = await guest.locator('body').innerText();
  check('Host is back home', await host.locator('.home').isVisible());
  check('Guest is notified that the room was closed', guestHomeText.includes('Oda sahibi odayı kapattı') || guestHomeText.includes('oda'), guestHomeText.slice(0, 120));
  await guest.setViewportSize({ width: 1280, height: 860 });
  await guest.waitForTimeout(350);
  await shot(guest, '19-guest-kicked-home.png');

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
  console.error('\nE2E FATAL:', error);
  errors.forEach((e) => console.error('  ' + e));
  process.exitCode = 2;
} finally {
  await browser.close();
}
