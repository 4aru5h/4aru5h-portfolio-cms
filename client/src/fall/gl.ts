/** The few WebGL2 helpers the fall needs, and the one block of numbers every shader reads. */
export type GL = WebGL2RenderingContext;
export interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

/** Compiles on the driver's own thread where it can, so the page never stops for it. */
export function compiler(gl: GL) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  return async (vert: string, frag: string): Promise<Program> => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${type === gl.FRAGMENT_SHADER ? '#define FRAGMENT\n' : ''}${COMMON}\n${src}`);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    while (parallel && !gl.isContextLost() && !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 8));
    if (!gl.isContextLost() && !gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error([gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s))].join('\n'));
    }
    const u: Program['u'] = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i += 1) {
      const name = gl.getActiveUniform(p, i)!.name.replace('[0]', '');
      u[name] = gl.getUniformLocation(p, name);
    }
    const block = gl.getUniformBlockIndex(p, 'Frame');
    if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, block, 0);
    return { p, u };
  };
}

export function attribute(gl: GL, at: number, size: number, type: number, stride: number, offset: number, divisor = 0, whole = false) {
  gl.enableVertexAttribArray(at);
  if (whole) gl.vertexAttribIPointer(at, size, type, stride, offset);
  else gl.vertexAttribPointer(at, size, type, false, stride, offset);
  if (divisor) gl.vertexAttribDivisor(at, divisor);
}
export function buffer(gl: GL, data: AllowSharedBufferSource, target: number = gl.ARRAY_BUFFER, usage: number = gl.STATIC_DRAW) {
  const b = gl.createBuffer()!;
  gl.bindBuffer(target, b);
  gl.bufferData(target, data, usage);
  return b;
}

/**
 * World: 1 unit is 100 css px where the page is; x right, y up, and down the shaft is -z. The camera only ever looks
 * straight down, so anything facing up is seen without distortion: that is what keeps the name and the page flat.
 */
export const FRAME = 16;
export const COMMON = /* glsl */ `
layout(std140) uniform Frame { vec4 F[${FRAME}]; };
#define VIEW F[0].xy
#define LENS F[0].z
#define CAMZ F[0].w
#define CAM vec3(F[1].xy, F[0].w)
#define VANISH F[1].zw
#define TIME F[2].z
#define SPEED F[2].w
#define TORCH F[3]
#define FLASH F[4].w
const vec3 BONE = vec3(.888, .871, .823), MINT = vec3(.212, .905, .434), INK = vec3(.0033, .0036, .0034);
float hash(float n){ return fract(sin(n * 91.345 + 3.7) * 47453.5453); }
float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec4 project(vec3 p){ float w = (CAMZ - p.z) / LENS; return vec4((VANISH * w + p.xy - F[1].xy) / (VIEW * .5), F[2].x * w + F[2].y, w); }
// everything below the boundary belongs to the next zone, and looks it from above
int zone(float z){ return z < F[4].x ? 9 : 5; }
#ifdef FRAGMENT
vec2 screen(){ return gl_FragCoord.xy / F[4].z - VIEW * .5; }
float haze(float z, int k){ float d = max(CAMZ - z - LENS * .55, 0.) * F[k].w; return 1. - exp(-pow(d, 1.3)); }
vec3 air(int k){ float r = length(screen() - VANISH) / min(VIEW.x, VIEW.y); return F[k].rgb + F[k + 1].rgb * exp(-pow(r / F[k + 1].w, 1.3)); }
vec3 fog(vec3 c, float z){ int k = zone(z); return mix(c, air(k), haze(z, k)); }
vec4 show(vec3 c){
  // bright things keep their colour, and only go white when they are very bright
  float m = max(c.r, max(c.g, c.b)), t = m < .9 ? m : .9 + .1 * (1. - exp(-(m - .9) * 10.));
  c *= t / max(m, 1e-4); c = mix(c, vec3(t), smoothstep(1.3, 6., m) * .7);
  vec3 s = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
  return vec4(s, 1.);
}
#endif
`;
