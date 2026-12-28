import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeExamples } from './examples.js';

test('examples 폴더의 예시가 지금 서버의 답과 같다 (다르면 npm run examples)', async () => {
  const dir = new URL('../examples/', import.meta.url), now = await makeExamples();
  assert.deepEqual(fs.readdirSync(dir).map(f => f.normalize('NFC')).sort(), Object.keys(now).map(n => n + '.json').sort());
  for (const [name, x] of Object.entries(now)) assert.deepEqual(JSON.parse(fs.readFileSync(new URL(name + '.json', dir), 'utf8')), x, name);
});
