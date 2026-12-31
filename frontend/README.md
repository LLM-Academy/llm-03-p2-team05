# 부산취업짝꿍 화면 (frontend)

React 19 + Vite. backend 서버의 API(`backend/docs/데이터-형식.md`)에 붙는 웹 화면이다. 컴퓨터와 휴대폰 폭에 맞춰 배치가 바뀐다.

## 켜기

Node.js 20.19 이상.

```
npm install
npm run mock     # 서버 없이 예시 답으로 (backend/examples 기반)
npm run dev      # backend를 먼저 켠다 (backend에서 npm start → 8787). /api는 자동으로 넘긴다
npm run build    # dist/에 올릴 파일
```

가짜 AI는 바로 답한다. 실제 AI처럼 느리거나 실패하는 상황은 주소로 만들어 본다(개발할 때만): `http://localhost:5173/?wait=25`, `http://localhost:5173/?wait=25&fail=ai_busy`. 설명은 `src/mock/slow.js`. 서류를 쓰는 동안의 모습만 바로 보려면 `http://localhost:5173/?show=wait`. 완성된 글과 복사 버튼은 `?show=copy`, 복사가 막힌 브라우저 흉내는 `?show=copy&block=1`.

휴대폰에서 보려면 `npm run dev -- --host` 후 같은 와이파이의 휴대폰에서 `http://컴퓨터IP:5173`.

## 따로 배포할 때

- 빌드할 때 `VITE_API_BASE=https://서버주소`를 넣는다 (없으면 같은 주소의 `/api`로 부른다).
- 서버 `.env`의 `ALLOW_ORIGIN`에 이 화면의 주소를 넣는다.
- Render + Cloudflare Pages 순서와 환경 변수는 저장소 루트의 [DEPLOY.md](../DEPLOY.md)에 있다.

## 화면 (주소의 # 뒤)

| 화면 | 파일 | 서버 |
|---|---|---|
| #start 시작 | screens/Start.jsx | options, health, doc-schema(부팅 시 한 번) |
| #profile 내 조건 | screens/Profile.jsx | 없음 (학교는 안 보냄) |
| #chat 경험 대화 | screens/Chat.jsx | interview/next |
| #experience 경험 확인 | screens/Experience.jsx | facts |
| #jobs 공고 (상세·붙여넣기는 위에 뜨는 창) | screens/Jobs.jsx | jobs/recommend, postings/check |
| #plan 지원 준비 (마감까지 할 일 5개, 캘린더) | screens/Plan.jsx, 계산은 plan.js (`npm test`) | 없음 |
| #fit 맞춰 보기 | screens/Fit.jsx | fit |
| #documents 서류와 근거 확인 | screens/Documents.jsx | documents(letter·resume·portfolio), documents/verify |
| #compare 두 공고 비교 | screens/Compare.jsx | 없음 (이미 받은 추천·확인한 경험으로 계산. 공고를 아직 안 불러왔으면 jobs/recommend) |

서류 화면은 제출용 3종 양식(자기소개서·이력서·포트폴리오)으로 보여 주고 `PDF 인쇄/저장`(window.print)으로 A4로 인쇄한다. 직무 프리셋·도구 목록은 `GET /api/doc-schema`에서 받고, 없으면 공통 양식으로 그린다. 문장 확인은 확인이 필요한 문장만 먼저 보이고 나머지는 접혀 있다. 글 복사·PDF 저장 외의 버튼은 `더 보기` 안에 있다.

지금 화면에서 숨긴 기능(두 공고 비교, 1장 제안, 나라별 CV 비교)은 코드가 그대로 있고 `src/show.js`의 값을 `true`로 바꾸면 다시 보인다.

두 공고 비교(#compare)는 같은 확인 경험(`facts`)으로 추천 공고 A·B를 나란히 놓고, 분야별 직무 낱말이 경험 문장에 겹친 수와 `link.refs`(이어지는 점의 근거)로 경험 순위를 매긴다(`src/compare.js`, AI 점수·합격 가능성 아님). 확인한 경험과 추천이 없으면 예시 자료(`SAMPLE`)로 화면을 먼저 보여 준다. 계산 규칙은 체험용 규칙이며 서버 API는 바꾸지 않았다.

## 디자인

깊은 청록(teal) 정체성: 흰 바탕(`#FFFFFF`), 강조 `#0B6E75`(진하기 `#085459`, 옅은 칸 `#EAF4F5`), 얇은 선. 글꼴은 Pretendard(베트남어는 Be Vietnam Pro), 아이콘은 `lucide-react`. 스타일은 `src/styles.css` 하나이고, 색은 그 파일의 teal 변수(`:root`)를 고친다. 예전 시작 화면의 영상·단계 그림·`Landing.jsx`는 `old/첫화면-영상과-단계그림-2026-12-31/`로 옮겼다. 순위 변화 배지는 `src/components/ShiftBadge.jsx`에 있다.

## 파일

- `src/store.js` 상태(이 탭의 sessionStorage에만 적음. 탭을 닫거나, 1시간 동안 쓰지 않거나, "모두 지우기"를 누르면 지워짐), `src/flow.js` 버튼이 하는 일과 서버 규칙, `src/api.js` 서버 부르기, `src/compare.js` 두 공고 비교 계산(직무 낱말 겹침·순위 변화·예시 자료), `src/docRender.js` 서류 3종 양식 계산(문단 묶기·직무 트랙·도구 찾기·복사용 글자), `src/components/DocPaper.jsx` 서류 종이 미리보기, `src/text/` 언어별 문구(베트남어 `vi.js`, 중국어 간체 `zh.js`, 영어 `en.js`. 한국어 문구로 찾고, 빠진 것은 `npm run check:text`로 확인), `src/mock/` 가짜 서버.
- 서버 응답 형식이 바뀌면 `node scripts/make-mock.js`로 가짜 서버 답을 다시 만든다.
- 베트남어 문구는 원어민 확인 필요.
