const VERTEX_SHADER = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 u_resolution;
uniform vec2 u_pointer;
uniform float u_time;
uniform float u_reduced_motion;

const float PI = 3.14159265359;
const float SQRT3 = 1.73205080757;

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

// Signed distance to an equilateral triangle centered at origin with circumradius r
float sdEquilateralTriangle(vec2 p, float r) {
  float k = SQRT3;
  // Scale so circumradius matches r (inradius = r / 2, half-base = r * sqrt(3) / 2)
  float halfBase = r * 0.8660254;
  p.x = abs(p.x) - halfBase;
  p.y = p.y + r * 0.5;
  if (p.x + k * p.y > 0.0) {
    p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
  }
  p.x -= clamp(p.x, -2.0 * halfBase, 0.0);
  return -length(p) * sign(p.y);
}

// Distance from point p to ray starting at origin o in unit direction d (t >= 0)
vec2 rayCoords(vec2 p, vec2 o, vec2 d) {
  vec2 v = p - o;
  float along = dot(v, d);
  float perp = abs(v.x * d.y - v.y * d.x);
  return vec2(along, perp);
}

// Distance from point p to line segment a -> b
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

// Physically inspired visible spectrum (w = 0: deep red ~660nm -> w = 1: deep indigo-blue ~430nm)
vec3 spectralColor(float w) {
  float r = exp(-pow((w - 0.14) / 0.24, 2.0)) * 1.05
          + exp(-pow((w - 0.02) / 0.12, 2.0)) * 0.35;
  float g = exp(-pow((w - 0.45) / 0.23, 2.0)) * 1.02;
  float b = exp(-pow((w - 0.82) / 0.23, 2.0)) * 1.08;

  // Soft optical roll-off at the infrared and ultraviolet edges
  float edge = smoothstep(0.0, 0.08, w) * smoothstep(1.0, 0.90, w);
  return vec3(r, g, b) * (0.35 + 0.65 * edge);
}

