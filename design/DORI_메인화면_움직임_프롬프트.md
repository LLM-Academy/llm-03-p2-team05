# 메인 화면용 움직이는 도리 프롬프트

- 작성일: 2026-12-31
- 작성: Claude로 정리
- 상태: 팀 논의용 시안. Flow에서 아직 만들어 보지 않았다.
- 생김새와 피할 것은 `.claude/skills/skill-dori/spec-dori.md` 1부 문장을 그대로 썼다.

## 쓰는 법

1. 새 그림이 필요한 A와 E는 `design/character/DORI_기준_흰배경.png`를 첨부하고 이미지 프롬프트로 먼저 그림을 만든다. Nano Banana Pro, 16:9.
2. 영상을 만들 때 시작 그림과 끝 그림에 같은 그림을 넣고 영상 프롬프트를 붙여 넣는다.
3. 문구는 그림에 넣지 않고 홈페이지에서 얹는다.

## 생동감 있는 버전 (2차, 우선 검토)

시작 그림과 끝 그림을 표시된 대로 넣고 영상 프롬프트를 그대로 붙여 넣는다. Flow에서 아직 만들어 보지 않았다.

### 1. 슝 날아와 쿵 착지

- 재생: 한 번 재생한 뒤 인사 동작 반복
- 문구: "도리 왔어요! 같이 취업해요!"
- 시작 그림: `design/DORI_빈_시작화면.png`
- 끝 그림: `design/character/DORI_기준_흰배경.png`

영상 프롬프트

```text
The frame starts empty. DORI zooms in from the upper left, flapping its short wings very fast, overshoots, skids across the ground on its feet, wobbles on one leg with wide surprised eyes, catches its balance, puffs up proudly, then throws one wing up in a big cheerful wave. Lively cartoon timing with squash and stretch, quick actions and short holds. Same character as the reference image: round chubby body, short wings, white eye patches, forked tail, soft outline. Static camera, no cuts, plain white background, no text, no extra characters. End exactly on the final reference pose.
```

### 2. 화면을 똑똑 두드리기

- 재생: 반복 가능
- 문구: "똑똑! 취업 준비, 혼자 하고 있어요?"
- 시작 그림: `design/character/DORI_기준_흰배경.png`
- 끝 그림: `design/character/DORI_기준_흰배경.png`

영상 프롬프트

```text
DORI scurries toward the viewer with tiny quick steps until its round face fills most of the frame, squishes one cheek softly against the screen as if it were glass, peeks left and right with big curious eyes, knocks twice with a wing tip, giggles, then hops backward to its starting spot and waves. Lively cartoon timing with squash and stretch, quick actions and short holds. Same character as the reference image: round chubby body, short wings, white eye patches, forked tail, soft outline. Static camera, no cuts, plain white background, no text, no extra characters. End in the exact starting pose.
```

### 3. 서류 소동

- 재생: 한 번 재생
- 문구: "복잡한 서류, 도리랑 끝내요!"
- 시작 그림: `design/character/DORI (12).png`
- 끝 그림: `design/character/DORI (10).png`

영상 프롬프트

```text
DORI hurries with a wobbling stack of papers, trips, and the papers burst into the air. It gasps, then leaps and spins, catching the sheets one after another, lands on both feet with a bounce and proudly raises one finished sheet while small confetti pops. The papers show only plain grey lines. Lively cartoon timing with squash and stretch, quick actions and short holds. Same character as the reference image: round chubby body, short wings, white eye patches, forked tail, soft outline. Static camera, no cuts, plain white background, no text, no extra characters. End exactly on the final reference pose.
```

### 4. 신나는 응원 춤

- 재생: 반복하기 가장 쉬움
- 문구: "오늘도 한 걸음, 가 보자고요!"
- 시작 그림: `design/character/DORI (10).png`
- 끝 그림: `design/character/DORI (10).png`

영상 프롬프트

```text
DORI does a joyful cheering dance: two quick side-to-side hops, a full spin with the tail swishing, a big jump with both short wings up, a bouncy landing where the round belly jiggles, then a wink. Small confetti pops on the jump. Lively cartoon timing with squash and stretch, quick actions and short holds. Same character as the reference image: round chubby body, short wings, white eye patches, forked tail, soft outline. Static camera, no cuts, plain white background, no text, no extra characters. End in the exact starting pose.
```

