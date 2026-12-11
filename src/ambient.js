// The static gradient and both renderers share the graphite-to-violet colour ramp.
const graphite = [21, 21, 21], violet = [117, 52, 242];
const gradientStops = [
  [0, 0], [.10, 0], [.25, 23], [.48, 73], [.68, 137], [.81, 181], [.94, 237], [1, 255],
];
const tones = Uint32Array.from({ length: 256 }, (_, i) => {
  const [r, g, b] = graphite.map((from, k) => Math.round(from + (violet[k] - from) * i / 255));
  return 0xff000000 | r | g << 8 | b << 16;
});
const tone = light => tones[Math.max(0, Math.min(255, Math.round(light)))];

function smooth(from, to, value) {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

// Sample the damped reflection once. Each cell sees the same curve with a
// travel delay measured from the activated control.
const rippleHz = 160;
const ripple = Float32Array.from({ length: 240 }, (_, index) => {
  const age = index / rippleHz;
  return Math.sin(9.8 * age) * Math.exp(-2.8 * age) * (1 - smooth(1.05, 1.49, age));
});

function colorMap() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  return { canvas, ctx, pixels: null };
}

function sizeMap(map, width, height) {
  map.canvas.width = width;
  map.canvas.height = height;
  map.pixels = map.ctx.createImageData(width, height);
  map.pixels.data.fill(255);
}

// Software compositing uses one reusable, pre-sized raster. Each printed dot
// samples the interpolated light field once, then writes its 4×4 footprint.
function dotRaster(ctx, width, height, pitch, columns, rows) {
  const dotsX = Math.ceil(width / pitch), dotsY = Math.ceil(height / pitch);
  ctx.canvas.width = dotsX * 4;
  ctx.canvas.height = dotsY * 4;
  const image = ctx.createImageData(dotsX * 4, dotsY * 4);
  const target = new Uint32Array(image.data.buffer);
  const positions = new Uint16Array(dotsX), mixes = new Float32Array(dotsX);
  const line = new Float32Array(columns * 4);
  for (let x = 0; x < dotsX; x++) {
    const u = Math.max(0, Math.min(columns - 1.001, (x + .5) * columns / dotsX - .5));
    positions[x] = Math.floor(u) * 4;
    mixes[x] = u - Math.floor(u);
  }
  return light => {
    const stride = image.width;
    for (let y = 0; y < dotsY; y++) {
      const v = Math.max(0, Math.min(rows - 1.001, (y + .5) * rows / dotsY - .5));
      const row = Math.floor(v) * line.length, t = v - Math.floor(v);
      for (let i = 0; i < line.length; i++) line[i] = light[row+i] + t * (light[row+line.length+i] - light[row+i]);
      for (let x = 0; x < dotsX; x++) {
        const i = positions[x], mix = mixes[x];
        const base = line[i] + mix * (line[i+4] - line[i]);
        const d = line[i+3] + mix * (line[i+7] - line[i+3]) - 128;
        const corner = tone(base);
        const edge = tone(base + .22 * d);
        const center = tone(base + d);
        const k = 4 * (y * stride + x);
        target[k] = target[k+3] = target[k+3*stride] = target[k+3*stride+3] = corner;
        target[k+1] = target[k+2] = target[k+3*stride+1] = target[k+3*stride+2] = edge;
        target[k+stride] = target[k+stride+3] = target[k+2*stride] = target[k+2*stride+3] = edge;
        target[k+stride+1] = target[k+stride+2] = target[k+2*stride+1] = target[k+2*stride+2] = center;
      }
    }
    ctx.putImageData(image, 0, 0);
  };
}

function shadowRows(count) {
  return Array.from({ length: count }, (_, index) => {
    const y = (index + .5) / count;
    const end = gradientStops.findIndex(stop => stop[0] >= y);
    const a = gradientStops[end - 1], b = gradientStops[end];
    const t = (y - a[0]) / (b[0] - a[0]);
    // At the foot of the design the dots gradually dissolve into a broad sheen.
    const blur = smooth(.75, .99, y);
    const strength = 12 + 44 * smooth(.11, .78, y);
    return {
      y, base: a[1] + t * (b[1] - a[1]), diffuse: strength * (.12 + .25 * blur),
      specular: strength * (1 - .965 * blur),
    };
  });
}

