/** What fills the shaft: the haze behind everything, dust that turns to streaks as you fall, light pouring past the pieces, and the floor. */
export const BACK_VERT = /* glsl */ `void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., .99999, 1.); }`;
export const BACK_FRAG = /* glsl */ `
uniform vec4 uPush[2]; // where the unbroken page is being pushed at: place, reach, strength
uniform float uPage; out vec4 o;
void main(){
  o = show(air(zone(CAMZ - 110.)));
  if (uPage < .5) return;
  // under a whole page there is only page, but for the light where it gives
  vec2 s = screen(); float a = 0.;
  for (int i = 0; i < 2; i++) { vec2 d = (s - uPush[i].xy) / uPush[i].z; a = max(a, uPush[i].w * exp(-dot(d, d))); }
  a = smoothstep(.04, .4, a); o = vec4(mix(vec3(.949, .941, .918), o.rgb, a), a);
}`;

export const DUST = 150;
export const DUST_VERT = /* glsl */ `
out vec2 vQ; out float vA; flat out float vZ;
void main(){
  float id = float(gl_InstanceID); vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  const float DEEP = 26.;
  vec3 h = vec3(hash(id), hash(id + 200.), hash(id + 400.));
  float d = mod(h.z * DEEP + (CAMZ + TIME * (.10 + .1 * h.x)), DEEP); // it hangs in the air, so it comes up past you as you fall
  float z = CAMZ - DEEP + d;
  vec2 xy = (h.xy - .5) * VIEW * 1.7 + F[1].xy + vec2(sin(TIME * .3 + id), cos(TIME * .23 + id * 2.)) * .12;
  float long_ = min(abs(SPEED) * .055, 3.2);
  vec4 a = project(vec3(xy, z)), b = project(vec3(xy, z - .02 - long_));
  vec2 dir = (a.xy / max(a.w, .02) - b.xy / max(b.w, .02)) * VIEW; float l = length(dir); dir = l > 1e-4 ? dir / l : vec2(1., 0.);
  vec4 c = k.y > 0. ? a : b; float s = (.006 + .011 * h.x * h.y);
  c.xy += (dir * k.y * s / max(c.w, .12) + vec2(-dir.y, dir.x) * k.x * s / max(c.w, .12)) / (VIEW * .5) * c.w;
  gl_Position = a.w < .1 || b.w < .05 ? vec4(2., 2., 2., 1.) : c;
  vQ = k; vZ = z; vA = smoothstep(0., 4., DEEP - (CAMZ - z)) * smoothstep(.0, 1.2, CAMZ - z) * (.35 + .65 * h.y) / (1. + long_ * .9);
}`;
export const DUST_FRAG = /* glsl */ `
in vec2 vQ; in float vA; flat in float vZ; uniform float uInk; out vec4 o;
void main(){ int k = zone(vZ); float a = (1. - vQ.x * vQ.x) * vA; o = uInk > .5 ? vec4(0., 0., 0., a * .30) : vec4(mix(MINT, BONE, .45) * a * .42, 0.); }`;

/** The pieces, black against the light, small. Then smeared away from where the light comes from. */
export const MASK_FRAG = /* glsl */ `out vec4 o; void main(){ o = vec4(0., 0., 0., 1.); }`;
export const GLOW_FRAG = /* glsl */ `
uniform vec2 uSize; out vec4 o;
void main(){ vec2 s = (gl_FragCoord.xy / uSize - .5) * VIEW; float r = length(s - VANISH) / min(VIEW.x, VIEW.y); o = vec4(exp(-r * r * 1.6), 0., 0., 1.); }`;
export const RAYS_FRAG = /* glsl */ `
uniform sampler2D uTex; uniform vec2 uSize; uniform float uPower; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uSize, to = VANISH / VIEW + .5, d = (to - uv) / 26.;
  float a = 0., w = 1., j = hash2(gl_FragCoord.xy); uv += d * j;
  for (int i = 0; i < 22; i++) { a += texture(uTex, uv).r * w; w *= .945; uv += d; }
  o = vec4(MINT * a / 14. * uPower, 0.);
}`;

export const FLOOR_VERT = /* glsl */ `
uniform vec3 uFloor; out vec3 vP; void main(){ vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vP = vec3(k * uFloor.xy, uFloor.z); gl_Position = project(vP); }`;
export const FLOOR_FRAG = /* glsl */ `
in vec3 vP; uniform vec3 uFloor; out vec4 o;
void main(){
  int k = zone(vP.z);
  vec2 g = vP.xy / 1.3, q = abs(fract(g) - .5), w = fwidth(g); vec2 id = floor(g);
  float seam = max(smoothstep(.5 - .006 - w.x, .5, q.x), smoothstep(.5 - .006 - w.y, .5, q.y)), h = hash2(id);
  float r = length(vP.xy) / min(uFloor.x, uFloor.y);
  vec3 c = F[k + 2].rgb * (.030 + .022 * h) * (1.15 - .55 * smoothstep(.2, 1.4, r)) * (1. - seam * .7);
  c += F[k + 3].rgb * seam * .30;
  vec3 t = TORCH.xyz - vP; float d = length(t); c += BONE * TORCH.w * .16 / (1. + d * d * .8);
  o = show(fog(c, vP.z));
}`;
