# 부산취업짝꿍 공공데이터 API 7종 실측 결과

- 실측 시각: 2026-12-29 01:00~01:15 (KST)
- 대상 저장소: `LLM-Academy/llm-03-p2-team05` (공개) — **읽기만 함. 커밋/푸시 없음**
- 인증키: 첨부 파일의 7개 항목은 이름만 다르고 **값은 모두 같은 64자리 영숫자 키 1개**(공공데이터포털 계정 공통키). 값 비교로 확인.
- 키는 스크립트가 파일에서만 읽어 요청에 사용했고, 모든 출력·저장 파일·이 보고서에 원문이 없음(아래 7절 확인).
- 원본 응답 JSON은 `api-probe/results/`에 저장(키 미포함, `serviceKey=<REDACTED>` 처리).

---

## 0. 한눈에 보는 결과

| # | API | 호출 결과 | HTTP / 코드 | 전체 건수 | 부산 관련 | 공고 공급원? |
|---|---|---|---|---|---|---|
| 1 | 한국산업인력공단_외국인근로자 귀국지원 관련 현지 채용공고 정보 (15086411) | ✅ 성공 | 200 / `resultCode=00` NORMAL SERVICE | `totalCount=1343` | ❌ 부산 필터 없음. 해외 현지 채용(귀국지원) 자료라 부산 공고 0건(표본 100건 중 부산 0) | ❌ 공급원 아님 |
| 2 | 한국산업인력공단_국가직무능력표준 정보_GW (15157547) | ❌ 실패 | 200 / **`returnReasonCode=04` HTTP_ERROR** | — | — | ❌ 공급원 아님(보조: 직무역량). 현재 호출 불가 |
| 3 | 국민연금공단_국민연금 가입 사업장 내역 (3046071, V2) | ✅ 성공 | 200 / `resultCode=00` NORMAL_CODE | 부산(`ldongAddrMgplDgCd=26`) **384,201** | ✅ 법정동 코드로 부산 필터 가능. 해운대구(350) 42,790 / 사업장명 '부산' 포함 37,372 | ❌ 보조 검증용(회사 규모) |
| 4 | 국세청_사업자등록정보 진위확인 및 상태조회 서비스 (15081808) | ✅ 성공 | 200 / `status_code=OK` | 목록 API 아님(단건·배치 조회, 1회 100건) | — (부산 개념 없음) | ❌ 보조 검증용(회사 실재·휴폐업) |
| 5 | 행정안전부 한국지역정보개발원_채용정보 조회 서비스 (15159757) | ✅ 성공 | 200 / `resultCode=0` SUCCESS_INFO | `totalCount` 필드가 항상 0(미제공). 부산 응답 **7건**(전부 모집중) | ✅ `sidoCd=007002`(부산광역시). 서울은 24건 | ⭕ 보조 공급원(지방공공기관 7건) |
| 6 | 한국관광공사_관광인_채용정보_서비스_GW (15125070) | ✅ 성공 | 200 / `resultCode=0000` OK | `totalCount=706` | ✅ `regnCd=6`(부산) **24건**, 그중 `showYn=Y`(공개) **1건** | ⭕ 공급원 후보(관광 분야, 현재 공개 1건) |
| 7 | 재정경제부_공공기관 채용정보 조회서비스 (15125273) | ✅ 성공 | 200 / `resultCode=200` 성공했습니다 | `totalCount=116,878` | ✅ `workRgnLst=R3014`(부산) **9,112건**, 부산+`ongoingYn=Y` **50건** (전체 진행중 461건) | ⭕ **1순위 공급원** |

※ 5·6·7은 모두 `이용허락범위 제한 없음`이며, 3·4도 제한 없음. 3·4는 목록이 아니라 회사 확인용.

---

## 1. API별 상세

