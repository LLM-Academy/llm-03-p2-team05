# 부산취업짝꿍 서버

학생의 답변을 받아 다음 질문, 경험 정리, 공고 추천, 공고와 맞춰 보기, 서류 작성, 근거 확인을 해 준다. 화면은 `frontend/`(React)에 있고, 이 서버는 API를 맡는다. 화면과 주고받는 형식은 [데이터 형식](docs/데이터-형식.md)에 있다.

## 켜기 (키 없이)

Node.js 22.9 이상이 필요하다. `npm install`로 의존성을 먼저 받는다.

```
npm install && npm start
```

가짜 AI로 켜진다. 답은 정해져 있지만 형식은 실제와 같아서 화면을 만들 때 쓰면 된다. 일부러 근거 없는 문장도 섞여 나온다. 브라우저에서 `http://localhost:8787`을 열면 JSON 상태만 나오고, 화면은 `frontend/`를 따로 켜서 본다. 옛 vanilla 화면(`public/`)은 `SERVE_LEGACY_UI=true`일 때만 나온다.

## 실제 AI로 켜기

1. `npm install` (`@anthropic-ai/sdk`가 `package.json`에 들어 있다)
2. `.env.example`을 `.env`로 복사하고 `AI=claude`, `ANTHROPIC_API_KEY=...`를 넣는다.

키는 `.env`에만 적는다. 화면 코드나 저장소에 올리지 않는다. 키가 비어 있으면 서버는 시작할 때 이유를 알려 주고 멈춘다. 하루 AI 호출은 `AI_DAILY_LIMIT`(기본 500, `.env.example`·`render.yaml` 200), 같은 IP는 1분 `AI_IP_LIMIT_PER_MIN`(60)·하루 `AI_IP_DAILY_LIMIT`(180)번까지다.

## 회사별 한 장 작업물 (`POST /api/documents/one-pager`)

지원 회사를 위해 학생이 입사 전에 미리 구상해 본 **"입사 전 제안 · 아이디어 1장"**을 만든다. 이미 한 경력·성과를 요약하는 포트폴리오가 아니므로 응답에 `badge`와 `disclaimer`를 함께 돌려준다.

- 보내기: `{ consent: true, profile, job, facts, lang }`
  - `profile`: `nationality`, `language`, `languages`, `major`, `skills` (이름·학교는 보내도 버린다)
  - `job`: 공고 표의 `{ "id": "ex01" }` 또는 화면이 가진 `{ company, title, duties }` (표에 없는 번호여도 내용이 있으면 그 내용으로 만든다)
  - `facts`: 확인한 경험 `[{ "id": "F1", "ko": "..." }]` (최대 30개, `quote`·`native`·`answer`·`posting`은 선택)
  - `lang`: 상대 언어 코드(선택, `vi`·`zh`·`en` 등). 없으면 프로필 국적·언어, 공고에 적힌 언어·나라로 정한다
- 받기:
  - `badge`: `"입사 전 제안 · 아이디어 1장"`
  - `title`: 회사·직무가 드러나는 한 줄 제안 제목
  - `whyMe`: `[{ ko, refs }]` 2~3문장. 학생이 실제로 한 경험(F)만 근거로 단다
  - `ideas`: 정확히 3개 `[{ step: "1주차" | "2주차" | "3~4주차", title, what, output }]`
  - `bilingualSample`: `{ label: "예시 초안", language: "vi", ko, native }` — 공고·학생 언어가 한국어가 아닌 언어와 이어질 때만, 아니면 `null`
  - `disclaimer`: `"실제 경력이 아니라 지원 회사를 위해 미리 구상해 본 입사 전 아이디어입니다."`
  - `sources`: 근거 번호(F, S, P)의 공개 내용
- 지어낸 숫자·직함 차단: 제목·아이디어·예시 초안에 근거(`facts`·`profile`·`job`)에 없는 숫자(매출 20%, CTR, 팔로워 등)나 직함(팀장·관리자 등)이 있으면 그 자리를 기본 문구로 바꾸고, `whyMe`에서 근거에 없는 문장은 뺀다. AI가 실패해도 기본 문구로 형식을 갖춘다.
- AI 호출은 다른 서류처럼 서버 전역 하루 제한(`AI_DAILY_LIMIT`)과 IP 제한(`AI_IP_LIMIT_PER_MIN`·`AI_IP_DAILY_LIMIT`)을 그대로 쓴다. `AI=fake`면 비용 없이 같은 형식으로 답한다.

## 외부 공고 확인 (`POST /api/jobs/analyze-external`)

보완 기획안에서 제외한 기능이라 기본으로 닫혀 있다. 로컬에서 볼 때만 `ENABLE_EXTERNAL_ANALYZE=true`를 넣는다. 열면 `{ "url": "...", "rawText": "..." }` 중 하나 이상을 보내 공고 글에서 회사명·사업자등록번호·직무·지역·자격 요건을 규칙으로 뽑고, 국세청·국민연금 확인(`company`)과 비자 신호등(`visaSignal`)을 함께 돌려준다. `rawText`가 있으면 주소를 부르지 않고 그것을 먼저 쓴다. 주소만 보낼 때는 http/https만 허용하고 localhost·사설 IP·`file:` 등은 막으며, 불러오지 못하면 `rawText`로 붙여넣으라고 안내한다. 외부 주소 불러오기는 하루 `EXTERNAL_FETCH_DAILY_LIMIT`(기본 100)번으로 제한한다.

