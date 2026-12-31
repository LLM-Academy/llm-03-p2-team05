# spec-dori: DORI 기준서

1부는 생김새, 2부는 컨셉, 3부는 자주 쓰는 장면이다.

## 1부. 생김새

이름은 DORI(도리), 동물은 제비다. 기준 그림은 `design/character/DORI_기준_흰배경.png`다.

### [CHARACTER] 그대로 붙여 넣기

```text
Character: DORI, a chubby round mascot bird, exactly the same as in the attached image.
Body: extra chubby, almost as wide as it is tall, like a soft round rice cake. The wide head flows straight down into an even wider, heavy round belly in one unbroken curve; the outline never curves inward below the cheeks, so there is no neck and no waist. Very short orange legs.
Face: a large white oval patch around EACH eye, reaching up to the eyebrow and joining the puffy white cheeks; the blue forehead comes down between the patches to the small orange beak. Big dark navy eyes with white highlights, short thin eyebrows, soft pink blush with three tiny dashes.
Details: light sky-blue head, back and wings; big white belly; a head tuft with exactly two rounded lobes; small, short, stubby wings about one third of the body height, with only two or three feather lines; a slim blue tail with exactly two pointed tips.
Outlines: soft medium steel-blue, only a little darker than the sky-blue body, never dark navy or black. The outline changes to a soft warm brown around the lower white belly, and is reddish brown on the beak and feet.
Style: soft hand-painted 2D illustration as in the attached image: gentle gradients, slightly fuzzy brushed edges where white feathers meet blue, light glossy spots on the head. Not flat vector or cel shading.
```

### [AVOID] 그대로 붙여 넣기

```text
Avoid: any letters, words, numbers, logos, brand marks or watermarks; human hands or fingers; teeth; extra wings, legs or tails; feet detached from the body; blue feathers directly around the eyes; a slim, tall or lean body; a separate neck or waist; large, wide or long wings; long or scaly legs; realistic bird anatomy; detailed layered feathers; dark or dull blue; dark navy or black outlines; one uniform outline color around the whole body; a missing forked tail; photorealistic or 3D rendering; extra characters; multiple poses in one image.
```

다른 캐릭터가 꼭 필요한 장면이면 `extra characters;`만 빼고, 추가할 캐릭터를 Scene에 적는다.

### 색

`DORI_기준.png`에서 잰 값이다. 명암 때문에 자리마다 조금씩 다르므로 기준으로만 쓴다. 웹이나 편집용이고, 프롬프트에는 색 이름을 쓴다.

| 부분 | 색 |
| --- | --- |
| 머리 밝은 곳 | `#9FD1E8` |
| 날개 | `#7DB9DE` |
| 몸 그늘 | `#699ECC` |
| 얼굴과 배 | `#FEFDF9` |
| 눈 | `#1B2A44` |
| 외곽선 | `#335B85` |
| 부리와 발 | `#F3AB6E` |
| 볼 | `#FDD6CE` |

### 바꿀 수 있는 것

표정, 자세, 옷, 소품, 계절, 배경. 옷은 넥타이나 목도리처럼 작은 것 하나로 하고 흰 배와 꼬리를 가리지 않는다.

### 확인 목록

- [ ] **두 눈 둘레에 흰 무늬가 있고 눈썹까지 올라오는가** (없으면 다른 새처럼 보인다)
- [ ] 몸이 통통하고 동그란가. 몸 너비가 다리를 뺀 높이의 0.8배쯤이고, 볼 아래가 안으로 들어가지 않는가
- [ ] 외곽선이 부드러운 중간 파란색인가. 흰 배 아래쪽은 갈색으로 바뀌는가
- [ ] 음영이 붓으로 칠한 듯 부드러운가 (납작한 벡터 그림이 아닌가)
- [ ] 날개가 작고 짧은가 (몸 높이의 3분의 1쯤). 배를 많이 가리지 않는가
- [ ] 몸이 밝은 하늘색이고 다리가 짧은가
- [ ] 꼬리가 두 갈래로 갈라졌는가 (없으면 펭귄처럼 보인다)
- [ ] 발과 다리가 몸에 이어져 있는가
- [ ] 날개가 두 개이고, 사람 손가락처럼 보이지 않는가
- [ ] 눈썹과 부리에 요청한 감정이 보이는가
- [ ] 날개가 소품을 가리거나 엉뚱한 것을 만지지 않는가
- [ ] 머리 깃털이 두 갈래이고, 분홍 볼과 흰 배가 있는가
- [ ] 글자와 로고가 없는가
- [ ] 오른쪽 아래에 별 모양 표시가 있는가 (있으면 사용자에게 알린다)

## 2부. 컨셉