### 1) 한국산업인력공단_외국인근로자 귀국지원 관련 현지 채용공고 정보 — ✅ 성공
- **엔드포인트**: `GET https://apis.data.go.kr/B490007/tblRecruitInfo/getApiTblRecruit`
- **파라미터**: `serviceKey`, `pageNo`, `numOfRows`, `method=getApiTblRecruit` (XML 응답)
- **응답**: HTTP 200 / `<resultCode>00</resultCode>` `<resultMsg>NORMAL SERVICE</resultMsg>` / `totalCount=1343`
- **필드(항목, 총 3개 + 메타)**: `worknational`(근무국가 코드), `localCompanyName`(현지 업체명), `recruitNum`(채용인원) + `numOfRows`, `pageNo`, `totalCount`
- **샘플**:
  - `worknational=170` · `CERAGEM INTERNATIONAL (THAILAND) CO., LTD` · `recruitNum=1`
  - `worknational=185` · `하노이 서원인텍` · `recruitNum=20`
  - (표본 100건 국가코드 분포: 110=36, 185=35, 145=10, 155=8, 170=7, 125=2, 105=1, 148=1 — 185 베트남, 170 태국, 155 필리핀, 110 캄보디아, 145 몽골 등으로 업체명상 추정. 공식 코드표는 가이드 문서 확인 필요)
- **부산/외국인**: 지역 파라미터 없음(페이지·건수뿐). 데이터 성격이 **외국인 근로자의 귀국 후 본국 취업** 공고라 부산 공고가 아님. 표본 100건에서 업체명에 부산/BUSAN 0건.
- **동작 특이점**: 응답의 `pageNo`가 요청 값이 아니라 **총 페이지 수처럼** 돌아옴(요청 1, `numOfRows=5` → `pageNo=269`; `numOfRows=100` → `pageNo=14`). 페이지 계산 시 주의.
- **판정**: 부산취업짝꿍 공고 공급원 아님. (기획서의 `한국산업인력공단_채용정보 검색(15134082)`과 다른 API이므로, 그 API는 별도 신청 여부 확인 필요)

### 2) 한국산업인력공단_국가직무능력표준 정보_GW — ❌ 실패
- **엔드포인트**: `GET https://apis.data.go.kr/B490007/ncsInfo/ncsCdInfo`
- **시도 파라미터**: `serviceKey`, `returnType=json`, `pageNo=1`, `numOfRows=5` (JSON·XML·`returnType` 생략·`returnType=JSON`·`type=json` 모두 시도)
- **응답**: HTTP 200이지만 본문이 정상 응답이 아니라 게이트웨이 오류:
  `{"OpenAPI_ServiceResponse":{"cmmMsgHeader":{"errMsg":"HTTP_ERROR","returnAuthMsg":"HTTP 에러","returnReasonCode":"04"}}}`
  (XML 요청 시 같은 내용의 XML. 3회 재시도 모두 동일)
- **추가 확인**: 같은 `ncsInfo` 서비스의 `ncsCompeUnitInfo`, `ncsDutyInfo` 도 동일한 04. `returnType`을 빼면 보통 `code=009`(필수 파라미터)가 나온다는 알려진 동작과 달리 여기서는 04 → 파라미터 검증 전 단계에서 실패.
- **원인 판정(근거 포함)**:
  - **키 미등록(30) 아님**: 같은 키로 같은 기관(`B490007`)의 API 1은 `00` 정상 성공. 반대로 이 계정이 신청하지 않은 API(시도코드 15061217, NCS 기준정보 15128213)는 HTTP 403 + `returnReasonCode=30 SERVICE_KEY_IS_NOT_REGISTERED_ERROR`가 돌아옴.
  - **파라미터 오류 아님**: `returnType` 유무·형식(JSON/XML), `numOfRows` 5/10, 3개 오퍼레이션 모두 같은 04.
  - **엔드포인트 오류 아님**: 2026-12-26 포털 목록 기준 호출 주소 `…/B490007/ncsInfo/ncsCdInfo`이며, 공개 코드(pubjob-mcp)도 같은 주소를 실사용.
  - → 게이트웨이는 통과했고 **한국산업인력공단 NCS 백엔드가 HTTP 오류를 돌려주는 상태**(일시 장애·점검 또는 승인 직후 반영 문제). 포털 고객센터 1566-0025 / 한국산업인력공단 1644-8000에 문의 필요.
