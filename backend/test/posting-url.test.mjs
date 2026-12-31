/* 공고 주소로 가져오기: 실제 사이트를 부르지 않고 흉내 낸 쪽으로 확인한다 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helper.js';
import { fakeAI, AIError } from '../src/ai.js';
import { isPublicIP, guardedLookup, makeSafeFetch, decodeBody } from '../src/safeFetch.js';
import { pageText, looksLikePosting, robotsAllow, pasteOnly, readPostingPage } from '../src/postingPage.js';
import { decodeEntities } from '../src/externalPosting.js';

const PAGE = `<!doctype html><html><head><title>채용정보 상세 | 일자리 찾기</title><style>.a{}</style></head><body>
<header><a>로그인</a><a>회원가입</a></header><nav><ul><li>판매 상담 관리</li></ul></nav>
<div id="contents"><h2>가상부산여행사 채용</h2>
<table><caption>모집 직종을 제공하는 표</caption><tr><th scope="row">회사명</th><td> 가상부산여행사 </td><th>모집 직종</th><td>여행 상담</td></tr>
<tr><th>고용형태</th><td>정규직</td><th>근무지</th><td>부산 사하구</td></tr><tr><th>급여</th><td>월급 230만원</td></tr></table>
<h3>담당 업무</h3><p>해외 패키지 여행을 상담하고 예약을 관리합니다.</p><h3>자격 요건</h3><ul><li>학력 무관</li><li>고객 응대가 가능한 분</li></ul>
<h3>접수 기간</h3><p>2026.12.20 ~ 2027.01.20 까지</p><p>문의 010-1234-5678</p></div>
<footer>고객센터 1350 사이트 운영 회사 (주)다른회사</footer></body></html>`;
const reply = (body, { status = 200, type = 'text/html; charset=utf-8', location } = {}) => ({ status, ok: status >= 200 && status < 300, headers: { get: k => ({ 'content-type': type, location })[k.toLowerCase()] ?? null }, text: async () => body });
/* 주소마다 답을 정한 가짜 사이트. 부른 주소를 seen에 적는다 */
const site = pages => { const seen = []; return { seen, fetch: async href => { seen.push(href); const p = pages[href]; return typeof p === 'function' ? p() : p || reply('', { status: 404 }); } }; };
const using = async (opt, f) => { const app = await startApp(opt); try { return await f(app); } finally { await app.close(); } };
const URL1 = 'https://jobs.example.go.kr/view?id=7';

test('주소만 넣어도 공고 객체로 정리하고, 메뉴와 사이트 운영 회사는 섞지 않는다', async () => {
  const s = site({ [URL1]: reply(PAGE) });
  await using({ externalFetch: s.fetch }, async app => {
    const r = await app.call('/api/jobs/parse-external', { url: URL1 });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const j = r.body.job;
    assert.equal(r.body.from, 'url'); assert.equal(j.source, 'pasted'); assert.equal(j.url, URL1);
    assert.equal(j.company, '가상부산여행사'); assert.equal(j.title, '여행 상담'); assert.equal(j.location, '부산 사하구');
    assert.equal(j.employment, '정규직'); assert.equal(j.salary, '월급 230만원'); assert.equal(j.deadline, '2027-01-20');
    assert.match(j.duties, /해외 패키지 여행을 상담/); assert.match(j.requirements, /고객 응대/);
    assert.ok(!/다른회사|회원가입|1234/.test(JSON.stringify(j)));
    assert.deepEqual(s.seen, ['https://jobs.example.go.kr/robots.txt', URL1], '넣은 쪽 하나와 robots.txt만 연다');
  });
  /* 조회 수가 바뀌어도 같은 주소면 같은 공고다 */
  const again = site({ [URL1]: reply(PAGE.replace('<h2>', '<p>조회수 99</p><h2>')) });
  const id = await using({ externalFetch: again.fetch }, async app => (await app.call('/api/jobs/parse-external', { url: URL1 })).body.job.id);
  const first = await using({ externalFetch: site({ [URL1]: reply(PAGE) }).fetch }, async app => (await app.call('/api/jobs/parse-external', { url: URL1 })).body.job.id);
  assert.equal(id, first);
});

test('글을 함께 보내면 글을 쓰고 주소는 열지 않는다', async () => {
  const s = site({});
  await using({ externalFetch: s.fetch }, async app => {
    const text = '회사명: 가상상사\n채용 직무: 무역 사무\n업무 내용: 해외 거래처 이메일에 답하고 견적서를 만듭니다.\n근무 지역: 부산 동구\n마감일: 2027년 1월 20일\n고용 형태: 정규직\n자격 요건: 엑셀을 쓸 수 있는 분을 찾고 있습니다. 많은 지원 바랍니다.';
    const r = await app.call('/api/jobs/parse-external', { text, url: 'https://www.saramin.co.kr/x' });
    assert.equal(r.status, 200); assert.equal(r.body.from, 'text'); assert.equal(r.body.job.company, '가상상사'); assert.deepEqual(s.seen, []);
    assert.equal((await app.call('/api/jobs/parse-external', {})).status, 400, '둘 다 없으면 안 된다');
    assert.equal((await app.call('/api/jobs/parse-external', { url: 'http://jobs.example.go.kr/' })).body.error.code, 'bad_url');
  });
});

