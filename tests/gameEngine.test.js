import test from 'node:test';
import assert from 'node:assert/strict';
import { PHASES } from '../shared/constants.js';
import { decodeAdpcm, downsampleTo16k, encodeAdpcm } from '../src/audio/adpcm.js';
import {
  checkEarlyNightComplete,
  checkWinCondition,
  computeVoicePermissions,
  computeWolfTarget,
  createPlayer,
  createRoom,
  enterLateNight,
  enterNight,
  getWolfConsensusState,
  resolveNightToDawn,
  sanitizeRoomForPlayer,
  startGame,
  tallyDayNomination,
  tallyVerdict,
} from '../server/gameEngine.js';

function setup5PlayerRoom() {
  const host = createPlayer({ id: 'p1', name: 'Thợ Rèn', avatarId: 'blacksmith', will: 'Tôi vô tội' });
  const room = createRoom(host, 'TEST01');
  room.players.push(
    createPlayer({ id: 'p2', name: 'Ông Già', avatarId: 'oldman', will: 'Sống thọ' }),
    createPlayer({ id: 'p3', name: 'Bà Cụ', avatarId: 'oldwoman', will: 'Áo tím' }),
    createPlayer({ id: 'p4', name: 'Thằng Điên', avatarId: 'madman', will: 'Nồi úp đầu' }),
    createPlayer({ id: 'p5', name: 'Thuốc Lào', avatarId: 'waterpipe', will: 'Làm bi' })
  );
  const res = startGame(room);
  assert.equal(res.ok, true);
  // Assign deterministic roles for testing
  room.players[0].role = 'mayor';
  room.players[0].originalRole = 'mayor';
  room.players[1].role = 'villager';
  room.players[1].originalRole = 'villager';
  room.players[2].role = 'jester';
  room.players[2].originalRole = 'jester';
  room.players[3].role = 'cursed_wolf';
  room.players[3].originalRole = 'cursed_wolf';
  room.players[4].role = 'elder';
  room.players[4].originalRole = 'elder';
  room.players[4].elderLives = 2;
  return room;
}

test('Mayor x2 vote weight works in both Nomination and Verdict (SPARE vs HANG)', () => {
  const room = setup5PlayerRoom();
  room.phase = PHASES.DAY_DISCUSS;
  room.dayCount = 1;

  // p1 (Mayor, weight 2) votes p3; p2 (1) and p4 (1) vote p5 -> tie (2 vs 2) -> no accused
  room.dayVotes = { p1: 'p3', p2: 'p5', p4: 'p5' };
  assert.equal(tallyDayNomination(room), null);

  // Now p1 (Mayor, weight 2) + p3 (1) = 3 vs p2 (1) + p4 (1) = 2 -> p5 accused!
  room.dayVotes = { p1: 'p5', p3: 'p5', p2: 'p4', p4: 'p2' };
  const accused = tallyDayNomination(room);
  assert.equal(accused, 'p5');

  // Verdict: p5 is accused; p1 (Mayor, weight 2) votes SPARE, p2 (1) & p3 (1) vote HANG -> 2 vs 2 -> SPARED!
  room.accusedId = accused;
  room.phase = PHASES.DAY_VERDICT;
  room.verdictVotes = { p1: 'SPARE', p2: 'HANG', p3: 'HANG', p4: 'SPARE' };
  // p1(2)+p4(1)=3 SPARE vs p2(1)+p3(1)=2 HANG -> spared
  const verdict = tallyVerdict(room);
  assert.equal(verdict.executed, false);
  assert.equal(room.players[4].alive, true);
});

test('Hidden role on death: dead player role stays hidden until GAME_OVER', () => {
  const room = setup5PlayerRoom();
  room.phase = PHASES.DAY_VERDICT;
  room.accusedId = 'p2'; // villager
  room.verdictVotes = { p1: 'HANG', p3: 'HANG', p4: 'HANG' };
  const verdict = tallyVerdict(room);
  assert.equal(verdict.executed, true);
  assert.equal(room.players[1].alive, false);

  // Sanitize for p1 (Mayor) - must NOT see p2's role!
  const viewForP1 = sanitizeRoomForPlayer(room, 'p1');
  const p2Public = viewForP1.players.find((p) => p.id === 'p2');
  assert.equal(p2Public.alive, false);
  assert.equal(p2Public.role, null);
  assert.equal(p2Public.will, 'Sống thọ');

  // At GAME_OVER, role is revealed
  room.phase = PHASES.GAME_OVER;
  const viewGameOver = sanitizeRoomForPlayer(room, 'p1');
  const p2Revealed = viewGameOver.players.find((p) => p.id === 'p2');
  assert.equal(p2Revealed.role, 'villager');
});

