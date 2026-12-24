"use client";

import React, { useEffect, useRef } from "react";

export function WebGLWaveCanvas({
  waves = 2,
  height = 48,
  className = "",
}: {
  waves?: 1 | 2;
  height?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true });
    if (!gl) return;

    const calm =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const p = gl.createProgram();
    if (!p) return;

    const add = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    };

    add(
      gl.VERTEX_SHADER,
      "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"
    );
    add(
      gl.FRAGMENT_SHADER,
      waves === 2
        ? `precision mediump float;uniform vec2 r;uniform float t;
void main(){vec2 u=gl_FragCoord.xy/r;float o=0.;
for(int i=0;i<2;i++){float f=float(i);
o+=smoothstep(.035,0.,abs(u.y-.5-.3*sin(u.x*8.+t+f*1.6)*sin(u.x*3.14)))*(.5-f*.25);}
gl_FragColor=vec4(vec3(.3,.42,.75)*o,o);}`
        : `precision mediump float;uniform vec2 r;uniform float t;
void main(){vec2 u=gl_FragCoord.xy/r;
float o=.45*smoothstep(.04,0.,abs(u.y-.5-.3*sin(u.x*9.+t)*sin(u.x*3.14)));
gl_FragColor=vec4(vec3(.3,.42,.75)*o,o);}`
    );

    gl.linkProgram(p);
    gl.useProgram(p);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const R = gl.getUniformLocation(p, "r");
    const T = gl.getUniformLocation(p, "t");

    let rafId = 0;
    const draw = (ms: number) => {
      if (c.width !== c.clientWidth && c.clientWidth > 0) {
        c.width = c.clientWidth;
        c.height = height;
        gl.viewport(0, 0, c.width, height);
      }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(R, c.width || 1, height);
      gl.uniform1f(T, calm ? 0 : ms / 1200);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!calm) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      gl.deleteProgram(p);
      if (buf) gl.deleteBuffer(buf);
    };
  }, [waves, height]);

  return (
    <canvas
      ref={canvasRef}
      className={`ed-webgl-wave ${className}`}
      style={{ height: `${height}px` }}
      aria-hidden="true"
    />
  );
}
