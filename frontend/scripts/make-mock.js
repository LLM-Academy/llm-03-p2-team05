/* backend/examples의 예시 응답을 모아 src/mock/examples.json을 만든다.
   서버 응답 형식이 바뀌어 backend가 예시를 다시 만들면 이것도 다시 돌린다: node scripts/make-mock.js
   직무 프리셋(doc-schema)과 선택지(국적·사회통합프로그램 단계)는 backend/src에서 그대로 가져온다. */
import fs from 'node:fs';
import { TRACK_IDS, TRACK_PRESETS, BLOCK_IDS, STANDARD_HEADINGS, TOOL_CATALOG } from '../../backend/src/docSchema.js';
import { NATIONALITIES, KIIP_MAX } from '../../backend/src/options.js';
const dir = new URL('../../backend/examples/', import.meta.url);
const read = f => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')).response;
const out = {
  q1: read('01-첫-질문.json').question, q2: read('02-다음-질문.json').question, qp: read('05-공고에-맞는-질문.json').question, qw: read('06-지원-이유.json').question,
  rec: read('04-공고-추천.json'), check: read('08-붙여넣은-공고-확인.json'), fit: read('09-공고와-맞춰-보기.json'), letter: read('10-자기소개서.json'), qs: read('14-회사-문항.json'),
  options: { languages: { vi: '베트남어', ko: '한국어', zh: '중국어', en: '영어' }, visas: ['D-2', 'D-10', 'E-7', 'F-2', 'F-4', 'F-5', 'F-6'], degrees: ['4년제 졸업 예정', '4년제 졸업', '전문학사 졸업 예정', '전문학사 졸업', '석사 이상'], spokenLanguages: ['베트남어', '중국어', '영어', '일본어', '러시아어', '말레이어'], categories: ['마케팅', '사무·인사', '판매·상담', '통역', 'IT', '기술·설계', '생산', '교육'], nationalities: NATIONALITIES, kiipMax: KIIP_MAX },
  docSchema: { trackIds: TRACK_IDS, presets: TRACK_PRESETS, blockIds: BLOCK_IDS, headings: STANDARD_HEADINGS, tools: TOOL_CATALOG }
};
for (const k of ['fit', 'letter', 'qs']) for (const id of Object.keys(out[k].sources || {})) if (id[0] === 'F') delete out[k].sources[id];
fs.writeFileSync(new URL('../src/mock/examples.json', import.meta.url), JSON.stringify(out, null, 1));
console.log('src/mock/examples.json 만듦');