test('Jester wins immediately if lynched in Verdict phase', () => {
  const room = setup5PlayerRoom();
  room.phase = PHASES.DAY_VERDICT;
  room.accusedId = 'p3'; // jester
  room.verdictVotes = { p1: 'HANG', p2: 'HANG' };
  const verdict = tallyVerdict(room);
  assert.equal(verdict.executed, true);
  assert.equal(verdict.jesterWon, true);
  assert.equal(room.winner.team, 'jester');
});

test('Cursed Wolf turns victim into werewolf, and Elder survives first wolf bite', () => {
  const room = setup5PlayerRoom();
  enterNight(room);
  room.dayCount = 1;
  // Wolf bites Elder (p5) with 2 lives -> survives!
  room.nightActions.wolfVotes = { p4: 'p5' };
  enterLateNight(room);
  resolveNightToDawn(room);
  assert.equal(room.players[4].alive, true);
  assert.equal(room.players[4].elderLives, 1);

  // Night 2: Cursed Wolf bites & curses p2 (villager) -> becomes werewolf!
  room.dayCount = 2;
  enterNight(room);
  room.nightActions.wolfVotes = { p4: 'p2' };
  room.nightActions.curseActive = true;
  enterLateNight(room);
  const deaths = resolveNightToDawn(room);
  assert.equal(deaths.length, 0);
  assert.equal(room.players[1].alive, true);
  assert.equal(room.players[1].role, 'werewolf');
  assert.equal(room.cursedUsed, true);
  assert.equal(checkWinCondition(room), null); // 2 wolves vs 3 non-wolves
});

test('Voice permissions strictly enforce Lobby, Day, Night, Wolf, Village, and Dead channels', () => {
  const host = createPlayer({ id: 'h1', name: 'ChuPhong', avatarId: 'blacksmith' });
  const room = createRoom(host, 'VOIC01');
  room.players.push(
    createPlayer({ id: 'h2', name: 'DanLang', avatarId: 'farmer' }),
    createPlayer({ id: 'h3', name: 'SoiMot', avatarId: 'butcher' }),
    createPlayer({ id: 'h4', name: 'SoiHai', avatarId: 'drunk' }),
    createPlayer({ id: 'h5', name: 'HonMa', avatarId: 'oldwoman' }),
    createPlayer({ id: 'h6', name: 'MaThuHai', avatarId: 'oldman' })
  );
  room.players[5].isSpectator = true;
  room.players.push({ ...createPlayer({ id: 'b1', name: 'BotAI', avatarId: 'waterpipe' }), isBot: true });

  // 1. LOBBY: all connected humans talk freely (bots excluded)
  const lobbyPerms = computeVoicePermissions(room, room.players[0]);
  assert.equal(lobbyPerms.canSpeak, true);
  assert.equal(lobbyPerms.channel, 'free');
  assert.deepEqual(lobbyPerms.hearablePeerIds.sort(), ['h2', 'h3', 'h4', 'h5', 'h6']);
  assert.deepEqual(lobbyPerms.audibleToPeerIds.sort(), ['h2', 'h3', 'h4', 'h5', 'h6']);

  // Assign roles and kill h5 for active game tests
  room.players[0].role = 'seer';
  room.players[1].role = 'villager';
  room.players[2].role = 'cursed_wolf';
  room.players[3].role = 'werewolf';
  room.players[4].role = 'villager';
  room.players[4].alive = false;
  room.players[5].alive = false;

  // 2. NIGHT - Living Village (seer/villager): completely locked, cannot hear anyone
  room.phase = PHASES.NIGHT;
  const nightVillager = computeVoicePermissions(room, room.players[1]);
  assert.equal(nightVillager.canSpeak, false);
  assert.equal(nightVillager.channel, 'muted');
  assert.deepEqual(nightVillager.hearablePeerIds, []);
  assert.deepEqual(nightVillager.audibleToPeerIds, []);

  // 3. NIGHT - Living Wolf: talks & hears ONLY living wolves (h4), never dead or villagers
  const nightWolf = computeVoicePermissions(room, room.players[2]);
  assert.equal(nightWolf.canSpeak, true);
  assert.equal(nightWolf.channel, 'wolf');
  assert.deepEqual(nightWolf.hearablePeerIds, ['h4']);
  assert.deepEqual(nightWolf.audibleToPeerIds, ['h4']);

  // 4. NIGHT - Dead/Spectator: talks & hears ONLY dead/spectators (h6), never wolves or living villagers
  const nightDead = computeVoicePermissions(room, room.players[4]);
  assert.equal(nightDead.canSpeak, true);
  assert.equal(nightDead.channel, 'dead');
  assert.deepEqual(nightDead.hearablePeerIds, ['h6']);
  assert.deepEqual(nightDead.audibleToPeerIds, ['h6']);

  // 5. DAY_DISCUSS - Living player (including wolves): talks on village channel, only hears living, audible to everyone
  room.phase = PHASES.DAY_DISCUSS;
  const dayWolf = computeVoicePermissions(room, room.players[2]);
  assert.equal(dayWolf.canSpeak, true);
  assert.equal(dayWolf.channel, 'village');
  assert.deepEqual(dayWolf.hearablePeerIds.sort(), ['h1', 'h2', 'h4']);
  assert.deepEqual(dayWolf.audibleToPeerIds.sort(), ['h1', 'h2', 'h4', 'h5', 'h6']);

  // 6. DAY_DISCUSS - Dead player: hears ALL (living + dead), audible ONLY to other dead/spectators
  const dayDead = computeVoicePermissions(room, room.players[4]);
  assert.equal(dayDead.canSpeak, true);
  assert.equal(dayDead.channel, 'dead');
  assert.deepEqual(dayDead.hearablePeerIds.sort(), ['h1', 'h2', 'h3', 'h4', 'h6']);
  assert.deepEqual(dayDead.audibleToPeerIds, ['h6']);
});

