/* 도리를 움직이게 하는 곳. 그림 한 장(400×400)을 화면에서 움직여 몸짓과 눈 깜빡임을 만든다.
   그림을 여러 장 받지 않으므로 용량이 늘지 않는다. WebGL2를 못 쓰면 false를 돌려주고, 화면은 멈춘 그림을 그대로 보여 준다.

   자연스럽게 보이게 지키는 것
   - 몸은 휘지 않는다. 발을 축으로 통째로 기울고, 머리는 목을 축으로 통째로 갸웃한다
   - 팔만 따로 움직이지 않는다. 몸이 먼저 기울고 머리와 팔이 조금 늦게 따라간다
   - 날개는 위로만 흔든다. 아래로 돌리면 옆에 붙은 얼굴 선이 딸려 와 뾰족하게 늘어난다
   - 쉬지 않고 흔들지 않는다. 몸짓을 한 번 하고 몇 초 가만히 있는다. 쉴 때는 숨만 쉰다

   자세마다 적는 값(단위는 그림의 픽셀, y는 아래로 갈수록 커진다)
   floor  발이나 책상처럼 움직이지 않는 높이
   neck   머리가 갸웃하는 축 [x, y]
   eyes   [가운데 x, y, 감는 범위 가로, 세로] 최대 2개. 눈을 감고 있는 자세는 비운다
   parts  [가운데 x, y, 범위 가로, 세로, 회전축 x, y, 통째로 도는 안쪽 비율] 최대 3개. 날개, 꼬리, 연필 쥔 손
   act    t초일 때의 몸짓. lean 몸 기울기, head 갸웃, turn parts마다의 각도(모두 도, +는 시계 방향), hop 위로 뜨는 높이 */
const L = [176, 147, 22, 28], R = [256.5, 141, 17, 28], NECK = [200, 205], TAIL = [40, 316, 62, 44, 104, 292, .5];
const ease = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x)), wave = (t, hz) => Math.sin(t * hz * Math.PI * 2);
/* every초마다 at초에 시작해 len초 동안 1이 되었다가 0으로 돌아온다. soft는 오르내리는 데 걸리는 시간 */
const pose = (t, every, at, len, soft = .4) => { const u = (((t - at) % every) + every) % every; return t < at ? 0 : Math.min(ease(u / soft), ease((len - u) / soft)); };
/* 몸짓이 시작된 뒤 지난 시간. 흔드는 동작을 늘 같은 자리에서 시작하게 한다 */
const since = (t, every, at) => (((t - at) % every) + every) % every;
const tail = (t, every, at) => 5 * pose(t, every, at, .9, .25) * wave(since(t, every, at), 2.2);

