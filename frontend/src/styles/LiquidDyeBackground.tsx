// WebGL-Shader
import React, { useEffect, useRef } from 'react';
import './LiquidDyeBackground.css';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Unified dark liquid dye shader: left = pink/magenta, right = purple, low-lag
const FRAGMENT_SHADER = `
  precision mediump float;

  uniform vec2 u_resolution;
  uniform float u_time;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      value += amp * noise(p);
      p = rot * p * 2.02 + vec2(11.3, -7.7);
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

    // Adjust speed here (lower = slower, higher = faster)
    float t = u_time * 0.035;

    // Gentle liquid domain warping
    vec2 q = vec2(
      fbm(p * 0.95 + vec2(t * 0.7, -t * 0.5)),
      fbm(p * 0.95 + vec2(-t * 0.55, t * 0.65) + vec2(4.1, 2.3))
    );

    vec2 r = vec2(
      fbm(p * 1.35 + 1.85 * q + vec2(1.4, 7.6) + vec2(t * 0.3, -t * 0.25)),
      fbm(p * 1.35 + 1.85 * q + vec2(6.2, 3.1) + vec2(-t * 0.28, t * 0.32))
    );

    float dye = fbm(p * 1.05 + 1.75 * r - vec2(t * 0.18, t * 0.12));
    float swirl = smoothstep(0.22, 0.86, dye + 0.18 * (q.x - q.y));

    // Reduced 3-tone palette: dark base, pink/magenta dye (left), purple dye (right)
    vec3 darkBase = vec3(0.022, 0.016, 0.042);
    vec3 pinkDye = vec3(0.62, 0.16, 0.48);
    vec3 purpleDye = vec3(0.29, 0.10, 0.56);

    float sideBias = 1.0 - smoothstep(0.15, 0.85, uv.x);
    float hueMix = clamp(
      sideBias * 0.72 + (r.x - 0.5) * 0.35 + (dye - 0.5) * 0.2,
      0.0,
      1.0
    );
    vec3 dyeTone = mix(purpleDye, pinkDye, smoothstep(0.2, 0.85, hueMix));

    vec3 color = darkBase;
    color = mix(color, dyeTone * 0.55, smoothstep(0.14, 0.62, dye));
    color = mix(color, dyeTone, smoothstep(0.38, 0.92, swirl) * 0.82);

    // Soft edge fade into dark background
    float edgeMask = smoothstep(0.0, 0.18, uv.y) * smoothstep(1.0, 0.84, uv.y);
    color = mix(darkBase, color, mix(0.32, 1.0, edgeMask));

    // Subtle dither to reduce banding
    float dither = (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) / 255.0;
    color = max(color + dither, 0.0);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const TestBgAnimation: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    const resLoc = gl.getUniformLocation(program, 'u_resolution');
    const timeLoc = gl.getUniformLocation(program, 'u_time');

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    window.addEventListener('resize', resize);

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let rafId = 0;
    let paused = document.hidden;
    const start = performance.now();

    const render = (now: number) => {
      if (paused) return;

      const elapsed = prefersReducedMotion ? 0 : (now - start) / 1000;

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform1f(timeLoc, elapsed);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    const handleVisibility = () => {
      paused = document.hidden;
      cancelAnimationFrame(rafId);
      if (!paused) {
        rafId = requestAnimationFrame(render);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <div className="tba-root" aria-hidden="true">
      <canvas ref={canvasRef} className="tba-canvas" />
    </div>
  );
};

export default TestBgAnimation;