test('Dead Hunter enters hunterQueue and exposes activeHunterId for shooting', () => {
  const room = setup5PlayerRoom();
  room.players[1].role = 'hunter';
  room.players[1].originalRole = 'hunter';
  room.dayCount = 1;
  enterNight(room);
  room.nightActions.wolfVotes = { p4: 'p2' };
  enterLateNight(room);
  const deaths = resolveNightToDawn(room);
  assert.equal(deaths.length, 1);
  assert.equal(room.players[1].alive, false);
  assert.deepEqual(room.hunterQueue, ['p2']);

  room.phase = PHASES.HUNTER_SHOT;
  const hunterView = sanitizeRoomForPlayer(room, 'p2');
  assert.equal(hunterView.activeHunterId, 'p2');
});

test('Cursed Wolf keeps cursedUsed intact when biting without curse and sets convertedOnDay when cursing', () => {
  const room = setup5PlayerRoom();
  room.dayCount = 1;
  enterNight(room);
  room.nightActions.wolfVotes = { p4: 'p2' };
  room.nightActions.curseActive = false;
  enterLateNight(room);
  const deaths = resolveNightToDawn(room);
  assert.equal(deaths.length, 1);
  assert.equal(room.players[1].alive, false);
  assert.equal(room.cursedUsed, false);

  // Night 2: curse p1 (mayor)
  room.dayCount = 2;
  enterNight(room);
  room.nightActions.wolfVotes = { p4: 'p1' };
  room.nightActions.curseActive = true;
  enterLateNight(room);
  resolveNightToDawn(room);
  assert.equal(room.players[0].role, 'werewolf');
  assert.equal(room.players[0].convertedOnDay, 2);
  const p1View = sanitizeRoomForPlayer(room, 'p1');
  assert.equal(p1View.selfPrivate.convertedOnDay, 2);
});

test('IMA-ADPCM codec preserves 16kHz voice signal cleanly across encode/decode', () => {
  const input = new Float32Array(960);
  for (let i = 0; i < input.length; i++) {
    input[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / 48000);
  }
  const down = downsampleTo16k(input, 48000);
  assert.equal(down.length, 320);
  const encoded = encodeAdpcm(down);
  assert.equal(encoded.length, 4 + 160);
  const decoded = decodeAdpcm(encoded);
  assert.equal(decoded.length, 320);
  let maxErr = 0;
  for (let i = 0; i < 320; i++) {
    maxErr = Math.max(maxErr, Math.abs(decoded[i] - down[i]));
  }
  assert.ok(maxErr < 0.08, `Expected ADPCM error < 0.08, got ${maxErr}`);
});

