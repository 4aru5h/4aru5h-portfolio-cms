/** Lightning. Each strike is one jagged line with a few branches, made when it is asked for and gone in half a second. */
import { attribute, type GL, type Program } from './gl';

export const BOLT_VERT = /* glsl */ `
layout(location=0) in vec4 a; layout(location=1) in vec4 b; // two ends: x y, how far along, strength | which strike
uniform vec4 uBolt[6]; // age, seed, depth
out float vS, vA;
void main(){
  int k = gl_VertexID; float end = (k == 1 || k == 3) ? 1. : 0., side = k > 1 ? 1. : -1.;
  vec4 u = uBolt[int(b.w)]; float age = u.x;
  vec4 p = project(vec3(a.xy, u.z)), q = project(vec3(b.xy, u.z)), at = mix(p, q, end);
  vec2 d = (q.xy / q.w - p.xy / p.w) * VIEW; d = length(d) > 1e-5 ? normalize(d) : vec2(0., 1.);
  float show = step(a.z, age * 9.) * (exp(-age * 7.) + .55 * exp(-pow((age - .13) * 26., 2.)) + .3 * exp(-pow((age - .24) * 30., 2.)));
  at.xy += (vec2(-d.y, d.x) * side * .15 + d * (end * 2. - 1.) * .02) * (.4 + a.w) / (VIEW * .5) * at.w;
  vS = side; vA = age < 0. || age > .7 ? 0. : show * a.w;
  gl_Position = vA < .004 ? vec4(2., 2., 2., 1.) : at;
}`;
export const BOLT_FRAG = /* glsl */ `
in float vS, vA; out vec4 o;
void main(){ float d = abs(vS), core = smoothstep(.13, .05, d), glow = pow(1. - d, 3.); o = vec4((vec3(.93, 1., .96) * core * 1.6 + MINT * glow * .75) * min(vA, 1.3), 0.); }`;

const MAX = 6;
const SEGS = 220;
export class Storm {
  private vao: WebGLVertexArrayObject;
  private vbo: WebGLBuffer;
  private rows = new Float32Array(MAX * SEGS * 8);
  private count = new Array<number>(MAX).fill(0);
  private born = new Array<number>(MAX).fill(-9);
  private next = 0;
  private info = new Float32Array(MAX * 4);
  constructor(private gl: GL, private prog: Program) {
    this.vao = gl.createVertexArray()!;
    this.vbo = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.rows.byteLength, gl.DYNAMIC_DRAW);
    attribute(gl, 0, 4, gl.FLOAT, 32, 0, 1);
    attribute(gl, 1, 4, gl.FLOAT, 32, 16, 1);
    gl.bindVertexArray(null);
  }
  strike(x0: number, y0: number, x1: number, y1: number, z: number, now: number) {
    const slot = this.next;
    this.next = (this.next + 1) % MAX;
    const segs: number[] = [];
    const rand = () => Math.random() - 0.5;
    const run = (ax: number, ay: number, bx: number, by: number, power: number, t0: number, t1: number, depth: number) => {
      let pts: [number, number][] = [[ax, ay], [bx, by]];
      let amp = Math.hypot(bx - ax, by - ay) * 0.19;
      for (let i = 0; i < (depth ? 4 : 6); i += 1, amp *= 0.54) {
        const out: [number, number][] = [pts[0]];
        for (let j = 1; j < pts.length; j += 1) {
          const [p, q] = [pts[j - 1], pts[j]];
          const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          const o = rand() * amp;
          out.push([(p[0] + q[0]) / 2 - ((q[1] - p[1]) / l) * o, (p[1] + q[1]) / 2 + ((q[0] - p[0]) / l) * o], q);
        }
        pts = out;
      }
      const n = pts.length - 1;
      for (let j = 0; j < n && segs.length < SEGS * 8; j += 1) {
        const t = t0 + ((t1 - t0) * j) / n;
        const s = power * (depth ? 1 - j / n : 1);
        segs.push(...pts[j], t, s, ...pts[j + 1], t, slot);
        if (depth < 2 && Math.random() < (depth ? 0.05 : 0.11) && j > 3) {
          const [dx, dy] = [bx - ax, by - ay];
          const a = Math.atan2(dy, dx) + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.6);
          const l = Math.hypot(dx, dy) * (0.12 + Math.random() * 0.22);
          run(...pts[j], pts[j][0] + Math.cos(a) * l, pts[j][1] + Math.sin(a) * l, power * 0.5, t, Math.min(1, t + 0.25), depth + 1);
        }
      }
    };
    run(x0, y0, x1, y1, 1, 0, 1, 0);
    this.count[slot] = Math.min(SEGS, segs.length / 8);
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, slot * SEGS * 32, new Float32Array(segs.slice(0, SEGS * 8)));
    this.born[slot] = now;
    this.info[slot * 4 + 2] = z;
  }
  /** How bright it is right now, for lighting everything else. */
  flash(now: number) {
    let f = 0;
    for (const b of this.born) {
      const a = now - b;
      if (a >= 0 && a < 0.8) f += Math.exp(-a * 7) + 0.6 * Math.exp(-(((a - 0.13) * 26) ** 2)) + 0.3 * Math.exp(-(((a - 0.24) * 30) ** 2));
    }
    return Math.min(2.2, f);
  }
  draw(now: number) {
    const { gl, prog } = this;
    let any = false;
    for (let i = 0; i < MAX; i += 1) {
      const a = now - this.born[i];
      this.info[i * 4] = a >= 0 && a < 0.7 ? a : -1;
      any ||= a >= 0 && a < 0.7;
    }
    if (!any) return;
    gl.useProgram(prog.p);
    gl.uniform4fv(prog.u.uBolt, this.info);
    // where two lengths meet they must not add up, or the line turns to beads
    gl.blendEquation(gl.MAX);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    for (let i = 0; i < MAX; i += 1) {
      if (this.info[i * 4] < 0) continue;
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, i * SEGS * 32);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, i * SEGS * 32 + 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count[i]);
    }
    gl.blendEquation(gl.FUNC_ADD);
  }
}
