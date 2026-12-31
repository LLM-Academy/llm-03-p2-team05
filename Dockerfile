# 부산취업짝꿍 백엔드 API. Render 같은 Node 22 호스팅에서 그대로 쓴다.
# 비밀값(ANTHROPIC_API_KEY, ALLOW_ORIGIN)은 이미지에 넣지 않고 호스팅 환경 변수로 받는다.
FROM node:22-slim

ENV NODE_ENV=production \
    HOST=0.0.0.0
WORKDIR /app/backend

# 의존성부터 설치한다 (@anthropic-ai/sdk 포함). lock 파일 그대로 설치한다
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

COPY backend/ ./
# 서버 기본 공고 표는 backend/data/real-busan-jobs-2026-12-30.csv (COPY backend/에 함께 들어간다).
# 시연·시험용 가상 공고 30건은 JOBS_FILE=../subin/2026-12-29-가상-공고-30건.csv로 지정할 때 쓴다
COPY subin/2026-12-29-가상-공고-30건.csv /app/subin/

EXPOSE 8787
CMD ["node", "src/server.js"]
