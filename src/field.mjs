import { snapSpring, spring, stepSpring } from './springs.mjs'

/**
 * The Manaburn dither field: one WebGL2 full-screen pass, ordered-dithered
 * through an 8×8 Bayer matrix. Studio's form is drifting metaballs; Advisory's
 * is a contour map with traced circuits. Palette (paper or slate) and form are
 * independent: a theme or form change sweeps a dithered seam from the control
 * that was pressed, the pointer lenses the field, and a poke on open ground
 * sends a ripple. The hero's text box stays calm. Reduced motion freezes time
 * and drops the pointer, ripples and seam. Without WebGL2 the CSS halftone
 * shows through. `tune()` adjusts cell and dot size, forms, speed, ink and
 * accent balance, the quiet area, lens and ripple; defaults are the source.
 */

const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`

// Advisory is one notch calmer than the explored design: fewer traces and
// nodes, softer contour ink, and dimmer accent pulses.
const FS = `#version 300 es
precision highp float;precision highp int;
out vec4 o;
uniform vec2 uRes;uniform float uT,uAsp,uPres,uE,uNS,uNA,uSub,uDot,uCount,uBal,uLensR,uRipS,uRipR;uniform vec2 uPtr,uBase;
uniform vec4 uW0,uW1,uCalm;uniform vec2 uWT0,uWT1;uniform vec4 uRip[4];
uniform vec3 BG0,BG1,INK0,INK1,AS0,AS1,AA0,AA1;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform sampler2D uN;
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/256.).r;}
float fbm3(vec2 p){float s=.5*vn(p);p=p*2.03+vec2(17.1,9.2);s+=.25*vn(p);p=p*2.03+vec2(17.1,9.2);return s+.125*vn(p);}
float fbm2(vec2 p){return .5*vn(p)+.25*vn(p*2.03+vec2(17.1,9.2));}
float bayer8(ivec2 p){int x=p.x&7,y=p.y&7,r=x^y;
 int v=((r&1)<<5)|((y&1)<<4)|((r&2)<<2)|((y&2)<<1)|((r&4)>>1)|((y&4)>>2);return (float(v)+.5)/64.;}
float dist(vec2 n){return step(.5,vn(n*.19+vec2(11.3,4.1)));}
vec2 studio(vec2 p,float t){
 float f=0.;
 for(int i=0;i<10;i++){float fi=float(i);if(fi>=uCount)break;
  vec2 c=vec2(uAsp*(.10+.84*fract(fi*.618+.31))+.17*sin(t*(.13+.05*fi)+fi*2.1),.5+.38*cos(t*(.11+.04*fi)+fi*1.7));
  float r=.085+.05*fract(fi*.37+.2);vec2 d=p-c;f+=r*r/(dot(d,d)+1e-4);}
 vec2 dp=(p-uPtr)/uLensR;f+=uPres*(.010+.016*uE)/(dot(dp,dp)+.0025);
 float g=fbm2(p*4.2+vec2(t*.05,-t*.035));
 float v=clamp(smoothstep(.5,2.4,f)+(g-.41)*.5,0.,1.);
 float ac=smoothstep(3.4,7.5,f);
 return vec2(v,ac);}