test('민간 채용 사이트와 robots.txt가 막은 주소는 열지 않고 붙여넣기를 안내한다', async () => {
  const s = site({ 'https://board.example.ac.kr/robots.txt': reply('User-agent: *\nDisallow: /*Board.do\nAllow: /', { type: 'text/plain' }), 'https://board.example.ac.kr/a/Board.do?seq=1': reply(PAGE), 'https://go.example.kr/r': reply('', { status: 302, location: 'https://www.saramin.co.kr/zf_user/jobs/1' }) });
  await using({ externalFetch: s.fetch }, async app => {
    for (const url of ['https://www.saramin.co.kr/zf_user/jobs/1', 'https://kowork.kr/post/1', 'https://board.example.ac.kr/a/Board.do?seq=1', 'https://go.example.kr/r']) {
      const r = await app.call('/api/jobs/parse-external', { url });
      assert.equal(r.status, 422, url); assert.equal(r.body.error.code, 'url_closed'); assert.match(r.body.error.message, /주소만으로 읽을 수 없어요.*붙여넣어/);
    }
  });
  assert.ok(!s.seen.some(u => /saramin|kowork|Board\.do/.test(u)), '막힌 쪽은 열지 않는다');
  assert.ok(pasteOnly('m.jobkorea.co.kr') && !pasteOnly('notjobkorea.co.kr') && !pasteOnly('www.work24.go.kr'));
});

test('못 읽거나 공고가 아니면 지어내지 않고 붙여넣기를 안내한다', async () => {
  const login = '<main>' + '<p>로그인이 필요한 서비스입니다. 아이디와 비밀번호를 입력해 주세요.</p>'.repeat(10) + '</main>';
  const noDuty = PAGE.replace(/<h3>담당 업무<\/h3><p>.*?<\/p>/, '<h3>상세 요강</h3>');
  const s = site({ 'https://a.example.com/login': reply(login), 'https://a.example.com/403': reply('', { status: 403 }), 'https://a.example.com/pdf': reply('%PDF', { type: 'application/pdf' }), 'https://a.example.com/noduty': reply(noDuty), 'https://a.example.com/down': () => { throw new Error('ECONNRESET'); } });
  await using({ externalFetch: s.fetch }, async app => {
    for (const p of ['login', '403', 'pdf', 'noduty', 'down', 'none']) {
      const r = await app.call('/api/jobs/parse-external', { url: 'https://a.example.com/' + p });
      assert.equal(r.status, 422, p); assert.match(r.body.error.message, /읽지 못했어요.*붙여넣어/);
    }
    for (const url of ['https://127.0.0.1/', 'https://169.254.169.254/latest', 'https://localhost/x']) assert.equal((await app.call('/api/jobs/parse-external', { url })).status, 422);
  });
});

test('AI가 실패하면 규칙으로 정리하고, AI가 준 값도 쪽에 있는 것만 쓴다', async () => {
  const opt = ai => ({ mode: 'claude', ai, externalFetch: site({ [URL1]: reply(PAGE) }).fetch });
  await using(opt((t, x, sig) => (t === 'parse' ? Promise.reject(new AIError('ai_failed')) : fakeAI(t, x, sig))), async app => {
    assert.equal((await app.call('/api/jobs/parse-external', { url: URL1 })).status, 403, 'AI로 보내기 전에 동의가 필요하다');
    const r = await app.call('/api/jobs/parse-external', { consent: true, url: URL1 });
    assert.equal(r.status, 200); assert.equal(r.body.job.title, '여행 상담');
  });
  await using(opt(t => (t === 'parse' ? { company: '없는회사', title: '여행 상담', salary: '월급 999만원', duties: '예약을 관리합니다.' } : null)), async app => {
    const j = (await app.call('/api/jobs/parse-external', { consent: true, url: URL1 })).body.job;
    assert.equal(j.company, '가상부산여행사'); assert.equal(j.salary, '월급 230만원');
  });
});

