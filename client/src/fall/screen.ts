/**
 * How a frame reaches the screen. The fall is drawn into a picture of its own, only as large as this device can keep up
 * with, then smoothed and stretched over the canvas in one pass. Smoothing it here costs a fraction of what the browser's
 * own does, and the size can change from one frame to the next without anything being made again.
 */
import type { GL } from './gl';

export const SMOOTH_VERT = /* glsl */ `void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;
/**
 * After Timothy Lottes' FXAA 3.11. Where two pixels differ sharply, it finds which way the edge between them runs, walks
 * along it both ways to see where the next step is, and shifts the pixel by as much as that step is away. Everything that
 * is not an edge, nearly all of the picture, costs five looks.
 */
export const SMOOTH_FRAG = /* glsl */ `
uniform sampler2D uTex; uniform vec4 uMap; uniform vec2 uEnd; // screen px to picture, one px of the picture | the last of it in use
uniform vec4 uVeil; // behind words: top, bottom, how much, 1 for light
out vec4 o;
vec3 at(vec2 p){ return texture(uTex, min(p, uEnd)).rgb; }
float lum(vec2 p){ return dot(at(p), vec3(.299, .587, .114)); }
const float STRIDE[7] = float[7](1., 1.5, 2., 2., 2., 4., 8.);
vec3 smoothed(vec3 rgb, vec2 uv, vec2 px){
  float M = dot(rgb, vec3(.299, .587, .114)), N = lum(uv + vec2(0., px.y)), S = lum(uv - vec2(0., px.y)), E = lum(uv + vec2(px.x, 0.)), W = lum(uv - vec2(px.x, 0.));
  float hi = max(M, max(max(N, S), max(E, W))), range = hi - min(M, min(min(N, S), min(E, W)));
  if (range < max(.035, hi * .1)) return rgb;
  float NE = lum(uv + px), SW = lum(uv - px), NW = lum(uv + vec2(-px.x, px.y)), SE = lum(uv + vec2(px.x, -px.y));
  // a lone pixel is blended with its neighbours
  float lone = clamp(abs((2. * (N + S + E + W) + NW + NE + SW + SE) / 12. - M) / range, 0., 1.);
  lone = lone * lone * (3. - 2. * lone); lone = lone * lone * .62;
  bool level = abs(NW + SW - 2. * W) + 2. * abs(N + S - 2. * M) + abs(NE + SE - 2. * E) >= abs(NW + NE - 2. * N) + 2. * abs(W + E - 2. * M) + abs(SW + SE - 2. * S);
  float A = level ? S : W, B = level ? N : E, a = abs(A - M), b = abs(B - M);
  vec2 over = level ? vec2(0., px.y) : vec2(px.x, 0.), along = level ? vec2(px.x, 0.) : vec2(0., px.y);
  if (a >= b) over = -over;
  float mid = .5 * ((a >= b ? A : B) + M), end = max(a, b) * .25;
  vec2 p = uv + over * .5, p1 = p, p2 = p; float l1 = 0., l2 = 0.; bool d1 = false, d2 = false;
  for (int i = 0; i < 7; i++) {
    if (!d1) { p1 -= along * STRIDE[i]; l1 = lum(p1) - mid; d1 = abs(l1) >= end; }
    if (!d2) { p2 += along * STRIDE[i]; l2 = lum(p2) - mid; d2 = abs(l2) >= end; }
    if (d1 && d2) break;
  }
  float t1 = level ? uv.x - p1.x : uv.y - p1.y, t2 = level ? p2.x - uv.x : p2.y - uv.y;
  bool right = ((t1 < t2 ? l1 : l2) < 0.) != (M - mid < 0.);
  return at(uv + over * max(right ? .5 - min(t1, t2) / (t1 + t2) : 0., lone));
}
void main(){
  vec2 uv = gl_FragCoord.xy * uMap.xy;
  vec4 m = texture(uTex, min(uv, uEnd));
  // the page before it breaks has to be exactly the page: no smoothing, no grain
  if (m.a < .01) { o = vec4(m.rgb, 1.); return; }
  vec3 rgb = smoothed(m.rgb, uv, uMap.zw);
  if (uVeil.z > 0.) {
    float y = gl_FragCoord.y, r = (uVeil.x - uVeil.y) * .3;
    rgb = mix(rgb, mix(vec3(.039), vec3(.949, .941, .918), uVeil.w), uVeil.z * smoothstep(uVeil.y, uVeil.y + r, y) * (1. - smoothstep(uVeil.x - r, uVeil.x, y)));
  }
  o = vec4(rgb + (hash2(gl_FragCoord.xy + fract(TIME * 7.) * 61.) - .5) * .022, 1.);
}`;

export class Picture {
  private fbo: WebGLFramebuffer;
  private tex: WebGLTexture;
  private depth: WebGLRenderbuffer;
  private full: [number, number] = [0, 0];
  /** What is in use of it. */
  w = 0;
  h = 0;
  constructor(private gl: GL) {
    this.fbo = gl.createFramebuffer()!;
    this.tex = gl.createTexture()!;
    this.depth = gl.createRenderbuffer()!;
  }
  size(w: number, h: number) {
    if (w === this.full[0] && h === this.full[1]) return;
    const { gl } = this;
    this.full = [w, h];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Start a frame on `part` of it, 0 to 1. */
  begin(part: number) {
    const { gl, full } = this;
    this.w = Math.max(2, Math.round(full[0] * part));
    this.h = Math.max(2, Math.round(full[1] * part));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, this.w, this.h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
  }
  resume() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.fbo);
    this.gl.viewport(0, 0, this.w, this.h);
  }
  /** Put it on the canvas, with the smoothing program. */
  show(p: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }, veil: [number, number, number, number]) {
    const { gl, full } = this;
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); // a phone need not carry it back to memory
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(p.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(p.u.uTex, 0);
    gl.uniform4f(p.u.uMap, this.w / full[0] / gl.drawingBufferWidth, this.h / full[1] / gl.drawingBufferHeight, 1 / full[0], 1 / full[1]);
    gl.uniform4fv(p.u.uVeil, veil);
    gl.uniform2f(p.u.uEnd, (this.w - 0.5) / full[0], (this.h - 0.5) / full[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }
}

/** Decides when to draw and how large. Sixty a second is plenty while something moves; half that, or less, when nothing does. */
export class Pace {
  /** Part of full size. */
  part = 1;
  private most = 1;
  private beat = 16.7;
  private tick = 0;
  private drawn = 0;
  private skipped = 0;
  private late = 1;
  private count = 0;
  /** Never more pixels than this to begin with; the rest is settled by how it goes. */
  start(w: number, h: number, budget: number) {
    this.most = Math.min(1, Math.sqrt(budget / (w * h)));
    this.part = Math.min(this.part, this.most);
  }
  /** Called on every beat of the screen. True when this one should be drawn. */
  due(now: number, resting: boolean): boolean {
    const gap = now - this.tick;
    this.tick = now;
    if (gap > 3 && gap < 60) this.beat += (gap - this.beat) * (gap < this.beat ? 0.3 : 0.004);
    const every = Math.max(1, Math.round((resting ? 31 : 15.5) / this.beat));
    this.skipped += 1;
    if (this.skipped < every && gap < 60) return false;
    this.skipped = 0;
    if (!resting) this.judge(now - this.drawn, every * this.beat);
    this.drawn = now;
    return true;
  }
  /** Behind for a dozen frames: fewer pixels. Keeping up for some seconds: a few more. */
  private judge(took: number, should: number) {
    if (took > 250) return; // it was asleep, not slow
    this.late += (took / should - this.late) * 0.12;
    this.count += 1;
    if (this.late > 1.3 && this.count > 12 && this.part > 0.5) {
      this.part = Math.max(0.5, this.part * 0.86);
      this.most = Math.min(this.most, this.part * 1.08);
      this.late = 1;
      this.count = 0;
    } else if (this.late < 1.06 && this.count > 260 && this.part < this.most) {
      this.part = Math.min(this.most, this.part * 1.05);
      this.count = 0;
    }
  }
}