vec2 advisory(vec2 p,float t,float h,float fw){
 float k=h*15.;
 float cl=1.-smoothstep(.5,1.5,abs(fract(k-.5)-.5)/fw);
 float pd=length(p-uPtr)/uLensR;float lens=min(1.,uPres)*(1.-smoothstep(.10,.24,pd));
 float v=.01+.045*h+cl*(.16+.3*lens);float ac=0.;
 vec2 q=p/.1;vec2 fq=vec2(10./uRes.y);
 float r=floor(q.y+.5),c=floor(q.x);float dy=abs(q.y-r);
 float hOn=step(.58,h21(vec2(c,r)+.37))*dist(vec2(c+.5,r));
 float hl=hOn*(1.-smoothstep(.5*fq.y,1.5*fq.y,dy));
 float ph=fract(t*(.05+.07*h21(vec2(c,r)+5.1))+h21(vec2(c,r)+9.7));
 float hp=hl*exp(-pow((fract(q.x)-ph)*9.,2.));
 float cc=floor(q.x+.5),rr=floor(q.y);float dx=abs(q.x-cc);
 float vOn=step(.7,h21(vec2(cc,rr)+21.7))*dist(vec2(cc,rr+.5));
 float vl=vOn*(1.-smoothstep(.5*fq.x,1.5*fq.x,dx));
 float pv=fract(t*(.04+.06*h21(vec2(cc,rr)+2.9))+h21(vec2(cc,rr)+7.3));
 float vp=vl*exp(-pow((fract(q.y)-pv)*9.,2.));
 vec2 n=floor(q+.5);vec2 nd=abs(q-n);float cheb=max(nd.x,nd.y);
 float nOn=step(.55,h21(n+3.3))*dist(n);
 float node=nOn*(1.-smoothstep(.11,.11+fq.x,cheb));
 v=max(v,max(hl,vl)*(.42+.35*lens));v=max(v,node*(.75+.2*lens));
 ac=.62*max(hp,vp)+node*lens*.5;
 ac+=uPres*exp(-pow((pd-.24)*uLensR/.004,2.))*.45;
 return vec2(v,ac);}
float rip(vec2 p){float s=0.;for(int i=0;i<4;i++){vec4 R=uRip[i];if(R.w<=0.)continue;
 float d=length(p-R.xy);float rad=R.z*.5*uRipR;float w=(.012+R.z*.03)*uRipR;
 s+=uRipS*R.w*exp(-pow((d-rad)/w,2.))*exp(-R.z*1.4);}return s;}