test('Nomination vote requires more votes than combined Skip + Abstain (fixes 2/6 blank-vote defense bug)', () => {
  const host = createPlayer({ id: 'p1', name: 'A1', avatarId: 'blacksmith' });
  const room = createRoom(host, 'VOT006');
  for (let i = 2; i <= 6; i++) {
    room.players.push(createPlayer({ id: `p${i}`, name: `A${i}`, avatarId: 'farmer' }));
  }
  startGame(room);
  room.phase = PHASES.DAY_DISCUSS;
  room.dayCount = 1;

  // 2 votes for p2, 4 blank votes -> 2 <= 4 -> must return null (straight to Night!)
  room.dayVotes = { p1: 'p2', p3: 'p2' };
  assert.equal(tallyDayNomination(room), null);

  // 3 votes for p2, 3 blank votes -> 3 <= 3 -> still not majority -> null
  room.dayVotes = { p1: 'p2', p3: 'p2', p4: 'p2' };
  assert.equal(tallyDayNomination(room), null);

  // 4 votes for p2, 2 blank votes -> 4 > 2 -> accused!
  room.dayVotes = { p1: 'p2', p3: 'p2', p4: 'p2', p5: 'p2' };
  assert.equal(tallyDayNomination(room), 'p2');
});

test('Night stealth hides Wolf movement from sleeping Villagers while Dead Ghosts see all night movers, and Dawn restores sleepOrigin', () => {
  const room = setup5PlayerRoom();
  room.players[0].role = 'guard';
  room.players[1].role = 'villager';
  room.players[2].role = 'villager';
  room.players[2].alive = false; // Ghost!
  room.players[3].role = 'cursed_wolf';
  room.players[4].role = 'seer';

  // Place all sleepers clearly separated on distinct spots, with p4 at (420, 420)
  room.players[0].x = 1200; room.players[0].y = 500;
  room.players[1].x = 1150; room.players[1].y = 690;
  room.players[3].x = 420;  room.players[3].y = 420;
  room.players[4].x = 550;  room.players[4].y = 730;
  enterNight(room);
  const wolfOrigin = { ...room.players[3].sleepOrigin };

  // Wolf walks across the courtyard toward p2's sleep spot
  room.players[3].x = 950;
  room.players[3].y = 680;
  room.players[3].anim = 'walk';

  // Living villager p2 must ONLY see wolf at sleepOrigin & sleep pose, NEVER live position or wolf form!
  const villagerView = sanitizeRoomForPlayer(room, 'p2');
  const wolfSeenByVillager = villagerView.players.find((p) => p.id === 'p4');
  assert.equal(wolfSeenByVillager.x, wolfOrigin.x);
  assert.equal(wolfSeenByVillager.y, wolfOrigin.y);
  assert.equal(wolfSeenByVillager.anim, 'sleep');
  assert.equal(wolfSeenByVillager.wolfTransformed, false);

  // Dead Ghost p3 sees live wolf running & transformed!
  const ghostView = sanitizeRoomForPlayer(room, 'p3');
  const wolfSeenByGhost = ghostView.players.find((p) => p.id === 'p4');
  assert.equal(wolfSeenByGhost.x, 950);
  assert.equal(wolfSeenByGhost.y, 680);
  assert.equal(wolfSeenByGhost.wolfTransformed, true);

  // Dawn restores wolf back to sleepOrigin and bumps positionResetSeq
  const seqBeforeDawn = room.positionResetSeq;
  enterLateNight(room);
  resolveNightToDawn(room);
  assert.equal(room.players[3].x, wolfOrigin.x);
  assert.equal(room.players[3].y, wolfOrigin.y);
  assert.ok(room.positionResetSeq > seqBeforeDawn);
});

