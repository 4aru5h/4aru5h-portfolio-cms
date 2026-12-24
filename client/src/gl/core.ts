/**
 * Compile and link without holding up the page: where the browser can, the driver works in the
 * background and we look in between frames. Rejects with a readable error.
 */
export async function compile(gl: WebGL2RenderingContext, vert: string, frag: string): Promise<WebGLProgram> {
  const wait = gl.getExtension('KHR_parallel_shader_compile');
  const add = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const vs = add(gl.VERTEX_SHADER, vert);
  const fs = add(gl.FRAGMENT_SHADER, frag);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  while (wait && !gl.isContextLost() && !gl.getProgramParameter(prog, wait.COMPLETION_STATUS_KHR)) {
    await new Promise((r) => setTimeout(r, 12));
  }
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error([gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(prog)].filter(Boolean).join('\n') || 'link failed');
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}
