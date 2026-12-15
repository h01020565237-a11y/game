// 카툰 렌더: 3D 캐릭터를 '단계 명암 + 붓칠 질감 + 진한 외곽선'으로 그린다.
// renderer.js 는 장면(메시)을 그리는 방법만 넘기고, 화풍은 모두 이 파일이 맡는다.
// QA 주소 옵션: ?cartoon=off (끄기) / ?cartoon=all (보스 지찬까지) / 없음 (플레이어 12명)
(() => {
  'use strict';
  const NOT_YET = new Set(['jichan']);               // 보스는 별도 확인 후 적용
  const STYLE = {
    ink: [0x2a, 0x1f, 0x25],      // v1.3 동기 외곽선 색
    shade: [0.74, 0.68, 0.80],    // 그림자 색조
    outline: 3.2,                 // 바깥 외곽선 두께 (렌더 픽셀)
    inner: 1.6,                   // 안쪽 선 두께
    saturation: 1.16
  };
  const RENDER = 768, OUTPUT = 384, MARGIN = 24;
  const BODY_SCALE = 0.986;       // 외곽선 두께까지 합친 크기를 기존 캐릭터와 같게 맞춘다

  const mode = new URLSearchParams(location.search).get('cartoon');
  const enabled = id => mode !== 'off' && (mode === 'all' || !NOT_YET.has(id));

  // 1단계: 색과 (법선·깊이)를 따로 기록한다. 정점 셰이더는 renderer.js 것을 그대로 쓴다.
  const SURFACE = `#version 300 es
precision highp float;in vec3 normal;in vec2 uv;uniform sampler2D tex;uniform vec3 shade;
layout(location=0)out vec4 color;layout(location=1)out vec4 surface;
void main(){
  vec3 n=normalize(normal);float l=dot(n,normalize(vec3(-.35,.8,.48)));
  float lit=smoothstep(-.10,-.02,l),glow=smoothstep(.80,.86,l);
  vec3 base=texture(tex,uv).rgb;
  color=vec4(min(vec3(1.),base*mix(shade,vec3(1.04),lit)+base*glow*.07+.012),1.);
  float z=clamp(gl_FragCoord.z,0.,1.)*255.;
  surface=vec4(n.xy*.5+.5,floor(z)/255.,fract(z));
}`;
  const QUAD = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
  // 2단계: 붓칠 질감(구역 평균 중 가장 고른 쪽 선택) 후 외곽선을 얹는다.
  const INK = `#version 300 es
precision highp float;uniform sampler2D colorMap,surfaceMap;uniform vec3 ink;uniform float outline,inner,saturation;out vec4 result;
ivec2 at;ivec2 lim=ivec2(${RENDER - 1});
vec4 C(ivec2 o){return texelFetch(colorMap,clamp(at+o,ivec2(0),lim),0);}
float Z(vec4 s){return s.b+s.a/255.;}
vec3 quadrant(ivec2 d,inout float best,vec3 keep){
  vec3 m=vec3(0.),q=vec3(0.);float k=0.;
  for(int y=0;y<=2;y++)for(int x=0;x<=2;x++){vec4 c=C(ivec2(x,y)*d);m+=c.rgb*c.a;q+=c.rgb*c.rgb*c.a;k+=c.a;}
  if(k<1.)return keep;m/=k;vec3 v=abs(q/k-m*m);float s=v.r+v.g+v.b;if(s<best){best=s;return m;}return keep;
}
void main(){
  at=ivec2(gl_FragCoord.xy);vec4 c=C(ivec2(0));
  if(c.a<.5){
    float cover=0.;int r=int(ceil(outline));
    for(int y=-r;y<=r;y++)for(int x=-r;x<=r;x++){if(C(ivec2(x,y)).a>.5)cover=max(cover,clamp(outline+.5-length(vec2(x,y)),0.,1.));}
    result=vec4(ink,cover);return;
  }
  float best=1e9;vec3 p=c.rgb;
  p=quadrant(ivec2(1,1),best,p);p=quadrant(ivec2(-1,1),best,p);p=quadrant(ivec2(1,-1),best,p);p=quadrant(ivec2(-1,-1),best,p);
  float g=dot(p,vec3(.299,.587,.114));p=clamp(mix(vec3(g),p,saturation),0.,1.);
  vec4 s=texelFetch(surfaceMap,at,0);float z=Z(s),line=0.;int w=int(ceil(inner));
  for(int i=0;i<4;i++){
    ivec2 d=i==0?ivec2(w,0):i==1?ivec2(-w,0):i==2?ivec2(0,w):ivec2(0,-w);
    if(C(d).a<.5)continue;vec4 t=texelFetch(surfaceMap,clamp(at+d,ivec2(0),lim),0);
    line=max(line,smoothstep(.012,.026,z-Z(t)));
  }
  result=vec4(mix(p,ink,line*.82),1.);
}`;

  function link(gl, vs, fs) {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s); gl.deleteShader(s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    return program;
  }
  function target(gl) {
    const buffer = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    const maps = [0, 1].map(i => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, RENDER, RENDER);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t;
    });
    const depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, RENDER, RENDER);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) throw Error('카툰 렌더 버퍼를 만들 수 없음');
    return { buffer, maps };
  }

  // drawScene(program): 호출자가 자세 행렬을 넣고 메시를 그린다.
  function create(gl, vertexSource) {
    const surface = link(gl, vertexSource, SURFACE), inkPass = link(gl, QUAD, INK), out = target(gl), empty = gl.createVertexArray();
    const set = (p, n, v) => { const l = gl.getUniformLocation(p, n); typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform3fv(l, v); };
    gl.useProgram(surface); set(surface, 'shade', STYLE.shade);
    gl.useProgram(inkPass); set(inkPass, 'ink', STYLE.ink.map(v => v / 255));
    for (const k of ['outline', 'inner', 'saturation']) set(inkPass, k, STYLE[k]);
    gl.uniform1i(gl.getUniformLocation(inkPass, 'colorMap'), 0); gl.uniform1i(gl.getUniformLocation(inkPass, 'surfaceMap'), 1);
    // box: 캐릭터가 차지하는 칸 [왼쪽, 아래, 오른쪽, 위] (0~1). 빈 곳까지 외곽선을 계산하지 않게 그 안만 그린다
    return function render(drawScene, box) {
      const canvas = gl.canvas; if (canvas.width !== RENDER) canvas.width = canvas.height = RENDER;
      gl.viewport(0, 0, RENDER, RENDER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out.buffer); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (box) { const [l, b, r, t] = box.map((v, i) => Math.max(0, Math.min(RENDER, Math.round(v * RENDER) + (i < 2 ? -MARGIN : MARGIN)))); gl.scissor(l, b, Math.max(0, r - l), Math.max(0, t - b)); }
      const cut = on => { if (box) gl[on ? 'enable' : 'disable'](gl.SCISSOR_TEST); };
      cut(true); gl.useProgram(surface); drawScene(surface); cut(false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT);
      cut(true); gl.useProgram(inkPass); gl.bindVertexArray(empty);
      out.maps.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.drawArrays(gl.TRIANGLES, 0, 3); cut(false);
      gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST);
      const cv = document.createElement('canvas'); cv.width = cv.height = OUTPUT;
      const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(canvas, 0, 0, OUTPUT, OUTPUT);
      return cv;
    };
  }
  window.JuyeopCartoon = { enabled, create, bodyScale: BODY_SCALE };
})();
