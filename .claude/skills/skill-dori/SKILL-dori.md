---
name: skill-dori
description: Use when 팀원이 OhMyJob 캐릭터 DORI(도리, 제비) 그림을 원하거나, 도리가 나오는 배너·웹툰 컷·스티커용 Google Flow 프롬프트가 필요하거나, 만든 도리 그림이 원래 캐릭터와 다르게 나와 고치고 싶을 때
---

# DORI 이미지 프롬프트

짧은 요청을 Google Flow에 붙여 넣을 프롬프트로 바꾼다. 이미지는 사용자가 Flow에서 만든다. 직접 생성했다고 말하지 않는다.

## 순서

1. `spec-dori.md`를 읽는다. 1부는 생김새, 2부는 컨셉, 3부는 자주 쓰는 장면이다.
2. 요청에서 장면, 감정, 쓰임새를 찾는다. 빠진 것은 아래 기본값으로 채우고 한 줄로 알린다. 무슨 장면인지 알 수 없을 때만 한 가지를 묻는다.
3. 프롬프트 틀을 채워 출력 형식대로 답한다.
4. 사용자가 결과 그림을 보여 주면 "결과 고치기"를 따른다.

## 기본값

| 쓰임새 | 비율 | `[BACKGROUND]`에 넣을 문장 |
| --- | --- | --- |
| 말하지 않음, 웹툰 컷 | 1:1 | `Plain pure white background, with only a small soft shadow under the character.` |
| 스티커, 아이콘, 배경을 지울 그림 | 1:1 | `Plain pure white background, no shadow, no scenery. The whole character fits inside the frame with even margins.` |
| 웹 배너 | 16:9 | `Simple pale cream background. DORI is on the right third; the left side stays empty for text to be added later.` |
| 모바일, 스토리 | 9:16 | `Simple pale cream background. DORI is in the lower half; the upper part stays empty for text to be added later.` |

모델은 Nano Banana Pro를 권한다. Flow 화면에 그 이름이나 비율이 없으면 사용자에게 보이는 선택지를 물어보고 맞춘다.

## 프롬프트 틀

`[CHARACTER]`와 `[AVOID]`는 `spec-dori.md` 1부의 영어 문장을 **한 글자도 바꾸지 않고** 넣는다. 나머지는 영어로 새로 쓴다.

```text
The attached image is the exact character design. Redraw this SAME character with identical face markings, head and body shape, proportions, colors and line style. Change only the pose, expression and props described below. Draw ONE single illustration, not a character sheet and not multiple poses.

[CHARACTER]

Scene: [무엇을 하는 중인지 한 문장. 소품은 2개 이하]
Expression: [눈썹, 눈, 부리 모양으로 적기]
Pose: [몸 방향, 왼쪽과 오른쪽 날개가 각각 하는 일, 발, 꼬리]
Props: [따뜻한 색, 둥근 모양, 글자 없는 소품]

[BACKGROUND] Aspect ratio [비율].

[AVOID]
```

지킬 것:

- **감정은 모양으로 적는다.** `nervous`만 쓰면 평온한 얼굴이 나온다. `inner ends of the eyebrows raised, small sweat drop`처럼 쓴다.
- **두 날개의 할 일을 모두 적는다.** 비워 두면 날개가 소품을 가리거나 엉뚱한 것을 만진다.
- **생김새 설명을 장면 쪽에 덧붙이지 않는다.** 글이 길고 자세할수록 첨부 그림보다 글을 따라 새로 그리기 쉽다(추정). 생김새는 `spec-dori.md` 1부에서만 고친다.
- **소품은 작게, 몸 가까이에 둔다.** 크거나 멀리 있으면 닿으려고 날개가 길고 커진다. 소품 크기는 몸 높이의 3분의 1쯤으로 적는다.
- **앉은 자세는 피하고 서 있는 자세를 먼저 쓴다.** 시험 그림 두 장 모두 앉은 자세에서 발목이 끊겼다. 앉아야 하면 책상 뒤에 앉혀 발을 가리거나, Pose에 `short orange legs clearly attached to the underside of the body`를 넣는다.
- **글자는 그리지 않는다.** 서류는 회색 줄, 체크리스트는 네모와 체크 표시로 그린다. 문구와 말풍선은 웹이나 디자인 도구에서 얹는다. 글자를 요청받으면 얹을 자리를 비우고 이유를 알린다.

## 출력 형식

````markdown
**첨부할 이미지:** `design/character/DORI_기준_흰배경.png` (프롬프트만 넣으면 다른 새가 나오니 꼭 첨부)
**Flow 설정:** Nano Banana Pro, [비율]

```text
[완성된 영어 프롬프트]
```

**장면:** [한국어 한두 문장. 기본값으로 채운 것도 여기에]

**확인할 것**
- [ ] [spec-dori.md 1부의 확인 목록에서 이 장면에 중요한 것 3~5개]
````

프롬프트는 한 번에 하나만 준다. 여러 장면을 요청받으면 장면마다 따로 준다. 대괄호 자리를 남기지 않는다.

시트는 필요할 때만 더 첨부하게 한다. 뒷모습이나 옆모습은 `design/character/DORI (13).png`, 회사나 취업 자세는 `design/character/DORI (14).png`다. 시트를 더하면 여러 자세가 한 장에 나올 수 있다고 알린다. 첨부할 파일이 저장소에 없으면 그 사실을 말한다.

## 결과 고치기

외곽선이나 음영처럼 색만 다르면 고치는 프롬프트로, 몸이 홀쭉하면 새로 만드는 것을 먼저 권한다.

1. 결과 그림을 `design/character/DORI_기준_흰배경.png`와 함께 직접 보고 `spec-dori.md` 1부의 확인 목록과 비교한다.
2. 문제를 한국어로 짧게 적는다. 문제가 없으면 없다고 말한다.
3. 작은 문제는 결과 그림을 Flow에 첨부해 고치는 프롬프트를 준다.

```text
Edit the attached image. Change only this: [고칠 것 한두 개를 모양으로 설명]. Keep everything else exactly the same: the character's design, pose, props, colors, line style, framing and background.
```

4. 몸 색이나 비율처럼 캐릭터 자체가 다르거나 고칠 것이 세 개 이상이면, 고치지 말고 원래 프롬프트를 보강해 새로 만들게 한다.