- **대안**: 포털에 있는 `한국산업인력공단_NCS 기준정보 조회(15128213, JSON, 7개 오퍼레이션)` 또는 `NCS 관련 정보 서비스(15063879, c.q-net.or.kr)`는 **활용신청 필요**(현재 30). 당장은 NCS 없이 진행 가능.

### 3) 국민연금공단_국민연금 가입 사업장 내역 (V2) — ✅ 성공
- **엔드포인트(목록)**: `GET https://apis.data.go.kr/B552015/NpsBplcInfoInqireServiceV2/getBassInfoSearchV2`
  - 파라미터: `serviceKey`, `pageNo`, `numOfRows`(최대 100), `dataType=json`, `ldongAddrMgplDgCd`(시도), `ldongAddrMgplSgguCd`(시군구 3자리), `ldongAddrMgplSgguEmdCd`(읍면동 3자리), `wkplNm`(사업장명 부분일치), `bzowrRgstNo`(사업자등록번호 **앞 6자리만**)
  - **`wkplNm` 없이 지역코드만으로 호출 가능**(실측 확인)
- **응답**: HTTP 200 / `resultCode=00` NORMAL_CODE
  - 부산(`ldongAddrMgplDgCd=26`): **totalCount 384,201**
  - 부산 해운대구(`ldongAddrMgplSgguCd=350`): 42,790
  - 부산 + `wkplNm=부산`: 37,372
- **필드(목록, 10개)**: `bzowrRgstNo`(예 `605813****`), `dataCrtYm`(예 `202611`), `ldongAddrMgplDgCd`, `ldongAddrMgplSgguCd`, `ldongAddrMgplSgguEmdCd`, `seq`, `wkplJnngStcd`(1 등록 / 2 탈퇴), `wkplNm`, `wkplRoadNmDtlAddr`, `wkplStylDvcd`(1 법인 / 2 개인)
- **상세 오퍼레이션** `getDetailInfoSearchV2?seq=…` (성공): `jnngpCnt`(가입자 수, 샘플 5), `crrmmNtcAmt`(당월 고지금액, 1,423,080), `vldtVlKrnNm`(업종, "산업 생산시설 종합 건설업"), `wkplIntpCd`(451300), `adptDt`(20260320), `scsnDt`(00010101) 추가 → 상세 14개 필드
- **샘플(부산)**: `(주)풍원기공(일용)(주)사랑모아사옥 증축공사 중 기계설비공사` · 부산진구(230) · 법인 · 등록 · 가입자 5명 · 2026-11 자료 / `(주)아산종합건설(일용)[OneAsia Busan Data Center…` · 강서구 · 도로명주소 부산광역시 강서구 미음산단로139번가길
- **한계**: 가입자 3인 이상 법인·10인 이상 개인 사업장만 공개, 가입자 수에 외국인 포함 가능, 사업자번호 앞 6자리만, 자료가 약 1~2개월 지연(2026-12-29 현재 `dataCrtYm=202611`).
- **판정**: 공고 회사 규모 참고용 보조 검증. `wkplNm`(회사명 부분일치) + 지역코드로 매칭.

### 4) 국세청_사업자등록정보 진위확인 및 상태조회 서비스 — ✅ 성공
- **엔드포인트(POST, JSON 본문)**:
  - 상태조회: `POST https://api.odcloud.kr/api/nts-businessman/v1/status?serviceKey=…&returnType=JSON` · 본문 `{"b_no":["1248100998"]}`
  - 진위확인: `POST https://api.odcloud.kr/api/nts-businessman/v1/validate?serviceKey=…&returnType=JSON` · 본문 `{"businesses":[{"b_no":"…","start_dt":"YYYYMMDD","p_nm":"…"}]}`
