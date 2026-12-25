/* Fundo psicodélico: show de luz líquida em WebGL, com paleta e desenho por música. */
(() => {
  const canvas = document.getElementById('bg');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Quatro cores por paleta, em RGB de 0 a 1.
  const PALETTES = [
    [[.96, .25, .10], [1, .72, .10], [.02, .42, .40], [.10, .04, .05]],
    [[.02, .62, .58], [.98, .86, .30], [.92, .20, .22], [.02, .08, .14]],
    [[1, .42, .05], [.93, .10, .32], [.99, .85, .45], [.12, .02, .06]],
    [[.18, .66, .22], [.98, .78, .08], [.93, .30, .08], [.02, .09, .06]],
    [[.05, .38, .78], [.10, .82, .70], [1, .55, .12], [.02, .04, .12]]
  ];

  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `precision highp float;
uniform vec2 r;uniform float t,m;uniform vec3 a,b,c,d;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,w=.5;for(int i=0;i<4;i++){v+=w*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;w*=.5;}return v;}
void main(){
 vec2 u=(gl_FragCoord.xy*2.-r)/min(r.x,r.y);
 float l=length(u),g=atan(u.y,u.x);
 if(m>1.5){float k=6.2831853/8.;g=abs(mod(g+t*.05,k)-k*.5);u=l*vec2(cos(g),sin(g));}
 else if(m>.5){g+=sin(l*2.-t*.25)*.7;u=l*vec2(cos(g),sin(g));}
 vec2 q=vec2(fb(u*1.3+t*.10),fb(u*1.3+vec2(5.2,1.3)-t*.08));
 vec2 s=vec2(fb(u*1.2+3.*q+vec2(1.7,9.2)+t*.06),fb(u*1.2+3.*q+vec2(8.3,2.8)-t*.05));
 float f=fb(u+3.2*s);
 float w=.5+.5*sin(f*17.+l*1.5-t*.35);
 vec3 o=mix(a,b,smoothstep(.2,.8,w));
 o=mix(o,c,smoothstep(.35,.75,s.x));
 o=mix(o,d,smoothstep(.45,.85,q.y)*.85);
 o+=.10*smoothstep(.93,1.,w);
 gl_FragColor=vec4(o*(1.-.18*l),1.);
}`;

  if (!gl) { canvas.classList.add('sem-webgl'); window.Fundo = { set() {}, pause() {}, get paused() { return true; } }; return; }

  let U, colors = PALETTES[0].map(c => c.slice()), target = PALETTES[0], mode = 0, speed = 1;
  let time = 40, last = 0, raf = 0, paused = calm.matches;

  function build() {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(['r', 't', 'm', 'a', 'b', 'c', 'd'].map(k => [k, gl.getUniformLocation(prog, k)]));
  }

  function resize() {
    // Metade da resolução basta para formas macias e poupa bateria no celular.
    const k = Math.min(.5, 900 / Math.max(innerWidth, innerHeight));
    canvas.width = Math.max(2, innerWidth * k | 0); canvas.height = Math.max(2, innerHeight * k | 0);
    gl.viewport(0, 0, canvas.width, canvas.height); draw();
  }

  function draw() {
    gl.uniform2f(U.r, canvas.width, canvas.height); gl.uniform1f(U.t, time); gl.uniform1f(U.m, mode);
    ['a', 'b', 'c', 'd'].forEach((k, i) => gl.uniform3fv(U[k], colors[i]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 32) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now; time += dt * speed;
    colors.forEach((c, i) => c.forEach((v, j) => { c[j] = v + (target[i][j] - v) * Math.min(1, dt * 2.5); }));
    draw();
  }

  const start = () => { if (!raf && !paused && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  build(); resize(); start();
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  canvas.addEventListener('webglcontextrestored', () => { build(); resize(); start(); });

  window.Fundo = {
    set(i, bpm) {
      target = PALETTES[i % PALETTES.length]; mode = i % 3; speed = .7 + (bpm || 110) / 160;
      if (paused) { colors = target.map(c => c.slice()); draw(); }
    },
    pause(v) { paused = v; v ? stop() : start(); },
    get paused() { return paused; }
  };
})();
