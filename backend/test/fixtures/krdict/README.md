# 한국어기초사전 테스트용 응답

실제 API 응답이 아니다. 한국어기초사전 검색 API의 응답 항목 이름(channel, total, item, word, sup_no, word_grade, pos, sense, definition, translation, trans_word, trans_dfn)에 맞춰 손으로 만든 가짜 응답이다. 뜻풀이와 번역 글은 테스트용 문장이라 실제 사전 내용과 다르다.

실제 응답 모양은 `node --env-file=.env scripts/krdict-check.mjs 결격` 으로 확인한다.