export const RIG = {
  /* 손을 세 번 흔들고 쉰다 */
  hi: { floor: 340, neck: NECK, eyes: [L, R], parts: [[338, 186, 48, 78, 300, 228, .72], TAIL],
    act: t => ({ lean: -1.6 * pose(t, 5, .4, 2.3), head: 4 * pose(t, 5, .5, 2.3), turn: [pose(t, 5, .45, 2.1, .3) * (-5.5 + 6.5 * wave(since(t, 5, .45), 1.45)), tail(t, 5, 3.4)] }) },
  /* 고개를 갸웃하며 연필을 살짝 든다 */
  ask: { floor: 340, neck: NECK, eyes: [L, R], parts: [[72, 212, 58, 74, 112, 250, .7], TAIL],
    act: t => ({ lean: 1.3 * pose(t, 6, .5, 2.6, .6), head: 5 * pose(t, 6, .6, 2.6, .5), turn: [8 * pose(t, 6, .7, 2.4, .45), tail(t, 6, 4.2)] }) },
  /* 끄덕이며 잠깐씩 적는다 */
  note: { floor: 340, neck: NECK, eyes: [L, R], parts: [[205, 226, 62, 44, 130, 246, .4], [52, 312, 50, 36, 100, 290, .5]],
    act: t => ({ lean: 1 * pose(t, 5, .4, 2.6, .6), head: 3.5 * pose(t, 5, .5, 2.6, .5), turn: [2.2 * pose(t, 5, .8, 1.9, .3) * wave(since(t, 5, .8), 2.4), tail(t, 5, 3.7)] }) },
  write: { floor: 286, neck: [215, 218], eyes: [[176.5, 161, 22, 28], [257, 161, 17, 28]], parts: [[186, 256, 56, 46, 120, 272, .4], [38, 250, 44, 44, 84, 284, .5]],
    act: t => ({ lean: -1 * pose(t, 5.5, .4, 3.2, .6), head: -4 * pose(t, 5.5, .5, 3.2, .6), turn: [2.2 * pose(t, 5.5, .8, 2.4, .3) * wave(since(t, 5.5, .8), 2.4), tail(t, 5.5, 4.3)] }) },
  /* 목록을 두 번 톡톡 짚는다 */
  check: { floor: 340, neck: NECK, eyes: [L, R], parts: [[222, 250, 54, 38, 140, 236, .4], TAIL],
    act: t => ({ lean: 1.4 * pose(t, 5, .4, 2.2, .5), head: 3.5 * pose(t, 5, .5, 2.2, .45), turn: [3 * (pose(t, 5, .9, .4, .2) + pose(t, 5, 1.4, .4, .2)), tail(t, 5, 3.5)] }) },
  /* 돋보기를 댄 채 왼쪽, 오른쪽을 차례로 살핀다. 돋보기 속 눈이 어긋나지 않게 머리만 따로 돌리지 않는다 */
  find: { floor: 340, neck: NECK, eyes: [[242.5, 148, 21, 30]], parts: [[84, 312, 42, 34, 110, 292, .5]],
    act: t => ({ lean: 2.6 * pose(t, 6.5, .4, 2, .7) - 2.6 * pose(t, 6.5, 2.9, 2, .7), turn: [tail(t, 6.5, 5.3)] }) },
  /* 고개를 갸웃하고 손을 한 번 들어 보인다 */
  hmm: { floor: 340, neck: NECK, eyes: [L, R], parts: [[72, 222, 62, 64, 118, 246, .7], TAIL],
    act: t => ({ lean: -1.2 * pose(t, 6, .4, 3, .6), head: -5.5 * pose(t, 6, .5, 3, .6), turn: [9 * pose(t, 6, .8, 2.4, .5), tail(t, 6, 4.4)] }) },
  /* 두 번 폴짝 뛰고 쉰다. 뜰 때 날개를 편다 */
  yay: { floor: 340, neck: NECK, eyes: [], parts: [[62, 166, 80, 100, 112, 224, .7], [338, 190, 48, 80, 300, 236, .7], TAIL],
    act: t => { const u = since(t, 3.6, .3), up = t > .3 && u < 1.3 ? Math.abs(Math.sin(u / .65 * Math.PI)) : 0; return { hop: 13 * up, head: 2.5 * pose(t, 3.6, .3, 1.5, .4), turn: [3.5 * up, -9 * up, 4 * up] }; } }
};

const VERT = '#version 300 es\nin vec2 a;out vec2 v;void main(){v=vec2(a.x,-a.y)*.5+.5;gl_Position=vec4(a,0,1);}';
const FRAG = `#version 300 es
precision highp float;
in vec2 v;out vec4 o;
uniform sampler2D pic;
uniform float flr,breath,lean,tilt,hop,lid;
uniform vec2 neck;
uniform vec4 eye[2],area[3],turn[3];
vec2 spin(vec2 p,vec2 at,float a){float c=cos(a),s=sin(a);vec2 d=p-at;return at+vec2(c*d.x+s*d.y,c*d.y-s*d.x);}
void main(){
  vec2 p=v*400.;
  float lash=0.;
  p.y+=hop;
  /* 몸: 발을 축으로 통째로 기운다. 발 바로 위에서만 움직임을 줄여 발은 땅에 붙어 있다 */
  float h=(flr-p.y)/flr;
  p=mix(p,spin(p,vec2(200.,flr),lean),smoothstep(0.,.12,h));
  h=max(0.,flr-p.y)/flr;
  p.y+=h*flr*breath/(1.+breath);
  p.x=200.+(p.x-200.)/(1.+breath*.6*smoothstep(0.,.3,h)*(1.-smoothstep(.4,.6,h)));
  /* 머리: 목을 축으로 통째로 갸웃한다. 머리 옆의 날개와 물건은 따라 돌지 않는다 */
  p=mix(p,spin(p,neck,tilt),smoothstep(-30.,34.,neck.y-p.y)*(1.-smoothstep(104.,132.,abs(p.x-neck.x))));
  for(int i=0;i<3;i++){
    if(area[i].z<=0.)continue;
    p=spin(p,turn[i].xy,turn[i].z*(1.-smoothstep(turn[i].w,1.,length((p-area[i].xy)/area[i].zw))));
  }
  for(int i=0;i<2;i++){
    if(eye[i].z<=0.)continue;
    vec2 d=(p-eye[i].xy)/eye[i].zw;float a=abs(d.y);
    if(abs(d.x)>=1.||a>=1.)continue;
    /* 다 감았을 때는 가늘게 눌린 눈 위에 속눈썹 선을 또렷하게 그린다 */
    float x=(p.x-eye[i].x)/(eye[i].z*.68),y=p.y-eye[i].y-3.*(1.-x*x);
    lash=max(lash,smoothstep(.75,1.,lid)*(1.-smoothstep(.9,1.05,abs(x)))*(1.-smoothstep(1.3,2.6,abs(y))));
    float k=mix(mix(1.,.1,lid),1.,smoothstep(.8,1.,abs(d.x))),n=.66,e=k*n;
    a=a<e?a/k:n+(a-e)/(1.-e)*(1.-n);
    p.y=eye[i].y+sign(d.y)*a*eye[i].w;
  }
  o=texture(pic,p/400.);
  o.rgb=mix(o.rgb,vec3(.12,.16,.27),lash);
}`;