- **응답**: HTTP 200 / `status_code:"OK"`
  - 실존 공개 법인 예시(삼성전자 사업자번호 1248100998): `b_stt="계속사업자"`, `b_stt_cd="01"`, `tax_type="부가가치세 일반과세자"`, `tax_type_cd="01"`, `end_dt=""`, `utcc_yn="N"`, `rbf_tax_type="해당없음"`, `rbf_tax_type_cd="99"`
  - 없는 번호(1234567890): `tax_type="국세청에 등록되지 않은 사업자등록번호입니다."`, `b_stt=""`
  - 진위확인(가짜 입력): `valid="02"`, `valid_msg="확인할 수 없습니다."`
- **필드**: `request_cnt`, `match_cnt`, `status_code`, `data[]{b_no, b_stt, b_stt_cd, tax_type, tax_type_cd, end_dt, utcc_yn, tax_type_change_dt, invoice_apply_dt, rbf_tax_type, rbf_tax_type_cd}`; 진위확인은 `valid`, `valid_msg`, `request_param`
- **특징**: 목록·건수 API가 아님(조회 전용). 1회 100건·1일 100만 건. 부산/외국인 필터 개념 없음. 30분 주기 반영.
- **판정**: 공고에 적힌 회사명·사업자번호의 실재·휴폐업·과세유형 확인용. (사업자번호는 공고문에서 사람이 확인해야 함 — API에 검색 기능 없음)

### 5) 행정안전부 한국지역정보개발원_채용정보 조회 서비스 — ✅ 성공
- **엔드포인트**: `GET https://apis.data.go.kr/B551982/openApiEmployInfo/openXmlEmployInfo`
- **파라미터**: `serviceKey`, `sidoCd`(필수), `type=xml`. `pageNo`/`numOfRows`는 보내도 **무시**(부산 `numOfRows=5`, `100`, `pageNo=2` 모두 같은 7건 전체 반환). `sidoCd` 없으면 `resultCode=3 NONOTEXISTDATA_ERROR`.
- **부산 코드**: `007002` (서울 `007001`). 별도 시도코드 API(15061217)는 이 키로 미신청(30)이라 직접 조회 못 했으나, `007002` 호출 결과가 부산 기관들로 채워져 확인됨.
- **응답**: HTTP 200 / `<resultCode>0</resultCode>` `<resultMsg>SUCCESS_INFO</resultMsg>`. **`<totalCount>`는 항상 0으로 옴**(건수 미제공). 부산 items = **7건, 전부 STATUS=모집중**. 서울 items = 24건(모집중 22, 모집예정 2).
- **필드(40개)**: `ENT_NAME`, `ENT_TITLE`, `ENT_GB`(지방공사/지방공단 등), `ENT_KIND`, `SIDO_CD`(값이 코드가 아니라 "부산광역시" 문자열), `STATUS`, `EMPYEAR`, `ENT_RECRUIT`(모집분야), `EMPLOY_NUM`, `EMPLOY_GB`, `JOB_TYPE`, `RE_MAN_YN`, `POSITION`, `YEARINCOME`, `OFFICE_HOURS`, `WORK_PLACE`, `DUTY_DETAIL`, `RETIREMENT`, `JUDGE_METHOD`, `LOCAL_YN`, `LOCAL_NAME`, `LOCAL_REASON`, `ENT_LICENSE1~4`, `SPECIAL_ITEM`, `PUB_DATE`, `PUB_END_DATE`, `ACCUSATION`(접수방법), `REFERENCE`(문의처), `EXHIBIT`(제출서류), `JOB_SEEK_ETC`, `FILE_NAME1~3`, `URL`, `ADDRESS`, `NO`, `UPD_DATE`
- **부산 7건(요약)**: 부산도시공사 상임이사(건설이사) · 부산광역시남구시설관리공단 일반직 2건(행정·기술) · (주)벡스코 기간제 2건(전기설비 / 전시회 행정&마케팅) · 부산여성가족과 평생교육진흥원 조리원 · 부산광역시기장군도시관리공단 기간제 재공고
- **특징**: 지방공공기관(공사·공단·출연기관) 한정. `DUTY_DETAIL`·`WORK_PLACE`·`OFFICE_HOURS`가 `null`/`-`인 경우 많음. 비자·외국인 필드 없음(단 `LOCAL_YN=Y` 지역제한 있음). 마감일은 `PUB_END_DATE`(YYYY-MM-DD).
- **판정**: 부산 지방공공기관 공고 7건을 한 번에 주는 보조 공급원. 시연용으로는 바로 쓸 수 있으나 건수가 적고 페이징·건수 미제공.

