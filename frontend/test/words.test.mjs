/* 응원 한 마디는 화면 언어를 따른다 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHEER, cheerFor } from '../src/words.js';

test('화면이 한국어면 국적이 베트남이어도 응원은 한국어다', () => {
  assert.equal(cheerFor({ ui: 'ko', lang: 'ko', nationality: '베트남', langs: ['베트남어'] }).text, CHEER.ko);
  assert.equal(cheerFor({ ui: 'vi', lang: 'vi', nationality: '중국' }).text, CHEER.vi);
  assert.equal(cheerFor({}).lang, 'ko');
});