void main(){
 vec2 cell=floor(gl_FragCoord.xy/uSub);vec2 loc=fract(gl_FragCoord.xy/uSub)-.5;
 vec2 fc=cell+.5;vec2 p=fc/(uRes.y/uSub);float t=uT;
 float m=uBase.x,pal=uBase.y;float d0=length(p-uW0.xy),d1=length(p-uW1.xy);
 if(uW0.z>0.){float k=clamp((uW0.z-d0)/.14,0.,1.);m=mix(m,uWT0.x,k);pal=mix(pal,uWT0.y,k);}
 if(uW1.z>0.){float k=clamp((uW1.z-d1)/.14,0.,1.);m=mix(m,uWT1.x,k);pal=mix(pal,uWT1.y,k);}
 float hA=0.,fwA=1.;
 if(uNA>.5){hA=fbm3(p*1.3+vec2(t*.011,-t*.007)+3.7)*1.14;fwA=max(fwidth(hA*15.),1e-4);}
 vec2 s=vec2(0),a=vec2(0);
 if(uNS>.5&&m<.999)s=studio(p,t);
 if(uNA>.5&&m>.001)a=advisory(p,t,hA,fwA);
 float v=mix(s.x,a.x,m),ac=mix(s.y,a.y,m)*(1.+uBal);
 float rp=rip(p);v+=rp*(1.-.6*m);ac+=rp*m*.6;
 vec2 lo=smoothstep(uCalm.xy-.09,uCalm.xy+.01,p),hi=1.-smoothstep(uCalm.zw-.01,uCalm.zw+.09,p);
 float calm=lo.x*lo.y*hi.x*hi.y;v*=1.-calm;ac*=1.-calm;
 float seam=0.;
 if(uW0.z>0.)seam=max(seam,exp(-pow((uW0.z-d0)/.011,2.)));
 if(uW1.z>0.)seam=max(seam,exp(-pow((uW1.z-d1)/.011,2.)));
 float th=bayer8(ivec2(cell));
 vec3 bg=mix(BG0,BG1,pal);vec3 col=bg;
 if(v>th)col=mix(INK0,INK1,pal);
 if(ac>fract(th+.37))col=mix(mix(AS0,AS1,pal),mix(AA0,AA1,pal),m);
 if(uSub>1.&&length(loc)>uDot*.5)col=bg;
 if(seam*.95>th)col=mix(mix(AS0,AS1,1.-pal),mix(AA0,AA1,1.-pal),m);
 o=vec4(col,1.);}`

const UNIFORMS = [
  'uRes', 'uT', 'uAsp', 'uBase', 'uPres', 'uE', 'uNS', 'uNA', 'uPtr', 'uW0', 'uW1', 'uWT0', 'uWT1',
  'uCalm', 'uRip', 'uN', 'uSub', 'uDot', 'uCount', 'uBal', 'uLensR', 'uRipS', 'uRipR',
  'BG0', 'BG1', 'INK0', 'INK1', 'AS0', 'AS1', 'AA0', 'AA1',
]

const WAVE_MS = 1050
// The source colors: paper and slate, their ink, vermilion dots on the
// organic form and slate-blue on the contour form (vermilion on paper).
const SOURCE = {
  canvas: ['#ECE7DB', '#0E1115'],
  ink: ['#1B1A16', '#8F99A6'],
  organic: ['#D23F1E', '#E85B3A'],
  contours: ['#D23F1E', '#7EA2FF'],
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
/** Tunable defaults; each matches the source field. */
export const FIELD_DEFAULTS = Object.freeze({
  cell: 3, dot: 1, count: 6, speed: 1, balance: 0, calm: 16, lens: 1, lensReach: 1, ripple: 1, rippleReach: 1,
})

/**
 * Mount the field on `canvas` inside the fixed `box`. `calmBox` returns the
 * element whose rectangle the field keeps clear.
 */
export function mountField(
  box,
  canvas,
  theme,
  calmBox = () => null,
) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reduce = motion.matches
  const st = {
    // form: 0 organic, 1 contours; pal: 0 paper, 1 slate. The form follows the
    // palette, as in the source, until setForm() makes it independent.
    form: theme === 'dark' ? 1 : 0,
    pal: theme === 'dark' ? 1 : 0,
    formFollows: true,
    time: 0,
    tune: { ...FIELD_DEFAULTS },
    colors: null,
    waves: [],
    rip: [],
    calm: [0, 0, 0, 0],
    calmT: [0, 0, 0, 0],
    px: spring(90, 17),
    py: spring(90, 17),
    pres: spring(40, 12),
    energy: 0,
    W: 0,
    H: 0,
    cssW: 0,
    cssH: 0,
    boost: 0,
  }
  function paint(colors = {}) {
    const accent = colors.accent
    st.colors = {
      canvas: (colors.canvas ?? SOURCE.canvas).map(rgb),
      ink: (colors.ink ?? SOURCE.ink).map(rgb),
      organic: (accent ?? colors.organic ?? SOURCE.organic).map(rgb),
      contours: (accent ?? colors.contours ?? SOURCE.contours).map(rgb),
    }
  }
  paint()
  let raf = 0
  let last = 0
  let paused = false
  let alive = true

  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    desynchronized: true,
  })
  const U = {}
  let ok = false
  let resources = []

  function initializeWebGL() {
    if (!gl) return false
    const shader = (type, src) => {
      const s = gl.createShader(type)
      resources.push(() => gl.deleteShader(s))
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(`field shader: ${gl.getShaderInfoLog(s)}`)
      return s
    }
    const program = gl.createProgram()
    resources.push(() => gl.deleteProgram(program))
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VS))
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FS))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(`field program: ${gl.getProgramInfoLog(program)}`)
    gl.useProgram(program)
    const buffer = gl.createBuffer()
    resources.push(() => gl.deleteBuffer(buffer))
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    )
    const loc = gl.getAttribLocation(program, 'a')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    // a 256² xorshift noise texture; value noise is one bilinear fetch
    const noise = new Uint8Array(256 * 256)
    let seed = 0x9e3779b9
    for (let i = 0; i < noise.length; i++) {
      seed ^= seed << 13
      seed ^= seed >>> 17
      seed ^= seed << 5
      noise[i] = (seed >>> 0) & 255
    }
    gl.activeTexture(gl.TEXTURE0)
    const texture = gl.createTexture()
    resources.push(() => gl.deleteTexture(texture))
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      256,
      256,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      noise
    )
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    for (const name of UNIFORMS) U[name] = gl.getUniformLocation(program, name)
    gl.uniform1i(U.uN, 0)
    return true
  }

  function init() {
    try {
      return initializeWebGL()
    } catch {
      releaseResources()
      return false
    }
  }

  function releaseResources() {
    for (const release of resources.reverse()) release()
    resources = []
  }

  // viewport px -> field coords for the fixed, full-viewport box (y up, unit = canvas height)
  const toP = (x, y) => [
    (x * st.W) / (st.cssW * st.H),
    1 - y / st.cssH,
  ]

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    const cssW = st.cssW = box.clientWidth
    const cssH = st.cssH = box.clientHeight
    const cellCss = st.tune.cell - (cssW < 640 ? 0.5 : 0) + st.boost
    const cellDev = Math.max(1, Math.round(cellCss * dpr))
    // Round dots need a few pixels per cell; full-size cells stay one pixel, as in the source.
    st.sub = st.tune.dot < 1 ? Math.min(6, Math.max(3, cellDev)) : 1
    const W = Math.ceil((cssW * dpr) / cellDev) * st.sub
    const H = Math.ceil((cssH * dpr) / cellDev) * st.sub
    if (!W || !H || !ok) return
    if (W !== st.W || H !== st.H) {
      st.W = W
      st.H = H
      canvas.width = W
      canvas.height = H
      gl.viewport(0, 0, W, H)
    }
    measureCalm(true)
  }

  function measureCalm(snap = true) {
    const el = calmBox()
    if (!st.H) return
    if (!el) {
      st.calm = st.calmT = [-2, -2, -2, -2]
      kick()
      return
    }
    const r = el.getBoundingClientRect()
    const pad = st.tune.calm
    const a = toP(r.left - pad, r.bottom + pad)
    const b = toP(r.right + pad, r.top - pad)
    st.calmT = [a[0], a[1], b[0], b[1]]
    if (snap || reduce) st.calm = st.calmT.slice()
    kick()
  }

  // Sweep the field to a new form and palette from `origin`, or switch at once.
  function sweep(form, pal, origin) {
    const prev = st.waves.at(-1)
    const [fromForm, fromPal] = prev ? [prev.form, prev.pal] : [st.form, st.pal]
    if (form === fromForm && pal === fromPal) return
    if (!origin || reduce || !ok || !st.H) {
      st.waves = []
      st.form = form
      st.pal = pal
      kick()
      return
    }
    if (st.waves.length >= 2) Object.assign(st, settle(st.waves.shift()))
    const o = toP(origin[0], origin[1])
    const asp = st.W / st.H
    const far =
      Math.max(
        Math.hypot(o[0], o[1]),
        Math.hypot(asp - o[0], o[1]),
        Math.hypot(o[0], 1 - o[1]),
        Math.hypot(asp - o[0], 1 - o[1])
      ) + 0.2
    st.waves.push({ x: o[0], y: o[1], r: 0, form, pal, far, start: performance.now() })
    kick()
  }
  const settle = (w) => ({ form: w.form, pal: w.pal })
  const target = () => st.waves.at(-1) ?? st
  function setTheme(to, origin = null) {
    const pal = to === 'dark' ? 1 : 0
    sweep(st.formFollows ? pal : target().form, pal, origin)
  }
  function setForm(to, origin = null) {
    st.formFollows = false
    sweep(to === 'contours' ? 1 : 0, target().pal, origin)
  }

  function poke(x, y) {
    if (reduce || !ok || !st.H || paused) return
    const [px, py] = toP(x, y)
    if (st.tune.ripple <= 0) return
    st.rip.push({ x: px, y: py, start: performance.now() })
    if (st.rip.length > 4) st.rip.shift()
    st.energy = 1
    kick()
  }

  function pointer(x, y) {
    if (reduce || !ok || !st.H || paused) return
    const p = toP(x, y)
    if (st.pres.x < 0.02) {
      snapSpring(st.px, p[0])
      snapSpring(st.py, p[1])
    }
    const dx = p[0] - st.px.t
    const dy = p[1] - st.py.t
    st.energy = Math.min(1, st.energy + Math.hypot(dx, dy) * 6)
    st.px.t = p[0]
    st.py.t = p[1]
    st.pres.t = 1
    kick()
  }

  function leave() {
    st.pres.t = 0
    kick()
  }

  function kick() {
    if (!raf && ok && alive && st.W && st.H && !document.hidden) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }

  // Adaptive cell size: if the GPU can't hold ~60fps, coarsen in bounded steps.
  const pf = { since: performance.now() + 700, iv: [], prev: 0 }
  function probe(now) {
    if (st.waves.length || paused) {
      pf.since = now + 500
      pf.iv = []
    }
    if (st.boost >= 5 || now < pf.since) {
      pf.prev = now
      return
    }
    if (pf.prev) pf.iv.push(now - pf.prev)
    pf.prev = now
    if (pf.iv.length < 40) return
    const fastest = pf.iv
      .slice()
      .sort((a, b) => a - b)
      .slice(0, 37)
    const mean = fastest.reduce((x, y) => x + y, 0) / fastest.length
    pf.iv = []
    pf.since = now + 400
    if (mean > 17.8) {
      st.boost++
      resize()
    }
  }

  const waveU = (i) => {
    const w = st.waves[i]
    return w ? [w.x, w.y, w.r, 0] : [0, 0, -1, 0]
  }
  const waveT = (i) => {
    const w = st.waves[i]
    return w ? [w.form, w.pal] : [0, 0]
  }
  const R = new Float32Array(16)

  function draw(t) {
    const g = gl
    let needS = st.form < 1
    let needA = st.form > 0
    for (const w of st.waves) {
      if (w.form === 1) needA = true
      else needS = true
    }
    const k = st.tune
    const c = st.colors
    g.uniform2f(U.uRes, st.W, st.H)
    g.uniform1f(U.uT, t)
    g.uniform1f(U.uAsp, st.W / st.H)
    g.uniform2f(U.uBase, st.form, st.pal)
    g.uniform1f(U.uPres, reduce ? 0 : st.pres.x * k.lens)
    g.uniform1f(U.uSub, st.sub)
    g.uniform1f(U.uDot, k.dot)
    g.uniform1f(U.uCount, k.count)
    g.uniform1f(U.uBal, k.balance)
    g.uniform1f(U.uLensR, k.lensReach)
    g.uniform1f(U.uRipS, k.ripple)
    g.uniform1f(U.uRipR, k.rippleReach)
    g.uniform2fv(U.uWT0, waveT(0))
    g.uniform2fv(U.uWT1, waveT(1))
    for (const [name, [l, d]] of [['BG', c.canvas], ['INK', c.ink], ['AS', c.organic], ['AA', c.contours]]) {
      g.uniform3fv(U[`${name}0`], l)
      g.uniform3fv(U[`${name}1`], d)
    }
    g.uniform1f(U.uE, st.energy)
    g.uniform1f(U.uNS, needS ? 1 : 0)
    g.uniform1f(U.uNA, needA ? 1 : 0)
    g.uniform2f(U.uPtr, st.px.x, st.py.x)
    g.uniform4fv(U.uW0, waveU(0))
    g.uniform4fv(U.uW1, waveU(1))
    g.uniform4fv(U.uCalm, st.calm)
    const now = performance.now()
    R.fill(0)
    st.rip.forEach((r, i) => {
      R[i * 4] = r.x
      R[i * 4 + 1] = r.y
      R[i * 4 + 2] = (now - r.start) / 1000
      R[i * 4 + 3] = 1
    })
    g.uniform4fv(U.uRip, R)
    g.drawArrays(g.TRIANGLES, 0, 3)
    if (!canvas.classList.contains('ready')) canvas.classList.add('ready')
  }

  function frame(now) {
    raf = 0
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    let animating = !reduce && !paused
    if (animating) st.time += dt * st.tune.speed
    const t = reduce ? 23 : st.time
    stepSpring(st.px, dt)
    stepSpring(st.py, dt)
    stepSpring(st.pres, dt)
    st.energy *= Math.exp(-dt * 2.2)
    for (const w of st.waves) {
      const k = Math.min(1, (now - w.start) / WAVE_MS)
      w.r = (1 - Math.pow(1 - k, 3)) * w.far
    }
    while (st.waves.length && now - st.waves[0].start >= WAVE_MS)
      Object.assign(st, settle(st.waves.shift()))
    st.rip = st.rip.filter((r) => now - r.start < 2600)
    const ease = 1 - Math.exp(-dt * 10)
    for (let i = 0; i < 4; i++)
      st.calm[i] += (st.calmT[i] - st.calm[i]) * ease
    draw(t)
    if (!reduce) probe(now)
    if (st.waves.length) animating = true
    if (animating && alive && !document.hidden && !raf)
      raf = requestAnimationFrame(frame)
  }

  const onVisibility = () => {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    } else {
      pf.since = performance.now() + 700
      pf.iv = []
      pf.prev = 0
      kick()
    }
  }
  const onLost = (e) => {
    e.preventDefault()
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    ok = false
    resources = []
    canvas.classList.remove('ready')
  }
  const onRestored = () => {
    ok = init()
    st.W = 0
    resize()
  }
  const observer = new ResizeObserver(resize)
  const onMotion = ({ matches }) => {
    reduce = matches
    if (reduce) {
      if (st.waves.length) Object.assign(st, settle(st.waves.at(-1)))
      st.waves = []
      st.rip = []
      st.energy = 0
      snapSpring(st.pres, 0)
      st.calm = st.calmT.slice()
    }
    kick()
  }

  ok = init()
  if (ok) {
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)
    document.addEventListener('visibilitychange', onVisibility)
    motion.addEventListener('change', onMotion)
    observer.observe(box)
    resize()
  }

  return {
    setTheme,
    setForm,
    /** Accent dots on paper and on slate as '#RRGGBB'; no arguments restores the source colors. */
    setAccent(light, dark) {
      paint(light ? { accent: [light, dark ?? light] } : {})
      kick()
    },
    /** Field colors as '#RRGGBB' pairs [paper, slate]: { canvas, ink, accent }; omitted roles keep the source. */
    setColors(colors) {
      paint(colors ?? {})
      kick()
    },
    /** Adjust any of FIELD_DEFAULTS; unknown keys are ignored, omitted ones keep their value. */
    tune(next = {}) {
      const before = st.tune
      st.tune = { ...before }
      for (const key of Object.keys(FIELD_DEFAULTS)) {
        const v = Number(next[key])
        if (key in next && Number.isFinite(v)) st.tune[key] = v
      }
      st.tune.count = Math.round(Math.min(10, Math.max(0, st.tune.count)))
      st.tune.dot = Math.min(1, Math.max(0.2, st.tune.dot))
      st.tune.cell = Math.min(12, Math.max(1, st.tune.cell))
      if (before.cell !== st.tune.cell || (before.dot < 1) !== (st.tune.dot < 1)) {
        st.boost = 0
        st.W = 0
        resize()
      } else if (before.calm !== st.tune.calm) measureCalm(false)
      kick()
    },
    poke,
    pointer,
    leave,
    measureCalm,
    pause(on) {
      paused = on
      if (!on) kick()
    },
    destroy() {
      alive = false
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      document.removeEventListener('visibilitychange', onVisibility)
      motion.removeEventListener('change', onMotion)
      releaseResources()
      canvas.classList.remove('ready')
    },
  }
}