test('Night/Witch/Hunter death causes remain masked as unknown until GAME_OVER (prevents role leak)', () => {
  const room = setup5PlayerRoom();
  room.dayCount = 1;
  enterNight(room);
  room.nightActions.wolfVotes = { p4: 'p2' };
  enterLateNight(room);
  resolveNightToDawn(room);

  // During DAWN & DAY_DISCUSS, living player p1 must NOT learn whether p2 died to wolf, witch poison, hunter, or love!
  const dawnView = sanitizeRoomForPlayer(room, 'p1');
  const p2Dawn = dawnView.players.find((p) => p.id === 'p2');
  assert.equal(p2Dawn.alive, false);
  assert.equal(p2Dawn.deathInfo.cause, 'unknown');
  assert.equal(dawnView.pendingDeaths[0].cause, 'unknown');

  room.phase = PHASES.DAY_DISCUSS;
  const dayView = sanitizeRoomForPlayer(room, 'p1');
  assert.equal(dayView.players.find((p) => p.id === 'p2').deathInfo.cause, 'unknown');

  // Revealed only at GAME_OVER
  room.phase = PHASES.GAME_OVER;
  const endView = sanitizeRoomForPlayer(room, 'p1');
  assert.equal(endView.players.find((p) => p.id === 'p2').deathInfo.cause, 'wolf');
});

test('Campfire sleep ring places up to 16 players cleanly around central Campfire and Hunter voice shares village channel', () => {
  const host = createPlayer({ id: 'p1', name: 'ChuPhong', avatarId: 'blacksmith' });
  const room = createRoom(host, 'CAMP16');
  for (let i = 2; i <= 16; i++) {
    room.players.push(createPlayer({ id: `p${i}`, name: `Dan${i}`, avatarId: 'farmer' }));
  }
  startGame(room);
  enterNight(room);

  for (const p of room.players) {
    const distFire = Math.hypot(p.sleepOrigin.x - 800, p.sleepOrigin.y - 549);
    assert.ok(distFire >= 120 && distFire <= 440, `Expected sleeper ${p.id} in Campfire ring, got dist=${distFire}`);
  }
  for (let i = 0; i < room.players.length; i++) {
    for (let j = i + 1; j < room.players.length; j++) {
      const a = room.players[i].sleepOrigin;
      const b = room.players[j].sleepOrigin;
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 75, '16-player sleep mats must not overlap');
    }
  }

  // Dying active Hunter shares 'village' voice channel with all living players during HUNTER_SHOT
  room.players[1].role = 'hunter';
  room.players[1].alive = false;
  room.hunterQueue = ['p2'];
  room.phase = PHASES.HUNTER_SHOT;

  const hunterVoice = computeVoicePermissions(room, room.players[1]);
  assert.equal(hunterVoice.canSpeak, true);
  assert.equal(hunterVoice.channel, 'village');
  assert.ok(hunterVoice.hearablePeerIds.includes('p1'));
  assert.ok(hunterVoice.audibleToPeerIds.includes('p1'));

  const livingVoice = computeVoicePermissions(room, room.players[0]);
  assert.ok(livingVoice.hearablePeerIds.includes('p2'));
  assert.ok(livingVoice.audibleToPeerIds.includes('p2'));
});