### 5. 같이 달려요

- 재생: 반복 가능, 새 그림 필요
- 문구: "마감까지 같이 달려요!"
- 시작 그림: 새로 만들기 (아래 이미지 프롬프트)
- 끝 그림: 시작 그림과 같은 그림

이미지 프롬프트 (`design/character/DORI_기준_흰배경.png` 첨부, Nano Banana Pro, 1:1)

```text
The attached image is the exact character design. Redraw this SAME character with identical face markings, head and body shape, proportions, colors and line style. Change only the pose, expression and props described below. Draw ONE single illustration, not a character sheet and not multiple poses.

Character: DORI, a chubby round mascot bird, exactly the same as in the attached image.
Body: extra chubby, almost as wide as it is tall, like a soft round rice cake. The wide head flows straight down into an even wider, heavy round belly in one unbroken curve; the outline never curves inward below the cheeks, so there is no neck and no waist. Very short orange legs.
Face: a large white oval patch around EACH eye, reaching up to the eyebrow and joining the puffy white cheeks; the blue forehead comes down between the patches to the small orange beak. Big dark navy eyes with white highlights, short thin eyebrows, soft pink blush with three tiny dashes.
Details: light sky-blue head, back and wings; big white belly; a head tuft with exactly two rounded lobes; small, short, stubby wings about one third of the body height, with only two or three feather lines; a slim blue tail with exactly two pointed tips.
Outlines: soft medium steel-blue, only a little darker than the sky-blue body, never dark navy or black. The outline changes to a soft warm brown around the lower white belly, and is reddish brown on the beak and feet.
Style: soft hand-painted 2D illustration as in the attached image: gentle gradients, slightly fuzzy brushed edges where white feathers meet blue, light glossy spots on the head. Not flat vector or cel shading.

Scene: DORI is running at full speed and looking back to call the viewer to run along.
Expression: eyebrows raised high, wide sparkling eyes looking at the viewer, big open-beak smile.
Pose: body in three-quarter view facing right and tilted forward, head turned to the viewer; the near wing is raised in a beckoning gesture, the other wing swings back; one short foot touches the ground and the other is lifted behind, both clearly attached to the body; the forked tail streams out behind.
Props: one small round orange shoulder bag, about one third of the body height, bouncing behind the body without covering the belly or the tail.

Plain pure white background, with only a small soft shadow under the character. Aspect ratio 1:1.

Avoid: any letters, words, numbers, logos, brand marks or watermarks; human hands or fingers; teeth; extra wings, legs or tails; feet detached from the body; blue feathers directly around the eyes; a slim, tall or lean body; a separate neck or waist; large, wide or long wings; long or scaly legs; realistic bird anatomy; detailed layered feathers; dark or dull blue; dark navy or black outlines; one uniform outline color around the whole body; a missing forked tail; photorealistic or 3D rendering; extra characters; multiple poses in one image.
```

영상 프롬프트

```text
DORI runs in place at full speed on its tiny legs, body bouncing up and down, bag flapping behind it, small dust puffs at its feet. It looks back at the viewer, beckons excitedly with one short wing, almost trips, recovers and keeps running with a big grin. Lively cartoon timing with squash and stretch, quick actions and short holds. Same character as the reference image: round chubby body, short wings, white eye patches, forked tail, soft outline. Static camera, no cuts, plain white background, no text, no extra characters. End in the exact starting pose.
```

# 차분한 버전 (1차)

## A. 옆자리를 톡톡 치는 도리

- 느낌: 같이 있어 주는 친구
- 함께 쓸 문구: "여기 앉아요. 같이 해 봐요."
- 시작 그림: 새로 만들기 (아래 이미지 프롬프트)

### 이미지 프롬프트

