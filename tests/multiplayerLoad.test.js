import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

test('12-player concurrent movement & voice load uses batched players:movedBatch with low latency', async () => {
  const srv = spawn('node', ['server/index.js'], {
    env: { ...process.env, PORT: '3095' },
  });

  await new Promise((resolve) => {
    srv.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('3095')) resolve();
    });
  });

  const clients = [];
  const connectPlayer = (cid, name, code = null) =>
    new Promise((resolve) => {
      const s = io('http://localhost:3095', { transports: ['websocket'] });
      let batchCount = 0;
      let batchActorSum = 0;
      let voiceRecv = 0;
      s.on('players:movedBatch', (list) => {
        if (Array.isArray(list)) {
          batchCount += 1;
          batchActorSum += list.length;
        }
      });
      s.on('voice:chunk', () => {
        voiceRecv += 1;
      });
      s.on('connect', () => {
        if (!code) {
          s.emit('room:create', { clientId: cid, name, avatarId: 'drunkard', will: '' }, (res) =>
            resolve({ s, code: res.code, id: res.playerId, stats: () => ({ batchCount, batchActorSum, voiceRecv }) })
          );
        } else {
          s.emit('room:join', { code, clientId: cid, name, avatarId: 'farmer', will: '' }, (res) =>
            resolve({ s, code: res.code, id: res.playerId, stats: () => ({ batchCount, batchActorSum, voiceRecv }) })
          );
        }
      });
    });

  try {
    const host = await connectPlayer('load_1', 'Load1');
    clients.push(host);
    for (let i = 2; i <= 12; i++) {
      clients.push(await connectPlayer(`load_${i}`, `Load${i}`, host.code));
    }

    const fakeAdpcm = new Uint8Array(256);
    fakeAdpcm[0] = 1;
    // Simulate 12 players moving at ~15Hz and 4 speakers talking simultaneously at ~12Hz for 1.6s
    const startAt = Date.now();
    for (let tick = 0; tick < 24; tick++) {
      for (let i = 0; i < clients.length; i++) {
        clients[i].s.emit('player:move', {
          phase: 'LOBBY',
          x: 600 + ((tick * 12 + i * 25) % 400),
          y: 450 + ((tick * 7 + i * 19) % 240),
          z: 0,
          vx: 120,
          vy: 40,
          facing: 1,
          anim: 'run',
        });
        if (i < 4 && tick % 2 === 0) {
          clients[i].s.emit('voice:chunk', {
            phase: 'LOBBY',
            channel: 'free',
            audio: fakeAdpcm.buffer,
            level: 45,
          });
        }
      }
      await new Promise((r) => setTimeout(r, 66));
    }

    await new Promise((r) => setTimeout(r, 150));
    const hostStats = host.stats();
    const avgActorsPerBatch = hostStats.batchActorSum / Math.max(1, hostStats.batchCount);

    assert.ok(hostStats.batchCount >= 8, `Expected >= 8 batched movement frames, got ${hostStats.batchCount}`);
    assert.ok(avgActorsPerBatch >= 3.0, `Expected batched movers per frame >= 3, got ${avgActorsPerBatch.toFixed(2)}`);
    assert.ok(hostStats.voiceRecv >= 20, `Expected >= 20 relayed voice chunks from 4 speakers, got ${hostStats.voiceRecv}`);
    assert.ok(Date.now() - startAt < 3500, '12-player concurrent stress test completed smoothly without stalling');
  } finally {
    for (const c of clients) c.s.disconnect();
    srv.kill();
  }
});
