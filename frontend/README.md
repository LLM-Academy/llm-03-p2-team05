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

휴대폰에서 보려면 `npm run dev -- --host` 후 같은 와이파이의 휴대폰에서 `http://컴퓨터IP:5173`.

## 따로 배포할 때

- 빌드할 때 `VITE_API_BASE=https://서버주소`를 넣는다.
- 서버 `.env`의 `ALLOW_ORIGIN`에 이 화면의 주소를 넣는다.

## 화면 (주소의 # 뒤)

| 화면 | 파일 | 서버 |
|---|---|---|
| #start 시작 | screens/Start.jsx | options, health |
| #profile 내 조건 | screens/Profile.jsx | 없음 (학교는 안 보냄) |
| #chat 경험 대화 | screens/Chat.jsx | interview/next |
| #experience 경험 확인 | screens/Experience.jsx | facts |
| #jobs 공고 (상세·붙여넣기는 위에 뜨는 창) | screens/Jobs.jsx | jobs/recommend, postings/check |
| #fit 맞춰 보기 | screens/Fit.jsx | fit |
| #documents 서류와 근거 확인 | screens/Documents.jsx | documents, documents/verify |

## 디자인

부산 바다: 흰 바탕, 파란 강조, 시작 화면의 광안대교 그림. 스타일은 `src/styles.css` 하나이고, 색은 그 파일의 "부산 바다" 아래 변수를 고친다.

## 파일

- `src/store.js` 상태(새로고침하면 지워짐), `src/flow.js` 버튼이 하는 일과 서버 규칙, `src/api.js` 서버 부르기, `src/words.js` 베트남어 뜻과 오류 문구, `src/mock/` 가짜 서버.
- 서버 응답 형식이 바뀌면 `node scripts/make-mock.js`로 가짜 서버 답을 다시 만든다.
- 베트남어 문구는 원어민 확인 필요.