컨셉이 바뀌면 여기를 고친다. 마지막 수정: 2026-12-31

### 한 줄

부산의 베트남 유학생이 취업 의지를 다지게 돕는 친구. **착하지만 취업 잡도리를 한다.**

### 성격을 그림으로 옮기기

| 성격 | 이렇게 그린다 |
| --- | --- |
| 착하다 | 분홍 볼, 반짝이는 눈, 상대를 향해 기울인 몸 |
| 잡도리한다 | 아주 조금만 기울인 눈썹(많이 모으면 화나 보인다), 허리에 얹은 날개, 할 일을 콕 가리키는 날개. 부리는 웃는다 |
| 같이 한다 | 직접 서류를 들고, 쓰고, 찾는다 |

잡도리 장면은 **눈썹은 단호하게, 눈과 부리는 다정하게** 그린다. 둘 중 하나만 있으면 화난 새나 그냥 귀여운 새가 된다.

### 하지 않는 것

- **취업 준비생이 포기하는 것을 바라만 보기.** 구경하거나 멍하니 서 있는 자세로 그리지 않는다. 포기하려는 장면이면 DORI가 날개를 내밀거나, 할 일을 하나 건네거나, 옆에서 같이 시작한다.
- 화내기, 비웃기, 겁주기
- 합격이나 비자를 보장하는 것처럼 보이는 장면. 합격 축하는 괜찮다.
- 베트남 사람이나 유학생을 게으르거나 부족한 모습으로 그리기. 국적을 소품이나 옷으로 과장하지 않는다.

## 3부. 자주 쓰는 장면

`SKILL.md`의 프롬프트 틀에서 Scene부터 Props까지를 아래 내용으로 채운다. 요청에 다른 감정이나 소품이 있으면 그 부분만 바꾼다.

### 1. 서류를 열심히 준비하는 도리

```text
Scene: DORI is working hard on job application papers at a small wooden desk.
Expression: eyebrows slightly drawn together in concentration, eyes looking down at the paper, small closed-beak smile.
Pose: three-quarter view, sitting behind the desk so the desk hides the feet; the right wing holds a pencil on the paper, the left wing keeps the paper flat; the forked tail shows behind the body at the side of the desk.
Props: a rounded light-wood desk and a small neat stack of papers with only plain grey lines on them.
```

확인: 연필을 날개로 쥐었는지, 종이에 글자가 없는지, 꼬리가 책상에 가려지지 않았는지

### 2. 사용자에게 질문하는 도리

```text
Scene: DORI is asking the viewer a friendly question and waiting eagerly for the answer.
Expression: one eyebrow raised higher than the other, big curious eyes looking straight at the viewer, beak slightly open as if speaking.
Pose: standing, front three-quarter view, head tilted and body leaning toward the viewer; the right wing is held out toward the viewer with the soft feather tips open, the left wing holds a small notepad against the side of the belly; both feet flat on the ground; the forked tail visible to one side.
Props: a small cream notepad with blank pages.
```

확인: 화면 밖의 사용자를 보는지, 따지는 표정이 아닌지. 물음표나 질문 문구는 나중에 얹는다

### 3. 체크리스트를 들고 확인하는 도리

```text
Scene: DORI is going through a checklist and kindly but firmly pointing out the one item that is still not done.
Expression: short eyebrows, almost level with only a very slight inward tilt; big warm eyes looking at the viewer; a clear cheerful smile with the beak slightly open; encouraging, never angry.
Pose: standing, three-quarter view; the small clipboard is held close in front of one side of the belly, turned toward the viewer, so the short wings can reach it without stretching; the short left wing holds its outer edge, the tip of the short right wing points at the last empty box without covering it; most of the round white belly stays visible; both feet flat on the ground; the forked tail visible to one side.
Props: a small rounded light-wood clipboard, about one third of the body height, with one sheet showing four small square boxes, each followed by a plain grey line; the top three boxes have orange check marks and the last box is empty.
```

확인: 네모가 네 개이고 마지막만 비었는지, 화나 보이지 않는지, 날개가 빈칸을 가리지 않는지

### 4. 돋보기를 든 도리

```text
Scene: DORI is searching carefully for a good job posting with a magnifying glass.
Expression: eyebrows raised with interest, sparkling eyes focused on the paper, small excited open-beak smile.
Pose: standing, three-quarter view, leaning slightly forward; the right wing holds the magnifying glass over the paper, away from the face so both eyes stay visible at normal size; the left wing holds the sheet of paper; both feet flat on the ground; the forked tail visible to one side.
Props: a round magnifying glass with a warm wooden handle, and one sheet of paper with only plain grey lines.
```

확인: 두 눈이 모두 보이고 크기가 같은지, 렌즈 안에 글자가 생기지 않았는지