test('2-Wolf night consensus requires both living wolves to agree on the SAME target before locking', () => {
  const room = setup5PlayerRoom();
  room.players[0].role = 'villager';
  room.players[1].role = 'villager';
  room.players[2].role = 'villager';
  room.players[3].role = 'werewolf';
  room.players[4].role = 'cursed_wolf';
  room.dayCount = 1;
  enterNight(room);

  // Only Wolf 1 (p4) votes for p1 -> NOT unanimous, Early Night must stay open
  room.nightActions.wolfVotes = { p4: 'p1' };
  let cons = getWolfConsensusState(room);
  assert.equal(cons.isUnanimous, false);
  assert.equal(cons.votedCount, 1);
  assert.equal(checkEarlyNightComplete(room), false);

  // Wolf 2 (p5) disagrees and picks p2 -> SPLIT, still NOT unanimous, yet timeout NEVER misses (picks 1 of p1/p2)!
  room.nightActions.wolfVotes = { p4: 'p1', p5: 'p2' };
  cons = getWolfConsensusState(room);
  assert.equal(cons.isUnanimous, false);
  assert.equal(cons.split, true);
  assert.equal(checkEarlyNightComplete(room), false);
  assert.ok(['p1', 'p2'].includes(computeWolfTarget(room)), 'Split timeout still bites one of the wolf-picked targets');

  // Even with 0 wolf votes at timeout, wolves never miss (auto-picks a living non-wolf villager)
  room.nightActions.wolfVotes = {};
  assert.ok(['p1', 'p2', 'p3'].includes(computeWolfTarget(room)), 'Zero-vote timeout picks a random living villager');

  // Wolf 2 switches to p1 -> UNANIMOUS! Both agreed on p1, YET Early Night stays open until explicit confirm (wolfLocked)!
  room.nightActions.wolfVotes = { p4: 'p1', p5: 'p1' };
  cons = getWolfConsensusState(room);
  assert.equal(cons.isUnanimous, true);
  assert.equal(cons.agreedTargetId, 'p1');
  assert.equal(cons.allConfirmed, false, 'Must NOT auto-lock before human wolves explicitly confirm!');
  assert.equal(checkEarlyNightComplete(room), false, 'Must NOT end Early Night before wolfLocked is set!');
  assert.equal(computeWolfTarget(room), 'p1', 'Timeout still bites agreed target if wolves forgot to click Chot');

  // Even 1wolf confirming alone does not lock if 2 human wolves are alive!
  room.nightActions.wolfConfirmed = { p4: true };
  cons = getWolfConsensusState(room);
  assert.equal(cons.allConfirmed, false);

  // When BOTH human wolves confirm -> allConfirmed & wolfLocked completes Early Night!
  room.nightActions.wolfConfirmed = { p4: true, p5: true };
  cons = getWolfConsensusState(room);
  assert.equal(cons.allConfirmed, true);
  room.nightActions.wolfLocked = true;
  assert.equal(checkEarlyNightComplete(room), true);
});

test('createRoom preserves savedSettings & customRolesLocked across new rooms, and Touch HUD prevents overlap in Portrait/Landscape', async () => {
  const host = createPlayer({ id: 'h1', name: 'ChuPhong', avatarId: 'blacksmith' });
  const saved = {
    roleCounts: { werewolf: 2, cursed_wolf: 1, seer: 1, witch: 1, villager: 3 },
    mayorMode: 'reveal',
    discussSeconds: 120,
    nightSeconds: 50,
    enableWills: false,
  };
  const room = createRoom(host, 'SAVE01', saved);
  assert.equal(room.customRolesLocked, true);
  assert.deepEqual(room.settings.roleCounts, {
    werewolf: 2,
    cursed_wolf: 1,
    seer: 1,
    witch: 1,
    guard: 0,
    hunter: 0,
    cupid: 0,
    elder: 0,
    mayor: 0,
    jester: 0,
    villager: 3,
  });
  assert.equal(room.settings.mayorMode, 'reveal');
  assert.equal(room.settings.discussSeconds, 120);
  assert.equal(room.settings.nightSeconds, 50);
  assert.equal(room.settings.enableWills, false);

  const { DEFAULT_PORTRAIT_HUD_CONFIG, DEFAULT_LANDSCAPE_HUD_CONFIG, resolveActionButtonsNonOverlapPx } = await import(
    '../src/utils/touchHudConfig.js'
  );
  const checkNoOverlap = (cfg, vw, vh) => {
    const px = resolveActionButtonsNonOverlapPx(cfg.positions, vw, vh, cfg.buttonScale);
    const pairs = [
      ['jump', 'punch', 32 * cfg.buttonScale + 28 * cfg.buttonScale],
      ['jump', 'kick', 32 * cfg.buttonScale + 28 * cfg.buttonScale],
      ['punch', 'kick', 28 * cfg.buttonScale + 28 * cfg.buttonScale],
    ];
    for (const [a, b, minRadiusSum] of pairs) {
      const dist = Math.hypot(px[a].left - px[b].left, px[a].top - px[b].top);
      assert.ok(dist >= minRadiusSum + 8, `${a}-${b} overlapped at ${vw}x${vh}: dist=${dist}`);
    }
  };
  checkNoOverlap(DEFAULT_PORTRAIT_HUD_CONFIG, 390, 844);
  checkNoOverlap(DEFAULT_PORTRAIT_HUD_CONFIG, 360, 640);
  checkNoOverlap(DEFAULT_LANDSCAPE_HUD_CONFIG, 844, 390);
  checkNoOverlap(DEFAULT_LANDSCAPE_HUD_CONFIG, 667, 375);
});