### 6) 한국관광공사_관광인_채용정보_서비스_GW — ✅ 성공
- **엔드포인트**: `GET https://apis.data.go.kr/B551011/tursmService/syncList`
- **파라미터**: `serviceKey`, `MobileOS=ETC`, `MobileApp=…`, `_type=json`, `pageNo`, `numOfRows`, `regnCd`(지역: 부산 `6`), `signguCd`, `rcritJssfcCd`(직종), `crrDivCd`, `acdmcrCd`, `salStleCd`, `eplmtStleCd`, `minWageAmt`/`maxWageAmt`, `minRegDt`/`maxRegDt`, `showYn`, `arrange` 등
  - `ordtmEmpmnYn`은 **요청 파라미터로 넣으면 오류**: `resultCode=10 INVALID_REQUEST_PARAMETER_ERROR(ordtmEmpmnYn)` → 응답 필드 전용
  - `codeSearch` 경로는 `NO_OPENAPI_SERVICE_ERROR(12)` (이 오퍼레이션에는 코드조회가 없음/다른 경로)
- **응답**: HTTP 200 / `resultCode=0000` OK
  - 전체: `totalCount=706`
  - 부산(`regnCd=6`): **totalCount=24** (만료·숨김 포함)
  - 부산 + `showYn=Y`: **totalCount=1**
- **필드(24개)**: `empmnInfoNo`, `corpoNm`, `corpoLogoFileUrl`, `empmnTtl`, `uprRcritJssfcCd`, `midRcritJssfcCd`, `lwprtRcritJssfcCd`, `wrkpAdres`, `regnCd`, `signguCd`, `salStleCd`, `wageAmt`, `ordtmEmpmnYn`, `rcptDdlnDe`, `crrDivCd`, `crrBgngMths`, `crrEndMths`, `acdmcrCd`, `dspsnEmpmnHopeCd`, `eplmtStleN1Cd`, `eplmtStleN2Cd`, `mdfcnDt`, `regDt`, `showYn`
- **부산 샘플**:
  - (공개) `withtrip_1` · 주식회사 위드트립 · **"[부산]위드트립 외국인 인바운드 상품OTA등록, 기획, 예약관리 등"** · 부산 강서구 공항앞길85번길 25 · 연봉 28,000,000(`salStleCd=JC0601`) · `ordtmEmpmnYn=Y` · `showYn=Y` · `regDt=2026-11-11`
  - (숨김) `booil607_3` · (주)휴넥트 · "아시아나항공사 예약센터 상담사 모집" · 부산 연제구 · 월 2,670,000(`JC0602`) · `showYn=N`
  - (숨김) `busphyatt_1` · 호텔아이파크 파크하얏트부산 · "호텔아이파크 파크하얏트부산 채용" · 해운대구 · `showYn=N`