```text
The attached image is the exact character design. Redraw this SAME character with identical face markings, head and body shape, proportions, colors and line style. Change only the pose, expression and props described below. Draw ONE single illustration, not a character sheet and not multiple poses.

Character: DORI, a chubby round mascot bird, exactly the same as in the attached image.
Body: extra chubby, almost as wide as it is tall, like a soft round rice cake. The wide head flows straight down into an even wider, heavy round belly in one unbroken curve; the outline never curves inward below the cheeks, so there is no neck and no waist. Very short orange legs.
Face: a large white oval patch around EACH eye, reaching up to the eyebrow and joining the puffy white cheeks; the blue forehead comes down between the patches to the small orange beak. Big dark navy eyes with white highlights, short thin eyebrows, soft pink blush with three tiny dashes.
Details: light sky-blue head, back and wings; big white belly; a head tuft with exactly two rounded lobes; small, short, stubby wings about one third of the body height, with only two or three feather lines; a slim blue tail with exactly two pointed tips.
Outlines: soft medium steel-blue, only a little darker than the sky-blue body, never dark navy or black. The outline changes to a soft warm brown around the lower white belly, and is reddish brown on the beak and feet.
Style: soft hand-painted 2D illustration as in the attached image: gentle gradients, slightly fuzzy brushed edges where white feathers meet blue, light glossy spots on the head. Not flat vector or cel shading.

Scene: DORI is standing beside a small empty stool, inviting the viewer to come and sit next to it.
Expression: eyebrows softly raised, big warm eyes looking straight at the viewer, cheerful open-beak smile.
Pose: standing, front three-quarter view, body leaning slightly toward the stool; the short wing nearest the stool is lowered with its tip just above the empty seat, the other wing rests against the side of the belly; both feet flat on the ground; the forked tail visible on the side away from the stool.
Props: one small round light-wood stool with an empty seat, a little under half of the body height, standing close to the body on its left side in the picture.

Simple pale cream background with a thin, soft, pale blue strip of sea and one tiny, faint suspension bridge far away on the horizon. DORI and the stool are on the right third; the left side stays empty for text to be added later. Aspect ratio 16:9.

Avoid: any letters, words, numbers, logos, brand marks or watermarks; human hands or fingers; teeth; extra wings, legs or tails; feet detached from the body; blue feathers directly around the eyes; a slim, tall or lean body; a separate neck or waist; large, wide or long wings; long or scaly legs; realistic bird anatomy; detailed layered feathers; dark or dull blue; dark navy or black outlines; one uniform outline color around the whole body; a missing forked tail; photorealistic or 3D rendering; extra characters; multiple poses in one image.
```

### 영상 프롬프트

```text
DORI looks at the viewer, gently pats the empty stool twice with the tip of its short wing, blinks once and tilts its head with a warm smile, as if saying "sit here with me". Its body bobs softly as it breathes. Keep the character exactly as in the reference image: same face markings, round chubby body, short wings, forked tail, colors and soft outline. Static camera, no zoom, no cuts. The background does not change. No text, no new objects, no extra characters. End in the exact starting pose.
```

## B. 쏙 올라와 인사하는 도리

- 느낌: 반갑게 맞아 주는 친구
- 함께 쓸 문구: "안녕하세요! 저는 도리예요."
- 시작 그림: `design/character/DORI_기준_흰배경.png`

- 쏙 올라오는 움직임은 영상이 아니라 홈페이지에서 CSS로 넣는다. 영상은 인사만 맡는다.

### 영상 프롬프트

```text
DORI waves its raised short wing twice, blinks once, and its body bobs softly as it breathes. Calm and friendly, not hyperactive. Keep the character exactly as in the reference image: same face markings, round chubby body, short wings, forked tail, colors and soft outline. Static camera, no zoom, no cuts. The background does not change. No text, no new objects, no extra characters. End in the exact starting pose.
```

## C. 이야기를 들어 주는 도리

- 느낌: 내 말을 들어 주는 친구
- 함께 쓸 문구: "해 본 일을 한 가지만 말해 주세요."
- 시작 그림: `design/character/DORI (3).png`

### 영상 프롬프트

```text
DORI listens to the viewer. It nods slowly twice, blinks, writes one short stroke on the notepad with the pencil, then looks back up at the viewer with a small encouraging smile. The notepad keeps only its plain lines; no letters appear on it. Keep the character exactly as in the reference image: same face markings, round chubby body, short wings, forked tail, colors and soft outline. Static camera, no zoom, no cuts. The background does not change. No text, no new objects, no extra characters. End in the exact starting pose.
```

## D. 연필을 건네는 도리

- 느낌: 시작을 도와주는 친구
- 함께 쓸 문구: "첫 줄은 같이 써요."
- 시작 그림: `design/character/DORI (1).png`