test('제목이 메뉴 이름뿐인 게시판: 글 제목을 쓰고, 메뉴 이름을 공고 제목으로 쓰지 않는다', async () => {
  const board = title => `<html><head><title>공지사항</title></head><body><h1>커뮤니티</h1><div id="contents"><p>커뮤니티</p><p>대학생활</p><p>(붙임1) 채용설명회 홍보물 안내.png</p>${title}
<p>참여기업: (주)가상은행</p><p>모집인원: 10명</p><p>지원자격: TOPIK 4급 이상</p><p>고용형태: 인턴</p><p>급여조건: 월 250만 원</p><p>주요업무: 외국인 고객 대상 홍보와 콘텐츠 제작</p><p>관심 있는 학생들의 많은 참여 바랍니다. 자세한 내용은 붙임 파일을 확인해 주세요. 문의는 국제교류부로 해 주세요.</p></div></body></html>`;
  const named = '<p>[홍보] 「2027 외국인 유학생 채용설명회」 참가자 모집</p>', u = 'https://www.example.ac.kr/notice/1';
  const read = (title, ai) => using({ ...(ai && { mode: 'claude', ai }), externalFetch: site({ [u]: reply(board(title)) }).fetch }, app => app.call('/api/jobs/parse-external', { consent: true, url: u }));
  const noTitle = async t => (t === 'parse' ? { company: '가상은행', title: '', duties: '외국인 고객 대상 홍보와 콘텐츠 제작' } : null);
  for (const ai of [undefined, noTitle]) {
    const r = await read(named, ai);
    assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.job.title, '「2027 외국인 유학생 채용설명회」 참가자 모집');
    const none = await read('', ai);
    assert.equal(none.status, 422, JSON.stringify(none.body)); assert.equal(none.body.error.code, 'url_unread');
  }
});

test('주소로 읽는 횟수를 다 쓰면 알려 주고, 붙여넣기는 계속 된다', async () => {
  await using({ externalFetch: site({ [URL1]: reply(PAGE) }).fetch, externalFetchLimit: 1 }, async app => {
    assert.equal((await app.call('/api/jobs/parse-external', { url: URL1 })).status, 200);
    const r = await app.call('/api/jobs/parse-external', { url: URL1 });
    assert.equal(r.status, 429); assert.equal(r.body.error.code, 'url_limit');
    assert.equal((await app.call('/api/jobs/parse-external', { text: '회사명: 가상상사\n업무 내용: 견적서를 만들고 거래처 이메일에 답합니다.\n' + '많은 지원 바랍니다. '.repeat(10) })).status, 200);
  });
});

test('내부 주소로 이어지는 도메인에는 연결하지 않는다', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.0.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '이름']) assert.equal(isPublicIP(ip), false, ip);
  for (const ip of ['8.8.8.8', '211.34.1.1', '2606:4700::1111']) assert.equal(isPublicIP(ip), true, ip);
  const to = list => (h, o, cb) => cb(null, list), ask = list => new Promise(r => guardedLookup(to(list))('x.example', { all: true }, (e, v) => r(e?.code || v.length)));
  assert.equal(await ask([{ address: '8.8.8.8', family: 4 }]), 1);
  assert.equal(await ask([{ address: '8.8.8.8', family: 4 }, { address: '10.0.0.1', family: 4 }]), 'BLOCKED_ADDRESS', '하나라도 내부 주소면 막는다');
  const fetchImpl = makeSafeFetch({ resolve: to([{ address: '127.0.0.1', family: 4 }]) });
  assert.deepEqual(await readPostingPage('https://rebind.example.com/', { fetchImpl }), { ok: false, reason: 'blocked_url' });
  await assert.rejects(fetchImpl('https://example.com:8443/'), { code: 'BLOCKED_ADDRESS' });
});

test('robots.txt 규칙은 가장 긴 것을 따르고, 우리 이름의 규칙이 있으면 그것만 본다', () => {
  const txt = 'User-agent: *\nDisallow: /corp/\nAllow: /corp/jobs\nDisallow: /*.do$\n\nUser-agent: OtherBot\nDisallow: /';
  assert.equal(robotsAllow(txt, '/post/1'), true); assert.equal(robotsAllow(txt, '/corp/a'), false); assert.equal(robotsAllow(txt, '/corp/jobs/1'), true);
  assert.equal(robotsAllow(txt, '/a/list.do'), false); assert.equal(robotsAllow(txt, '/a/list.do?x=1'), true);
  assert.equal(robotsAllow('User-agent: *\nAllow: /\nUser-agent: BusanJobBuddy\nDisallow: /', '/a'), false); assert.equal(robotsAllow('', '/a'), true);
});

test('쪽 글 정리: 표는 "제목: 내용"으로, 깨진 HTML도 빠르게', () => {
  const { text } = pageText(PAGE);
  assert.match(text, /^모집 직종: 여행 상담$/m); assert.ok(!/로그인|고객센터|제공하는 표/.test(text)); assert.ok(looksLikePosting(text));
  assert.equal(decodeEntities('&#x110000;&middot;').trim(), '·');
  assert.equal(decodeBody(Buffer.from([0xc3, 0xa4, 0xbf, 0xeb]), 'text/html; charset=euc-kr'), '채용');
  const start = Date.now();
  for (const x of ['<!--', '<div id=content>', '<th>', '<title ', '<', '<script>', '<meta property="og:title"']) pageText(x.repeat(Math.floor(1_000_000 / x.length)));
  assert.ok(Date.now() - start < 5000, '일부러 깨뜨린 쪽에도 서버가 멈추지 않는다');
});