- **특징**: 응답에 **원문 공고 URL 필드가 없음**(로고 URL만 있음), 직종·학력·고용형태는 코드(`JC…`, `J…`)라 코드표 매핑 필요. `rcptDdlnDe`가 빈 값이면 마감일 미정(상시 추정).
- **판정**: 관광 분야(호텔·여행·항공 예약센터 등)로 유학생·외국어와 잘 맞고 실제 "외국인 인바운드" 공고도 있음. 단 현재 공개 공고는 1건뿐이라 `showYn=Y`로 거르면 거의 비어 보임 → 시연·보조 공급원으로 적합.

### 7) 재정경제부_공공기관 채용정보 조회서비스 — ✅ 성공 (1순위)
- **엔드포인트(목록)**: `GET https://apis.data.go.kr/1051000/recruitment/list` (`resultType=json`)
  - 상세: `GET https://apis.data.go.kr/1051000/recruitment/detail?sn=<recrutPblntSn>` (성공, 같은 1건에 대한 추가 필드)
  - 포털의 "요청주소" 표에는 `detail`만 보이지만 `/list` 오퍼레이션이 실제 동작(200 / `resultCode=200`).
- **파라미터**: `serviceKey`, `resultType=json`, `pageNo`, `numOfRows`(최대 100), `workRgnLst`(근무지역 코드; **부산 `R3014`**), `ongoingYn`(Y/N), `hireTypeLst`(R1000), `recrutSe`(R2000), `ncsCdLst`(R6000), `acbgCondLst`(R7000), `pblntInstCd`
- **응답**: HTTP 200 / `resultCode=200` "성공했습니다."
  - 전체: `totalCount=116,878`
  - **부산(`workRgnLst=R3014`): 9,112**
  - **부산 + `ongoingYn=Y`: 50** (전체 + 진행중: 461)
- **필드(30개)**: `recrutPblntSn`, `pblntInstCd`, `pbadmsStdInstCd`, `instNm`, `ncsCdLst`, `ncsCdNmLst`, `hireTypeLst`, `hireTypeNmLst`, `workRgnLst`, `workRgnNmLst`, `recrutSe`, `recrutSeNm`, `prefCondCn`, `recrutNope`, `pbancBgngYmd`, `pbancEndYmd`, `recrutPbancTtl`, `srcUrl`, `replmprYn`, `aplyQlfcCn`, `disqlfcRsn`, `scrnprcdrMthdExpln`, `prefCn`, `acbgCondLst`, `acbgCondNmLst`, `nonatchRsn`, `ongoingYn`, `decimalDay`, `files`, `steps` (목록에선 `files`/`steps`가 빈 배열, 상세에서 채워짐)
- **부산 샘플(진행중)**:
  - 한국도로교통공단 · "[남부운전면허시험장] 실무계약직(환경관리) 채용 공고" · `workRgnLst=R3014` · 20261229~20270105 · 비정규직 · 신입
  - 부산대학교병원 · "청년인턴(보건직) 공개채용 모집 공고" · `R3014` · 20261224~20270107 · 청년인턴(체험형) · 신입
  - 한국주택금융공사 · "2027년도 계약직(육아휴직대체, 종합금융상담) 채용공고" · `R3010,R3014,R3013,…`(다지역, 부산 포함) · 20261228~20270111 · 비정규직 · 모집 41명
- **특징**: 부산 건수에 **여러 지역에 걸친 공고(workRgnLst에 R3014 포함)가 섞임**. 공공기관(약 370개) 한정. 비자·외국인 지원 가능 여부 필드 없음. `srcUrl` 원문 링크, `pbancEndYmd` 마감일, `recrutSeNm` 경력, `acbgCondNmLst` 학력, `ncsCdNmLst` 직무분야가 잘 구조화되어 있음.
- **판정**: 7종 중 유일하게 ① 부산 필터+진행중 필터가 정확히 먹고 ② 건수가 충분히 크며 ③ 원문 URL·기간·직무·학력·고용형태가 구조화된 **1순위 공고 공급원**.

---

