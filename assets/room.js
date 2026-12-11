/*
  The house.
  Every scene is an AI-rendered still with real HTML laid over it:
    outside   the landing. Says what this is; the front door is the way in.
    gallery   the wall just inside. One frame per project, each leading to its room.
    rooms     the kitchen, the living room, the creative room. Each has a screen that
              plays that room's projects from assets/content.js.
  This file fits each still to the window, picks day, dusk or night from the visitor's
  clock, and walks the camera from one scene to the next.
*/
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const room = $("#room"), camera = $("#camera"), veil = $("#veil"), caption = $("#caption");
  const SHOTS = window.ROOM_SHOTS, SITE = window.SITE;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = matchMedia("(hover: hover)").matches;
  const saveData = navigator.connection && navigator.connection.saveData;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const mid = (a, b) => (a + b) / 2;

  /* ---------- the rooms, and the screen in each ---------- */

  // A room's panel is laid out at a fixed design height, then warped onto the four corners of its screen.
  const PH = 652;
  const stages = { outside: $('[data-stage="outside"]'), gallery: $('[data-stage="gallery"]') };
  const R = {}, slides = [];
  window.ROOMS.filter(r => SHOTS[r.id] && SHOTS[r.id].screen && r.items.length).forEach(r => {
    const shot = SHOTS[r.id], S = shot.screen;
    const x0 = mid(S[0][0], S[3][0]), x1 = mid(S[1][0], S[2][0]), y0 = mid(S[0][1], S[1][1]), y1 = mid(S[2][1], S[3][1]);
    const PW = Math.round((PH * (x1 - x0) * shot.aspect) / (y1 - y0));
    const stage = document.createElement("div");
    stage.className = "stage";
    stage.dataset.stage = r.id;
    stage.innerHTML = `<div class="shots"></div><div class="glow"></div>
      <div class="screen" role="button" tabindex="0" aria-label="Step closer to the screen"><article class="panel" aria-live="polite"></article></div>`;
    $(".drift").appendChild(stage);
    const screen = $(".screen", stage), glow = $(".glow", stage);
    screen.style.width = glow.style.width = PW + "px";
    screen.style.height = glow.style.height = PH + "px";
    // something hanging in front of the screen (the kitchen's pendant light): cut its outline out of the panel
    if (shot.cut) {
      const pts = shot.cut.map(([x, y]) => `${(((x - x0) / (x1 - x0)) * PW).toFixed(1)}px ${(((y - y0) / (y1 - y0)) * PH).toFixed(1)}px`);
      // the outer box reaches a little past the screen, so where the cut crosses the screen's edge no sliver of screen is left
      const a = "-4px", b = "calc(100% + 4px)";
      screen.style.clipPath = `polygon(evenodd, ${a} ${a}, ${b} ${a}, ${b} ${b}, ${a} ${b}, ${a} ${a}, ${pts.join(", ")}, ${pts[0]}, ${a} ${a})`;
    }
    const me = (R[r.id] = { ...r, S, x0, x1, y0, y1, PW, view: shot.view || [0, 0, 1, 1], screen, glow, panel: $(".panel", stage), cur: 0 });
    stages[r.id] = stage;
    r.items.forEach((item, n) => slides.push({ ...item, room: me, n }));
  });
  const ROOMS = Object.values(R);
  const SCENES = ["outside", "gallery", ...ROOMS.map(r => r.id)];
  const depth = sc => (sc === "outside" ? 0 : sc === "gallery" ? 1 : 2);   // how far into the house a scene is

  // the projects that hang on the gallery wall, in frame order
  const FRAMES = SHOTS.gallery.frames, DOOR = SHOTS.outside.door;
  const hung = slides.filter(s => FRAMES[s.frame - 1]).sort((a, b) => a.frame - b.frame);

  let scene = null, busy = false, queued = null;
  let index = Math.max(0, slides.findIndex(s => s.room.id === "living"));

  // Solve the 3x3 perspective map that sends a panel's corners to four points on the stage.
  function homography(PW, dst) {
    const src = [[0, 0], [PW, 0], [PW, PH], [0, PH]], A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    for (let i = 0; i < 8; i++) {
      let p = i;
      for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      for (let r = i + 1; r < 8; r++) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const h = [];
    for (let i = 7; i >= 0; i--) {
      let s = b[i];
      for (let c = i + 1; c < 8; c++) s -= A[i][c] * h[c];
      h[i] = s / A[i][i];
    }
    return h;
  }

  // Put a room's panel on its screen. Called on resize now, and per video frame once the camera moves.
  function placeScreen(r, points) {
    const [a, b, c, d, e, f, g, h] = homography(r.PW, points);
    r.screen.style.transform = r.glow.style.transform = `matrix3d(${a},${d},0,${g},${b},${e},0,${h},0,0,1,0,${c},${f},0,1)`;
  }

  /* ---------- fitting each scene to the window ---------- */

  const geo = {};
  let zoomed = false, portrait = false;
  // the camera's slow sway: how far the stage slides (a share of its width), how much further the
  // nearest things slide, and how many seconds a full sway takes
  const SWAY = { x: 0.011, near: 0.034, turn: 26 };
  const movers = {};
  const sways = sc => !reduced && SHOTS[sc].depth != null;
  // the gallery's frames, taken together
  const gx0 = Math.min(...FRAMES.map(f => f[0])), gx1 = Math.max(...FRAMES.map(f => f[2]));
  const gy0 = Math.min(...FRAMES.map(f => f[1])), gy1 = Math.max(...FRAMES.map(f => f[3]));
  const big = FRAMES.reduce((a, f) => ((f[2] - f[0]) * (f[3] - f[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? f : a));
  const ACTIONS = 148;   // height of the landing's button sheet on phones, matched in site.css

  // focus: the point (as a fraction of the still) the camera heads for and arrives at
  function place(sc, W, left, top, focus, sheetTop) {
    const H = W / SHOTS[sc].aspect, st = stages[sc].style;
    st.width = W + "px"; st.height = H + "px"; st.left = left + "px"; st.top = top + "px";
    geo[sc] = { W, H, left, top, sheetTop, fx: left + focus[0] * W, fy: top + focus[1] * H };
  }

  function layout() {
    const vw = room.clientWidth, vh = room.clientHeight;
    portrait = vw / vh < 1.1;
    // a scene that sways is fitted a little large and kept clear of the window's edges, so they never slide into view
    const over = sc => (sways(sc) && !portrait ? 1 + 2.4 * SWAY.x : 1);
    const cover = sc => Math.max(vw, vh * SHOTS[sc].aspect) * over(sc);
    const slack = (v, lo, m) => Math.min(-m, Math.max(lo + m, v));
    room.classList.toggle("is-portrait", portrait);
    let W, H, f;

    // Outside. Wide: fill the window, and let any crop come off the backdrop. Phones: the house
    // across the width, backdrop and words above it, the way in on a sheet below.
    f = [mid(DOOR[0], DOOR[2]), mid(DOOR[1], DOOR[3])];
    if (portrait) {
      W = vw / SHOTS.outside.fit; H = W / SHOTS.outside.aspect;
      place("outside", W, vw / 2 - W * f[0], vh - ACTIONS + 20 - H, f, vh - ACTIONS);
    } else {
      W = cover("outside"); H = W / SHOTS.outside.aspect;
      // on a very wide window, give some lawn back so the sky still has room for the words
      place("outside", W, (vw - W) / 2, Math.min(0, Math.max(vh - H, 0.33 * vh - SHOTS.outside.roofline * H)), f);
    }

    // Gallery. Wide: fill the window, keeping the frames in view. Phones: the frames across the
    // width at the top, the list of projects on a sheet below.
    f = [mid(big[0], big[2]), mid(big[1], big[3])];
    if (portrait) {
      W = vw / ((gx1 - gx0) * 1.1); H = W / SHOTS.gallery.aspect;
      const top = 76 - (gy0 - 0.03) * H;
      place("gallery", W, vw / 2 - W * mid(gx0, gx1), top, f, top + (gy1 + 0.045) * H);
    } else {
      W = cover("gallery"); H = W / SHOTS.gallery.aspect;
      place("gallery", W, (vw - W) / 2, slack(vh * 0.47 - mid(gy0, gy1) * H, vh - H, (over("gallery") - 1) * H / 4), f);
    }

    // Rooms. Wide: fill the window with the part of the still the room opens on, screen in view.
    // Phones: the screen across the width, details on a sheet below it.
    ROOMS.forEach(r => {
      const A = SHOTS[r.id].aspect, v = r.view;
      let left, top, sheet;
      f = [mid(r.x0, r.x1), mid(r.y0, r.y1)];
      if (portrait) {
        W = (vw * 0.92) / (r.x1 - r.x0); H = W / A;
        const sTop = Math.max(64, Math.min(0.37 * vw, r.y0 * H)), sBottom = sTop + (r.y1 - r.y0) * H;
        left = vw / 2 - W * f[0]; top = sTop - r.y0 * H;
        sheet = Math.max(sBottom + 0.05 * vw, Math.min(sBottom + 0.28 * vw, vh - 330));
      } else {
        W = Math.max(vw / (v[2] - v[0]), (vh * A) / (v[3] - v[1])) * over(r.id); H = W / A;
        left = vw / 2 - W * mid(v[0], v[2]); top = vh / 2 - H * mid(v[1], v[3]);
        // keep the screen clear of the window's edges, the name at the top and the dock at the bottom
        left = Math.max(Math.min(left, vw - 24 - r.x1 * W), 24 - r.x0 * W);
        top = Math.max(Math.min(top, vh - 104 - r.y1 * H), 84 - r.y0 * H);
        left = slack(left, vw - W, (over(r.id) - 1) * W / 2.2); top = slack(top, vh - H, (over(r.id) - 1) * H / 4);
      }
      place(r.id, W, left, top, f, sheet);
      const g = geo[r.id];
      placeScreen(r, r.S.map(([x, y]) => [x * g.W, y * g.H]));
      Object.assign(g, { vw, vh, sw: (r.x1 - r.x0) * g.W, sh: (r.y1 - r.y0) * g.H });
    });

    for (const sc in movers) if (movers[sc]) sizeMover(sc);
    sceneVars();
    sway();
    moveCamera();
  }

  // hand the current scene's measurements to the stylesheet
  function sceneVars() {
    const g = geo[scene || "outside"], o = geo.outside;
    room.style.setProperty("--ox", g.fx + "px");
    room.style.setProperty("--oy", g.fy + "px");
    room.style.setProperty("--sheet-top", Math.round(g.sheetTop == null ? 0 : g.sheetTop) + "px");
    room.style.setProperty("--roof", Math.round(o.top + SHOTS.outside.roofline * o.H) + "px");
  }

  // "Step closer": push the camera in until the screen nearly fills the window.
  function moveCamera() {
    const g = geo[scene], on = zoomed && !!R[scene] && !portrait;
    room.classList.toggle("is-close", on);
    if (!on) sway();
    if (busy) return;
    if (!on) { camera.style.transform = ""; return; }
    // keep the screen clear of the name at the top and the dock at the bottom
    const padTop = 84, padBottom = 96, room_h = g.vh - padTop - padBottom;
    const z = Math.min((0.92 * g.vw) / g.sw, room_h / g.sh);
    const [dx, dy] = g.off || [0, 0];   // the stage is part-way through its sway
    camera.style.transform = `translate(${g.vw / 2 - z * (g.fx + dx)}px,${padTop + room_h / 2 - z * (g.fy + dy)}px) scale(${z})`;
  }

  function setZoom(on) {
    zoomed = on;
    const z = $("#zoom");
    z.textContent = on ? "Step back" : "Step closer";
    z.setAttribute("aria-pressed", on);
    ROOMS.forEach(r => r.screen.setAttribute("aria-label", on ? "Step back from the screen" : "Step closer to the screen"));
    moveCamera();
  }

  /* ---------- light: day, dusk, night ---------- */

  function lightAt(d) {
    const h = d.getHours() + d.getMinutes() / 60;
    return h < 5.75 || h >= 20.5 ? "night" : h < 8 || h >= 17.5 ? "dusk" : "day";
  }

  const shots = {};
  SCENES.forEach(sc => (shots[sc] = {}));
  let showGuest = () => {};   // the little figure outside, set up with the landing below
  // how wide a still runs: on an upright phone, and in a wide window
  function sizesFor(sc) {
    const r = R[sc], v = r ? r.view : [0, 0, 1, 1];
    const tall = r ? Math.round(92 / (r.x1 - r.x0)) : sc === "outside" ? Math.round(100 / SHOTS.outside.fit) : 190;
    return `(max-aspect-ratio: 11/10) ${tall}vw, max(${Math.round(100 / (v[2] - v[0]))}vw, ${Math.round((100 * SHOTS[sc].aspect) / (v[3] - v[1]))}vh)`;
  }
  let lightMode = "auto", light = root.dataset.light || lightAt(new Date()), layer = 1;

  function loadShot(sc, state) {
    if (shots[sc][state]) return shots[sc][state].ready;
    const base = `assets/rooms/${sc}/${state}`, sizes = sizesFor(sc);
    const set = ext => (SHOTS[sc].widths || [1280, 1920]).map(w => `${base}-${w}.${ext} ${w}w`).join(", ");
    const pic = document.createElement("picture");
    pic.className = "shot";
    pic.innerHTML =
      `<source type="image/avif" srcset="${set("avif")}" sizes="${sizes}">` +
      `<img src="${base}-1920.webp" srcset="${set("webp")}" sizes="${sizes}" alt="" decoding="async">`;
    const img = pic.lastChild;
    const ready = new Promise(res => {
      const done = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(res);
      if (img.complete && img.naturalWidth) done(); else { img.onload = done; img.onerror = res; }
    });
    $(".shots", stages[sc]).appendChild(pic);
    img.addEventListener("load", () => { const m = movers[sc]; if (m && m.lit === state) paintMover(sc, state); });   // a sharper file after a resize
    return (shots[sc][state] = { pic, ready }).ready;
  }

  // Bring a scene's still for the current light up. On stage it cross-fades; off stage it just switches.
  function lightStage(sc) {
    const state = light;
    return loadShot(sc, state).then(() => {
      if (light !== state) return;
      const set = shots[sc], { pic } = set[state];
      if (sc === scene && !reduced) {
        pic.style.zIndex = ++layer;
        pic.classList.add("on");
        // once the new light has faded in, drop the old one underneath
        setTimeout(() => { if (light === state) for (const k in set) if (k !== state) set[k].pic.classList.remove("on"); }, 2600);
      } else {
        for (const k in set) { set[k].pic.style.transition = "none"; set[k].pic.classList.toggle("on", k === state); }
        void pic.offsetWidth;
        for (const k in set) set[k].pic.style.transition = "";
      }
      stages[sc].classList.add("lit");
      if (sc === scene) paintLight();
      if (sc === "outside" && scene === sc) showGuest(state);
      paintMover(sc, state);
    });
  }

  // the page's own colours follow the light, and the colour behind the still follows the scene
  function paintLight() {
    const wall = SHOTS[scene].wall[light];
    root.dataset.light = light;
    root.style.setProperty("--wall", wall);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = wall;
    room.classList.add("is-ready");
  }

  function setLight(next) {
    if (next === light) return;
    light = next;
    if (scene) lightStage(scene);
  }

  function tick() {
    const now = new Date();
    $("#clock").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (lightMode === "auto") setLight(lightAt(now));
  }

  $$(".lights button").forEach(btn => btn.addEventListener("click", () => {
    lightMode = btn.dataset.light;
    $$(".lights button").forEach(b => b.setAttribute("aria-pressed", b === btn));
    lightMode === "auto" ? tick() : setLight(lightMode);
  }));

  /* ---------- the camera's slow sway ---------- */

  // A scene with a depth map (near things bright) is drawn on a canvas over its still. As the
  // camera sways from side to side, near things slide further than far ones. The wall the screen
  // or the prints hang on is the still point of the drawing, so they stay glued to it, and the
  // whole stage slides a little with that wall. A pointer leans the view a touch as well.
  const VERT = "attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
  // For each pixel, walk the line of sight down from the nearest depth until it meets the room, so a
  // near thing covers what is behind it and the gap it leaves is filled from the wall beside it.
  const FRAG = `precision highp float;varying vec2 uv;uniform sampler2D A,B,D;uniform float fade,wall;uniform vec2 cam;uniform vec4 hold;
float lift(vec2 q){vec2 o=max(hold.xy-q,q-hold.zw);
return clamp(texture2D(D,q).r-wall,-.04,.44)*smoothstep(0.,.07,max(o.x,o.y));}
void main(){float t=.44,was=lift(uv+cam*t)-t;
for(int i=0;i<16;i++){float n=t-.03,now=lift(uv+cam*n)-n;
if(now>=0.){t=mix(t,n,was/(was-now-.00001));break;}
t=n;was=now;}
vec2 q=uv+cam*t;gl_FragColor=mix(texture2D(A,q),texture2D(B,q),fade);}`;
  let swayT = 0, swayAt = 0, swaying = 0, lean = [0, 0], leanTo = [0, 0];

  function mover(sc) {
    if (movers[sc] !== undefined) return movers[sc];
    movers[sc] = null;
    if (!sways(sc)) return null;
    const cv = document.createElement("canvas");
    // (the canvas keeps its alpha channel: an opaque one under the screen made Chrome drop part of the room at some window sizes)
    const gl = cv.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!gl) return null;
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
    });
    gl.bindAttribLocation(prog, 0, "p");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    ["A", "B", "D", "fade", "wall", "cam", "hold"].forEach(n => (u[n] = gl.getUniformLocation(prog, n)));
    ["A", "B", "D"].forEach((n, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));
      gl.uniform1i(u[n], i);
    });
    const r = R[sc];
    gl.uniform1f(u.wall, SHOTS[sc].depth);
    gl.uniform4fv(u.hold, SHOTS[sc].hold || (r ? [r.x0, r.y0, r.x1, r.y1] : [gx0, gy0, gx1, gy1]));   // nothing moves on or right around this
    const m = (movers[sc] = { cv, gl, u, lit: null, next: null, fade: 0, deep: false, gain: 0 });
    const d = new Image();
    d.onload = () => { m.put(2, d); m.deep = true; sway(); };
    d.src = `assets/rooms/${sc}/depth.webp`;
    const quit = () => { cv.remove(); movers[sc] = null; };   // back to the plain still
    m.put = (unit, img) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, unit === 2 ? gl.LUMINANCE : gl.RGB, unit === 2 ? gl.LUMINANCE : gl.RGB, gl.UNSIGNED_BYTE, img); }
      catch (e) { quit(); }
      if (unit < 2 && img.naturalWidth !== m.wide) { m.wide = img.naturalWidth; if (movers[sc]) sizeMover(sc); }
    };
    cv.className = "sway";
    cv.addEventListener("webglcontextlost", quit);
    $(".shots", stages[sc]).appendChild(cv);
    sizeMover(sc);
    return m;
  }

  // as many pixels as the stage shows, and no more than the still has
  function sizeMover(sc) {
    const m = movers[sc], g = geo[sc];
    const k = Math.min(devicePixelRatio || 1, (m.wide || 1920) / g.W, Math.sqrt(4.2e6 / (g.W * g.H)));
    m.cv.width = Math.round(g.W * k); m.cv.height = Math.round(g.H * k);
    m.gl.viewport(0, 0, m.cv.width, m.cv.height);
  }

  // hand the canvas the still for this light: straight in the first time, a cross-fade after that
  function paintMover(sc, state) {
    const m = mover(sc), set = shots[sc][state];
    if (!m || !set) return;
    const img = set.pic.lastChild;
    if (!img.naturalWidth) return;
    const live = () => movers[sc] === m;
    if (!m.lit || m.lit === state || sc !== scene) { m.put(0, img); m.lit = state; m.next = null; m.fade = 0; }
    else {
      if (m.next && m.fade > 0.5) { m.put(0, shots[sc][m.next].pic.lastChild); m.lit = m.next; }
      m.put(1, img); m.next = state; m.fade = 0;
    }
    if (live() && sc === scene) sway();
  }

  function sway(now) {
    if (now === undefined) { if (!swaying) swaying = requestAnimationFrame(sway); return; }
    swaying = 0;
    const m = movers[scene], g = geo[scene];
    if (!m || !g) return;
    if (now - swayAt < 28) { swaying = requestAnimationFrame(sway); return; }   // it is a slow move: thirty frames a second is plenty
    const dt = Math.min(0.1, (now - swayAt) / 1000 || 0);
    swayAt = now;
    const held = room.classList.contains("is-close");
    if (!held) swayT += dt;
    if (m.deep && m.lit) m.gain = Math.min(1, m.gain + dt / 2.5);           // ease in from the still
    if (m.next) { m.fade += dt / 2.4; if (m.fade >= 1) { m.put(0, shots[scene][m.next].pic.lastChild); m.lit = m.next; m.next = null; m.fade = 0; } }
    lean = lean.map((v, i) => v + (leanTo[i] - v) * Math.min(1, dt * 3));
    const x = Math.sin((2 * Math.PI * swayT) / SWAY.turn), y = 0.3 * Math.sin((2 * Math.PI * swayT) / (SWAY.turn * 1.618));
    // the stage goes with the wall (not on a phone, where the screen stays put and the room slides behind it)
    g.off = portrait ? [0, 0] : [-x * SWAY.x * g.W, y * SWAY.x * g.W];
    stages[scene].style.translate = `${g.off[0].toFixed(2)}px ${g.off[1].toFixed(2)}px`;
    if (m.deep && m.lit) {
      const e = m.gain * m.gain * (3 - 2 * m.gain), gl = m.gl;
      gl.uniform2f(m.u.cam, (x * e + lean[0]) * SWAY.near, -(y * e + lean[1]) * SWAY.near * SHOTS[scene].aspect);
      gl.uniform1f(m.u.fade, m.fade * m.fade * (3 - 2 * m.fade));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      m.cv.classList.add("on");
    }
    if ((!held || m.next) && !document.hidden) swaying = requestAnimationFrame(sway);   // it holds still while you step closer to read
  }
  if (canHover) addEventListener("pointermove", e => {
    leanTo = [(e.clientX / innerWidth - 0.5) * 0.7, -(e.clientY / innerHeight - 0.5) * 0.5];
  });
  document.addEventListener("visibilitychange", () => sway());

  /* ---------- walking from scene to scene ---------- */

  // the instant part of a scene change
  function enter(to) {
    const inRoom = !!R[to];
    scene = to;
    root.dataset.scene = inRoom ? "room" : to;
    SCENES.forEach(s => { stages[s].classList.toggle("live", s === to); stages[s].inert = s !== to; });
    $("#hero").inert = to !== "outside";
    $("#hud").inert = to === "outside";
    $("#back-label").textContent = inRoom ? "Gallery" : "Outside";
    $("#back").setAttribute("aria-label", inRoom ? "Back to the gallery wall" : "Back outside");
    $$("#walls button").forEach(b => b.setAttribute("aria-pressed", b.dataset.room === to));
    if (to === "gallery") {
      caption.innerHTML = `<div class="c-text">${galleryText()}</div>${galleryList()}`;
      const fr = $("#frames");           // the prints develop one after another
      fr.classList.remove("deal"); void fr.offsetWidth; fr.classList.add("deal");
    } else if (inRoom) {
      caption.innerHTML = captionHTML(slides[index]);
    }
    caption.scrollTop = 0;
    sceneVars();
    paintLight();
    lightStage(to);   // in case the light moved on while this scene was loading
    sway();
    reels();
  }

  // Go to a scene. Going deeper, the camera pushes toward `focus` (the door, a frame) while the
  // view washes to the next wall's colour, and the next scene settles in from slightly close.
  // Going back, or across to another room, the view just washes over.
  function go(to, { slide, focus, instant, greet } = {}) {
    if (to === scene) { if (R[to] && slide != null && slide !== index) show(slide); return; }
    if (busy) { queued = [to, { slide, instant }]; return; }
    busy = true;
    const from = scene, deeper = depth(to) > depth(from), across = !!(R[from] && R[to]);
    const ready = lightStage(to);
    if (R[to]) show(slide != null ? slide : slides.findIndex(s => s.room === R[to]) + R[to].cur, true);
    const done = () => {
      busy = false;
      if (queued) { const q = queued; queued = null; go(...q); }
    };
    if (zoomed) { zoomed = false; setZoom(false); }
    // through the front door: the greeting, if its picture gets here in time
    const hello = greet && from === "outside" && to === "gallery" && !instant ? Promise.race([loadGreet(light), wait(1600).then(() => null)]) : null;
    if (!from || instant || reduced) {
      Promise.all([ready, hello]).then(([, pic]) => (pic ? welcome(pic) : null)).then(() => { enter(to); camera.style.transform = ""; done(); });
      return;
    }

    const g = geo[from], [x, y] = focus || [g.fx, g.fy], z = deeper ? 2.3 : 1;
    veil.style.background = SHOTS[to].wall[light];
    room.classList.toggle("is-back", !deeper);
    room.classList.add("is-walking");
    camera.style.transition = "transform 1s cubic-bezier(.55,.05,.85,.45)";
    camera.style.transform = z === 1 ? "" : `translate(${x * (1 - z)}px,${y * (1 - z)}px) scale(${z})`;
    Promise.all([ready, wait(deeper ? 900 : 420), hello]).then(([, , pic]) => (pic ? welcome(pic) : null)).then(() => {
      enter(to);
      const n = geo[to], z2 = deeper ? 1.14 : across ? 1.05 : 1;
      camera.style.transition = "none";
      camera.style.transform = z2 === 1 ? "" : `translate(${n.fx * (1 - z2)}px,${n.fy * (1 - z2)}px) scale(${z2})`;
      void camera.offsetWidth;
      camera.style.transition = "transform 1.3s cubic-bezier(.16,.84,.3,1)";
      camera.style.transform = "";
      room.classList.remove("is-walking");
      setTimeout(() => { camera.style.transition = ""; done(); }, 650);
    });
  }

  // The greeting at the door. On the way in through the front door Brian holds it open for a moment,
  // over the wash between the two scenes, and then the gallery settles in behind it. A tap or a key moves on.
  const HELLO = SITE.outside.welcome, greetBox = $("#greet"), greetShots = {};
  function loadGreet(state) {
    if (!HELLO || !greetBox || !SHOTS.welcome || !SHOTS.welcome.states.includes(state)) return Promise.resolve(null);
    if (greetShots[state]) return greetShots[state];
    const base = `assets/rooms/welcome/${state}`, sizes = `max(100vw, ${Math.round(100 * SHOTS.welcome.aspect)}vh)`;
    const set = ext => [1280, 1920].map(w => `${base}-${w}.${ext} ${w}w`).join(", ");
    const pic = document.createElement("picture");
    pic.innerHTML =
      `<source type="image/avif" srcset="${set("avif")}" sizes="${sizes}">` +
      `<img src="${base}-1920.webp" srcset="${set("webp")}" sizes="${sizes}" alt="" decoding="async">`;
    const img = pic.lastChild;
    greetShots[state] = new Promise(res => {
      img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => res(pic));
      img.onerror = () => { greetShots[state] = null; res(null); };   // no picture: walk straight in, and try again next time
    });
    $(".greet-shots", greetBox).appendChild(pic);
    return greetShots[state];
  }
  function welcome(pic) {
    $$("picture", greetBox).forEach(p => p.classList.toggle("on", p === pic));
    $("#greet-line").textContent = HELLO.line || "";
    $("#greet-next").textContent = HELLO.next || "";
    greetBox.classList.remove("out");
    greetBox.classList.add("on");
    room.classList.add("is-greeting");
    return new Promise(res => {
      let over = false;
      const end = () => {
        if (over) return;
        over = true;
        removeEventListener("pointerdown", end, true);
        removeEventListener("keydown", end, true);
        greetBox.classList.add("out");   // it fades away as the gallery settles in behind it
        room.classList.remove("is-greeting");
        setTimeout(() => { greetBox.classList.remove("on", "out"); $("#greet-line").textContent = $("#greet-next").textContent = ""; }, 700);
        res();
      };
      setTimeout(end, 2800);
      setTimeout(() => { if (!over) { addEventListener("pointerdown", end, true); addEventListener("keydown", end, true); } }, 450);
    });
  }

  // "outside", "gallery", a room's id, or a project's id (which opens the room it lives in)
  function open(target, opts) {
    const i = slides.findIndex(s => s.id === target);
    if (i >= 0) go(slides[i].room.id, { ...opts, slide: i });
    else go(SCENES.includes(target) ? target : "outside", opts);
  }
  function nav(target, opts) {
    if (busy) return;
    try { history.pushState(null, "", "#" + target); } catch (e) { /* a sandboxed preview: carry on without the address bar */ }
    open(target, opts);
  }
  const here = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ""; } };
  addEventListener("popstate", () => open(here(), {}));

  const centre = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  /* ---------- outside: the landing ---------- */

  const O = SITE.outside;
  $("#hero-eyebrow").textContent = O.eyebrow;
  $("#hero-head").textContent = O.headline;
  $("#hero-line").textContent = O.line;
  $("#enter-label").textContent = O.enter;
  const shortcut = $("#shortcut");
  if (O.shortcut && O.shortcut.to !== "outside" && (SCENES.includes(O.shortcut.to) || slides.some(s => s.id === O.shortcut.to))) shortcut.textContent = O.shortcut.label; else shortcut.hidden = true;
  const door = $("#door");
  door.style.cssText = `left:${DOOR[0] * 100}%;top:${DOOR[1] * 100}%;width:${(DOOR[2] - DOOR[0]) * 100}%;height:${(DOOR[3] - DOOR[1]) * 100}%`;
  door.addEventListener("click", () => nav("gallery", { focus: centre(door), greet: true }));
  $("#enter").addEventListener("click", () => nav("gallery", { focus: centre(door), greet: true }));
  shortcut.addEventListener("click", () => nav(O.shortcut.to, { focus: centre(door) }));
  $("#home").addEventListener("click", e => { e.preventDefault(); if (scene !== "outside") nav("outside"); });

  // The little figure at the front door. The first time the landing shows he walks up the path
  // (a short clip, where there is one for this light); after that he just stands there waving.
  const G = SHOTS.outside.figure;
  if (G) {
    const guest = document.createElement("div"), b = G.box, pics = {};
    guest.className = "guest";
    guest.setAttribute("aria-hidden", "true");
    guest.style.cssText = `left:${b[0] * 100}%;top:${b[1] * 100}%;width:${(b[2] - b[0]) * 100}%;height:${(b[3] - b[1]) * 100}%`;
    stages.outside.insertBefore(guest, door);
    let walked = reduced, clip;
    const stand = state => {
      if (!G.states.includes(state)) state = G.states[0];
      let img = pics[state];
      if (!img) {
        img = pics[state] = new Image();
        img.alt = ""; img.src = `assets/rooms/outside/figure-${state}.webp`;
        guest.appendChild(img);
      }
      const on = () => { for (const k in pics) pics[k].classList.toggle("on", k === state); if (clip) { clip.pause(); clip.classList.remove("on"); } };
      img.decode ? img.decode().then(on, on) : on();
    };
    showGuest = state => {
      if (walked || !G.walk.includes(state)) return stand(state);
      walked = true;
      clip = document.createElement("video");
      clip.muted = true; clip.playsInline = true; clip.preload = "auto";
      clip.setAttribute("muted", ""); clip.setAttribute("playsinline", "");
      clip.src = `assets/rooms/outside/walk-${state}.mp4`;
      guest.appendChild(clip);
      const fail = () => stand(light);
      clip.addEventListener("playing", () => { clip.classList.add("on"); for (const k in pics) pics[k].classList.remove("on"); }, { once: true });
      clip.addEventListener("error", fail);
      // give the page a beat to settle, then send him up the path
      setTimeout(() => { if (scene === "outside" && light === state) clip.play().catch(fail); else fail(); }, 700);
    };
  }

  /* ---------- gallery: one frame per project ---------- */

  const A = SHOTS.gallery.aspect, PAD = 0.0014;   // each print runs a hair past the blank one it covers
  $("#frames").innerHTML = hung.map((s, n) => {
    const [x0, y0, x1, y1] = FRAMES[s.frame - 1], pct = v => (v * 100).toFixed(3) + "%";
    return `<button type="button" class="print ink-${s.ink === "light" ? "light" : "dark"}" data-to="${esc(s.id)}"
        style="left:${pct(x0 - PAD)};top:${pct(y0 - PAD * A)};width:${pct(x1 - x0 + 2 * PAD)};height:${pct(y1 - y0 + 2 * PAD * A)};--print:${esc(s.print || s.accent)};--i:${n}"
        aria-label="${esc(s.title || s.name)}, in the ${esc(s.room.label.toLowerCase())}">
        ${s.picture ? `<img class="f-pic" src="${esc(s.picture)}" alt="">` : ""}<span class="f-in"><small>${esc(s.room.label)}</small>${s.logo
          ? `<img class="f-logo" src="${esc(s.logo)}" alt="${esc(s.title || s.name)}">`
          : `${s.photo ? `<img class="f-face" src="${esc(s.photo)}" alt="">` : ""}<b>${esc(s.title || s.name)}</b>`}</span></button>`;
  }).join("");

  const galleryText = s => s
    ? `<p class="c-wall">${esc(s.room.label)}</p><h2>${esc(s.title || s.name)}</h2><p class="c-line">${esc(s.line)}</p>`
    : `<p class="c-wall">Just inside the door</p><h2>${esc(SITE.gallery.name)}</h2><p class="c-line">${esc(SITE.gallery.line)}</p>`;
  // on phones the frames are small, so the same projects are listed on the sheet
  const galleryList = () => `<ul class="c-list">${hung.map(s =>
    `<li><button type="button" data-to="${esc(s.id)}"><i style="background:${esc(s.print || s.accent)}"></i>
      <span><b>${esc(s.title || s.name)}</b><small>${esc(s.room.label)}</small></span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg></button></li>`).join("")}</ul>`;

  const byId = id => slides.find(s => s.id === id);
  const frameOf = id => $(`.print[data-to="${id}"]`);
  $("#frames").addEventListener("click", e => {
    const b = e.target.closest(".print");
    if (b) nav(b.dataset.to, { focus: centre(b) });
  });
  // pointing at a frame tells you what it is before you walk in
  const preview = id => { const t = $(".c-text", caption); if (t && scene === "gallery") t.innerHTML = galleryText(id && byId(id)); };
  if (canHover) {
    $("#frames").addEventListener("pointerover", e => {
      const b = e.target.closest(".print");
      if (!b) return;
      preview(b.dataset.to);
      if (!saveData) loadShot(byId(b.dataset.to).room.id, light);   // start fetching the room you are pointing at
    });
    $("#frames").addEventListener("pointerleave", () => preview(null));
  }
  $("#frames").addEventListener("focusin", e => { const b = e.target.closest(".print"); if (b) preview(b.dataset.to); });
  $("#frames").addEventListener("focusout", () => preview(null));
  caption.addEventListener("click", e => {
    const b = e.target.closest("button[data-to]");
    if (b) nav(b.dataset.to, { focus: centre(frameOf(b.dataset.to) || b) });
  });
  $("#back").addEventListener("click", () => nav(R[scene] ? "gallery" : "outside"));

  /* ---------- the rooms: what's on each screen ---------- */

  const initials = SITE.name.split(/\s+/).map(w => w[0]).join("").slice(0, 2);
  const ART = {
    eta: `<div class="art eta">
        <p class="a-label">Portable X-ray · Room 214</p>
        <p class="a-big"><b data-eta>12</b><span>min</span></p>
        <p class="a-sub" data-eta-sub>Tech arriving</p>
        <div class="a-route"><i></i></div>
        <ol class="a-steps"><li class="on">Dispatched</li><li class="on">En route</li><li data-eta-last>Arrived</li></ol>
      </div>`,
    board: `<div class="art board">
        <p class="a-label">Today</p>
        <ul><li>Morning check-in</li><li>Send the invoice</li><li>Restock the kit</li><li>Guitar, 20 minutes</li></ul>
        <div class="a-noise"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>`,
    record: `<div class="art record"><div class="a-disc"><i></i></div><p class="a-label">Side A · first songs</p></div>`,
    frame: `<div class="art frame"><div class="a-studs"><i></i><i></i><i></i><i></i></div><p class="a-label">Framing</p></div>`,
    browser: `<div class="art browser"><div class="a-bar"><i></i><i></i><i></i></div><div class="a-page"><b></b><span></span><span></span><em></em><em></em><em></em></div></div>`,
    hello: s => s.photo
      ? `<div class="art hello photo"><img src="${esc(s.photo)}" alt="${esc(SITE.name)}"></div>`
      : `<div class="art hello"><div class="a-mono">${esc(initials)}</div><p class="a-label">${esc(SITE.name)}</p></div>`,
  };

  const rolls = s => s.film && !s.site && !reduced && !saveData;   // does this project's film play here?
  // a product film has sound unless it says sound: false; a site's reel only when it says sound: true
  const audible = s => (rolls(s) && s.film.sound !== false) || (s.site && s.site.reel && s.site.sound && !reduced && !saveData);
  let sound = false;                                               // films are silent until the visitor asks
  const soundHTML = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/>${sound
    ? `<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>` : `<path d="m16 9.5 5 5m0-5-5 5"/>`}</svg>Sound ${sound ? "on" : "off"}`;
  // A project's songs play from one player. A song starts only when the visitor presses Play, the next one follows it,
  // and the music stops when they leave its screen.
  const tune = new Audio();
  tune.preload = "none";
  const track = s => s.songs[s.at || 0];
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const ICON = {
    play: `<path d="M8 5.5v13l10-6.5z"/>`, pause: `<path d="M8.5 5.5v13M15.5 5.5v13"/>`,
    prev: `<path d="M17.5 6v12L9 12zM6.5 6v12"/>`, next: `<path d="M6.5 6v12l8.5-6zM17.5 6v12"/>`,
  };
  const playHTML = () => `<svg viewBox="0 0 24 24" aria-hidden="true">${tune.paused ? ICON.play : ICON.pause}</svg>${tune.paused ? "Play" : "Pause"}`;
  function tuneState() {
    const b = $(".c-play", caption);
    if (b) { b.setAttribute("aria-pressed", !tune.paused); b.innerHTML = playHTML(); }
    $$(".p-music").forEach(a => a.classList.toggle("is-playing", !tune.paused));
  }
  ["play", "pause"].forEach(ev => tune.addEventListener(ev, tuneState));
  tune.addEventListener("timeupdate", () => $$(".p-music").forEach(m => {
    $(".m-prog i", m).style.transform = `scaleX(${tune.duration ? tune.currentTime / tune.duration : 0})`;
    $("[data-m-at]", m).textContent = clock(tune.currentTime);
  }));
  // The carousel: every cover sits a number of places from the middle (its --d), and a song away from the middle is
  // smaller, turned and dimmer. Two empty sleeves stand at each end, so the shelf never looks bare.
  const SLEEVES = 2;
  function reel(s, m) {
    const at = s.at || 0;
    $$(".m-reel li", m).forEach((li, i) => {
      const d = i - SLEEVES - at, a = Math.abs(d);
      li.style.setProperty("--d", d);
      li.style.setProperty("--a", a);
      li.style.zIndex = 10 - a;
      li.style.opacity = a > 2 ? 0 : li.classList.contains("m-empty") ? .8 - a * .2 : 1 - a * .3;
      li.classList.toggle("on", !d);
    });
  }
  // put another song on the screen, and keep playing if music was playing
  function cue(s, to, play) {
    const going = play || !tune.paused;
    tune.pause();
    s.at = (to + s.songs.length) % s.songs.length;
    const g = track(s), m = $(".p-music", s.room.panel);
    tune.src = g.src;
    if (m) {   // the covers slide over, and the words change once they are out of sight
      reel(s, m);
      $(".m-back", m).src = g.cover;
      $(".m-count", m).textContent = `${s.at + 1} of ${s.songs.length}`;
      const text = $(".m-text", m);
      text.classList.add("is-out");
      setTimeout(() => {
        if (track(s) !== g) return;
        $(".m-kicker", m).textContent = g.kicker || "";
        $(".m-title", m).textContent = g.title;
        $(".m-note", m).textContent = g.note || "";
        $("[data-m-len]", m).textContent = g.length;
        $("[data-m-at]", m).textContent = "0:00";
        $(".m-prog i", m).style.transform = "scaleX(0)";
        text.classList.remove("is-out");
      }, reduced ? 0 : 220);
    } else s.room.panel.innerHTML = panelHTML(s);
    if (slides[index] === s && scene === s.room.id) caption.innerHTML = captionHTML(s);
    if (going) { const p = tune.play(); if (p) p.catch(() => {}); }
  }
  tune.addEventListener("ended", () => {
    const s = slides[index];
    if (s.songs && s.songs.length > 1) return cue(s, (s.at || 0) + 1, true);
    tune.currentTime = 0;
    tuneState();
  });
  function panelHTML(s, plain) {
    let i = 0;
    // a project with a live site shows the site itself, in a slim browser window. With a highlight reel,
    // the picture under it is the wide one on phones too, so the reel and the picture line up.
    const film = s.site && s.site.reel && !reduced && !saveData;
    // A project with a product film plays it full screen: the film itself has no words, so its lines are laid
    // over it here, and it closes on the mark with the wordmark under it. Without the film that closing card is the screen.
    if (s.film && !s.site && !plain) return `<div class="p-film">
        <img class="f-still" src="${esc(s.film.src)}.webp" alt="${esc(s.name)}. ${esc(s.line)}">
        ${rolls(s) ? `<video class="s-reel" src="${esc(s.film.src)}.mp4" muted playsinline preload="none" aria-hidden="true"></video>` : ""}
        ${s.film.word === false ? "" : `<img class="f-word" src="${esc(s.film.src)}-word.webp" alt="">`}
        ${(s.film.lines || []).map(([at, words]) => `<p class="f-line" data-at="${at}">${esc(words)}</p>`).join("")}
        ${s.film.last ? `<p class="f-line f-last">${esc(s.film.last)}</p>` : ""}
      </div>`;
    // The music screen: a carousel of covers with the song that is up in the middle, its name and a few words
    // about it underneath, and its cover behind everything, out of focus.
    if (s.songs && !plain) {
      const g = track(s), n = s.songs.length, at = s.at || 0, empty = `<li class="m-empty" aria-hidden="true"></li>`.repeat(SLEEVES);
      return `<div class="p-music${tune.paused ? "" : " is-playing"}">
        <img class="m-back" src="${esc(g.cover)}" alt="">
        <div class="m-top"><p class="p-eyebrow"><i></i>${esc(s.eyebrow)}</p><p class="m-count">${n > 1 ? `${at + 1} of ${n}` : "1 song"}</p></div>
        <ol class="m-reel">${empty}${s.songs.map(o => `<li><img src="${esc(o.cover)}" alt="Cover of ${esc(o.title)}"></li>`).join("")}${empty}</ol>
        <div class="m-text">
          <p class="m-kicker">${esc(g.kicker || "")}</p>
          <h2 class="m-title">${esc(g.title)}</h2>
          <p class="m-note">${esc(g.note || "")}</p>
          <div class="m-bar"><span data-m-at>0:00</span><div class="m-prog"><i></i></div><span data-m-len>${esc(g.length)}</span></div>
        </div>
      </div>`;
    }
    if (s.site && !plain) return `<div class="p-site">
        <div class="s-bar"><i></i><i></i><i></i><span class="s-url">${esc(s.site.address)}</span><em>${esc(s.eyebrow)}</em></div>
        <picture class="s-page">${film ? "" : `<source media="(max-aspect-ratio: 11/10)" srcset="${esc(s.site.shot)}-narrow.webp">`}
          <img src="${esc(s.site.shot)}-wide.webp" alt="The ${esc(s.site.address)} home page. ${esc(s.line)}"></picture>
        ${film ? `<video class="s-reel" src="${esc(s.site.shot)}-reel.mp4"${s.site.sound ? " data-sound" : ""} muted playsinline preload="none" aria-hidden="true"></video>` : ""}
      </div>`;
    // The about screen: the words on the left, the portrait standing in a disc on the right (his head
    // rises out of it), and along the bottom a row of cards, each a door to one of the things he builds.
    if (s.art === "hello" && s.photo && !plain) return `<div class="p-about">
        <div class="ab-hero">
          <div class="p-copy">
            <p class="p-eyebrow rise" style="--i:${i++}"><i></i>${esc(s.eyebrow)}</p>
            <h2 class="p-head">${s.headline.map(l => `<span class="rise" style="--i:${i++}">${esc(l)}</span>`).join("")}</h2>
            <p class="p-line rise" style="--i:${i++}">${esc(s.line)}</p>
          </div>
          <div class="p-photo"><span class="ab-cut"><img src="${esc(s.photo)}" alt="${esc(SITE.name)}"></span>${s.note
            ? `<p class="ab-note rise" style="--i:${i + 1}"><b>${esc(s.note[0])}</b><span>${esc(s.note[1])}</span></p>` : ""}</div>
        </div>
        ${cardsHTML(s, "ab", i)}
      </div>`;
    const art = typeof ART[s.art] === "function" ? ART[s.art](plain ? { ...s, photo: "" } : s) : ART[s.art] || "";
    return `<div class="p-copy">
        <p class="p-eyebrow rise" style="--i:${i++}"><i></i>${esc(s.eyebrow)}</p>
        <h2 class="p-head">${s.headline.map(l => `<span class="rise" style="--i:${i++}">${esc(l)}</span>`).join("")}</h2>
        <p class="p-line rise" style="--i:${i++}">${esc(s.line)}</p>
        <dl class="p-stats rise" style="--i:${i++}">${s.stats.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>
      </div>
      <div class="p-art rise" style="--i:3">${art}</div>`;
  }

  // The about project's cards: a picture, a small tag and a title, each a button that walks to that project.
  // They sit on the screen on a computer ("ab") and on the sheet on a phone ("c").
  function cardsHTML(s, kind, i = 0) {
    const cards = (s.cards || []).filter(c => SCENES.includes(c.to) || slides.some(o => o.id === c.to));
    if (!cards.length) return "";
    return `<div class="${kind}-row">${s.cardsLabel ? `<p class="${kind}-label rise" style="--i:${i++}">${esc(s.cardsLabel)}</p>` : ""}
      <div class="${kind}-cards">${cards.map(c => `<button type="button" class="${kind}-card rise" style="--i:${i++}" data-go="${esc(c.to)}">
        <img src="${esc(c.image)}" alt="" loading="lazy">
        <span><small>${esc(c.tag)}</small><b>${esc(c.title)}</b></span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`).join("")}</div></div>`;
  }

  function captionHTML(s) {
    const count = s.room.items.length > 1 ? ` · ${s.n + 1} of ${s.room.items.length}` : "";
    const link = s.link && s.link.href
      ? `<a class="c-link" href="${esc(s.link.href)}" target="_blank" rel="noopener">${esc(s.link.label)} <span aria-hidden="true">↗</span></a>` : "";
    // on a computer the card stays short (the name and the button), because the screen says the rest
    return `<div class="c-text c-brief"><p class="c-wall">${esc(s.room.label)}${count}</p>
      <h2>${esc(s.name)}</h2>
      <p class="c-line">${esc(s.line)}</p>
      <p class="c-body">${esc(s.body)}</p>${link}${audible(s)
        ? `<button class="c-sound" type="button" aria-pressed="${sound}">${soundHTML()}</button>` : ""}${s.photo ? cardsHTML(s, "c") : ""}${s.songs
        ? `<p class="c-now"><b>${esc(track(s).title)}</b> · ${esc(track(s).length)}</p><p class="c-body c-note">${esc(track(s).note || "")}</p>
          <div class="c-deck">${s.songs.length > 1 ? `<button class="c-sound c-skip" type="button" data-skip="-1" aria-label="Previous song"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.prev}</svg></button>` : ""}
          <button class="c-sound c-play" type="button" aria-pressed="${!tune.paused}">${playHTML()}</button>
          ${s.songs.length > 1 ? `<button class="c-sound c-skip" type="button" data-skip="1" aria-label="Next song"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON.next}</svg></button>` : ""}</div>` : ""}</div>`;
  }

  // Show a project on its room's screen. (Getting to another room is go()'s job.)
  let swapTimer = 0;
  function show(i, instant) {
    index = (i + slides.length) % slides.length;
    const s = slides[index], r = s.room;
    r.cur = s.n;
    const paint = () => {
      r.screen.style.setProperty("--accent", s.accent);
      r.glow.style.setProperty("--accent", s.accent);
      r.panel.innerHTML = panelHTML(s);
      if (s.songs && $(".p-music", r.panel)) reel(s, $(".p-music", r.panel));
      // if the picture of the site can't be fetched, the screen falls back to the project's own words
      const pic = $(".s-page img, .f-still, .p-photo img, .m-reel .on img", r.panel);
      if (pic) pic.addEventListener("error", () => { if (r.cur === s.n) r.panel.innerHTML = panelHTML(s, true); });
      // Its highlight reel fades in over the picture once it is really playing, and bows out if it can't.
      // The reel opens on the same view as the picture, so at the end it dissolves back to the picture and starts over.
      const film = $(".s-reel", r.panel);
      const card = film && film.closest(".p-film");
      if (film) {
        film.addEventListener("playing", () => {
          film.classList.add("on");
          if (card) { card.classList.add("is-rolling"); card.classList.remove("is-dip"); }
        });
        // a product film's lines come and go on the film's own clock
        if (card) film.addEventListener("timeupdate", () => $$(".f-line[data-at]", card).forEach(l => {
          const t = film.currentTime - l.dataset.at;
          l.classList.toggle("on", t >= 0 && t < 2.8);
        }));
        film.addEventListener("ended", () => {
          if (card) {   // hold on the mark while the wordmark lands under it, dip to black, start over
            card.classList.remove("is-rolling");
            setTimeout(() => card.classList.add("is-dip"), 4400);
            return setTimeout(() => { film.currentTime = 0; reels(); }, 5000);
          }
          film.classList.remove("on");
          setTimeout(() => { film.currentTime = 0; reels(); }, 700);
        });
        film.addEventListener("error", () => { film.remove(); if (card) card.classList.remove("is-rolling", "is-dip"); });
      }
      reels();
      if (scene === r.id) { caption.innerHTML = captionHTML(s); caption.scrollTop = 0; }
      room.classList.remove("is-cutting");
    };
    if (scene === r.id) try { history.replaceState(null, "", "#" + s.id); } catch (e) { /* sandboxed preview */ }
    clearTimeout(swapTimer);
    if (instant || reduced) return paint();
    // the screen goes dark for a beat, then the new page builds in
    room.classList.add("is-cutting");
    swapTimer = setTimeout(paint, 260);
  }
  // a site's highlight reel runs only while you are standing in its room
  function reels() {
    // a song stops when you leave the screen it plays from
    const here = slides[index];
    if (!tune.paused && !(here && here.songs && here.room.id === scene && !document.hidden)) tune.pause();
    ROOMS.forEach(r => $$(".s-reel", r.panel).forEach(v => {
      if (scene !== r.id || document.hidden) return v.pause();
      v.muted = !(sound && (v.closest(".p-film") || v.hasAttribute("data-sound")));
      const p = v.play();
      // a browser that won't play it with sound gets it silent, and one that won't autoplay keeps the picture
      if (p) p.catch(() => { if (!v.muted) { v.muted = true; const q = v.play(); if (q) q.catch(() => {}); } });
    }));
  }
  caption.addEventListener("click", e => {
    const card = e.target.closest("[data-go]");
    if (card) return nav(card.dataset.go);
    const b = e.target.closest(".c-sound");
    if (!b) return;
    const s = slides[index];
    if (b.dataset.skip && s.songs) return cue(s, (s.at || 0) + +b.dataset.skip);
    if (b.classList.contains("c-play")) {
      if (!s.songs) return;
      if (!tune.src.endsWith(track(s).src)) tune.src = track(s).src;
      if (tune.paused) { const p = tune.play(); if (p) p.catch(() => {}); } else tune.pause();
      return;
    }
    sound = !sound;
    b.setAttribute("aria-pressed", sound);
    b.innerHTML = soundHTML();
    reels();
  });
  document.addEventListener("visibilitychange", reels);
  // the next or previous project: on this screen if it lives in this room, otherwise a walk to its room
  function step(dir) {
    const i = (index + dir + slides.length) % slides.length;
    slides[i].room.id === scene ? show(i) : nav(slides[i].id);
  }

  $("#walls").innerHTML = ROOMS.map(r =>
    `<button type="button" data-room="${r.id}" aria-pressed="false"><span class="long">${esc(r.label)}</span><span class="short">${esc(r.short || r.label)}</span></button>`).join("");
  $("#walls").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    // another room: walk there. The room you're in: flip to its next project.
    if (b.dataset.room !== scene) nav(b.dataset.room, scene === "gallery" ? { focus: [geo.gallery.fx, geo.gallery.fy] } : {});
    else { const cur = slides[index]; show(index - cur.n + ((cur.n + 1) % cur.room.items.length)); }
  });
  $("#prev").addEventListener("click", () => step(-1));
  $("#next").addEventListener("click", () => step(1));
  $("#zoom").addEventListener("click", () => setZoom(!zoomed));
  ROOMS.forEach(r => {
    // a card on the screen is a door to another project; anywhere else on the screen steps closer or back
    r.screen.addEventListener("click", e => {
      const card = e.target.closest("[data-go]");
      card ? nav(card.dataset.go) : setZoom(!zoomed);
    });
    r.screen.addEventListener("keydown", e => {
      if ((e.key === "Enter" || e.key === " ") && !e.target.closest("[data-go]")) { e.preventDefault(); setZoom(!zoomed); }
    });
  });

  addEventListener("keydown", e => {
    if (!R[scene] || busy || (e.target.closest && e.target.closest("a"))) return;
    if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "Escape" && zoomed) setZoom(false);
  });

  // swipe left or right to flip, on touch screens
  let down = null;
  room.addEventListener("pointerdown", e => { down = R[scene] && e.pointerType === "touch" && !e.target.closest(".hud, .top") ? [e.clientX, e.clientY] : null; });
  room.addEventListener("pointerup", e => {
    if (!down) return;
    const dx = e.clientX - down[0], dy = e.clientY - down[1];
    if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
    down = null;
  });

  // the little live ETA on the VisionLive screen
  let eta = 12;
  setInterval(() => {
    const panel = slides[index].room.panel, n = $("[data-eta]", panel);
    if (!n) { eta = 12; return; }
    eta = eta <= 0 ? 12 : eta - 1;
    const arrived = eta === 0;
    n.textContent = arrived ? "Here" : eta;
    n.parentNode.classList.toggle("here", arrived);
    $("[data-eta-sub]", panel).textContent = arrived ? "Tech arrived" : "Tech arriving";
    $("[data-eta-last]", panel).classList.toggle("on", arrived);
    $(".a-route i", panel).style.width = Math.round(((12 - eta) / 12) * 100) + "%";
  }, 1800);

  /* ---------- go ---------- */

  $("#site-name").textContent = SITE.name;
  $("#site-tag").textContent = SITE.tag;
  layout();
  addEventListener("resize", layout);
  show(index, true);
  open(here(), { instant: true });
  tick();
  setInterval(tick, 30000);

  // fetch what comes next quietly: the gallery from outside, then this scene's other lights
  if (!saveData) addEventListener("load", () => {
    setTimeout(() => { if (scene === "outside") { loadShot("gallery", light); loadGreet(light); } }, 1800);
    setTimeout(() => { if (scene) SHOTS[scene].states.forEach(s => loadShot(scene, s)); }, 4500);
  });
})();