/* 그리는 판은 하나만 만들어 모든 도리가 함께 쓴다(브라우저가 허용하는 WebGL 수가 적다) */
let gl, at, off = false;
const pics = new Map();
function ready() {
  if (gl || off) return gl;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 400;
    const g = c.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!g) throw 0;
    const p = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]]) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw 0;
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    at = n => g.getUniformLocation(p, n);
    c.addEventListener('webglcontextlost', () => { gl = null; off = true; pics.clear(); });
    gl = g;
  } catch { off = true; }
  return gl;
}
function texture(img) {
  if (pics.has(img.src)) return pics.get(img.src);
  const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
  pics.set(img.src, x); return x;
}

/* t초일 때의 값. 쉬는 동안에도 멈춘 그림처럼 보이지 않게 아주 작게 숨쉬고 흔들린다. lid는 0(뜸)~1(감음) */
export function moveAt(rig, t, lid = 0) {
  const { lean = 0, head = 0, hop = 0, turn = [] } = rig.act(t), rad = Math.PI / 180, pad = (a, n, m) => [...a, ...Array(n - a.length).fill(Array(m).fill(0))].flat();
  return {
    breath: .007 * wave(t, .3), lean: (lean + .35 * wave(t, .11)) * rad, tilt: (head + .5 * wave(t - .6, .11)) * rad, hop, lid, neck: rig.neck,
    eye: pad(rig.eyes, 2, 4), area: pad(rig.parts.map(p => p.slice(0, 4)), 3, 4),
    turn: pad(rig.parts.map((p, i) => [p[4], p[5], (turn[i] || 0) * rad, p[6]]), 3, 4)
  };
}
export function draw(to, img, rig, t, lid) {
  if (!img.naturalWidth || !ready() || gl.isContextLost()) return false;
  const m = moveAt(rig, t, lid), n = to.width;
  if (gl.canvas.width !== n) gl.canvas.width = gl.canvas.height = n;
  gl.viewport(0, 0, n, n); gl.bindTexture(gl.TEXTURE_2D, texture(img));
  gl.uniform1f(at('flr'), rig.floor); for (const k of ['breath', 'lean', 'tilt', 'hop', 'lid']) gl.uniform1f(at(k), m[k]);
  gl.uniform2fv(at('neck'), m.neck);
  for (const k of ['eye', 'area', 'turn']) gl.uniform4fv(at(k), m[k]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  to.getContext('2d').drawImage(gl.canvas, 0, 0);
  return true;
}
/* 눈 깜빡임: 2.2~5초마다 0.18초 동안 감았다 뜬다. 가끔 두 번 잇달아 깜빡인다 */
export function blinker(rand = Math.random) {
  let next = 1.2;
  return t => {
    if (t > next + .18) next = t + (rand() < .2 ? .12 : 2.2 + rand() * 2.8);
    return t < next ? 0 : Math.sin(Math.min(1, (t - next) / .18) * Math.PI);
  };
}
