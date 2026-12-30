/** Six strings across the shaft, one for each note of the pitch corrector's own demo phrase, each as far out of tune as it is there. */
import type { GL, Program } from './gl';

/** MIDI notes of demo/demo_autotune.m: what was sung, and the note it should have been. */
export const SUNG = [60.25, 62.3, 64.25, 67.35, 64.3, 60.25];
export const NOTES = [60, 62, 64, 67, 64, 60];
export const NAMES = ['C', 'D', 'E', 'G', 'E', 'C'];
export const STRINGS = SUNG.length;

export const STRING_VERT = /* glsl */ `
uniform vec4 uAt;                // middle, depth, spacing
uniform vec4 uString[${STRINGS}];  // sideways, swing, where it was plucked, phase
uniform float uHalf, uThick, uKind, uPart;
out float vS, vY; out vec3 vP;
const float N = 72.;
void main(){
  int i = gl_InstanceID; float t = float(gl_VertexID >> 1) / N, side = float(gl_VertexID & 1) * 2. - 1.;
  vec4 s = uString[i]; float x = (float(i) - ${((STRINGS - 1) / 2).toFixed(1)}) * uAt.w;
  float env = sin(t * 3.14159), y = (t * 2. - 1.) * uHalf, swing = 0.;
  if (uKind < .5) {
    // a plucked string: the kink runs both ways and turns round at the ends
    float p = clamp(s.z, .06, .94), a = s.w, w = 0.;
    for (int n = 1; n < 6; n++) { float f = float(n); w += sin(f * 3.14159 * p) * sin(f * 3.14159 * t) * cos(f * a) / (f * f); }
    swing = w * s.y * .7;
    // passing between them, they are pushed apart
    float c = uPart * exp(-pow((y - 0.) / (uHalf * .8), 2.)) ;
    swing += sign(x + .0001) * c;
    x += s.x + swing;
  }
  if (uKind > 1.5) {
    // the blur of a string that is moving
    float p = clamp(s.z, .06, .94), tri = min(t / p, (1. - t) / (1. - p));
    x += s.x; vec4 b = project(vec3(uAt.x + x + side * tri * s.y * .8, uAt.y + y, uAt.z));
    gl_Position = s.y > .004 ? b : vec4(2., 2., 2., 1.); vS = side; vY = tri * min(1., s.y * 14.); vP = vec3(uAt.xyz); return;
  }
  float near = uKind < .5 ? 1. : .34;
  vP = vec3(uAt.x + x, uAt.y + y, uAt.z);
  vec4 q = project(vP); q.x += side * max(uThick * near, .0085 * q.w * near) / (VIEW.x * .5);
  gl_Position = q; vS = side; vY = t;
}`;
export const STRING_FRAG = /* glsl */ `
in float vS, vY; in vec3 vP; uniform float uKind, uLit; out vec4 o;
void main(){
  if (uKind > 1.5) { o = vec4(0., 0., 0., vY * (.22 + .34 * pow(abs(vS), 5.))); return; }
  vec3 c = uKind < .5 ? mix(INK, vec3(.30), smoothstep(.34, .0, abs(vS + .3)) * .8) : mix(vec3(.05, .30, .15), MINT * .72, uLit);
  if (uKind > .5 && uLit < .5 && fract(vY * 46.) > .5) discard;
  o = show(fog(c, vP.z));
}`;

export interface Wire {
  /** Sideways offset of a string that is out of tune, in units; and where it is heading. */
  x: number;
  swing: number;
  at: number;
  phase: number;
}
export class Strings {
  wires: Wire[] = Array.from({ length: STRINGS }, () => ({ x: 0, swing: 0, at: 0.5, phase: 0 }));
  private bare: WebGLVertexArrayObject;
  private data = new Float32Array(STRINGS * 4);
  constructor(private gl: GL, private prog: Program) {
    this.bare = gl.createVertexArray()!;
  }
  step(dt: number, tuned: number, spread: number) {
    this.wires.forEach((w, i) => {
      const cents = (SUNG[i] - NOTES[i]) * 100;
      const to = (1 - tuned) * (cents / 100) * spread * 0.95;
      w.x += (to - w.x) * (1 - Math.exp(-dt * 13));
      w.swing *= Math.exp(-dt * 2.1);
      w.phase += dt * (34 + i * 2.6);
    });
  }
  /** What a moving string darkens as it swings. Drawn after everything solid, over whatever is behind it. */
  drawBlur() {
    const { gl, prog: { p, u } } = this;
    gl.useProgram(p);
    gl.uniform1f(u.uKind, 2);
    gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.bare);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 146, STRINGS);
    gl.blendFunc(gl.ONE, gl.ONE);
  }
  draw(at: [number, number, number, number], half: number, thick: number, part: number, tuned: number) {
    const { gl, prog: { p, u } } = this;
    this.wires.forEach((w, i) => this.data.set([w.x, w.swing, w.at, w.phase], i * 4));
    gl.useProgram(p);
    gl.uniform4fv(u.uAt, at);
    gl.uniform4fv(u.uString, this.data);
    gl.uniform1f(u.uHalf, half);
    gl.uniform1f(u.uThick, thick);
    gl.uniform1f(u.uPart, part);
    gl.bindVertexArray(this.bare);
    for (const kind of [1, 0]) {
      gl.uniform1f(u.uKind, kind);
      gl.uniform1f(u.uLit, tuned);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 146, STRINGS);
    }

  }
}