## 2. `backend/data/jobs.example.csv` 컬럼 대조표

`backend/src/jobs.js`의 `COLUMNS`(19개) 기준.

| jobs.csv 컬럼 | 7(재정경제부) | 5(지역정보원) | 6(관광인) | 3(국민연금) | 4(국세청) | 1(귀국지원) |
|---|---|---|---|---|---|---|
| 번호 | `recrutPblntSn` (예 `308405`) | `NO` (예 `82482`) | `empmnInfoNo` (예 `withtrip_1`) | — | — | — |
| 회사 | `instNm` | `ENT_NAME` | `corpoNm` | `wkplNm` | 조회 키(사업자번호) | `localCompanyName` |
| 직무 | `recrutPbancTtl`에서 사람이 정리 | `ENT_TITLE` | `empmnTtl` | — | — | 없음(채용인원만) |
| 직무 분야 | `ncsCdNmLst` → 팀 8분류로 수동 매핑 | `ENT_RECRUIT`(모집분야) → 수동 매핑 | `lwprtRcritJssfcCd` 코드 → 코드표 필요 | — | — | — |
| 업무 내용 | `aplyQlfcCn`·`prefCn` 등 원문 → **2~3줄 요약(복사 금지)** | `DUTY_DETAIL`(대개 `-`)·`JOB_SEEK_ETC` | 없음 | — | — | — |
| 근무 지역 | `workRgnNmLst`(예 "부산" 또는 "서울,부산,…") | `SIDO_CD`(부산광역시)+`ADDRESS` | `wrkpAdres` | 시군구·읍면동 코드/도로명주소 | — | 해외(근무국가 코드) |
| 고용 형태 | `hireTypeNmLst`(정규직/비정규직 등) | `JOB_TYPE`(일반정규직/기간제/일반계약직) | `eplmtStleN1Cd` 코드 | — | — | — |
| 학력 | `acbgCondNmLst` | 없음(공고문 참조) | `acdmcrCd` 코드 | — | — | — |
| 경력 | `recrutSeNm`(신입/경력/신입+경력) | `EMPLOY_GB`(경력/신입+경력) | `crrDivCd` 코드 | — | — | — |
| 한국어 | ❌ 없음(공고문) | ❌ 없음 | ❌ 없음 | — | — | ❌ |
| 필수 언어 / 우대 언어 | ❌ 없음(`prefCondCn`는 우대조건이지 언어 아님) | ❌ 없음 | ❌ 없음 | — | — | ❌ |
| 연봉 | ❌ 없음(공고문) | `YEARINCOME`(예 "3000만원 이상", "null" 있음) | `salStleCd`+`wageAmt`(예 연봉 28,000,000 / 월 2,670,000) | 참고 불가(고지금액은 상한 적용) | — | — |
| 비자 | ❌ 없음 | ❌ 없음 | ❌ 없음 | — | — | ❌ |
| 제출 서류 | `files`(상세) 또는 공고문 | `EXHIBIT`(예 "첨부파일 참조") | ❌ 없음 | — | — | — |
| 마감일 | `pbancEndYmd`(YYYYMMDD) | `PUB_END_DATE`(YYYY-MM-DD) | `rcptDdlnDe`(YYYYMMDD, 빈값=상시 추정) | — | — | — |
| 원문 링크 | `srcUrl` | `URL` | ❌ 없음(별도 URL 규칙 확인 필요) | — | — | — |
| 확인 날짜 | 수집일(2026-12-29) | 수집일 | 수집일 | — | — | — |
| 확인한 사람 | 팀 담당자/시스템 | 팀 담당자/시스템 | 팀 담당자/시스템 | 검증 담당 | 검증 담당 | — |

**공통 공백**: 7종 어디에도 **비자·한국어 수준·필수/우대 언어·외국인 지원 가능 여부** 컬럼이 없음 → 이 4개는 기존 계획대로 **공고 원문을 사람이 확인**해야 함.

