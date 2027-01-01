import test from 'node:test';
import assert from 'node:assert/strict';
import * as server from '../../backend/src/options.js';
import { OPTIONS } from '../src/options.js';

test('화면에 미리 둔 선택지가 서버의 선택지와 같다', () => {
  assert.deepEqual(OPTIONS, { visas: server.VISAS, degrees: server.DEGREES, spokenLanguages: server.LANGUAGES, categories: server.CATEGORIES, nationalities: server.NATIONALITIES, kiipMax: server.KIIP_MAX });
});