`PUBLIC_DATA_API_KEY`가 없으면 회사 확인은 `status: "unverified"`로 남고 서버는 멈추지 않는다.

배포(Render + Cloudflare Pages)는 저장소 루트의 [DEPLOY.md](../DEPLOY.md)를 본다.

## 확인

```
npm test
```

서버의 답 형식을 바꿨다면 `npm run examples`로 예시를 다시 만든다.

## 공고 초안 만들기

공공데이터 API 3종(재정경제부 공공기관 · 행안부 지방공공기관 · 한국관광공사 관광인)에서 부산 공고를 받아 `data/jobs.draft.csv` 초안을 만든다. `.env`에 `PUBLIC_DATA_API_KEY`를 적고:

```
node --env-file=.env scripts/fetch-jobs.mjs
```

비자·한국어·언어·업무 내용·직무 분야처럼 API에 없는 칸은 비워 둔다. 2026-12-29에 돌려 만든 초안 58건이 `data/jobs.draft.csv`에 들어 있어 Claude Duet에서 바로 열어 채울 수 있다. 채우는 방법과 옵션은 [공고 수집 스크립트](docs/공고-수집-스크립트.md)에 있다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `public/index.html` | 화면의 뼈대와 모양 |
| `public/app.js` | 화면의 다섯 단계와 서버 부르기 |
| `src/server.js` | 설정을 읽고 서버를 켠다 |
| `src/app.js` | 주소, 보낸 값 검사, 동의 확인, 오류 |
| `src/agent.js` | 질문, 경험 정리, 서류, 근거 확인에 쓰는 AI 지시문과 순서 |
| `src/docSchema.js` | 서류 통합 스키마(공통 뼈대 + 8개 직무 프리셋·`general`), 검사와 기존 응답 변환. `GET /api/doc-schema`로 화면에 프리셋을 준다. 설명은 [서류 통합 스키마](../docs/서류-통합-스키마.md) |
| `src/jobs.js` | 공고 표 읽기와 추천 규칙 (AI를 쓰지 않는다) |
| `src/companyVerify.js` | 국세청 사업자 상태·국민연금 가입 사업장 확인. 키가 없거나 실패하면 '확인 불가'로 돌려준다 |
| `src/visaSignal.js` | 공고 글의 비자 신호등(결격 제외·확인 필요·비자 명시) 규칙 (AI를 쓰지 않는다) |
| `src/externalPosting.js` | 외부 공고 글에서 회사·직무·지역·자격 뽑기와 URL 안전 검사 |
| `data/e7-occupations.json` | 법무부 E-7 허용 직종 94개와 키워드 (출처 메모 포함) |
| `src/evidence.js` | 근거 번호, 숫자, 개인정보 검사 (AI를 쓰지 않는다) |
| `src/ai.js` | AI를 부르는 유일한 곳. 다른 AI로 바꾸려면 여기만 고친다 |
| `scripts/fetch-jobs.mjs` | 공공데이터 API 3종에서 부산 공고 초안 CSV를 만든다 |

## 휴대폰에서 열기

처음에는 켠 컴퓨터에서만 열린다. 같은 와이파이의 휴대폰에서 보려면 `.env`에 `HOST=0.0.0.0`을 적고 다시 켠 뒤, 휴대폰에서 `http://컴퓨터의 IP 주소:8787`을 연다. 같은 와이파이에 있는 다른 사람도 열 수 있으니 시험이 끝나면 `localhost`로 되돌린다.

실제 공고를 모은 `data/jobs.csv`는 저장소가 공개라 올라가지 않게 막아 두었다. 팀에서 따로 주고받는다. `.env`의 `JOBS_FILE`을 `data/jobs.csv`로 바꾸면 이 표를 쓰고, 파일을 바꾸면 서버를 끄지 않아도 반영된다. 따로 정하지 않으면 실제 부산 공고 조사본(`data/real-busan-jobs-2026-12-30.csv`, 49건)을 읽고, **서버가 켜진 날(한국 날짜) 기준 모집 중인 공고만** 보여 준다(마감일이 지난 줄은 뺄다. `real-busan-jobs-*.csv` 이름의 표에만 적용하고 `JOBS_OPEN_ONLY=false`로 끌 수 있다). 시연용 가상 공고 30건(`../subin/2026-12-29-가상-공고-30건.csv`)은 `JOBS_FILE=../subin/2026-12-29-가상-공고-30건.csv`처럼 지정해 쓴다.

## 공고 원문 확인, 용어 풀이, 회사 검증

- 원문을 열어 확인한 값과 못 한 값은 `data/jobs.draft.review.csv`에 공고별로 나눠 적었다. 고른 순서와 요약은 [research 노트](../research/2026-12-29-공고-원문-확인.md)에 있다.
- 한국어기초사전으로 공고 용어를 풀이하는 도우미(`src/krdict.js`)와 국민연금·국세청으로 회사를 교차 확인하는 스크립트(`scripts/verify-companies.mjs`)는 [용어 풀이와 회사 검증](docs/용어-풀이와-회사-검증.md)에 쓰는 법이 있다.
- AI를 붙인 뒤 번역과 서류 품질을 같은 기준으로 재는 법은 [품질 평가](docs/품질-평가.md)에 있다. `npm run eval`로 돌린다.
- 학생 답변을 AI가 읽고 공고와 맞추는 흐름은 [인식과 매칭 로직](docs/인식-매칭-로직.md)에 지금 코드 그대로 적어 두었다.
