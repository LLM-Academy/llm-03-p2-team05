/* 움직이는 도리: 자세마다 움직임 값이 있고, 값이 그림 안에 있으며, 눈은 짧게만 감는다 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { RIG, blinker, moveAt } from '../src/components/doriRig.js';

test('도리 그림마다 움직임 값이 있다', () => {
  const pics = readdirSync(new URL('../src/assets/dori/', import.meta.url)).map(x => x.replace('.webp', '')).sort();
  assert.deepEqual(Object.keys(RIG).sort(), pics);
  for (const [k, r] of Object.entries(RIG)) {
    assert.ok(r.eyes.length <= 2 && r.parts.length <= 3, k);
    for (const x of [...r.eyes.flat(), ...r.parts.flatMap(p => p.slice(0, 6)), r.floor]) assert.ok(x > 0 && x < 400, k);
    const m = moveAt(r, 1.3);
    assert.equal(m.eye.length, 8); assert.equal(m.area.length, 12); assert.equal(m.turn.length, 12); assert.ok(m.turn.every(Number.isFinite), k);
  }
});

test('눈은 가끔, 잠깐만 감는다', () => {
  const lid = blinker(() => .5); let shut = 0, blinks = 0, before = 0;
  for (let i = 0; i < 1800; i++) { const v = lid(i / 30); assert.ok(v >= 0 && v <= 1); if (v > 0) shut++; if (v > 0 && !before) blinks++; before = v; }
  assert.ok(blinks >= 10 && blinks <= 25, '1분에 ' + blinks + '번'); assert.ok(shut / 1800 < .1);
});