---

## 3. 공급원 vs 보조 검증용

| 구분 | API | 이유 |
|---|---|---|
| **공고 공급원(1순위)** | 7 재정경제부 공공기관 채용정보 | 부산 9,112건·진행중 50건, 구조화 필드 30개, 원문 URL·기간·직무·학력·경력·고용형태 제공, 필터 정확 |
| **공고 공급원(보조)** | 5 지방공공기관 채용정보 | 부산 7건(모집중), 지방공사·공단·출연기관. 페이징·totalCount 미제공이나 부산 필터 확실 |
| **공고 공급원(보조)** | 6 관광인 채용정보 | 부산 24건(공개 1건). 관광·호텔·항공 분야라 외국어/유학생 적합. 원문 URL 없음 |
| **보조 검증** | 4 국세청 사업자 상태·진위확인 | 공고 회사의 계속/휴업/폐업·과세유형 확인. 단건 조회(사업자번호 필요) |
| **보조 검증** | 3 국민연금 가입 사업장 | 회사 규모(가입자수)·업종·주소·등록/탈퇴 참고. 부산 법정동 코드 필터 가능. 사업자번호 앞 6자리만 |
| **보조(현재 불가)** | 2 NCS 국가직무능력표준 | 경험을 직무 용어로 연결하는 용도. 현재 백엔드 HTTP 오류(04)로 호출 불가 |
| **공급원 아님** | 1 외국인근로자 귀국지원 현지 채용공고 | 해외 현지(귀국 후) 채용공고. 부산 0건, 지역 필터 없음 |

---

## 4. 다음 추천 (1~2개)

1. **재정경제부 API(7)를 공고 공급원 1순위로 즉시 연결.** `workRgnLst=R3014&ongoingYn=Y&numOfRows=100&resultType=json`으로 부산 진행중 50건을 받아 `jobs.csv` 초안(번호=`moef-<recrutPblntSn>`, 회사·직무·분야·지역·고용형태·학력·경력·마감일·원문 링크)을 자동 생성하고, 비자·한국어·언어·업무내용 요약은 사람이 원문을 보고 채우는 반자동 파이프라인. `ongoingYn=Y`가 50건이라 1페이지(100건)로 전부 들어옴.
2. **NCS(2)는 문의·대체 신청, 나머지는 보조로 한정.** NCS 04 오류는 한국산업인력공단(1644-8000)/포털(1566-0025)에 문의하거나 `NCS 기준정보 조회(15128213)`를 별도 신청. 국세청(4)·국민연금(3)은 공고 회사 검증 모듈로만 쓰고, 관광인(6)은 `showYn=Y`로 거르면 1건뿐이라 시연 보조로만. 귀국지원(1)은 이번 목적과 무관하므로 제외.

---

## 5. 키 노출 확인

- 작업 스크립트(`api-probe/probe.py`, `api-probe/probe2.py`)는 첨부 파일에서 키를 읽어 요청 쿼리에만 사용.
- `api-probe/` 전체 파일과 이 보고서, 결과 JSON, 실행 출력 어디에도 키 원문 없음(스크립트로 문자열 검색해 0건 확인).
- 응답·로그의 `serviceKey=` 부분은 저장 시 `<REDACTED>`로 치환됨.
- `LLM-Academy/llm-03-p2-team05`에는 어떤 파일도 쓰지 않음(읽기 전용 `gh api contents` 조회만).

## 6. 재현 파일

- `api-probe/probe.py` — 1차 실측 스크립트
- `api-probe/probe2.py` — 후속(필터 건수, 상세, NCS 변형)
- `api-probe/results/*.json` — 원본 응답(키 제거)
- `api-probe/docs/` — 조회한 저장소 문서 사본(읽기용)
- `api-probe/jobs.js`, `api-probe/jobClient.ts`, `api-probe/pubjob_main.py` — 참고용 공개 코드 조각