// Red holds the diffuse intensity; alpha holds the signed highlight.
// Linear texture filtering interpolates a few thousand light samples; the GPU
// draws the fine square dot pattern at the display resolution in a single pass.
function gpuPanel() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  canvas.className = 'ambient-gpu';
  canvas.setAttribute('aria-hidden', 'true');
  let program, buffer, texture, dotCount, columns = 0, rows = 0;
  function compile(kind, source) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }
  function init() {
    const vert = compile(gl.VERTEX_SHADER, `
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        gl_Position = vec4(position, 0., 1.);
        uv = .5 + position * vec2(.5, -.5);
      }`);
    const frag = compile(gl.FRAGMENT_SHADER, `
      precision highp float;
      varying vec2 uv;
      uniform sampler2D lightMap;
      uniform vec2 dots;
      void main() {
        vec4 metal = texture2D(lightMap, uv);
        vec2 center = abs(fract(uv * dots) - .5);
        float mask = 1. - smoothstep(.20, .35, max(center.x, center.y));
        float light = clamp(metal.r + (metal.a - 128./255.) * mask, 0., 1.);
        gl_FragColor = vec4(mix(vec3(${graphite.join(', ')}), vec3(${violet.join(', ')}), light) / 255., 1.);
      }`);
    program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return false; }
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    dotCount = gl.getUniformLocation(program, 'dots');
    columns = rows = 0;
    return true;
  }
  if (!init()) return null;
  return {
    canvas, init,
    resize(w, h, nx, ny) {
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(dotCount, nx, ny);
    },
    paint(pixels, w, h) {
      if (columns !== w || rows !== h) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        columns = w; rows = h;
      }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      canvas.remove();
      canvas.width = canvas.height = 0;
    },
  };
}

