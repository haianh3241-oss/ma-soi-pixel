import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

test('Live Socket.IO: Selecting 1 wolf target NEVER auto-locks; 2 wolves freely switch & only lock on unanimous confirm', async () => {
  const srv = spawn('node', ['server/index.js'], {
    env: { ...process.env, PORT: '3097' },
  });

  await new Promise((resolve) => {
    srv.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('3097')) resolve();
    });
  });

  const clients = [];
  const connectPlayer = (cid, name, code = null) =>
    new Promise((resolve) => {
      const s = io('http://localhost:3097', { transports: ['websocket'] });
      let latest = null;
      s.on('room:state', ({ room }) => {
        latest = room;
      });
      s.on('connect', () => {
        if (!code) {
          s.emit('room:create', { clientId: cid, name, avatarId: 'drunkard', will: '' }, (res) =>
            resolve({ s, getRoom: () => latest, code: res.code, id: res.playerId })
          );
        } else {
          s.emit('room:join', { code, clientId: cid, name, avatarId: 'farmer', will: '' }, (res) =>
            resolve({ s, getRoom: () => latest, code: res.code, id: res.playerId })
          );
        }
      });
    });

  try {
    const p1 = await connectPlayer('c1', 'Host');
    clients.push(p1);
    for (let i = 2; i <= 8; i++) {
      clients.push(await connectPlayer(`c${i}`, `P${i}`, p1.code));
    }

    // 2 Werewolves + 6 Villagers (no Guard/Cupid -> Early Night depends 100% on Wolves!)
    p1.s.emit('room:updateSettings', { roleCounts: { werewolf: 2, villager: 6 } });
    await new Promise((r) => setTimeout(r, 120));
    p1.s.emit('room:startGame', {}, () => {});
    await new Promise((r) => setTimeout(r, 6300));

    const wolves = clients.filter((c) => c.getRoom()?.selfPrivate?.role === 'werewolf');
    const vils = clients.filter((c) => c.getRoom()?.selfPrivate?.role === 'villager');
    assert.equal(wolves.length, 2, 'Expected 2 human wolves');
    const [w1, w2] = wolves;
    const [v1, v2] = vils;

    // 1. Wolf 1 selects v1 (lock=false) -> MUST NOT lock or end Early Night!
    w1.s.emit('game:nightWolfVote', { targetId: v1.id, curseActive: false, lock: false });
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(w1.getRoom().nightStage, 'EARLY');
    assert.equal(w1.getRoom().selfPrivate.wolfLocked, false);
    assert.equal(w1.getRoom().selfPrivate.wolfConsensus.votedCount, 1);

    // 2. Wolf 1 tries lock=true alone -> MUST STILL NOT lock!
    w1.s.emit('game:nightWolfVote', { targetId: v1.id, curseActive: false, lock: true });
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(w1.getRoom().nightStage, 'EARLY');
    assert.equal(w1.getRoom().selfPrivate.wolfLocked, false);

    // 3. Wolf 2 picks DIFFERENT target v2 -> SPLIT, MUST NOT lock!
    w2.s.emit('game:nightWolfVote', { targetId: v2.id, curseActive: false, lock: false });
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(w1.getRoom().selfPrivate.wolfConsensus.split, true);
    assert.equal(w1.getRoom().selfPrivate.wolfLocked, false);

    // 4. Wolf 1 switches to v2 so BOTH agree on v2 (lock=false) -> UNANIMOUS, YET STILL NOT LOCKED so they can switch!
    w1.s.emit('game:nightWolfVote', { targetId: v2.id, curseActive: false, lock: false });
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(w1.getRoom().selfPrivate.wolfConsensus.isUnanimous, true);
    assert.equal(w1.getRoom().selfPrivate.wolfLocked, false);
    assert.equal(w1.getRoom().nightStage, 'EARLY');

    // 5. Wolf 1 changes mind back to v1 -> resets unanimous cleanly without locking!
    w1.s.emit('game:nightWolfVote', { targetId: v1.id, curseActive: false, lock: false });
    await new Promise((r) => setTimeout(r, 180));
    assert.equal(w1.getRoom().selfPrivate.wolfConsensus.isUnanimous, false);
    assert.equal(w1.getRoom().selfPrivate.wolfLocked, false);

    // 6. Wolf 2 joins v1, then BOTH confirm (lock=true) -> locks & advances cleanly!
    w2.s.emit('game:nightWolfVote', { targetId: v1.id, curseActive: false, lock: false });
    await new Promise((r) => setTimeout(r, 150));
    w1.s.emit('game:nightWolfVote', { targetId: v1.id, curseActive: false, lock: true });
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(w1.getRoom().selfPrivate.wolfLocked, false, '1/2 confirm must still wait for Wolf 2');
    w2.s.emit('game:nightWolfVote', { targetId: v1.id, curseActive: false, lock: true });
    await new Promise((r) => setTimeout(r, 250));
    assert.notEqual(w1.getRoom().nightStage, 'EARLY', 'After 2/2 confirm, Early Night completes!');
  } finally {
    for (const c of clients) c.s.disconnect();
    srv.kill();
  }
});
