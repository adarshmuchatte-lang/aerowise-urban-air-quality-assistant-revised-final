import { cityVector, createGlobeProjector } from "./scene-math.mjs";

(() => {
  "use strict";
  const viewport = document.getElementById("planet-viewport");
  const canvas = document.getElementById("earth-canvas");
  const starCanvas = document.getElementById("star-canvas");
  const markerRoot = document.getElementById("planet-labels");
  const renderStatus = document.getElementById("render-status");
  if (!viewport || !canvas || !markerRoot) return;

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;
  const intro = document.getElementById("intro-loader");
  let introTimer = null;
  const finishIntro = () => {
    if (intro) intro.classList.add("done");
    if (introTimer !== null) window.clearTimeout(introTimer);
    introTimer = null;
  };
  document.getElementById("skip-intro")?.addEventListener("click", finishIntro);
  if (reducedMotion) finishIntro();
  else introTimer = window.setTimeout(finishIntro, 1600);
  const cityCatalogue = [
    { name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209 },
    { name: "Mumbai", admin1: "Maharashtra", country: "India", latitude: 19.076, longitude: 72.8777 },
    { name: "London", admin1: "England", country: "United Kingdom", latitude: 51.5072, longitude: -0.1276 },
    { name: "Tokyo", admin1: "Tokyo", country: "Japan", latitude: 35.6762, longitude: 139.6503 },
    { name: "New York", admin1: "New York", country: "United States", latitude: 40.7128, longitude: -74.006 },
    { name: "Singapore", admin1: "Singapore", country: "Singapore", latitude: 1.3521, longitude: 103.8198 }
  ];
  const state = {
    yaw: -77.209 * Math.PI / 180,
    pitch: 0.18,
    targetYaw: -77.209 * Math.PI / 180,
    targetPitch: 0.18,
    baseYaw: -77.209 * Math.PI / 180,
    basePitch: 0.18,
    dragging: false,
    pointerX: 0,
    pointerY: 0,
    exploreUntil: 0,
    selectedCity: cityCatalogue[0],
    customCity: null,
    severity: 0,
    width: 1,
    height: 1,
    pixelRatio: 1,
    radiusPx: 200,
    lastFrame: 0,
    visible: true,
    webgl: false
  };

  const markerElements = [];
  const makeMarker = (city, isCustom = false) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "planet-marker";
    button.setAttribute("aria-label", `Select ${city.name} and load its air-quality forecast`);
    button.dataset.city = city.name;
    const point = document.createElement("span");
    point.className = "marker-point";
    const label = document.createElement("span");
    label.className = "marker-name";
    label.textContent = city.name.toUpperCase();
    button.append(point, label);
    button.addEventListener("click", () => {
      const targetCity = isCustom && state.customCity ? state.customCity : city;
      window.dispatchEvent(new CustomEvent("aerowise:select-city", { detail: { ...targetCity } }));
    });
    markerRoot.append(button);
    markerElements.push({ button, city, isCustom, label, vector: cityVector(city.latitude, city.longitude), selected: null });
    return button;
  };
  cityCatalogue.forEach((city) => makeMarker(city));
  const customMarker = makeMarker({ ...cityCatalogue[0] }, true);
  customMarker.classList.add("custom-current-marker");
  customMarker.style.display = "none";

  // Background starfield is deliberately 2D and cheap; the planet itself is WebGL geometry.
  const starCtx = starCanvas?.getContext("2d", { alpha: true });
  let stars = [];
  function resizeStars() {
    if (!starCanvas || !starCtx) return;
    const rect = viewport.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    starCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
    starCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
    starCanvas.style.width = `${rect.width}px`;
    starCanvas.style.height = `${rect.height}px`;
    starCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.min(170, Math.floor(rect.width * rect.height / 4200)) }, (_, index) => ({
      x: Math.random() * rect.width,
      y: Math.random() * rect.height,
      r: Math.random() * 1.25 + 0.25,
      a: Math.random() * 0.48 + 0.12,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.8 + 0.2,
      cyan: index % 9 === 0
    }));
  }
  function drawStars(time) {
    if (!starCtx || !starCanvas) return;
    const w = state.width;
    const h = state.height;
    starCtx.clearRect(0, 0, w, h);
    const motionTime = reducedMotion ? 0 : time;
    for (const star of stars) {
      const pulse = reducedMotion ? 0.8 : 0.66 + Math.sin(motionTime * 0.00035 * star.speed + star.phase) * 0.26;
      starCtx.globalAlpha = star.a * pulse;
      starCtx.fillStyle = star.cyan ? "#8cecff" : "#c4e5f2";
      starCtx.beginPath();
      starCtx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      starCtx.fill();
    }
    starCtx.globalAlpha = 1;
    // Sparse telemetry dashes in the distance add a little depth without a heavy particle engine.
    starCtx.strokeStyle = "rgba(102,231,255,.095)";
    starCtx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const x = ((i * 173) + motionTime * 0.004) % (w + 60) - 30;
      const y = h * (0.14 + (i % 4) * 0.17);
      starCtx.beginPath();
      starCtx.moveTo(x, y);
      starCtx.lineTo(x + 18 + (i % 3) * 8, y);
      starCtx.stroke();
    }
  }

  // Small procedural equirectangular map: locally generated so the 3D scene has no external texture dependency.
  function makeEarthTexture() {
    const tex = document.createElement("canvas");
    tex.width = 1024;
    tex.height = 512;
    const ctx = tex.getContext("2d");
    const ocean = ctx.createLinearGradient(0, 0, 1024, 512);
    ocean.addColorStop(0, "#0c3149");
    ocean.addColorStop(.45, "#09253c");
    ocean.addColorStop(1, "#030f20");
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, tex.width, tex.height);

    // Ocean bands and fine map-grid details.
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      const y = i * 31 + 8;
      ctx.strokeStyle = `rgba(72,174,198,${i % 3 === 0 ? .12 : .045})`;
      ctx.lineWidth = 1;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(240, y - 16, 660, y + 15, 1024, y - 7);
      ctx.stroke();
    }
    const continents = [
      [[.035,.20],[.065,.14],[.10,.13],[.12,.09],[.17,.12],[.19,.17],[.235,.17],[.266,.23],[.255,.29],[.227,.32],[.207,.38],[.18,.40],[.164,.46],[.132,.45],[.119,.38],[.082,.35],[.063,.29]],
      [[.205,.44],[.238,.42],[.267,.45],[.282,.52],[.300,.57],[.295,.64],[.277,.72],[.267,.81],[.244,.89],[.225,.81],[.214,.73],[.205,.65],[.185,.57]],
      [[.42,.18],[.455,.14],[.49,.16],[.516,.20],[.54,.19],[.557,.23],[.548,.27],[.525,.28],[.51,.33],[.488,.31],[.47,.27],[.445,.28],[.425,.24]],
      [[.44,.31],[.476,.29],[.515,.32],[.539,.39],[.55,.48],[.53,.59],[.51,.68],[.495,.78],[.474,.84],[.458,.75],[.448,.65],[.429,.56],[.42,.46],[.414,.38]],
      [[.51,.16],[.56,.12],[.61,.14],[.638,.10],[.688,.12],[.708,.17],[.753,.15],[.80,.19],[.852,.20],[.894,.27],[.93,.27],[.954,.34],[.923,.39],[.89,.42],[.86,.39],[.823,.44],[.794,.41],[.753,.45],[.714,.42],[.69,.36],[.652,.37],[.628,.32],[.598,.34],[.576,.30],[.553,.27],[.534,.23]],
      [[.736,.53],[.77,.50],[.802,.54],[.814,.60],[.794,.65],[.772,.67],[.757,.63],[.744,.58]],
      [[.858,.64],[.89,.61],[.924,.66],[.93,.73],[.911,.79],[.883,.80],[.856,.74]],
      [[.02,.05],[.20,.04],[.32,.065],[.40,.045],[.58,.05],[.74,.045],[.89,.055],[1,.05],[1,.08],[.83,.11],[.69,.09],[.54,.11],[.36,.09],[.19,.10],[.03,.09]],
      [[.02,.91],[.21,.90],[.35,.93],[.51,.89],[.69,.92],[.84,.90],[1,.91],[1,.98],[.01,.98]]
    ];
    const landGradient = ctx.createLinearGradient(0, 55, 1024, 430);
    landGradient.addColorStop(0, "#45a995");
    landGradient.addColorStop(.38, "#287d83");
    landGradient.addColorStop(.72, "#1f6877");
    landGradient.addColorStop(1, "#17485f");
    for (let p = 0; p < continents.length; p++) {
      const poly = continents[p];
      ctx.beginPath();
      poly.forEach(([x, y], index) => index ? ctx.lineTo(x * tex.width, y * tex.height) : ctx.moveTo(x * tex.width, y * tex.height));
      ctx.closePath();
      ctx.fillStyle = landGradient;
      ctx.fill();
      ctx.strokeStyle = "rgba(113,241,208,.35)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.save();
      ctx.clip();
      for (let i = 0; i < 460; i++) {
        const px = (Math.random() * .22 + (p === 4 ? .54 : p === 0 ? .08 : p === 1 ? .20 : p === 3 ? .43 : .72)) * tex.width;
        const py = Math.random() * tex.height;
        if (px > 0 && px < tex.width && py > 0 && py < tex.height) {
          ctx.fillStyle = `rgba(${i%4===0?126:32},${i%4===0?236:180},${i%4===0?206:150},${Math.random()*.13})`;
          ctx.fillRect(px, py, Math.random()*5+1, Math.random()*2+1);
        }
      }
      ctx.restore();
    }
    // Stylized polar ice, intentionally illustrative rather than scientific cartography.
    ctx.fillStyle = "rgba(158,226,231,.42)";
    ctx.beginPath(); ctx.ellipse(512, 20, 300, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(512, 500, 380, 21, 0, 0, Math.PI * 2); ctx.fill();
    // Fine meridian and latitude traces.
    ctx.strokeStyle = "rgba(105,220,231,.105)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= tex.width; x += 128) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, tex.height); ctx.stroke(); }
    for (let y = 64; y < tex.height; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(tex.width, y); ctx.stroke(); }
    // Night-side city-light clusters are decorative and are not actual city data.
    ctx.save();
    ctx.shadowColor = "#6dffe0";
    ctx.shadowBlur = 7;
    for (const region of [{x:.53,y:.31,w:.09,h:.09},{x:.49,y:.38,w:.035,h:.12},{x:.15,y:.3,w:.065,h:.07},{x:.79,y:.31,w:.07,h:.07}]) {
      for (let i = 0; i < 90; i++) {
        const x = (region.x + Math.random() * region.w) * tex.width;
        const y = (region.y + Math.random() * region.h) * tex.height;
        ctx.fillStyle = `rgba(120,255,220,${Math.random()*.45+.12})`;
        ctx.fillRect(x, y, Math.random() * 1.5 + .35, Math.random() * 1.5 + .35);
      }
    }
    ctx.restore();
    return tex;
  }

  let gl, globeProgram, atmosphereProgram, globeLocations, atmosphereLocations, sphereBuffer, indexBuffer, texture;
  let indexCount = 0;
  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader) || "Unknown shader error";
      gl.deleteShader(shader);
      throw new Error(info);
    }
    return shader;
  }
  function createProgram(vertexSource, fragmentSource) {
    let vertex = null;
    let fragment = null;
    let program = null;
    let linked = false;
    try {
      vertex = compileShader(gl.VERTEX_SHADER, vertexSource);
      fragment = compileShader(gl.FRAGMENT_SHADER, fragmentSource);
      program = gl.createProgram();
      if (!program) throw new Error("Unable to allocate a shader program");
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "Unable to link shader program");
      linked = true;
      return program;
    } finally {
      if (program && vertex) gl.detachShader(program, vertex);
      if (program && fragment) gl.detachShader(program, fragment);
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
      if (program && !linked) gl.deleteProgram(program);
    }
  }
  const vertexShader = `
    attribute vec3 aPosition;
    attribute vec2 aUv;
    uniform float uYaw;
    uniform float uPitch;
    uniform vec2 uScale;
    uniform float uSize;
    varying vec2 vUv;
    varying vec3 vNormal;
    void main(){
      vec3 q = aPosition * uSize;
      float cy = cos(uYaw), sy = sin(uYaw);
      q = vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy);
      float cp = cos(uPitch), sp = sin(uPitch);
      q = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
      float perspective = 2.75 / (3.55 - q.z);
      vec2 screen = q.xy * uScale * perspective;
      gl_Position = vec4(screen, -q.z * 0.58, 1.0);
      vUv = aUv;
      vNormal = normalize(q);
    }
  `;
  const globeFragment = `
    precision mediump float;
    uniform sampler2D uTexture;
    uniform float uSeverity;
    varying vec2 vUv;
    varying vec3 vNormal;
    void main(){
      vec3 n = normalize(vNormal);
      vec3 mapColor = texture2D(uTexture, vUv).rgb;
      vec3 lightDir = normalize(vec3(-0.48, 0.3, 0.84));
      float diffuse = max(dot(n, lightDir), 0.0);
      float day = smoothstep(-0.55, 0.25, dot(n, lightDir));
      float rim = pow(1.0 - max(n.z, 0.0), 2.35);
      vec3 nightTint = vec3(0.025, 0.075, 0.12);
      vec3 land = mapColor * (0.27 + diffuse * 0.78);
      land = mix(nightTint + mapColor * 0.27, land, day);
      vec3 severeTint = mix(vec3(0.08,0.8,0.76), vec3(1.0,0.31,0.19), uSeverity);
      land += severeTint * rim * 0.17;
      land += vec3(0.025,0.18,0.25) * rim;
      gl_FragColor = vec4(land, 1.0);
    }
  `;
  const atmosphereFragment = `
    precision mediump float;
    uniform float uSeverity;
    varying vec3 vNormal;
    void main(){
      vec3 n = normalize(vNormal);
      float rim = pow(1.0 - max(n.z, 0.0), 2.65);
      float atmosphere = pow(1.0 - max(n.z, 0.0), 1.15) * 0.16;
      vec3 cool = vec3(0.13,0.74,0.94);
      vec3 warm = vec3(1.0,0.31,0.18);
      vec3 tone = mix(cool,warm,uSeverity);
      gl_FragColor = vec4(tone, clamp(rim * 0.52 + atmosphere, 0.0, 0.65));
    }
  `;

  function createSphere() {
    const latSegments = 72;
    const lonSegments = 128;
    const vertices = [];
    const indices = [];
    for (let lat = 0; lat <= latSegments; lat++) {
      const v = lat / latSegments;
      const theta = Math.PI * v;
      const y = Math.cos(theta);
      const r = Math.sin(theta);
      for (let lon = 0; lon <= lonSegments; lon++) {
        const u = lon / lonSegments;
        const longitude = (u * 2 - 1) * Math.PI;
        const x = r * Math.sin(longitude);
        const z = r * Math.cos(longitude);
        vertices.push(x, y, z, u, 1 - v);
      }
    }
    for (let lat = 0; lat < latSegments; lat++) {
      for (let lon = 0; lon < lonSegments; lon++) {
        const first = lat * (lonSegments + 1) + lon;
        const second = first + lonSegments + 1;
        indices.push(first, second, first + 1, second, second + 1, first + 1);
      }
    }
    sphereBuffer = gl.createBuffer();
    if (!sphereBuffer) throw new Error("Unable to allocate the Earth vertex buffer");
    gl.bindBuffer(gl.ARRAY_BUFFER, sphereBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    indexBuffer = gl.createBuffer();
    if (!indexBuffer) throw new Error("Unable to allocate the Earth index buffer");
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    indexCount = indices.length;
    texture = gl.createTexture();
    if (!texture) throw new Error("Unable to allocate the Earth texture");
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, makeEarthTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function locateProgram(program) {
    return {
      position: gl.getAttribLocation(program, "aPosition"),
      uv: gl.getAttribLocation(program, "aUv"),
      yaw: gl.getUniformLocation(program, "uYaw"),
      pitch: gl.getUniformLocation(program, "uPitch"),
      scale: gl.getUniformLocation(program, "uScale"),
      size: gl.getUniformLocation(program, "uSize"),
      severity: gl.getUniformLocation(program, "uSeverity"),
      texture: gl.getUniformLocation(program, "uTexture")
    };
  }
  function setupProgram(program, locations, size, severity) {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, sphereBuffer);
    const position = locations.position;
    const uv = locations.uv;
    if (position >= 0) {
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 20, 0);
    }
    if (uv >= 0) {
      gl.enableVertexAttribArray(uv);
      gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 20, 12);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.uniform1f(locations.yaw, state.yaw);
    gl.uniform1f(locations.pitch, state.pitch);
    const width = Math.max(1, canvas.width);
    const height = Math.max(1, canvas.height);
    const centerRadiusCorrection = 3.55 / 2.75;
    gl.uniform2f(locations.scale, state.radiusPx * 2 / width * centerRadiusCorrection, state.radiusPx * 2 / height * centerRadiusCorrection);
    gl.uniform1f(locations.size, size);
    if (locations.severity) gl.uniform1f(locations.severity, severity);
    return program;
  }
  function releaseWebGLResources() {
    if (gl && !gl.isContextLost?.()) {
      if (texture) gl.deleteTexture(texture);
      if (sphereBuffer) gl.deleteBuffer(sphereBuffer);
      if (indexBuffer) gl.deleteBuffer(indexBuffer);
      if (globeProgram) gl.deleteProgram(globeProgram);
      if (atmosphereProgram) gl.deleteProgram(atmosphereProgram);
    }
    texture = null;
    sphereBuffer = null;
    indexBuffer = null;
    globeProgram = null;
    atmosphereProgram = null;
    globeLocations = null;
    atmosphereLocations = null;
    indexCount = 0;
  }
  function resizeGL() {
    const rect = viewport.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.25 : 1.55);
    state.width = Math.max(1, rect.width);
    state.height = Math.max(1, rect.height);
    state.pixelRatio = dpr;
    state.radiusPx = Math.min(state.height * (window.innerWidth < 720 ? .34 : .355), state.width * .35);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    resizeStars();
    updateMarkers();
    scheduleDraw();
  }
  function initWebGL() {
    try {
      gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: "low-power" }) || canvas.getContext("experimental-webgl", { alpha: true, antialias: true });
      if (!gl) throw new Error("WebGL is unavailable");
      globeProgram = createProgram(vertexShader, globeFragment);
      atmosphereProgram = createProgram(vertexShader, atmosphereFragment);
      globeLocations = locateProgram(globeProgram);
      atmosphereLocations = locateProgram(atmosphereProgram);
      createSphere();
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      state.webgl = true;
      viewport.classList.add("webgl-ready");
      renderStatus.textContent = "WEBGL ACTIVE";
    } catch (error) {
      releaseWebGLResources();
      state.webgl = false;
      viewport.classList.remove("webgl-ready");
      renderStatus.textContent = "2D FALLBACK";
      console.warn("AeroWise WebGL scene fell back to the CSS planet.", error);
    }
  }

  function updateMarkers() {
    if (!markerElements.length) return;
    const w = state.width || viewport.clientWidth || 1;
    const h = state.height || viewport.clientHeight || 1;
    const project = createGlobeProjector({ yaw: state.yaw, pitch: state.pitch, width: w, height: h, radiusPx: state.radiusPx });
    for (const item of markerElements) {
      const { button, city, isCustom } = item;
      const point = project(item.vector);
      const hidden = !point.visible || (isCustom && !state.customCity);
      button.style.left = `${point.x}px`;
      button.style.top = `${point.y}px`;
      if (button.hidden !== hidden) button.hidden = hidden;
      const selected = Math.abs(city.latitude - state.selectedCity.latitude) < .01 && Math.abs(city.longitude - state.selectedCity.longitude) < .01;
      if (item.selected !== selected) {
        button.classList.toggle("selected", selected);
        item.selected = selected;
      }
    }
  }
  let frameId = null;
  let resizeFrameId = null;
  function scheduleDraw() {
    if (frameId === null && state.visible && !document.hidden) frameId = requestAnimationFrame(draw);
  }
  function draw(time) {
    frameId = null;
    if (!state.visible || document.hidden) return;
    if (time - state.lastFrame < 1000 / 30) { scheduleDraw(); return; }
    state.lastFrame = time;
    if (state.webgl && gl) {
      if (!state.dragging && !reducedMotion) {
        const exploring = time < state.exploreUntil;
        if (exploring) state.targetYaw += .0027;
        else if (!document.hidden) state.targetYaw += .00018;
      }
      if (!state.dragging) {
        state.yaw += (state.targetYaw - state.yaw) * (state.exploreUntil > time ? .075 : .035);
        state.pitch += (state.targetPitch - state.pitch) * .04;
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      setupProgram(globeProgram, globeLocations, 1, state.severity);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(globeLocations.texture, 0);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      setupProgram(atmosphereProgram, atmosphereLocations, 1.085, state.severity);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (!reducedMotion) updateMarkers();
    }
    drawStars(time);
    if (!reducedMotion) scheduleDraw();
  }
  function scheduleResize() {
    if (resizeFrameId !== null) return;
    resizeFrameId = requestAnimationFrame(() => {
      resizeFrameId = null;
      resizeGL();
    });
  }

  function setSelectedCity(city) {
    if (!city || !Number.isFinite(Number(city.latitude)) || !Number.isFinite(Number(city.longitude))) return;
    state.selectedCity = { ...city, latitude: Number(city.latitude), longitude: Number(city.longitude) };
    const matched = cityCatalogue.find((place) => place.name.toLowerCase() === String(city.name || "").toLowerCase());
    if (matched) {
      state.customCity = null;
      customMarker.style.display = "none";
    } else {
      state.customCity = state.selectedCity;
      customMarker.style.display = "flex";
      const customItem = markerElements.find((item) => item.isCustom);
      customItem.city = state.customCity;
      customItem.vector = cityVector(state.customCity.latitude, state.customCity.longitude);
      customItem.label.textContent = state.customCity.name.toUpperCase();
      customMarker.dataset.city = city.name;
      customMarker.setAttribute("aria-label", `Current selected location: ${city.name}`);
    }
    state.baseYaw = -state.selectedCity.longitude * Math.PI / 180;
    state.basePitch = Math.max(-.7, Math.min(.7, state.selectedCity.latitude * Math.PI / 180 * .42));
    state.targetYaw = state.baseYaw;
    state.targetPitch = state.basePitch;
    state.exploreUntil = 0;
    if (reducedMotion) {
      state.yaw = state.targetYaw;
      state.pitch = state.targetPitch;
    }
    updateMarkers();
    scheduleDraw();
  }

  canvas.addEventListener("pointerdown", (event) => {
    state.dragging = true;
    state.pointerX = event.clientX;
    state.pointerY = event.clientY;
    viewport.classList.add("dragging");
    try { canvas.setPointerCapture(event.pointerId); } catch { /* optional browser feature */ }
    scheduleDraw();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (state.dragging) {
      const dx = event.clientX - state.pointerX;
      const dy = event.clientY - state.pointerY;
      state.yaw += dx * .006;
      state.pitch = Math.max(-1.15, Math.min(1.15, state.pitch + dy * .0042));
      state.targetYaw = state.yaw;
      state.targetPitch = state.pitch;
      state.baseYaw = state.yaw;
      state.basePitch = state.pitch;
      state.pointerX = event.clientX;
      state.pointerY = event.clientY;
      updateMarkers();
      scheduleDraw();
    } else if (!reducedMotion && window.innerWidth > 720) {
      const dx = (event.offsetX - state.width / 2) / state.width;
      const dy = (event.offsetY - state.height / 2) / state.height;
      state.targetYaw = state.baseYaw + dx * .1;
      state.targetPitch = Math.max(-.95, Math.min(.95, state.basePitch - dy * .07));
    }
  });
  const releaseDrag = () => { state.dragging = false; viewport.classList.remove("dragging"); scheduleDraw(); };
  canvas.addEventListener("pointerup", releaseDrag);
  canvas.addEventListener("pointercancel", releaseDrag);
  canvas.addEventListener("lostpointercapture", releaseDrag);
  canvas.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") { state.targetYaw -= .12; event.preventDefault(); }
    if (event.key === "ArrowRight") { state.targetYaw += .12; event.preventDefault(); }
    if (event.key === "ArrowUp") { state.targetPitch = Math.max(-1.1, state.targetPitch - .08); event.preventDefault(); }
    if (event.key === "ArrowDown") { state.targetPitch = Math.min(1.1, state.targetPitch + .08); event.preventDefault(); }
    if (reducedMotion && event.key.startsWith("Arrow")) {
      state.yaw = state.targetYaw;
      state.pitch = state.targetPitch;
      updateMarkers();
    }
    if (event.key.startsWith("Arrow")) scheduleDraw();
  });

  window.aerowiseSceneSetCity = setSelectedCity;
  window.aerowiseSceneExplore = () => {
    state.exploreUntil = performance.now() + 6500;
    state.targetYaw += .8;
    if (reducedMotion) {
      state.yaw = state.targetYaw;
      updateMarkers();
    }
    scheduleDraw();
  };
  window.aerowiseSceneSetAirLevel = (level) => {
    state.severity = level === "poor" ? 1 : level === "moderate" ? .52 : level === "good" ? 0 : .25;
    scheduleDraw();
  };
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    state.webgl = false;
    releaseWebGLResources();
    viewport.classList.remove("webgl-ready");
    renderStatus.textContent = "2D FALLBACK";
    scheduleDraw();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    try {
      initWebGL();
      resizeGL();
      renderStatus.textContent = "WEBGL ACTIVE";
    } catch {
      releaseWebGLResources();
      state.webgl = false;
      viewport.classList.remove("webgl-ready");
      renderStatus.textContent = "2D FALLBACK";
    }
  });
  const observer = new IntersectionObserver((entries) => {
    state.visible = entries.some((entry) => entry.isIntersecting);
    if (state.visible) scheduleDraw();
    else if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  }, { threshold: 0 });
  observer.observe(viewport);
  window.addEventListener("pagehide", () => {
    if (introTimer !== null) window.clearTimeout(introTimer);
    if (frameId !== null) cancelAnimationFrame(frameId);
    if (resizeFrameId !== null) cancelAnimationFrame(resizeFrameId);
    observer.disconnect();
    releaseWebGLResources();
    delete window.aerowiseSceneSetCity;
    delete window.aerowiseSceneSetAirLevel;
    delete window.aerowiseSceneExplore;
  }, { once: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      state.lastFrame = 0;
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
    } else scheduleDraw();
  });
  window.addEventListener("resize", scheduleResize, { passive: true });
  resizeGL();
  initWebGL();
  if (state.webgl) resizeGL();

  document.getElementById("explore-planet")?.addEventListener("click", () => {
    window.aerowiseSceneExplore?.();
    viewport.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  });
  document.getElementById("analyze-air")?.addEventListener("click", () => {
    document.getElementById("air-intelligence")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
  });
})();