/** Mount once on the persistent backdrop, then toggle activity as the scene changes. */
export function createAmbient(canvas) {
  const empty = { setActive() {}, impulse() {}, transition() {}, destroy() {} };
  if (!canvas) return empty;
  // Build the optional graphics context on its own canvas. An unavailable or
  // lost GPU never prevents the original Canvas 2D backdrop from rendering.
  const ctx = canvas.getContext('2d');
  if (!ctx) return empty;
  const gpu = canvas.parentElement?.classList.contains('ambient-surface') ? gpuPanel() : null;
  let usingGpu = !!gpu;
  if (gpu) canvas.after(gpu.canvas);

  const surface = colorMap();
  if (!surface.ctx) return empty;
  let rasterize;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const economical = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
  const interval = 1000 / 60;
  let active = false, disposed = false, unavailable = false;
  let rows = [], frame = 0, last = null, nextPaint = 0, seconds = 0;
  let resolution = 1, expensiveFrames = 0, lastVsync = null;
  let layoutChanged = true;
  let displacement, velocity, aspect = 1;
  let lastTap = -Infinity, wakeUntil = 0, pendingTap = null;
  const crossings = [];
  let driftLayer;
  const waveLayers = [];
  const panel = canvas.closest('.app');
  let lastLayerWave = -Infinity;

  function lightSprite(name, stops) {
    const sprite = document.createElement('canvas');
    sprite.className = name;
    sprite.width = sprite.height = 96;
    const brush = sprite.getContext('2d');
    if (brush) {
      const gradient = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
      for (const [radius, color] of stops) gradient.addColorStop(radius, color);
      brush.fillStyle = gradient;
      brush.fillRect(0, 0, 96, 96);
    }
    return sprite;
  }

  // On software renderers, repainting a canvas behind several frosted panels
  // can stall the entire UI. Keep the last textured frame and animate two
  // cached layers using only transforms and opacity.
  function useCompositedLight() {
    if (!panel || !canvas.parentElement || driftLayer) return;
    driftLayer = lightSprite('ambient-drift', [[0, '#7534f26b'], [1, '#7534f200']]);
    canvas.parentElement.append(driftLayer);
    for (let i = 0; i < 3; i++) {
      const layer = lightSprite('ambient-ripple', [[0, '#7534f200'], [.34, '#7534f200'], [.57, '#7534f280'], [1, '#7534f200']]);
      canvas.parentElement.append(layer);
      waveLayers.push(layer);
    }
    panel.classList.add('ambient-lite');
    resume();
  }

  function lightWave(x, y, strength) {
    const now = performance.now();
    if (now - lastLayerWave < 75) return;
    const rippleLayer = waveLayers.find(layer => !layer.getAnimations().length);
    if (!rippleLayer) return;
    lastLayerWave = now;
    rippleLayer.style.left = 100 * Math.max(0, Math.min(1, x)) + '%';
    rippleLayer.style.top = 100 * Math.max(0, Math.min(1, y)) + '%';
    rippleLayer.animate([
      { transform: 'translate(-50%, -50%) scale(.12)', opacity: 0 },
      { opacity: .75 * strength, offset: .25 },
      { transform: 'translate(-50%, -50%) scale(1.7)', opacity: 0 },
    ], { duration: 1280, easing: 'cubic-bezier(.22,.62,.34,1)' });
  }

  function layout() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return false;
    // Cap backing pixels independently of the phone's often very high screen DPR.
    const ratio = resolution * Math.min(window.devicePixelRatio || 1, economical ? 1 : 1.4,
      Math.sqrt((economical ? 320000 : 660000) / (width * height)));
    const pitch = Math.max(4, Math.min(5.5, width / 84));
    const columns = Math.max(16, Math.min(52, Math.ceil(width / 10)));
    const count = Math.max(20, Math.min(92, Math.ceil(height / 12)));
    if (usingGpu) gpu.resize(Math.round(width * ratio), Math.round(height * ratio), width / pitch, height / pitch);
    else rasterize = dotRaster(ctx, width, height, pitch, columns, count);
    if (surface.canvas.width !== columns || surface.canvas.height !== count || !displacement) {
      sizeMap(surface, columns, count);
      rows = shadowRows(count);
      displacement = new Float32Array(count * columns);
      velocity = new Float32Array(count * columns);
    }
    aspect = height / width;
    for (const crossing of crossings) crossing.delay = null;
    ctx.imageSmoothingEnabled = true;
    layoutChanged = false;
    return true;
  }

  function clearWake() {
    wakeUntil = 0;
    pendingTap = null;
    displacement?.fill(0);
    velocity?.fill(0);
  }

  function applyTap(tap) {
    const columns = surface.canvas.width;
    const spread = .16 + .045 * tap.strength;
    const falloff = .5 / (spread * spread);
    const footer = smooth(.73, .94, tap.y);
    let cell = 0;
    for (const row of rows) {
      const inward = Math.max(0, tap.y - row.y);
      // The glass footer has almost no dots. A touch there pulls the adjacent
      // reflective band inward, so its wake also appears above the controls.
      const center = tap.x + (.5 - tap.x) * Math.min(.7, 1.8 * inward) * footer;
      const verticalSpread = spread + (inward ? .28 * footer : 0);
      const dy = (row.y - tap.y) * aspect / verticalSpread;
      for (let x = 0; x < columns; x++, cell++) {
        const dx = (x + .5) / columns - center;
        const distance = dx * dx * falloff + .5 * dy * dy;
        if (distance < 7) {
          velocity[cell] = Math.min(5.5, velocity[cell] + 5.1 * tap.strength * Math.exp(-distance));
        }
      }
    }
  }

  function stepWake(now, elapsed) {
    if (!wakeUntil) return;
    if (now >= wakeUntil) { clearWake(); return; }
    if (pendingTap) { applyTap(pendingTap); pendingTap = null; }
    // The light map doubles as a damped membrane. A tap adds velocity to its
    // neighbours, then the regular frame loop transports that energy outwards.
    const columns = surface.canvas.width, count = displacement.length;
    const dt = Math.min(elapsed, .105);
    const steps = Math.ceil(dt / .035);
    if (!steps) return;
    const h = dt / steps;
    for (let step = 0; step < steps; step++) {
      for (let i = 0; i < count; i++) {
        const z = displacement[i], x = i % columns;
        const left = displacement[x ? i - 1 : i], right = displacement[x + 1 < columns ? i + 1 : i];
        const up = displacement[i >= columns ? i - columns : i], down = displacement[i + columns < count ? i + columns : i];
        const curvature = 108 * (left + right - 2 * z) + 77 * (up + down - 2 * z);
        velocity[i] += h * (curvature - 37 * z - 4.6 * velocity[i]);
      }
      for (let i = 0; i < count; i++) displacement[i] += h * velocity[i];
    }
  }

  function paint() {
    const background = surface.pixels.data;
    const cols = surface.canvas.width;
    const drift = .065 * Math.sin(seconds * .61);
    while (crossings.length && seconds - crossings[0].start >= 2.7) crossings.shift();
    for (const crossing of crossings) {
      if (crossing.delay) continue;
      // Calculate the elliptical wavefront once per gesture or resize. It
      // remains legible across the width of a tall handset and a wide tablet.
      const sx = .7 + .3 * Math.min(1, 1 / aspect), sy = .7 + .3 * Math.min(1, aspect);
      crossing.delay = new Float32Array(cols * rows.length);
      let cell = 0;
      for (const row of rows) {
        const dy = (row.y - crossing.y) * sy;
        for (let x = 0; x < cols; x++) {
          const dx = ((x + .5) / cols - crossing.x) * sx;
          crossing.delay[cell++] = .84 * Math.sqrt(dx * dx + dy * dy);
        }
      }
    }
    let pixel = 0;
    for (const row of rows) {
      const { y } = row;
      // The reflection travels along the panel even in idle. Its lighter and
      // darker sides move in opposite directions, following the original folds.
      const bend = .143 * Math.sin(seconds * .94 - 4.5 * y) + .079 * Math.sin(seconds * .72 + 6.1 * y);
      const main = -.18 + .63 * Math.exp(-(((y - .644 - drift) / .28) ** 2)) + bend;
      const rim = .45 + .62 * (1 - Math.exp(-((y / .25) ** 2))) - .16 * smooth(.65, 1, y) - .73 * bend;
      const mainWidth = .36 - .10 * smooth(.47, .67, y);
      const rimWidth = .22 + .075 * (1 - smooth(.12, .45, y));
      const breath = .96 + .20 * Math.cos(seconds * 1.04 - y * 3.2);
      for (let x = 0; x < cols; x++, pixel += 4) {
        const u = (x + .5) / cols;
        const cell = pixel / 4;
        let crest = 0, sweep = 0;
        for (let i = 0; i < crossings.length; i++) {
          const crossing = crossings[i];
          const age = seconds - crossing.start - crossing.delay[cell];
          const sample = Math.floor(age * rippleHz);
          if (sample < 0 || sample >= ripple.length) continue;
          const mix = age * rippleHz - sample;
          const amplitude = ripple[sample] + ((ripple[sample + 1] ?? 0) - ripple[sample]) * mix;
          const value = crossing.strength * amplitude / (1 + crossing.delay[cell]);
          crest += value;
          sweep += (u - crossing.x) * value;
        }
        crest = Math.min(1, Math.max(-.55, crest));
        const sweptMain = main + .55 * sweep, sweptRim = rim - .32 * sweep;
        const height = wakeUntil ? displacement[cell] : 0;
        const tilt = wakeUntil ? (displacement[x ? cell - 1 : cell] - displacement[x + 1 < cols ? cell + 1 : cell]) : 0;
        const bendAtTap = .27 * height + .6 * tilt;
        const a = (u - sweptMain - bendAtTap) / mainWidth, b = (u - sweptRim + .7 * bendAtTap) / rimWidth;
        const a2 = a * a;
        const light = Math.min(1, Math.exp(-a2 * a2) * (.76 + .31 * u) + Math.exp(-b * b * 1.4)) * breath;
        const reflected = (.54 + .46 * light) * crest;
        const glow = light * row.diffuse + 32 * reflected + 10 * height + 12 * tilt;
        const shine = glow + light * row.specular + 39 * reflected + 15 * height + 23 * tilt;
        background[pixel] = row.base + glow;
        background[pixel + 3] = 128 + shine - glow;
      }
    }
    if (usingGpu) gpu.paint(background, cols, rows.length);
    else rasterize(background);
  }

  function cancel() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function draw(now) {
    frame = 0;
    if (disposed || !active || document.hidden || unavailable) return;
    if (layoutChanged && !layout()) return;
    if (!motion.matches) frame = requestAnimationFrame(draw);
    const lateVsync = lastVsync !== null && now - lastVsync > 1.65 * interval;
    lastVsync = now;
    if (last !== null && now + .8 < nextPaint) return;
    const started = performance.now();
    const elapsed = last !== null && !motion.matches ? Math.min((now - last) / 1000, .06) : 0;
    seconds += elapsed;
    stepWake(now, elapsed);
    nextPaint = (last === null || now - nextPaint >= interval ? now : nextPaint) + interval;
    last = now;
    paint();
    // Drop backing pixels only after sustained pressure. Keep the simulation
    // grid and wave phases intact while the compositor scales the lighter frame.
    expensiveFrames = lateVsync || performance.now() - started > interval * .68
      ? expensiveFrames + 1 : Math.max(0, expensiveFrames - 1);
    if (expensiveFrames >= 10 && !usingGpu) useCompositedLight();
    else if (usingGpu && expensiveFrames >= 10) {
      if (resolution > .72) resolution = Math.max(.72, resolution - .14);
      else {
        usingGpu = false;
        gpu.canvas.hidden = true;
      }
      expensiveFrames = 0;
      layoutChanged = true;
    }
  }

  function resume() {
    cancel();
    if (driftLayer) {
      const paused = disposed || !active || document.hidden || motion.matches;
      driftLayer.style.animationPlayState = paused ? 'paused' : 'running';
      if (paused) for (const layer of waveLayers) for (const animation of layer.getAnimations()) animation.cancel();
      return;
    }
    last = lastVsync = null;
    if (!active || document.hidden || unavailable || motion.matches) {
      if (wakeUntil) clearWake();
      crossings.length = 0;
      lastTap = -Infinity;
    }
    if (!disposed && active && !document.hidden && !unavailable) frame = requestAnimationFrame(draw);
  }

  function resize() { layoutChanged = true; resume(); }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (observer) observer.observe(canvas);
  else window.addEventListener('resize', resize);
  function lost(event) { event.preventDefault(); unavailable = true; resume(); }
  function restored() { unavailable = false; resize(); }
  function gpuLost(event) {
    event.preventDefault();
    usingGpu = false;
    gpu.canvas.hidden = true;
    resize();
  }
  function gpuRestored() {
    if (driftLayer) return;
    usingGpu = gpu.init();
    gpu.canvas.hidden = !usingGpu;
    resize();
  }
  gpu?.canvas.addEventListener('webglcontextlost', gpuLost);
  gpu?.canvas.addEventListener('webglcontextrestored', gpuRestored);
  canvas.addEventListener('contextlost', lost);
  canvas.addEventListener('contextrestored', restored);
  document.addEventListener('visibilitychange', resume);
  if (motion.addEventListener) motion.addEventListener('change', resume);
  else motion.addListener(resume);

  return {
    setActive(value) {
      if (disposed || active === Boolean(value)) return;
      active = Boolean(value);
      resume();
    },
    impulse(x = .5, y = .5, strength = 1) {
      if (!active || disposed || unavailable || document.hidden || motion.matches ||
          !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(strength) || strength <= 0) return;
      const now = performance.now(), gap = now - lastTap;
      if (driftLayer) { lightWave(x, y, strength); return; }
      if (gap < 140) return;
      // Repeated taps share a fixed-size field, with a short recovery time so
      // rapid pointer events cannot accumulate an abrupt highlight.
      lastTap = now;
      wakeUntil = now + 2100;
      pendingTap = {
        x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)),
        strength: Math.min(1, strength) * Math.min(1, gap / 400),
      };
    },
    transition(x = .5, y = .5, strength = 1) {
      if (!active || disposed || unavailable || document.hidden || motion.matches ||
          !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(strength) || strength <= 0) return;
      x = Math.max(0, Math.min(1, x));
      y = Math.max(0, Math.min(1, y));
      strength = Math.min(1, strength);
      if (driftLayer) { lightWave(x, y, strength); return; }
      const previous = crossings[crossings.length - 1];
      if (previous && seconds - previous.start < .16) {
        if (Math.abs(x - previous.x) + Math.abs(y - previous.y) < .045) {
          previous.strength = Math.max(strength, previous.strength);
          return;
        }
        previous.strength *= .6;
      }
      if (crossings.length >= (economical ? 2 : 3)) crossings.shift();
      crossings.push({ x, y, strength, start: seconds, delay: null });
    },
    destroy() {
      disposed = true;
      cancel();
      for (const layer of waveLayers) layer.remove();
      driftLayer?.remove();
      panel?.classList.remove('ambient-lite');
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('contextlost', lost);
      canvas.removeEventListener('contextrestored', restored);
      document.removeEventListener('visibilitychange', resume);
      if (motion.removeEventListener) motion.removeEventListener('change', resume);
      else motion.removeListener(resume);
      if (gpu) {
        gpu.canvas.removeEventListener('webglcontextlost', gpuLost);
        gpu.canvas.removeEventListener('webglcontextrestored', gpuRestored);
        gpu.destroy();
      }
      surface.canvas.width = 0; rasterize = null;
      surface.pixels = null;
      displacement = velocity = pendingTap = null;
      crossings.length = 0;
      rows = [];
    },
  };
}