### 영상 프롬프트

```text
DORI leans a little toward the viewer and holds the pencil out a short distance, as if offering it. It blinks once, gives a small encouraging nod, then brings the pencil back. The pencil and notepad keep the same size and shape. Keep the character exactly as in the reference image: same face markings, round chubby body, short wings, forked tail, colors and soft outline. Static camera, no zoom, no cuts. The background does not change. No text, no new objects, no extra characters. End in the exact starting pose.
```

## E. 돌아보며 손짓하는 도리

- 느낌: 함께 가는 친구
- 함께 쓸 문구: "혼자 가지 마요. 같이 가요!"
- 시작 그림: 새로 만들기 (아래 이미지 프롬프트)

### 이미지 프롬프트

```text
The attached image is the exact character design. Redraw this SAME character with identical face markings, head and body shape, proportions, colors and line style. Change only the pose, expression and props described below. Draw ONE single illustration, not a character sheet and not multiple poses.

Character: DORI, a chubby round mascot bird, exactly the same as in the attached image.
Body: extra chubby, almost as wide as it is tall, like a soft round rice cake. The wide head flows straight down into an even wider, heavy round belly in one unbroken curve; the outline never curves inward below the cheeks, so there is no neck and no waist. Very short orange legs.
Face: a large white oval patch around EACH eye, reaching up to the eyebrow and joining the puffy white cheeks; the blue forehead comes down between the patches to the small orange beak. Big dark navy eyes with white highlights, short thin eyebrows, soft pink blush with three tiny dashes.
Details: light sky-blue head, back and wings; big white belly; a head tuft with exactly two rounded lobes; small, short, stubby wings about one third of the body height, with only two or three feather lines; a slim blue tail with exactly two pointed tips.
Outlines: soft medium steel-blue, only a little darker than the sky-blue body, never dark navy or black. The outline changes to a soft warm brown around the lower white belly, and is reddish brown on the beak and feet.
Style: soft hand-painted 2D illustration as in the attached image: gentle gradients, slightly fuzzy brushed edges where white feathers meet blue, light glossy spots on the head. Not flat vector or cel shading.

Scene: DORI is walking along a seaside path and has turned its head back to invite the viewer to come along.
Expression: eyebrows raised, bright eyes looking back at the viewer, cheerful open-beak smile.
Pose: body in three-quarter view facing right, head turned back toward the viewer; the wing nearest the viewer is raised a little with the soft feather tips curled in a beckoning gesture, the other wing holds the strap of a small bag against the body; one short foot slightly ahead of the other, both feet touching the ground; the forked tail visible at the back.
Props: one small round orange shoulder bag, about one third of the body height, not covering the white belly or the tail.

Simple pale cream background with a light, plain path and a thin, soft, pale blue strip of sea. DORI is on the right third; the left side stays empty for text to be added later. Aspect ratio 16:9.

Avoid: any letters, words, numbers, logos, brand marks or watermarks; human hands or fingers; teeth; extra wings, legs or tails; feet detached from the body; blue feathers directly around the eyes; a slim, tall or lean body; a separate neck or waist; large, wide or long wings; long or scaly legs; realistic bird anatomy; detailed layered feathers; dark or dull blue; dark navy or black outlines; one uniform outline color around the whole body; a missing forked tail; photorealistic or 3D rendering; extra characters; multiple poses in one image.
```

### 영상 프롬프트

```text
DORI stays in the same spot on the path. It beckons twice with its raised short wing, blinks once, and gives a tiny happy bounce, as if saying "let us go together". The bag strap stays in place. Keep the character exactly as in the reference image: same face markings, round chubby body, short wings, forked tail, colors and soft outline. Static camera, no zoom, no cuts. The background does not change. No text, no new objects, no extra characters. End in the exact starting pose.
```

## 확인할 것

- [ ] 두 눈 둘레에 흰 무늬가 있고 눈썹까지 올라오는가
- [ ] 움직이는 동안 몸이 홀쭉해지거나 날개가 길어지지 않는가
- [ ] 날개가 사람 손처럼 바뀌지 않는가
- [ ] 꼬리가 두 갈래로 남아 있는가
- [ ] 처음과 끝 자세가 이어지는가
- [ ] 글자나 별 모양 표시가 생기지 않았는가
