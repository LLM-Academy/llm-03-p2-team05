/* 도리를 계속 움직이게 하는 곳. 그림 한 장(400×400)을 화면에서 조금씩 휘어 숨쉬기, 고갯짓, 날갯짓, 눈 깜빡임을 만든다.
   그림을 여러 장 받지 않으므로 용량이 늘지 않는다. WebGL2를 못 쓰면 false를 돌려주고, 화면은 멈춘 그림을 그대로 보여 준다.

   자세마다 적는 값(단위는 그림의 픽셀, y는 아래로 갈수록 커진다)
   floor  발이나 책상처럼 움직이지 않는 높이. 이 위쪽만 숨쉬고 흔들린다
   eyes   [가운데 x, y, 감는 범위 가로, 세로] 최대 2개. 눈을 감고 있는 자세는 비운다
   parts  [가운데 x, y, 범위 가로, 세로, 회전축 x, y, 각도, 초당 횟수, 시작 위치] 최대 3개. 날개, 꼬리, 연필 쥔 손 */
const L = [176, 147, 22, 28], R = [256.5, 141, 17, 28], TAIL = [40, 316, 62, 44, 104, 292, 5, .45, 0];
export const RIG = {
  hi: { floor: 340, eyes: [L, R], parts: [[338, 186, 44, 74, 300, 228, 17, 1.5, 0], TAIL] },
  ask: { floor: 340, eyes: [L, R], parts: [[72, 212, 56, 72, 112, 250, 6, .5, .3], TAIL] },
  note: { floor: 340, eyes: [L, R], parts: [[205, 226, 62, 44, 130, 246, 2.6, 2.2, 0], [52, 312, 50, 36, 100, 290, 5, .45, 0]] },
  write: { floor: 286, eyes: [[176.5, 161, 22, 28], [257, 161, 17, 28]], parts: [[186, 256, 56, 46, 120, 272, 2.6, 2.2, 0], [38, 250, 44, 44, 84, 284, 5, .45, 0]] },
  check: { floor: 340, eyes: [L, R], parts: [[222, 250, 54, 38, 140, 236, 2.4, .8, 0], TAIL] },
  find: { floor: 340, eyes: [[242.5, 148, 21, 30]], parts: [[146, 160, 74, 100, 104, 244, 3, .4, 0], [84, 312, 42, 34, 110, 292, 5, .45, 0]] },
  hmm: { floor: 340, eyes: [L, R], parts: [[72, 222, 58, 60, 118, 246, 9, .5, 0], TAIL] },
  yay: { floor: 340, bounce: 1, eyes: [], parts: [[62, 166, 78, 98, 112, 224, 7, 1.1, .5], [338, 190, 44, 76, 300, 236, 13, 1.1, 0], TAIL] }
};

const VERT = '#version 300 es\nin vec2 a;out vec2 v;void main(){v=vec2(a.x,-a.y)*.5+.5;gl_Position=vec4(a,0,1);}';
const FRAG = `#version 300 es
precision highp float;
in vec2 v;out vec4 o;
uniform sampler2D pic;
uniform float flr,breath,sway,lid;
uniform vec4 eye[2],area[3],turn[3];
void main(){
  vec2 p=v*400.;
  float lash=0.,h=max(0.,flr-p.y)/flr;
  p.y=min(p.y,flr)-h*flr*(1./(1.+breath)-1.)+max(0.,p.y-flr);
  p.x=200.+(p.x-200.)/(1.-breath*.5*smoothstep(0.,.3,h))-sway*h*h;
  for(int i=0;i<3;i++){
    if(area[i].z<=0.)continue;
    float w=1.-smoothstep(.45,1.,length((p-area[i].xy)/area[i].zw)),t=-turn[i].z*w,c=cos(t),s=sin(t);
    vec2 d=p-turn[i].xy;p=turn[i].xy+vec2(c*d.x-s*d.y,s*d.x+c*d.y);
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

/* t초일 때의 몸짓. lid는 0(뜸)~1(감음) */
export function moveAt(rig, t, lid = 0) {
  const s = (hz, from = 0) => Math.sin((t * hz + from) * Math.PI * 2), pad = (a, n, m) => [...a, ...Array(n - a.length).fill(Array(m).fill(0))].flat();
  return {
    breath: rig.bounce ? .035 * s(1.1) : .016 * s(.38), sway: 5 * s(.17) + 2 * s(.29, .2), lid,
    eye: pad(rig.eyes, 2, 4), area: pad(rig.parts.map(p => p.slice(0, 4)), 3, 4),
    turn: pad(rig.parts.map(p => [p[4], p[5], p[6] * Math.PI / 180 * s(p[7], p[8]), 0]), 3, 4)
  };
}
export function draw(to, img, rig, t, lid) {
  if (!img.naturalWidth || !ready() || gl.isContextLost()) return false;
  const m = moveAt(rig, t, lid), n = to.width;
  if (gl.canvas.width !== n) gl.canvas.width = gl.canvas.height = n;
  gl.viewport(0, 0, n, n); gl.bindTexture(gl.TEXTURE_2D, texture(img));
  gl.uniform1f(at('flr'), rig.floor); for (const k of ['breath', 'sway', 'lid']) gl.uniform1f(at(k), m[k]);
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
