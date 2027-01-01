# 배포하기 — Render(백엔드) + Cloudflare Pages(화면)

부산취업짝꿍은 두 부분을 따로 올린다. **① 백엔드 API를 Render에 먼저 올리고, ② 그 주소를 넣어 화면을 Cloudflare Pages에 올린다.**
순서가 바뀌면 화면이 "서버에 연결하지 못했어요"를 띄우므로 ① → ②로 한다.

## 1단계 · Render에 백엔드 API 올리기

저장소 루트의 `render.yaml`(Blueprint)과 `Dockerfile`을 그대로 쓴다. Dockerfile은 `backend/`(기본 공고 표 `backend/data/real-busan-jobs-2026-12-30.csv` 포함)와 시연용 공고 표(`subin/2026-12-29-가상-공고-30건.csv`)를 함께 넣고 `HOST=0.0.0.0`, `node src/server.js`로 켠다. 기본값은 실제 부산 공고 중 **서버가 켜진 날(한국 날짜) 기준 모집 중인 공고만**이고, 환경 변수 없이도 그대로 동작한다. 비밀값은 이미지에 넣지 않는다.

1. Render 대시보드 → **New → Blueprint** → 이 저장소(`LLM-Academy/llm-03-p2-team05`)를 고르면 `render.yaml`을 읽어 `busan-job-buddy-api` 서비스(free, Docker)를 만든다.
   - Blueprint 대신 **New → Web Service → Runtime: Docker**로 만들어도 된다. 이때도 Dockerfile 경로는 저장소 루트의 `Dockerfile`, Health Check Path는 `/api/health`.
2. Blueprint가 묻는 환경 변수를 넣는다.
   - `ANTHROPIC_API_KEY` — 실제 Anthropic API 키 (대시보드에서만, 저장소·이미지에 넣지 않는다)
   - `ALLOW_ORIGIN` — 2단계에서 만들 Cloudflare Pages 주소. 아직 모르면 비워 두고 2단계 뒤에 넣는다. 스킴·포트까지 정확히, 여러 개면 쉼표로. 예: `https://busan-job-buddy.pages.dev`
   - 나머지(`AI=claude`, `HOST=0.0.0.0`, `AI_DAILY_LIMIT=200`, `AI_IP_LIMIT_PER_MIN=60`, `AI_IP_DAILY_LIMIT=180`, `JOBS_RECHECK_DAYS=30`, `JOBS_HIDE_DAYS=45`)는 `render.yaml`에 적혀 있어 자동으로 들어간다.
3. 배포가 끝나면 주소가 `https://<서비스이름>.onrender.com`으로 나온다. 확인:
   - `GET https://<서비스>.onrender.com/api/health` → `{"ok":true,"ai":"claude","jobs":10,"recheck":[],"today":"2026-12-31","source":"real"}` (숫자는 그날 모집 중인 공고 수에 따라 달라진다)
   - `GET https://<서비스>.onrender.com/` → JSON `{"ok":true,"service":"busan-job-buddy-api",...}` (옛 vanilla 화면이 아니다)
   - 무료 플랜은 오래 안 쓰면 잠들어 첫 요청이 30~50초 걸릴 수 있다. 시연 전에 한 번 열어 깨워 둔다.

> Render는 `PORT`를 자동으로 넣어 주고 서버가 그 포트를 읽는다. `render.yaml`의 무료 플랜은 Docker를 지원한다.

## 2단계 · Cloudflare Pages에 화면 올리기

화면은 빌드할 때 백엔드 주소(`VITE_API_BASE`)를 코드에 넣는다. 그래서 **환경 변수를 먼저 넣고 빌드**해야 한다.

1. Cloudflare 대시보드 → **Workers & Pages → Create → Pages → Connect to Git** → 이 저장소를 고른다.
   - Framework preset: `Vite` (또는 None)
   - Root directory: `frontend`
   - Build command: `npm ci && npm run build`
   - Build output directory: `dist`
2. **Environment variables**에 `VITE_API_BASE` = `https://<서비스이름>.onrender.com` (끝에 `/` 없이) 를 넣고 배포한다.
   - 해시 라우팅(`#compare` 등)과 `base: './'`라 SPA rewrite 규칙은 필요 없다. 하위 경로 정적 호스팅에도 그대로 들어간다.
3. Cloudflare Pages 주소(예: `https://busan-job-buddy.pages.dev`)를 Render의 `ALLOW_ORIGIN`에 넣고 저장한다. Render가 다시 띄운다.
   - `ALLOW_ORIGIN`과 실제 화면 주소(스킴 포함)가 다르면 API가 403 `bad_origin`을 돌려준다. 커스텀 도메인을 붙였으면 그 주소도 함께 넣는다.
4. 확인:
   - `https://<pages주소>/#compare`를 바로 열면 체험 예시 비교 화면이 나온다(예전에는 `#start`로 덮였다).
   - 모국어로 시작 → 경험 3문항 → 공고 → 서류 1편이 실제 AI로 끝까지 되는지 한 번 해 본다.

### 환경 변수를 바꿨을 때
- 서버 주소를 바꾸면 `frontend/public/_headers`의 `connect-src`도 같은 주소로 바꾼다. 안 바꾸면 브라우저가 서버 연결을 막는다.
- `VITE_API_BASE`는 **빌드 인자**다. Cloudflare에서 바꿨으면 **다시 배포(Deploy)** 해야 화면에 반영된다.
- 로컬에서 빌드해 `dist/`를 직접 올릴 때: `cd frontend && VITE_API_BASE=https://<서비스>.onrender.com npm run build`

## 로컬에서 도는 것과 다른 점

- `GET /`는 기본으로 JSON 상태만 돌려준다. 옛 vanilla 화면(`backend/public/`, 비자 신호등·회사 확인 포함)은 `SERVE_LEGACY_UI=true`일 때만 나온다.
- `POST /api/jobs/analyze-external`(외부 공고 주소 분석)은 보완 기획안에서 제외해 기본으로 닫혀 있다. 로컬에서 볼 때만 `ENABLE_EXTERNAL_ANALYZE=true`. 화면의 '공고 주소'로 가져오기는 이것과 별개인 `POST /api/jobs/parse-external`이고 늘 열려 있다.
- 같은 사람인지는 Cloudflare가 적는 `Cf-Connecting-Ip`로 센다. 서버를 Cloudflare 뒤가 아닌 곳으로 옮기면 `backend/src/ai.js`의 `clientIP`를 그곳에 맞게 고쳐야 한다.
- AI 호출은 같은 IP에서 1분 60회·하루 180회, 서버 전체로 하루 200회(`AI_DAILY_LIMIT`)까지다. 넘으면 429 `ai_limit`이 오고 서버 전체 한도는 줄지 않는다.
- AI 키가 비어 있으면 서버는 시작할 때 이유를 알려 주고 멈춘다. 키 없이 화면만 볼 때는 `AI=fake`.

## 아직 확인하지 못한 것

- 실제 Anthropic 키로 AI 호출 1회(모델 `claude-opus-5-6` 가용성·지연·비용)는 키가 있는 사람이 배포 뒤에 확인해야 한다.
- 실제 Render·Cloudflare Pages 계정에 배포하는 것은 이 문서 작성 환경에서 하지 못했다. Dockerfile 빌드·Render 동작은 배포할 때 확인한다.