// Soft optical caustic interference pattern
float causticPattern(vec2 p, float t) {
  vec2 q = p * 5.2;
  float v = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    q = rot2(0.78 + fi * 0.41) * q;
    q += vec2(
      sin(q.y * 1.35 + t * (0.35 + fi * 0.08)),
      cos(q.x * 1.25 - t * (0.28 + fi * 0.07))
    ) * 0.42;
    v += abs(sin(q.x + cos(q.y)));
  }
  float ridge = pow(clamp(1.0 - v / 3.0, 0.0, 1.0), 3.4);
  return ridge;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / max(u_resolution.y, 1.0);

  // Pointer normalized to [-1, 1]
  vec2 ptr = (u_pointer - 0.5) * 2.0;

  // Deep charcoal optical bench base (#09090b)
  vec3 col = vec3(0.035, 0.036, 0.041);
  float vignette = 1.0 - smoothstep(0.35, 1.45, length(p * vec2(0.72, 1.0)));
  col += vec3(0.012, 0.013, 0.016) * vignette;

  // Prism placement: right of center on desktop so editorial hero sits cleanly on left
  float desktopShift = smoothstep(1.0, 1.45, aspect) * 0.19;
  vec2 prismCenter = vec2(desktopShift, -0.02);
  float prismRadius = mix(0.21, 0.255, smoothstep(0.8, 1.4, aspect));

  // Gentle pointer-driven tilt
  float prismAngle = -0.04 + ptr.x * 0.11;
  vec2 q = rot2(-prismAngle) * (p - prismCenter);

  // Equilateral triangle vertices in prism-local space
  vec2 vTop = vec2(0.0, prismRadius);
  vec2 vLeft = vec2(-prismRadius * 0.8660254, -prismRadius * 0.5);
  vec2 vRight = vec2(prismRadius * 0.8660254, -prismRadius * 0.5);

  // Outward normals of left and right facets
  vec2 nLeft = normalize(vec2(-0.8660254, 0.5));
  vec2 nRight = normalize(vec2(0.8660254, 0.5));

  // Entry point along left facet
  float entryT = clamp(0.55 + ptr.y * 0.11, 0.36, 0.72);
  vec2 pIn = mix(vLeft, vTop, entryT);

  // Incoming light beam direction (in prism-local space)
  float beamTilt = 0.16 - ptr.y * 0.14 - prismAngle * 0.6;
  vec2 dirIn = normalize(vec2(cos(beamTilt), sin(beamTilt)));

  // Prism SDF (slightly rounded micro-bevel for crisp optical edges)
  float dPrism = sdEquilateralTriangle(q, prismRadius) - 0.004;
  float insideMask = smoothstep(0.0025, -0.0025, dPrism);
  float outsideMask = 1.0 - insideMask;

  // 1. Incoming collimated white light beam (left of prism)
  vec2 inRay = rayCoords(q, pIn, -dirIn);
  if (inRay.x > -0.005) {
    float distAlong = max(inRay.x, 0.0);
    float widthCore = 0.0048 + distAlong * 0.003;
    float widthHalo = 0.036 + distAlong * 0.028;
    float core = exp(-pow(inRay.y / widthCore, 2.0));
    float halo = exp(-pow(inRay.y / widthHalo, 2.0));
    float falloff = smoothstep(-0.004, 0.012, inRay.x) * exp(-distAlong * 0.38);
    vec3 whiteLight = vec3(0.94, 0.96, 1.0);
    col += whiteLight * (core * 1.15 + halo * 0.22) * falloff * outsideMask;
  }

  // Faint Fresnel surface reflection off the left facet
  vec2 dirReflect = reflect(dirIn, nLeft);
  vec2 reflRay = rayCoords(q, pIn, dirReflect);
  if (reflRay.x > 0.0) {
    float rBeam = exp(-pow(reflRay.y / (0.007 + reflRay.x * 0.035), 2.0));
    float rFade = smoothstep(0.0, 0.02, reflRay.x) * exp(-reflRay.x * 2.8);
    col += vec3(0.82, 0.86, 0.92) * rBeam * rFade * 0.16 * outsideMask;
  }

  // 2. Physical 2D Snell's law dispersion across 26 spectral bands
  vec3 dispersedOut = vec3(0.0);
  vec3 dispersedIn = vec3(0.0);
  float causticWeight = 0.0;
  vec3 causticTint = vec3(0.0);

  const int BANDS = 26;
  for (int i = 0; i < BANDS; i++) {
    float w = (float(i) + 0.5) / float(BANDS);
    // Cauchy-like refractive index: red ~1.46, violet-blue ~1.63
    float ior = mix(1.45, 1.64, w);

    // Refract at left facet (air -> glass)
    vec2 dirInside = refract(dirIn, nLeft, 1.0 / ior);
    if (length(dirInside) < 0.001) {
      continue;
    }
    dirInside = normalize(dirInside);

    // Intersect internal ray with right facet line (dot(p - vTop, nRight) = 0)
    float denom = dot(dirInside, nRight);
    float tExit = dot(vTop - pIn, nRight) / max(denom, 0.0001);
    vec2 pOut = pIn + dirInside * tExit;

    // Refract at right facet (glass -> air)
    vec2 dirOut = refract(dirInside, -nRight, ior);
    if (length(dirOut) < 0.001) {
      continue;
    }
    dirOut = normalize(dirOut);

    vec3 bandColor = spectralColor(w);

    // Internal refracted beam inside the glass prism
    float dSeg = sdSegment(q, pIn, pOut);
    float inSpread = 0.007 + 0.011 * smoothstep(0.0, tExit, length(q - pIn));
    float inEnergy = exp(-pow(dSeg / inSpread, 2.0));
    dispersedIn += bandColor * inEnergy;

    // External dispersed spectral fan exiting the right facet
    vec2 outRay = rayCoords(q, pOut, dirOut);
    if (outRay.x > -0.01) {
      float dist = max(outRay.x, 0.0);
      float beamWidth = 0.009 + dist * 0.052;
      float beamCore = exp(-pow(outRay.y / beamWidth, 2.0));
      float beamGlow = exp(-pow(outRay.y / (beamWidth * 2.6), 2.0));
      float startMask = smoothstep(-0.008, 0.012, outRay.x);
      float atten = exp(-dist * 0.85);
      float contribution = (beamCore * 0.88 + beamGlow * 0.24) * startMask * atten;
      dispersedOut += bandColor * contribution;

      // Accumulate soft caustic footprint around the fan
      float cZone = exp(-pow(outRay.y / (0.09 + dist * 0.22), 2.0)) * startMask * exp(-dist * 1.15);
      causticWeight += cZone;
      causticTint += bandColor * cZone;
    }
  }

  float normBands = 1.0 / float(BANDS);
  col += dispersedOut * normBands * 3.1 * outsideMask;
  col += dispersedIn * normBands * 1.45 * insideMask;

  // 3. Soft optical caustics on the dark charcoal bench
  float animT = u_time * (1.0 - u_reduced_motion);
  float cPattern = causticPattern(q + vec2(0.0, 0.12), animT);
  float benchPool = exp(-pow(length((q - vec2(0.18, -0.14)) * vec2(0.9, 1.4)), 2.0) * 1.8);
  vec3 normCausticTint = causticTint / max(causticWeight, 0.001);
  float cStrength = clamp(causticWeight * normBands * 2.2, 0.0, 1.0);
  col += mix(vec3(0.75, 0.82, 0.90), normCausticTint, 0.72)
       * cPattern
       * (0.045 * benchPool + 0.095 * cStrength)
       * outsideMask;

  // 4. Glass prism body, internal sheen, and Fresnel facet edges
  float glassBody = insideMask * (0.032 + 0.025 * smoothstep(-prismRadius, prismRadius, q.y - q.x * 0.4));
  col += vec3(0.76, 0.80, 0.88) * glassBody;

  // Subtle internal facet highlight
  float innerRim = smoothstep(0.026, 0.0, abs(dPrism)) * insideMask;
  col += vec3(0.55, 0.62, 0.72) * innerRim * 0.14;

  // Crisp optical edge Fresnel line
  float edgeSharp = exp(-abs(dPrism) * 260.0);
  float edgeGlow = exp(-abs(dPrism) * 42.0);
  // Brighter edge near the light entry & exit zones
  float entryProximity = exp(-length(q - pIn) * 9.0);
  vec2 pOutMid = mix(vTop, vRight, 0.56);
  float exitProximity = exp(-length(q - pOutMid) * 6.5);
  float edgeBoost = 0.24 + 0.55 * entryProximity + 0.42 * exitProximity;
  col += vec3(0.88, 0.91, 0.96) * (edgeSharp * 0.68 + edgeGlow * 0.12) * edgeBoost;

  // Entry-point specular glint where the white beam strikes the glass
  float glint = exp(-length(q - pIn) * 32.0);
  col += vec3(0.98, 0.99, 1.0) * glint * 0.55;

  // Soft tone-mapping (ACES-like shoulder) so bright convergence stays silky
  col = col / (1.0 + col * 0.52);

  // Subtle darkroom film grain to prevent dark-gradient banding
  float grainTime = floor(animT * 24.0) * 0.13;
  float grain = (hash12(gl_FragCoord.xy + grainTime) - 0.5) * 0.024;
  col += vec3(grain);

  // Gentle fade at bottom edge so hero melts seamlessly into the page charcoal (#09090b)
  float bottomFade = smoothstep(0.0, 0.14, uv.y);
  col = mix(vec3(0.035, 0.036, 0.041), col, bottomFade);

  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[prism-shader]', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export function mountPrismShader(
  canvas: HTMLCanvasElement,
  interactiveRoot: HTMLElement,
): () => void {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  })

  if (!gl) {
    canvas.dataset.fallback = 'true'
    return () => {}
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
  if (!vs || !fs) {
    canvas.dataset.fallback = 'true'
    return () => {}
  }

  const program = gl.createProgram()
  if (!program) {
    canvas.dataset.fallback = 'true'
    return () => {}
  }

  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[prism-shader]', gl.getProgramInfoLog(program))
    canvas.dataset.fallback = 'true'
    return () => {}
  }

  gl.useProgram(program)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  )

  const posLoc = gl.getAttribLocation(program, 'a_pos')
  gl.enableVertexAttribArray(posLoc)
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

  const uResolution = gl.getUniformLocation(program, 'u_resolution')
  const uPointer = gl.getUniformLocation(program, 'u_pointer')
  const uTime = gl.getUniformLocation(program, 'u_time')
  const uReducedMotion = gl.getUniformLocation(program, 'u_reduced_motion')

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  let reducedMotion = motionQuery.matches
  let isVisible = true
  let rafId = 0
  let destroyed = false

  const targetPointer = { x: 0.52, y: 0.48 }
  const currentPointer = { x: 0.52, y: 0.48 }
  let startTime = performance.now()
  let lastFrameTime = startTime

  function resize() {
    if (!gl) return
    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = Math.max(1, Math.round(rect.width * dpr))
    const height = Math.max(1, Math.round(rect.height * dpr))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      gl.viewport(0, 0, width, height)
    }
  }

  function renderFrame(now: number) {
    if (!gl || destroyed) return
    resize()

    const dt = Math.min((now - lastFrameTime) / 1000, 0.05)
    lastFrameTime = now

    if (!reducedMotion) {
      const ease = 1 - Math.exp(-dt * 5.5)
      currentPointer.x += (targetPointer.x - currentPointer.x) * ease
      currentPointer.y += (targetPointer.y - currentPointer.y) * ease
    } else {
      currentPointer.x = 0.52
      currentPointer.y = 0.48
    }

    const elapsed = reducedMotion ? 0 : (now - startTime) / 1000

    gl.uniform2f(uResolution, canvas.width, canvas.height)
    gl.uniform2f(uPointer, currentPointer.x, currentPointer.y)
    gl.uniform1f(uTime, elapsed)
    gl.uniform1f(uReducedMotion, reducedMotion ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  function tick(now: number) {
    if (destroyed) return
    renderFrame(now)
    if (!reducedMotion && isVisible) {
      rafId = window.requestAnimationFrame(tick)
    } else {
      rafId = 0
    }
  }

  function startLoop() {
    if (destroyed || rafId) return
    lastFrameTime = performance.now()
    if (reducedMotion) {
      renderFrame(lastFrameTime)
    } else if (isVisible) {
      rafId = window.requestAnimationFrame(tick)
    }
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  function handlePointerMove(event: PointerEvent) {
    if (reducedMotion) return
    const rect = interactiveRoot.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = (event.clientX - rect.left) / rect.width
    const ny = 1 - (event.clientY - rect.top) / rect.height
    targetPointer.x = Math.max(0, Math.min(1, nx))
    targetPointer.y = Math.max(0, Math.min(1, ny))
  }

  function handlePointerLeave() {
    targetPointer.x = 0.52
    targetPointer.y = 0.48
  }

  function handleMotionChange(event: MediaQueryListEvent) {
    reducedMotion = event.matches
    if (reducedMotion) {
      stopLoop()
      renderFrame(performance.now())
    } else {
      startTime = performance.now()
      startLoop()
    }
  }

  const resizeObserver = new ResizeObserver(() => {
    renderFrame(performance.now())
  })
  resizeObserver.observe(canvas)

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0]
      isVisible = entry ? entry.isIntersecting : true
      if (isVisible) {
        startLoop()
      } else {
        stopLoop()
      }
    },
    { threshold: 0.02 },
  )
  intersectionObserver.observe(interactiveRoot)

  interactiveRoot.addEventListener('pointermove', handlePointerMove, {
    passive: true,
  })
  interactiveRoot.addEventListener('pointerleave', handlePointerLeave, {
    passive: true,
  })
  motionQuery.addEventListener('change', handleMotionChange)

  // Initial render
  startLoop()

  return () => {
    destroyed = true
    stopLoop()
    resizeObserver.disconnect()
    intersectionObserver.disconnect()
    interactiveRoot.removeEventListener('pointermove', handlePointerMove)
    interactiveRoot.removeEventListener('pointerleave', handlePointerLeave)
    motionQuery.removeEventListener('change', handleMotionChange)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
    gl.deleteShader(vs)
    gl.deleteShader(fs)
  }
}
